import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Scene,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

import type { DesiEdrTracerKind } from "../../features/cosmology/desiEdrBinaryPack";
import {
  buildDesiRadialTracerMix,
  sampleDesiRadialTracerMix,
  type DesiRadialTracerMix,
} from "../../features/cosmology/desiRadialTracerMix";
import {
  buildCosmicWebMorphologyPrototype,
  type CosmicWebMorphologyPrototype,
} from "../../features/cosmology/cosmicWebMorphologyPrototype";
import {
  buildCosmicWebSyntheticTracerPrototype,
  type CosmicWebMorphologyRole,
} from "../../features/cosmology/cosmicWebSyntheticTracerPrototype";
import { PARSEC_DISPLAY_UNITS, PARSEC_LIGHT_YEARS } from "../../features/stellar/coordinates";
import {
  CosmologicalSurveyLayer,
  type CosmologicalSurveyDisplayMode,
  type EvolvingWebVisualVariant,
} from "./CosmologicalSurveyLayer";

const LAB_RADIUS = 12;
const SOURCE_RADIUS_PARSECS = 6_952_946_894.50677;
const SOURCE_RADIUS_GLYR = (SOURCE_RADIUS_PARSECS * PARSEC_LIGHT_YEARS) / 1_000_000_000;
const LAB_DISPLAY_SCALE = LAB_RADIUS / (SOURCE_RADIUS_PARSECS * PARSEC_DISPLAY_UNITS);

export type CosmologicalSurveyLabVariant =
  EvolvingWebVisualVariant | "morphology" | "hybrid" | "hybrid-color" | "hybrid-gradient";
export type CosmologicalSurveyLabCameraPreset = "overview" | "inside";

export class CosmologicalSurveyLab {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(48, 1, 0.05, 160);
  private readonly controls: OrbitControls;
  private readonly layer = new CosmologicalSurveyLayer();
  private readonly morphologyRoot = new Group();
  private readonly hybridRoot = new Group();
  private readonly chromaticHybridRoot = new Group();
  private readonly radialGradientRoot = new Group();
  private readonly morphologyPrototype: CosmicWebMorphologyPrototype =
    buildCosmicWebMorphologyPrototype();
  private readonly hybridTracerPoints = new Map<
    DesiEdrTracerKind,
    Points<BufferGeometry, PointsMaterial>[]
  >();
  private readonly resizeObserver: ResizeObserver;
  private readonly origin = new Vector3();
  private readonly tracerVisibility: Record<DesiEdrTracerKind, boolean> = {
    QSO: true,
    ELG: true,
    LRG: true,
    BGS: true,
  };
  private mode: CosmologicalSurveyDisplayMode = "visual";
  private visualVariant: CosmologicalSurveyLabVariant = "hybrid";
  private cameraPreset: CosmologicalSurveyLabCameraPreset = "overview";
  private modelVisible = true;
  private observedVisible = false;
  private pointScale = 1;
  private shellsVisible = false;
  private footprintVisible = false;
  private viewportRightInset = 0;
  private disposed = false;
  private morphologySampleCount = 0;
  private hybridSampleCount = 0;
  private hybridFootprintExclusionCount = 0;

  static async create(container: HTMLElement) {
    const forceWebGL = new URLSearchParams(window.location.search).has("forceWebgl");
    const renderer = new WebGPURenderer({ antialias: true, alpha: false, forceWebGL });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setClearColor(new Color("#010208"), 1);
    await renderer.init();
    container.append(renderer.domElement);
    const lab = new CosmologicalSurveyLab(container, renderer);
    await lab.layer.preload();
    lab.buildHybridTracerPrototype();
    lab.applyLayerState();
    return lab;
  }

