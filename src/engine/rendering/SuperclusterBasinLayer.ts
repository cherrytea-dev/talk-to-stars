import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
  type PerspectiveCamera,
} from "three/webgpu";
import { MarchingCubes } from "three/examples/jsm/objects/MarchingCubes.js";

import {
  getAtlasLabelWorldHeight,
  type AtlasLabelRole,
} from "../../features/atlas/atlasLabelPolicy";
import {
  GREAT_ATTRACTOR,
  LANIAKEA_BOUNDARY_POLYGON_CAPACITY,
  LANIAKEA_CF4_SNAPSHOT,
} from "../../features/cosmology/superclusterBasinCatalog";
import {
  getLaniakeaDensityPointOpacity,
  getLaniakeaDensityPointStrength,
  LANIAKEA_DENSITY_VISUAL,
} from "../../features/cosmology/superclusterDensityVisual";
import { supergalacticMpcHToDisplay } from "../../features/cosmology/supergalacticCoordinates";
import { createAtlasLabelSprite } from "./atlasLabelSprite";

interface SuperclusterLayerUpdate {
  weight: number;
  boundaryVisible: boolean;
  velocityVisible: boolean;
  originOffset: Vector3;
  camera: PerspectiveCamera;
  viewportHeight: number;
  provenanceMode: boolean;
}

const BASIN_COLOR = new Color("#69d8bd");
const DENSITY_LOW_COLOR = new Color(LANIAKEA_DENSITY_VISUAL.lowDensityColor);
const DENSITY_HIGH_COLOR = new Color(LANIAKEA_DENSITY_VISUAL.highDensityColor);
const FLOW_SLOW_COLOR = new Color("#52a9ff");
const FLOW_FAST_COLOR = new Color("#ffd16a");
const INFERRED_COLOR = new Color("#b9ff36");

export class SuperclusterBasinLayer {
  readonly root = new Group();
  private loadPromise?: Promise<void>;
  private disposed = false;

  private readonly frameRoot = new Group();
  private readonly cropRoot = new Group();
  private readonly overlayRoot = new Group();
  private density?: Points<BufferGeometry, PointsMaterial>;
  private boundary?: Mesh;
  private velocity?: LineSegments;
  private readonly laniakeaLabel = createAtlasLabelSprite("Laniakea");
  private readonly attractorLabel = createAtlasLabelSprite("Great Attractor");
  private readonly laniakeaPickProxy = createLabelPickProxy("laniakea");
  private readonly attractorPickProxy = createLabelPickProxy("great-attractor");
  private readonly attractorMarker = createAttractorMarker();
  private readonly frameAnchor: Vector3;
  private laniakeaAnchor = new Vector3();
  private readonly attractorAnchor: Vector3;
  private loaded = false;
  readonly pickProxies = [this.laniakeaPickProxy, this.attractorPickProxy] as const;

  constructor() {
    const { display, frame } = LANIAKEA_CF4_SNAPSHOT;
    const halfExtent = display.displayExtentMpcH / 2;
    const xBasis = supergalacticMpcHToDisplay(halfExtent, 0, 0, frame.hubbleParameterH);
    const yBasis = supergalacticMpcHToDisplay(0, 0, halfExtent, frame.hubbleParameterH);
    const zBasis = supergalacticMpcHToDisplay(0, -halfExtent, 0, frame.hubbleParameterH);
    this.frameRoot.matrixAutoUpdate = false;
    this.frameRoot.matrix.makeBasis(xBasis, yBasis, zBasis);
    this.frameAnchor = new Vector3()
      .fromArray(display.milkyWay)
      .multiplyScalar(-1)
      .applyMatrix4(this.frameRoot.matrix);
    this.frameRoot.add(this.cropRoot);
    this.overlayRoot.add(
      this.laniakeaLabel,
      this.laniakeaPickProxy,
      this.attractorMarker,
      this.attractorLabel,
      this.attractorPickProxy,
    );
    this.root.add(this.frameRoot, this.overlayRoot);
    this.root.visible = false;

    this.attractorAnchor = supergalacticMpcHToDisplay(
      GREAT_ATTRACTOR.supergalacticMpcH[0],
      GREAT_ATTRACTOR.supergalacticMpcH[1],
      GREAT_ATTRACTOR.supergalacticMpcH[2],
      frame.hubbleParameterH,
    );
  }

