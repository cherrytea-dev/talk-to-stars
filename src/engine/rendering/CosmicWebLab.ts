import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Quaternion,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

import {
  COSMIC_WEB_OUTER_RADIUS,
  buildCosmicWebDensityStructure,
  getCosmicWebBranchRadius,
  getCosmicWebDensityKernelRadius,
  getCosmicWebLodWeights,
  getCosmicWebMarkerSizes,
  getGalacticRedshiftPosition,
  type CosmicWebDensityBranch,
  type CosmicWebLayerMode,
  type CosmicWebRadialScale,
} from "../../features/cosmology/nearbyCosmicWebVisual";
import type { TwoMrsBinaryPack } from "../../features/cosmology/twoMrsBinaryPack";

interface DensityVolumeRuntime {
  mesh: InstancedMesh<PlaneGeometry, MeshBasicMaterial>;
  positions: Float32Array;
  scales: Float32Array;
}

interface DensityBranchRuntime {
  mesh: InstancedMesh<CylinderGeometry, MeshBasicMaterial>;
  count: number;
  branches: readonly CosmicWebDensityBranch[];
}

const TRACER_BASE_OPACITY = 0.82;
const DENSITY_POINT_BASE_OPACITY = 0.72;
const DENSITY_VOLUME_BASE_OPACITY = 0.05;
const DENSITY_BRANCH_BASE_OPACITY = 0.2;
const L9_GOLD_LOW = new Color("#b79535");
const L9_GOLD_HIGH = new Color("#ffd16a");
const L9_TRACER_HIGH = new Color("#fff6cf");

export class CosmicWebLab {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(48, 1, 0.1, 500);
  private readonly controls: OrbitControls;
  private readonly dataRoot = new Group();
  private readonly surveyMask: LineSegments;
  private readonly resizeObserver: ResizeObserver;
  private pack: TwoMrsBinaryPack | null = null;
  private radialScale: CosmicWebRadialScale = "linear";
  private layerMode: CosmicWebLayerMode = "auto";
  private pointScale = 1;
  private volumeKernelScale = 1.1;
  private densityMinimumTileCount = 8;
  private densityMaximumLinkDistance = 3.5;
  private densityBranchThickness = 1;
  private viewportRightInset = 0;
  private tracerPoints?: Points<BufferGeometry, PointsMaterial>;
  private densityPoints?: Points<BufferGeometry, PointsMaterial>;
  private densityVolume?: DensityVolumeRuntime;
  private densityBranches?: DensityBranchRuntime;
  private volumeBillboardsDirty = true;
  private readonly lastVolumeCameraQuaternion = new Quaternion();
  private disposed = false;

  static async create(container: HTMLElement) {
    const forceWebGL = new URLSearchParams(window.location.search).has("forceWebgl");
    const renderer = new WebGPURenderer({ antialias: true, alpha: false, forceWebGL });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setClearColor(new Color("#010207"), 1);
    await renderer.init();
    container.append(renderer.domElement);
    return new CosmicWebLab(container, renderer);
  }