  private constructor(
    private readonly container: HTMLElement,
    private readonly renderer: WebGPURenderer,
  ) {
    this.scene.add(
      this.layer.root,
      this.morphologyRoot,
      this.hybridRoot,
      this.chromaticHybridRoot,
      this.radialGradientRoot,
    );
    this.buildMorphologyPrototype();
    this.controls = new OrbitControls(this.camera, renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.minDistance = 3;
    this.controls.maxDistance = 90;
    this.controls.target.set(0, 0, 0);
    this.resetCamera();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.renderer.setAnimationLoop(this.animate);
  }

  setTracerVisible(tracer: DesiEdrTracerKind, visible: boolean) {
    this.tracerVisibility[tracer] = visible;
    this.layer.setTracerVisible(tracer, visible);
    for (const points of this.hybridTracerPoints.get(tracer) ?? []) points.visible = visible;
  }

  setMode(mode: CosmologicalSurveyDisplayMode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.modelVisible = mode === "visual";
    this.observedVisible = mode === "scientific";
    this.shellsVisible = mode === "scientific";
    this.footprintVisible = mode === "scientific";
    this.applyLayerState();
    this.resetCamera();
  }

  setVisualVariant(variant: CosmologicalSurveyLabVariant) {
    if (this.visualVariant === variant) return;
    this.visualVariant = variant;
    this.applyLayerState();
  }

  setCameraPreset(preset: CosmologicalSurveyLabCameraPreset) {
    if (this.cameraPreset === preset) return;
    this.cameraPreset = preset;
    this.resetCamera();
  }

  setModelVisible(visible: boolean) {
    this.modelVisible = visible;
    this.applyLayerState();
  }

  setObservedVisible(visible: boolean) {
    this.observedVisible = visible;
    this.applyLayerState();
  }

  setShellsVisible(visible: boolean) {
    this.shellsVisible = visible;
    this.applyLayerState();
  }

  setFootprintVisible(visible: boolean) {
    this.footprintVisible = visible;
    this.applyLayerState();
  }

  setPointScale(scale: number) {
    this.pointScale = Math.max(0.5, Math.min(4, scale));
    for (const root of [
      this.morphologyRoot,
      this.hybridRoot,
      this.chromaticHybridRoot,
      this.radialGradientRoot,
    ]) {
      root.traverse((object) => {
        if (!(object instanceof Points)) return;
        const baseSize = Number(object.userData.basePointSize ?? object.material.size);
        object.userData.basePointSize = baseSize;
        object.material.size = baseSize * this.pointScale;
      });
    }
    this.applyLayerState();
  }

  setViewportRightInset(pixels: number) {
    this.viewportRightInset = Math.max(0, pixels);
    this.resize();
  }

  getManifest() {
    return this.layer.getManifest();
  }

  getWebManifest() {
    return this.layer.getWebManifest();
  }

  getLoadState() {
    return this.layer.getLoadState();
  }

  getMorphologySampleCount() {
    return this.morphologySampleCount;
  }

  getHybridSampleCount() {
    return this.hybridSampleCount;
  }

  getHybridFootprintExclusionCount() {
    return this.hybridFootprintExclusionCount;
  }

  resetCamera() {
    this.camera.up.set(0, 1, 0);
    if (this.mode === "scientific" || this.cameraPreset === "overview") {
      this.camera.position.set(18, 10, 24);
    } else {
      this.camera.position.set(3.5, 1.5, 6.5);
    }
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.layer.dispose();
    for (const root of [
      this.morphologyRoot,
      this.hybridRoot,
      this.chromaticHybridRoot,
      this.radialGradientRoot,
    ]) {
      root.traverse((object) => {
        if (!(object instanceof Points)) return;
        object.geometry.dispose();
        object.material.dispose();
      });
      root.clear();
    }
    this.hybridTracerPoints.clear();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private applyLayerState() {
    const morphologyVisible =
      this.mode === "visual" && this.modelVisible && this.visualVariant === "morphology";
    const hybridVisible =
      this.mode === "visual" && this.modelVisible && this.visualVariant === "hybrid";
    const chromaticHybridVisible =
      this.mode === "visual" && this.modelVisible && this.visualVariant === "hybrid-color";
    const radialGradientVisible =
      this.mode === "visual" && this.modelVisible && this.visualVariant === "hybrid-gradient";
    this.morphologyRoot.visible = morphologyVisible;
    this.hybridRoot.visible = hybridVisible;
    this.chromaticHybridRoot.visible = chromaticHybridVisible;
    this.radialGradientRoot.visible = radialGradientVisible;
    this.layer.update({
      weight: 1,
      originOffset: this.origin,
      pointScale: this.pointScale,
      displayScale: LAB_DISPLAY_SCALE,
      mode: this.mode,
      modelVisible:
        this.modelVisible &&
        this.visualVariant !== "morphology" &&
        this.visualVariant !== "hybrid" &&
        this.visualVariant !== "hybrid-color" &&
        this.visualVariant !== "hybrid-gradient",
      observedVisible: this.observedVisible,
      shellsVisible: this.shellsVisible,
      footprintVisible: this.footprintVisible,
      webVisualVariant:
        this.visualVariant === "morphology" ||
        this.visualVariant === "hybrid" ||
        this.visualVariant === "hybrid-color" ||
        this.visualVariant === "hybrid-gradient"
          ? "volume"
          : this.visualVariant,
    });
    for (const [tracer, visible] of Object.entries(this.tracerVisibility)) {
      this.layer.setTracerVisible(tracer as DesiEdrTracerKind, visible);
    }
  }

  private buildMorphologyPrototype() {
    const prototype = this.morphologyPrototype;
    const components = [
      {
        name: "walls",
        positions: prototype.wallPositions,
        nearColor: new Color("#77510a"),
        farColor: new Color("#3f2b05"),
        size: 0.075,
        opacity: 0.13,
      },
      {
        name: "filaments",
        positions: prototype.filamentPositions,
        nearColor: new Color("#e0a32a"),
        farColor: new Color("#8b5c08"),
        size: 0.13,
        opacity: 0.65,
      },
      {
        name: "nodes",
        positions: prototype.nodePositions,
        nearColor: new Color("#ffe08a"),
        farColor: new Color("#c98b16"),
        size: 0.21,
        opacity: 0.92,
      },
    ] as const;

    this.morphologySampleCount = 0;
    for (const component of components) {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(component.positions, 3));
      geometry.setAttribute(
        "color",
        new Float32BufferAttribute(
          buildMorphologyColors(component.positions, component.nearColor, component.farColor),
          3,
        ),
      );
      const material = new PointsMaterial({
        size: component.size,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: component.opacity,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      });
      const points = new Points(geometry, material);
      points.name = `cosmic-web-morphology-${component.name}`;
      points.userData.basePointSize = component.size;
      points.frustumCulled = false;
      this.morphologyRoot.add(points);
      this.morphologySampleCount += component.positions.length / 3;
    }
    this.morphologyRoot.scale.setScalar(LAB_RADIUS);
  }

  private buildHybridTracerPrototype() {
    const pack = this.layer.getObservedPack();
    const manifest = this.layer.getManifest();
    if (!pack || !manifest) return;
    const prototype = buildCosmicWebSyntheticTracerPrototype(
      this.morphologyPrototype,
      pack,
      manifest.rosettes,
      0.3,
      SOURCE_RADIUS_GLYR,
    );
    const radialMix = buildDesiRadialTracerMix(pack, SOURCE_RADIUS_GLYR);
    const styles: Readonly<
      Record<
        DesiEdrTracerKind,
        { modelColor: string; observedColor: string; size: number; opacity: number }
      >
    > = {
      QSO: {
        modelColor: "#ffe5a3",
        observedColor: "#d9f6ff",
        size: 0.21,
        opacity: 0.9,
      },
      ELG: {
        modelColor: "#d79b2e",
        observedColor: "#6ed8ff",
        size: 0.17,
        opacity: 0.78,
      },
      LRG: {
        modelColor: "#f0a43a",
        observedColor: "#ff9b73",
        size: 0.19,
        opacity: 0.84,
      },
      BGS: {
        modelColor: "#f5d66f",
        observedColor: "#f5d66f",
        size: 0.16,
        opacity: 0.74,
      },
    };
    const chromaticColors: Readonly<Record<DesiEdrTracerKind, string>> = {
      QSO: "#b9deea",
      ELG: "#48a9c3",
      LRG: "#cf765f",
      BGS: "#d5ad4f",
    };
    const radialGradientColors: Readonly<Record<DesiEdrTracerKind, string>> = {
      QSO: styles.QSO.observedColor,
      ELG: styles.ELG.observedColor,
      LRG: styles.LRG.observedColor,
      BGS: styles.BGS.observedColor,
    };
    const morphologyStyles: Readonly<
      Record<CosmicWebMorphologyRole, { size: number; opacity: number }>
    > = {
      wall: { size: 0.085, opacity: 0.14 },
      filament: { size: 0.15, opacity: 0.5 },
      node: { size: 0.23, opacity: 0.86 },
    };
    this.hybridSampleCount = prototype.sampleCount;
    this.hybridFootprintExclusionCount = prototype.excludedByFootprint;
    for (const tracer of ["QSO", "ELG", "LRG", "BGS"] as const) {
      const tracerPoints: Points<BufferGeometry, PointsMaterial>[] = [];
      for (const source of [
        {
          name: "synthetic",
          positions: prototype.positions[tracer],
          color: styles[tracer].modelColor,
          size: styles[tracer].size,
          opacity: styles[tracer].opacity,
        },
        {
          name: "observed-replacement",
          positions: prototype.observedReplacementPositions[tracer],
          color: styles[tracer].observedColor,
          size: styles[tracer].size * 1.3,
          opacity: Math.min(1, styles[tracer].opacity * 1.35),
        },
      ]) {
        const points = createTracerPoints(
          `cosmic-web-${source.name}-${tracer.toLowerCase()}`,
          source.positions,
          source.color,
          source.size,
          source.opacity,
          this.tracerVisibility[tracer],
        );
        tracerPoints.push(points);
        this.hybridRoot.add(points);
      }

      for (const role of ["wall", "filament", "node"] as const) {
        const roleStyle = morphologyStyles[role];
        const points = createTracerPoints(
          `cosmic-web-chromatic-${role}-${tracer.toLowerCase()}`,
          prototype.positionsByRole[role][tracer],
          chromaticColors[tracer],
          roleStyle.size,
          roleStyle.opacity,
          this.tracerVisibility[tracer],
        );
        tracerPoints.push(points);
        this.chromaticHybridRoot.add(points);
      }
      const exactPoints = createTracerPoints(
        `cosmic-web-chromatic-observed-replacement-${tracer.toLowerCase()}`,
        prototype.observedReplacementPositions[tracer],
        styles[tracer].observedColor,
        0.24,
        0.96,
        this.tracerVisibility[tracer],
      );
      tracerPoints.push(exactPoints);
      this.chromaticHybridRoot.add(exactPoints);
      const gradientExactPoints = createTracerPoints(
        `cosmic-web-gradient-observed-replacement-${tracer.toLowerCase()}`,
        prototype.observedReplacementPositions[tracer],
        styles[tracer].observedColor,
        0.24,
        0.96,
        this.tracerVisibility[tracer],
      );
      tracerPoints.push(gradientExactPoints);
      this.radialGradientRoot.add(gradientExactPoints);
      this.hybridTracerPoints.set(tracer, tracerPoints);
    }
    for (const role of ["wall", "filament", "node"] as const) {
      const roleStyle = morphologyStyles[role];
      const positions = combineTracerPositions(prototype.positionsByRole[role]);
      const points = createRadialGradientPoints(
        `cosmic-web-gradient-${role}`,
        positions,
        buildRadialGradientColors(positions, radialMix, radialGradientColors),
        roleStyle.size,
        roleStyle.opacity,
      );
      this.radialGradientRoot.add(points);
    }
    this.hybridRoot.scale.setScalar(LAB_RADIUS);
    this.chromaticHybridRoot.scale.setScalar(LAB_RADIUS);
    this.radialGradientRoot.scale.setScalar(LAB_RADIUS);
  }

  private resize() {
    const width = Math.max(1, this.container.clientWidth - this.viewportRightInset);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = `${width}px`;
    this.renderer.domElement.style.height = `${height}px`;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private readonly animate = () => {
    if (this.disposed) return;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };
}

function createTracerPoints(
  name: string,
  positions: Float32Array,
  color: string,
  size: number,
  opacity: number,
  visible: boolean,
) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  const material = new PointsMaterial({
    color,
    size,
    sizeAttenuation: true,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  const points = new Points(geometry, material);
  points.name = name;
  points.userData.basePointSize = size;
  points.visible = visible;
  points.frustumCulled = false;
  return points;
}

function createRadialGradientPoints(
  name: string,
  positions: Float32Array,
  colors: Float32Array,
  size: number,
  opacity: number,
) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  const material = new PointsMaterial({
    size,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  const points = new Points(geometry, material);
  points.name = name;
  points.userData.basePointSize = size;
  points.frustumCulled = false;
  return points;
}

function combineTracerPositions(positions: Record<DesiEdrTracerKind, Float32Array>) {
  const combined = new Float32Array(
    Object.values(positions).reduce((total, values) => total + values.length, 0),
  );
  let offset = 0;
  for (const tracer of ["QSO", "ELG", "LRG", "BGS"] as const) {
    combined.set(positions[tracer], offset);
    offset += positions[tracer].length;
  }
  return combined;
}

function buildRadialGradientColors(
  positions: Float32Array,
  mix: DesiRadialTracerMix,
  palette: Readonly<Record<DesiEdrTracerKind, string>>,
) {
  const colors = new Float32Array(positions.length);
  const resolvedPalette = Object.fromEntries(
    Object.entries(palette).map(([tracer, color]) => [tracer, new Color(color)]),
  ) as Record<DesiEdrTracerKind, Color>;
  for (let index = 0; index < positions.length; index += 3) {
    const radius = Math.hypot(positions[index], positions[index + 1], positions[index + 2]);
    const fractions = sampleDesiRadialTracerMix(mix, radius);
    for (const tracer of ["QSO", "ELG", "LRG", "BGS"] as const) {
      colors[index] += resolvedPalette[tracer].r * fractions[tracer];
      colors[index + 1] += resolvedPalette[tracer].g * fractions[tracer];
      colors[index + 2] += resolvedPalette[tracer].b * fractions[tracer];
    }
  }
  return colors;
}

function buildMorphologyColors(positions: Float32Array, nearColor: Color, farColor: Color) {
  const colors = new Float32Array(positions.length);
  const color = new Color();
  for (let index = 0; index < positions.length; index += 3) {
    const radius = Math.hypot(positions[index], positions[index + 1], positions[index + 2]);
    const epoch = Math.min(Math.max(radius, 0), 1);
    color.copy(nearColor).lerp(farColor, epoch);
    colors[index] = color.r;
    colors[index + 1] = color.g;
    colors[index + 2] = color.b;
  }
  return colors;
}