  /** Keep the distant basin's geometry and binary assets out of L0–L6 startup. */
  get ready() {
    return this.preload();
  }

  preload() {
    if (this.disposed) return Promise.resolve();
    return (this.loadPromise ??= this.load().catch(() => undefined));
  }

  dispose() {
    this.disposed = true;
  }

  update({
    weight,
    boundaryVisible,
    velocityVisible,
    originOffset,
    camera,
    viewportHeight,
    provenanceMode,
  }: SuperclusterLayerUpdate) {
    if (weight > 0.003 && !this.loaded) void this.preload();
    const visible = this.loaded && weight > 0.003;
    this.root.visible = visible;
    if (!visible) {
      for (const proxy of this.pickProxies) proxy.visible = false;
      return;
    }

    const matrix = this.frameRoot.matrix;
    matrix.elements[12] = this.frameAnchor.x - originOffset.x;
    matrix.elements[13] = this.frameAnchor.y - originOffset.y;
    matrix.elements[14] = this.frameAnchor.z - originOffset.z;
    this.frameRoot.matrixWorldNeedsUpdate = true;

    if (this.density?.material instanceof PointsMaterial) {
      this.density.visible = true;
      this.density.material.opacity = getLaniakeaDensityPointOpacity(weight);
    }
    if (this.boundary?.material instanceof MeshBasicMaterial) {
      this.boundary.visible = boundaryVisible;
      this.boundary.material.opacity = weight * 0.085;
      this.boundary.material.color.copy(provenanceMode ? INFERRED_COLOR : BASIN_COLOR);
    }
    if (this.velocity?.material instanceof LineBasicMaterial) {
      this.velocity.visible = velocityVisible;
      this.velocity.material.opacity = weight * 0.56;
    }

    const cameraUp = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
    this.updateLabel(
      this.laniakeaLabel,
      this.laniakeaAnchor,
      originOffset,
      camera.position,
      cameraUp,
      weight,
      camera.fov,
      viewportHeight,
      "region",
      this.laniakeaPickProxy,
    );
    this.updateLabel(
      this.attractorLabel,
      this.attractorAnchor,
      originOffset,
      camera.position,
      cameraUp,
      weight,
      camera.fov,
      viewportHeight,
      "landmark",
      this.attractorPickProxy,
    );
    const localAttractor = this.attractorAnchor.clone().sub(originOffset);
    const attractorDistance = camera.position.distanceTo(localAttractor);
    this.attractorMarker.position.copy(localAttractor);
    this.attractorMarker.scale.setScalar(Math.max(attractorDistance * 0.018, 1));
    this.attractorMarker.visible = weight > 0.05;
    if (this.attractorMarker.material instanceof SpriteMaterial) {
      this.attractorMarker.material.opacity = Math.min(1, weight * 1.3);
    }
  }

  getVisibleSampleCount() {
    if (!this.root.visible) return 0;
    return (
      LANIAKEA_CF4_SNAPSHOT.display.pointCount +
      (this.velocity?.visible ? LANIAKEA_CF4_SNAPSHOT.display.flowPointCount : 0)
    );
  }

  getNavigationAnchor(id: string) {
    if (!this.loaded) return undefined;
    if (id === "laniakea") return this.laniakeaAnchor.clone();
    if (id === "great-attractor") return this.attractorAnchor.clone();
    return undefined;
  }