  private constructor(
    private readonly container: HTMLElement,
    private readonly renderer: WebGPURenderer,
  ) {
    this.controls = new OrbitControls(this.camera, renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.minDistance = 7;
    this.controls.maxDistance = 150;
    this.controls.target.set(0, 0, 0);

    this.surveyMask = createSurveyMask();
    this.scene.add(this.dataRoot, this.surveyMask, createObserverMarker());
    this.resetCamera();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.renderer.setAnimationLoop(this.animate);
  }

  setPack(pack: TwoMrsBinaryPack) {
    this.pack = pack;
    this.rebuildDataLayers();
  }

  setLayerMode(mode: CosmicWebLayerMode) {
    this.layerMode = mode;
    this.updateLayerVisibility();
    if (mode === "volume" || mode === "auto") {
      this.volumeBillboardsDirty = true;
      this.updateDensityVolumeBillboards();
    }
  }

  setRadialScale(scale: CosmicWebRadialScale) {
    if (this.radialScale === scale) return;
    this.radialScale = scale;
    this.rebuildDataLayers();
  }

  setSurveyMaskVisible(visible: boolean) {
    this.surveyMask.visible = visible;
  }

  setPointScale(scale: number) {
    const sizes = getCosmicWebMarkerSizes(scale);
    this.pointScale = sizes.normalizedScale;
    if (this.tracerPoints) {
      this.tracerPoints.material.size = sizes.tracerWorldSize;
      this.tracerPoints.material.needsUpdate = true;
    }
    if (this.densityPoints) {
      this.densityPoints.material.size = sizes.densityWorldSize;
      this.densityPoints.material.needsUpdate = true;
    }
  }

  setVolumeKernelScale(scale: number) {
    this.volumeKernelScale = Math.max(0.4, Math.min(2.5, scale));
    this.volumeBillboardsDirty = true;
    this.updateDensityVolumeBillboards();
  }

  setDensityStructureOptions(minimumTileCount: number, maximumLinkDistance: number) {
    const normalizedMinimumCount = Math.max(1, Math.min(24, Math.round(minimumTileCount)));
    const normalizedLinkDistance = Math.max(0.5, Math.min(8, maximumLinkDistance));
    if (
      this.densityMinimumTileCount === normalizedMinimumCount &&
      this.densityMaximumLinkDistance === normalizedLinkDistance
    ) {
      return this.densityBranches?.count ?? 0;
    }
    this.densityMinimumTileCount = normalizedMinimumCount;
    this.densityMaximumLinkDistance = normalizedLinkDistance;
    this.rebuildDataLayers();
    return this.densityBranches?.count ?? 0;
  }

  getDensityBranchCount() {
    return this.densityBranches?.count ?? 0;
  }

  setDensityBranchThickness(scale: number) {
    const normalizedScale = Math.max(0.25, Math.min(15, scale));
    if (this.densityBranchThickness === normalizedScale) return;
    this.densityBranchThickness = normalizedScale;
    this.updateDensityBranchMatrices();
  }

  setViewportRightInset(pixels: number) {
    this.viewportRightInset = Math.max(0, pixels);
    this.resize();
  }

  resetCamera() {
    this.camera.up.set(0, 1, 0);
    this.camera.position.set(56, 32, 72);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    disposeObject(this.dataRoot);
    this.dataRoot.clear();
    this.surveyMask.geometry.dispose();
    const maskMaterials = Array.isArray(this.surveyMask.material)
      ? this.surveyMask.material
      : [this.surveyMask.material];
    maskMaterials.forEach((material) => material.dispose());
    this.scene.traverse((object) => {
      if (object instanceof Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private rebuildDataLayers() {
    disposeObject(this.dataRoot);
    this.dataRoot.clear();
    this.tracerPoints = undefined;
    this.densityPoints = undefined;
    this.densityVolume = undefined;
    this.densityBranches = undefined;
    if (!this.pack) return;

    const tracerPositions: number[] = [];
    const tracerColors: number[] = [];
    const workingColor = new Color();
    for (const tracer of this.pack.tracers) {
      const position = getGalacticRedshiftPosition(
        tracer.galacticLongitudeDegrees,
        tracer.galacticLatitudeDegrees,
        tracer.czKmPerSecond,
        this.radialScale,
      );
      if (!position) continue;
      tracerPositions.push(position.x, position.y, position.z);
      const brightness = clamp((12.2 - tracer.extinctionCorrectedKsMagnitude) / 5, 0.22, 1);
      workingColor.copy(L9_GOLD_LOW).lerp(L9_TRACER_HIGH, brightness);
      tracerColors.push(workingColor.r, workingColor.g, workingColor.b);
    }
    const tracerGeometry = new BufferGeometry();
    tracerGeometry.setAttribute("position", new Float32BufferAttribute(tracerPositions, 3));
    tracerGeometry.setAttribute("color", new Float32BufferAttribute(tracerColors, 3));
    const markerSizes = getCosmicWebMarkerSizes(this.pointScale);
    this.tracerPoints = new Points(
      tracerGeometry,
      new PointsMaterial({
        size: markerSizes.tracerWorldSize,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: TRACER_BASE_OPACITY,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
    );

    const maximumTileCount = Math.max(1, ...this.pack.densityTiles.map((tile) => tile.count));
    const densityPositions: number[] = [];
    const densityColors: number[] = [];
    for (const tile of this.pack.densityTiles) {
      const position = getGalacticRedshiftPosition(
        tile.galacticLongitudeDegrees,
        tile.galacticLatitudeDegrees,
        tile.meanCzKmPerSecond,
        this.radialScale,
      );
      if (!position) continue;
      densityPositions.push(position.x, position.y, position.z);
      const intensity = clamp(Math.log1p(tile.count) / Math.log1p(maximumTileCount), 0.18, 1);
      workingColor.copy(L9_GOLD_LOW).lerp(L9_GOLD_HIGH, intensity);
      densityColors.push(workingColor.r, workingColor.g, workingColor.b);
    }
    const densityGeometry = new BufferGeometry();
    densityGeometry.setAttribute("position", new Float32BufferAttribute(densityPositions, 3));
    densityGeometry.setAttribute("color", new Float32BufferAttribute(densityColors, 3));
    this.densityPoints = new Points(
      densityGeometry,
      new PointsMaterial({
        size: markerSizes.densityWorldSize,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: DENSITY_POINT_BASE_OPACITY,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
    );
    const structure = buildCosmicWebDensityStructure(this.pack.densityTiles, this.radialScale, {
      minimumTileCount: this.densityMinimumTileCount,
      maximumLinkDistance: this.densityMaximumLinkDistance,
    });
    const structurePositions = new Float32Array(structure.nodes.length * 3);
    const structureScales = new Float32Array(structure.nodes.length);
    const structureStrengths: number[] = [];
    structure.nodes.forEach((node, index) => {
      structurePositions.set([node.x, node.y, node.z], index * 3);
      const tile = this.pack!.densityTiles[node.tileIndex];
      const tileKernel = getCosmicWebDensityKernelRadius(
        tile,
        this.pack!.header.nside,
        this.radialScale,
      );
      structureScales[index] =
        Math.max(tileKernel, this.densityMaximumLinkDistance * 0.28) *
        (0.58 + node.strength * 0.42);
      structureStrengths.push(node.strength);
    });
    this.densityVolume = this.createDensityVolume(
      structurePositions,
      structureScales,
      structureStrengths,
    );
    this.densityBranches = this.createDensityBranches(structure.branches);
    this.dataRoot.add(
      this.densityVolume.mesh,
      this.densityBranches.mesh,
      this.densityPoints,
      this.tracerPoints,
    );
    this.volumeBillboardsDirty = true;
    this.updateDensityVolumeBillboards();
    this.updateLayerVisibility();
  }

  private createDensityBranches(branches: readonly CosmicWebDensityBranch[]): DensityBranchRuntime {
    const geometry = new CylinderGeometry(1, 1, 1, 6, 1, true);
    const material = new MeshBasicMaterial({
      transparent: true,
      opacity: DENSITY_BRANCH_BASE_OPACITY,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    });
    const mesh = new InstancedMesh(geometry, material, branches.length);
    const color = new Color();
    branches.forEach((branch, index) => {
      mesh.setColorAt(index, color.copy(L9_GOLD_LOW).lerp(L9_GOLD_HIGH, branch.strength));
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    const runtime = { mesh, count: branches.length, branches };
    this.updateDensityBranchMatrices(runtime);
    return runtime;
  }

  private updateDensityBranchMatrices(runtime = this.densityBranches) {
    if (!runtime) return;
    const dummy = new Object3D();
    const direction = new Vector3();
    const midpoint = new Vector3();
    const up = new Vector3(0, 1, 0);
    runtime.branches.forEach((branch, index) => {
      direction
        .set(branch.to.x - branch.from.x, branch.to.y - branch.from.y, branch.to.z - branch.from.z)
        .normalize();
      midpoint.set(
        (branch.from.x + branch.to.x) * 0.5,
        (branch.from.y + branch.to.y) * 0.5,
        (branch.from.z + branch.to.z) * 0.5,
      );
      const radius = getCosmicWebBranchRadius(branch.strength, this.densityBranchThickness);
      dummy.position.copy(midpoint);
      dummy.quaternion.setFromUnitVectors(up, direction);
      dummy.scale.set(radius, branch.length, radius);
      dummy.updateMatrix();
      runtime.mesh.setMatrixAt(index, dummy.matrix);
    });
    runtime.mesh.instanceMatrix.needsUpdate = true;
  }

  private createDensityVolume(
    positions: Float32Array,
    scales: Float32Array,
    strengths: readonly number[],
  ): DensityVolumeRuntime {
    const texture = createDensitySplatTexture();
    const geometry = new PlaneGeometry(2, 2);
    const material = new MeshBasicMaterial({
      map: texture,
      color: "#ffffff",
      side: DoubleSide,
      transparent: true,
      opacity: DENSITY_VOLUME_BASE_OPACITY,
      alphaTest: 0.002,
      depthTest: false,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    });
    const mesh = new InstancedMesh(geometry, material, strengths.length);
    const color = new Color();
    const low = L9_GOLD_LOW;
    const high = L9_GOLD_HIGH;
    for (let index = 0; index < strengths.length; index += 1) {
      mesh.setColorAt(index, color.copy(low).lerp(high, Math.pow(strengths[index], 1.2)));
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    return { mesh, positions, scales };
  }

  private updateDensityVolumeBillboards() {
    const runtime = this.densityVolume;
    if (!runtime) return;
    if (!runtime.mesh.visible && !this.volumeBillboardsDirty) return;
    const quaternionChanged =
      1 - Math.abs(this.lastVolumeCameraQuaternion.dot(this.camera.quaternion)) > 1e-8;
    if (!this.volumeBillboardsDirty && !quaternionChanged) return;
    const dummy = new Object3D();
    for (let index = 0; index < runtime.scales.length; index += 1) {
      dummy.position.fromArray(runtime.positions, index * 3);
      dummy.quaternion.copy(this.camera.quaternion);
      dummy.scale.setScalar(runtime.scales[index] * this.volumeKernelScale);
      dummy.updateMatrix();
      runtime.mesh.setMatrixAt(index, dummy.matrix);
    }
    runtime.mesh.instanceMatrix.needsUpdate = true;
    this.lastVolumeCameraQuaternion.copy(this.camera.quaternion);
    this.volumeBillboardsDirty = false;
  }

  private updateLayerVisibility() {
    if (this.layerMode === "auto") {
      const weights = getCosmicWebLodWeights(this.camera.position.distanceTo(this.controls.target));
      if (this.tracerPoints) {
        this.tracerPoints.visible = weights.tracers > 0.001;
        this.tracerPoints.material.opacity = TRACER_BASE_OPACITY * weights.tracers;
      }
      if (this.densityPoints) this.densityPoints.visible = false;
      if (this.densityVolume) {
        this.densityVolume.mesh.visible = weights.volume > 0.001;
        this.densityVolume.mesh.material.opacity = DENSITY_VOLUME_BASE_OPACITY * weights.volume;
      }
      if (this.densityBranches) {
        this.densityBranches.mesh.visible = true;
        this.densityBranches.mesh.material.opacity =
          DENSITY_BRANCH_BASE_OPACITY * (0.35 + weights.volume * 0.65);
      }
      return;
    }
    if (this.tracerPoints) {
      this.tracerPoints.visible =
        this.layerMode === "tracers" ||
        this.layerMode === "tracers-branches" ||
        this.layerMode === "both";
      this.tracerPoints.material.opacity = TRACER_BASE_OPACITY;
    }
    if (this.densityPoints) {
      this.densityPoints.visible = this.layerMode === "density" || this.layerMode === "both";
      this.densityPoints.material.opacity = DENSITY_POINT_BASE_OPACITY;
    }
    if (this.densityVolume) {
      this.densityVolume.mesh.visible = this.layerMode === "volume";
      this.densityVolume.mesh.material.opacity = DENSITY_VOLUME_BASE_OPACITY;
    }
    if (this.densityBranches) {
      this.densityBranches.mesh.visible =
        this.layerMode === "branches" || this.layerMode === "tracers-branches";
      this.densityBranches.mesh.material.opacity = DENSITY_BRANCH_BASE_OPACITY;
    }
  }

  private readonly animate = () => {
    if (this.disposed) return;
    this.controls.update();
    this.updateLayerVisibility();
    this.updateDensityVolumeBillboards();
    this.renderer.render(this.scene, this.camera);
  };

  private resize() {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.clearViewOffset();
    const rightInset = Math.min(this.viewportRightInset, Math.max(0, width - 1));
    if (rightInset > 0) {
      this.camera.setViewOffset(width, height, rightInset / 2, 0, width, height);
    } else {
      this.camera.updateProjectionMatrix();
    }
    this.renderer.setSize(width, height, false);
  }
}

function createObserverMarker() {
  return new Mesh(
    new SphereGeometry(0.45, 20, 14),
    new MeshBasicMaterial({ color: "#f4fbff", toneMapped: false }),
  );
}

function createSurveyMask() {
  const positions: number[] = [];
  addLatitudeArc(positions, 5, 30, 330);
  addLatitudeArc(positions, -5, 30, 330);
  addLatitudeArc(positions, 8, 330, 390);
  addLatitudeArc(positions, -8, 330, 390);
  addBoundaryConnector(positions, 30, 5, 8);
  addBoundaryConnector(positions, 30, -8, -5);
  addBoundaryConnector(positions, 330, 5, 8);
  addBoundaryConnector(positions, 330, -8, -5);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  return new LineSegments(
    geometry,
    new LineBasicMaterial({
      color: "#d8a862",
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
}

function createDensitySplatTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  if (!context) return texture;
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255,255,255,0.92)");
  gradient.addColorStop(0.2, "rgba(255,255,255,0.55)");
  gradient.addColorStop(0.52, "rgba(255,255,255,0.14)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  texture.needsUpdate = true;
  return texture;
}

function addLatitudeArc(positions: number[], latitude: number, start: number, end: number) {
  for (let longitude = start; longitude < end; longitude += 2) {
    addLine(
      positions,
      sphericalPoint(longitude, latitude),
      sphericalPoint(longitude + 2, latitude),
    );
  }
}

function addBoundaryConnector(
  positions: number[],
  longitude: number,
  startLatitude: number,
  endLatitude: number,
) {
  addLine(
    positions,
    sphericalPoint(longitude, startLatitude),
    sphericalPoint(longitude, endLatitude),
  );
}

function sphericalPoint(longitudeDegrees: number, latitudeDegrees: number) {
  const longitude = (longitudeDegrees * Math.PI) / 180;
  const latitude = (latitudeDegrees * Math.PI) / 180;
  const radius = COSMIC_WEB_OUTER_RADIUS + 1.2;
  return [
    radius * Math.cos(latitude) * Math.cos(longitude),
    radius * Math.sin(latitude),
    radius * Math.cos(latitude) * Math.sin(longitude),
  ] as const;
}

function addLine(positions: number[], start: readonly number[], end: readonly number[]) {
  positions.push(start[0], start[1], start[2], end[0], end[1], end[2]);
}

function disposeObject(root: Group) {
  root.traverse((object) => {
    if (!(object instanceof Points) && !(object instanceof Mesh)) return;
    object.geometry.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach((material) => {
      if (material instanceof MeshBasicMaterial) material.map?.dispose();
      material.dispose();
    });
  });
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}