  private async load() {
    const { assets, display } = LANIAKEA_CF4_SNAPSHOT;
    const [boundaryBuffer, densityBuffer, velocityBuffer] = await Promise.all([
      fetchBinary(assets.boundary.url),
      fetchBinary(assets.density.url),
      fetchBinary(assets.velocity.url),
    ]);
    if (this.disposed) return;

    this.boundary = this.createBoundary(new Uint8Array(boundaryBuffer));
    this.density = this.createDensity(densityBuffer);
    this.velocity = this.createVelocity(velocityBuffer);
    this.cropRoot.add(this.boundary, this.density, this.velocity);
    this.laniakeaAnchor = this.getDensityCentroidDisplay(display.milkyWay);
    this.loaded = true;
  }

  private createBoundary(bytes: Uint8Array) {
    const { boundaryResolution, boundaryScale, boundaryOffset } = LANIAKEA_CF4_SNAPSHOT.display;
    if (bytes.length !== boundaryResolution ** 3) {
      throw new Error("Unexpected Laniakea boundary payload length");
    }
    const material = new MeshBasicMaterial({
      color: BASIN_COLOR,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: DoubleSide,
      toneMapped: false,
    });
    const polygonizer = new MarchingCubes(
      boundaryResolution,
      material,
      false,
      false,
      LANIAKEA_BOUNDARY_POLYGON_CAPACITY,
    );
    for (let index = 0; index < bytes.length; index += 1) {
      polygonizer.field[index] = bytes[index] / 255;
    }
    polygonizer.isolation = 0.5;
    polygonizer.update();

    const generatedPositions = polygonizer.geometry.getAttribute("position");
    const positions = new Float32Array(polygonizer.count * 3);
    positions.set((generatedPositions.array as Float32Array).subarray(0, polygonizer.count * 3));
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    polygonizer.geometry.dispose();

    const boundary = new Mesh(geometry, material);
    boundary.scale.setScalar(boundaryScale);
    boundary.rotation.x = -Math.PI / 2;
    boundary.position.set(boundaryOffset, boundaryOffset, -boundaryOffset);
    boundary.visible = false;
    boundary.frustumCulled = false;
    boundary.renderOrder = 1;
    return boundary;
  }

  private createDensity(buffer: ArrayBuffer) {
    const { pointCount, densityPositionBytes } = LANIAKEA_CF4_SNAPSHOT.display;
    if (buffer.byteLength !== densityPositionBytes + pointCount) {
      throw new Error("Unexpected Laniakea density payload length");
    }
    const positions = new Float32Array(buffer.slice(0, densityPositionBytes));
    const intensities = new Uint8Array(buffer, densityPositionBytes, pointCount);
    const working = new Color();
    const centroid = new Vector3();
    let totalWeight = 0;
    for (let index = 0; index < pointCount; index += 1) {
      const strength = intensities[index] / 255;
      const weight = 0.25 + strength;
      centroid.x += positions[index * 3] * weight;
      centroid.y += positions[index * 3 + 1] * weight;
      centroid.z += positions[index * 3 + 2] * weight;
      totalWeight += weight;
    }
    if (totalWeight > 0) centroid.divideScalar(totalWeight);
    this.laniakeaLabel.userData.normalizedAnchor = centroid.toArray();

    const colors = new Float32Array(pointCount * 3);
    for (let index = 0; index < pointCount; index += 1) {
      const strength = getLaniakeaDensityPointStrength(intensities[index]);
      working.copy(DENSITY_LOW_COLOR).lerp(DENSITY_HIGH_COLOR, strength);
      working.toArray(colors, index * 3);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
    const material = new PointsMaterial({
      size: LANIAKEA_DENSITY_VISUAL.pointSize,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    });
    const points = new Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = 2;
    return points;
  }

  private createVelocity(buffer: ArrayBuffer) {
    const { flowPointCount, flowPositionBytes, flowOffsets } = LANIAKEA_CF4_SNAPSHOT.display;
    if (buffer.byteLength !== flowPositionBytes + flowPointCount) {
      throw new Error("Unexpected Laniakea velocity payload length");
    }
    const sourcePositions = new Float32Array(buffer.slice(0, flowPositionBytes));
    const speeds = new Uint8Array(buffer, flowPositionBytes, flowPointCount);
    const segmentCount = flowOffsets.reduce(
      (count, offset, index) =>
        count + (index === 0 ? 0 : Math.max(0, offset - flowOffsets[index - 1] - 1)),
      0,
    );
    const positions = new Float32Array(segmentCount * 6);
    const colors = new Float32Array(segmentCount * 6);
    const working = new Color();
    let output = 0;
    for (let lineIndex = 0; lineIndex < flowOffsets.length - 1; lineIndex += 1) {
      const start = flowOffsets[lineIndex];
      const end = flowOffsets[lineIndex + 1];
      for (let pointIndex = start; pointIndex < end - 1; pointIndex += 1) {
        for (const sourceIndex of [pointIndex, pointIndex + 1]) {
          positions[output * 3] = sourcePositions[sourceIndex * 3];
          positions[output * 3 + 1] = sourcePositions[sourceIndex * 3 + 1];
          positions[output * 3 + 2] = sourcePositions[sourceIndex * 3 + 2];
          working.copy(FLOW_SLOW_COLOR).lerp(FLOW_FAST_COLOR, speeds[sourceIndex] / 255);
          working.toArray(colors, output * 3);
          output += 1;
        }
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
    const material = new LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    });
    const lines = new LineSegments(geometry, material);
    lines.visible = false;
    lines.frustumCulled = false;
    lines.renderOrder = 3;
    return lines;
  }

  private getDensityCentroidDisplay(milkyWay: readonly [number, number, number]) {
    const normalized = new Vector3().fromArray(
      this.laniakeaLabel.userData.normalizedAnchor as [number, number, number],
    );
    normalized.sub(new Vector3().fromArray(milkyWay));
    return normalized.applyMatrix4(this.frameRoot.matrix.setPosition(0, 0, 0));
  }

  private updateLabel(
    label: Sprite,
    anchor: Vector3,
    originOffset: Vector3,
    cameraPosition: Vector3,
    cameraUp: Vector3,
    weight: number,
    verticalFieldOfViewDegrees: number,
    viewportHeight: number,
    role: AtlasLabelRole,
    pickProxy: Mesh,
  ) {
    const localPosition = anchor.clone().sub(originOffset);
    const distance = cameraPosition.distanceTo(localPosition);
    const height = Math.max(
      getAtlasLabelWorldHeight(distance, verticalFieldOfViewDegrees, viewportHeight, role),
      1,
    );
    const aspect = Number(label.userData.labelAspect ?? 0.25);
    label.position.copy(localPosition).addScaledVector(cameraUp, height * 0.72);
    label.scale.set(height / aspect, height, 1);
    label.visible = weight > 0.05;
    pickProxy.position.copy(label.position);
    pickProxy.scale.set(label.scale.x * 0.5, label.scale.y * 0.65, label.scale.y * 0.65);
    pickProxy.visible = label.visible;
    if (label.material instanceof SpriteMaterial) {
      label.material.opacity = Math.min(1, weight * 1.25);
    }
  }
}

async function fetchBinary(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Unable to load ${url}: ${response.status}`);
  return response.arrayBuffer();
}

function createAttractorMarker() {
  const size = 160;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(80, 80, 3, 80, 80, 72);
    gradient.addColorStop(0, "rgba(255,250,220,1)");
    gradient.addColorStop(0.16, "rgba(255,164,77,0.98)");
    gradient.addColorStop(0.55, "rgba(255,117,48,0.32)");
    gradient.addColorStop(1, "rgba(255,117,48,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const sprite = new Sprite(
    new SpriteMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }),
  );
  sprite.visible = false;
  sprite.renderOrder = 4;
  return sprite;
}

function createLabelPickProxy(objectId: "laniakea" | "great-attractor") {
  const proxy = new Mesh(
    new SphereGeometry(1, 10, 8),
    new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  proxy.userData.objectId = objectId;
  proxy.visible = false;
  proxy.frustumCulled = false;
  return proxy;
}
