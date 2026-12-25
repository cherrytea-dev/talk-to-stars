import {
  AdditiveBlending,
  Box3,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Points,
  PointsMaterial,
  Vector3,
} from "three/webgpu";

import { desiEdrTracerToDisplayPosition } from "../../features/cosmology/cosmologicalSurveyCoordinates";
import { type CosmicWebMorphologyPrototype } from "../../features/cosmology/cosmicWebMorphologyPrototype";
import {
  buildCosmicWebSyntheticTracerPrototype,
  type CosmicWebMorphologyRole,
} from "../../features/cosmology/cosmicWebSyntheticTracerPrototype";
import {
  type DesiEdrBinaryPack,
  type DesiEdrTracerKind,
} from "../../features/cosmology/desiEdrBinaryPack";
import {
  buildDesiRadialTracerMix,
  sampleDesiRadialTracerMix,
} from "../../features/cosmology/desiRadialTracerMix";
import { loadCosmicWebMorphologyPrototype } from "../../features/cosmology/loadCosmicWebMorphologyPrototype";
import {
  decodeEvolvingCosmicWebPack,
  type EvolvingCosmicWebPack,
  type EvolvingWebPointRole,
} from "../../features/cosmology/evolvingCosmicWebPack";
import {
  icrsDistanceToDisplayPosition,
  PARSEC_DISPLAY_UNITS,
  PARSEC_LIGHT_YEARS,
} from "../../features/stellar/coordinates";

import {
  loadObservedDesiCells,
  loadObservedDesiSurvey,
  type DesiObservedCell,
  type CosmologicalSurveyManifest,
} from "../../features/cosmology/observedDesiSurvey";
export type { CosmologicalSurveyManifest } from "../../features/cosmology/observedDesiSurvey";

const DEFAULT_EVOLVING_WEB_URL = "/assets/cosmological-survey/evolving-web.bin";
const DEFAULT_EVOLVING_WEB_MANIFEST_URL = "/assets/cosmological-survey/evolving-web-manifest.json";
const BASE_POINT_SIZE_MPC = 1.4;
const WEB_POINT_SIZE_MPC: Readonly<Record<EvolvingWebPointRole, number>> = Object.freeze({
  diffuse: 3.2,
  filament: 4.6,
  node: 7,
  constrained: 3.8,
});
const TRACER_ORDER: readonly DesiEdrTracerKind[] = ["QSO", "ELG", "LRG", "BGS"];
const WEB_ROLE_ORDER: readonly EvolvingWebPointRole[] = [
  "diffuse",
  "filament",
  "node",
  "constrained",
];
const TRACER_COLORS: Readonly<Record<DesiEdrTracerKind, Color>> = Object.freeze({
  QSO: new Color("#d9f6ff"),
  ELG: new Color("#6ed8ff"),
  LRG: new Color("#ff9b73"),
  BGS: new Color("#f5d66f"),
});
const MORPHOLOGY_ROLE_ORDER: readonly CosmicWebMorphologyRole[] = ["wall", "filament", "node"];
const MORPHOLOGY_TO_WEB_ROLE: Readonly<Record<CosmicWebMorphologyRole, EvolvingWebPointRole>> =
  Object.freeze({ wall: "diffuse", filament: "filament", node: "node" });
const MORPHOLOGY_STYLE: Readonly<
  Record<
    CosmicWebMorphologyRole,
    { nearColor: string; farColor: string; pointSizePixels: number; opacity: number }
  >
> = Object.freeze({
  wall: { nearColor: "#77510a", farColor: "#3f2b05", pointSizePixels: 1, opacity: 0.14 },
  filament: {
    nearColor: "#e0a32a",
    farColor: "#8b5c08",
    pointSizePixels: 1.7,
    opacity: 0.5,
  },
  node: { nearColor: "#ffe08a", farColor: "#c98b16", pointSizePixels: 2.6, opacity: 0.86 },
});

export interface CosmologicalSurveyAsset {
  pack: DesiEdrBinaryPack;
  observedCells?: readonly DesiObservedCell[];
  manifest: CosmologicalSurveyManifest;
  webPack?: EvolvingCosmicWebPack;
  webManifest?: EvolvingWebManifest;
}

export interface EvolvingWebManifest {
  snapshotId: string;
  provenance: "hybrid-model";
  scientificStatus: string;
  algorithm: {
    explicitGraphEdges: boolean;
  };
  boundaryBridge: {
    source: string;
    fullStrengthThroughMpc: number;
    fadesOutAtMpc: number;
    admittedSamples: number;
  };
  summary: {
    points: number;
    edges: number;
    nodes: number;
    roleCounts: Record<EvolvingWebPointRole, number>;
  };
}

export type CosmologicalSurveyDisplayMode = "visual" | "scientific";
export type EvolvingWebVisualVariant = "volume" | "ridges" | "slice";

export interface CosmologicalSurveyLayerUpdate {
  weight: number;
  originOffset: Vector3;
  surveyView?: { position: Vector3; verticalFovDegrees: number; heightPixels: number };
  pointScale?: number;
  displayScale?: number;
  mode?: CosmologicalSurveyDisplayMode;
  modelVisible?: boolean;
  observedVisible?: boolean;
  shellsVisible?: boolean;
  footprintVisible?: boolean;
  webVisualVariant?: EvolvingWebVisualVariant;
  productionMorphologyVisible?: boolean;
  desiColors?: boolean;
}

export interface ProductionMorphologyRoleBuffers {
  positions: Float32Array;
  warmColors: Float32Array;
  desiColors: Float32Array;
}

export interface ProductionMorphologyBuffers {
  roles: Record<CosmicWebMorphologyRole, ProductionMorphologyRoleBuffers>;
  observedReplacements: Record<DesiEdrTracerKind, Float32Array>;
  sampleCount: number;
}

export type CosmologicalSurveyLoadState =
  | { status: "idle" }
  | { status: "loading" }
  | {
      status: "ready";
      sourceRecordCount: number;
      displayTracerCount: number;
      rosetteCount: number;
      modelPointCount: number;
    }
  | { status: "failed"; message: string };

type AssetLoader = () => Promise<CosmologicalSurveyAsset>;

export class CosmologicalSurveyLayer {
  readonly root = new Group();

  private readonly modelRoot = new Group();
  private readonly modelPoints = new Map<
    EvolvingWebPointRole,
    Points<BufferGeometry, PointsMaterial>
  >();
  private modelEdges?: LineSegments<BufferGeometry, LineBasicMaterial>;
  private productionMorphologyBuffers?: ProductionMorphologyBuffers;
  private readonly tracerPoints = new Map<
    DesiEdrTracerKind,
    Points<BufferGeometry, PointsMaterial>
  >();
  private readonly cellPoints = new Map<
    DesiEdrTracerKind,
    Points<BufferGeometry, PointsMaterial>
  >();
  private readonly beamBounds = new Map<number, Box3>();
  private cellWeight = 0;
  private readonly shellRoot = new Group();
  private readonly footprintRoot = new Group();
  private loadState: CosmologicalSurveyLoadState = { status: "idle" };
  private loadPromise?: Promise<void>;
  private disposed = false;
  private manifest?: CosmologicalSurveyManifest;
  private observedPack?: DesiEdrBinaryPack;
  private webManifest?: EvolvingWebManifest;
  private webPack?: EvolvingCosmicWebPack;
  private webVisualVariant: EvolvingWebVisualVariant = "volume";
  private productionMorphologyEnabled = false;
  private productionMorphologyPrototypePromise?: Promise<CosmicWebMorphologyPrototype>;
  private productionMorphologyVisible = false;
  private desiColors = true;
  private observedVisible = true;
  private readonly tracerVisibility: Record<DesiEdrTracerKind, boolean> = {
    QSO: true,
    ELG: true,
    LRG: true,
    BGS: true,
  };

  constructor(private readonly loadAsset: AssetLoader = loadBundledCosmologicalSurveyAsset) {
    this.root.name = "cosmological-survey-l10";
    this.root.visible = false;
    this.modelRoot.name = "hybrid-evolving-cosmic-field";
    this.shellRoot.name = "desi-lookback-shells";
    this.footprintRoot.name = "desi-rosette-footprint";
    this.root.add(this.modelRoot, this.shellRoot, this.footprintRoot);
  }

  enableProductionMorphology() {
    if (this.productionMorphologyEnabled) return;
    this.productionMorphologyEnabled = true;
    this.productionMorphologyPrototypePromise = loadCosmicWebMorphologyPrototype();
    if (this.observedPack && this.webPack) {
      void this.buildProductionMorphology(this.observedPack, this.webPack);
    }
  }

  preload() {
    if (this.loadPromise) return this.loadPromise;
    if (this.disposed) return Promise.resolve();
    this.loadState = { status: "loading" };
    this.loadPromise = this.loadAsset()
      .then(async (asset) => this.setAsset(asset))
      .catch((error: unknown) => {
        if (this.disposed) return;
        this.loadState = {
          status: "failed",
          message: error instanceof Error ? error.message : "Unable to load the bundled DESI pack",
        };
      });
    return this.loadPromise;
  }

  update({
    weight,
    originOffset,
    surveyView,
    pointScale = 1,
    displayScale = 1,
    mode = "visual",
    modelVisible = true,
    observedVisible = true,
    shellsVisible = mode === "scientific",
    footprintVisible = false,
    webVisualVariant = "volume",
    productionMorphologyVisible = false,
    desiColors = true,
  }: CosmologicalSurveyLayerUpdate) {
    this.setWebVisualVariant(webVisualVariant);
    const normalizedWeight = clamp(weight, 0, 1);
    if (normalizedWeight > 0.003 && this.loadState.status === "idle") void this.preload();
    const visible = this.loadState.status === "ready" && normalizedWeight > 0.003;
    this.root.visible = visible;
    if (!visible) return;

    this.root.position.copy(originOffset).multiplyScalar(-1);
    this.root.scale.setScalar(displayScale);
    this.observedVisible = observedVisible;
    const productionVisualVisible =
      modelVisible && productionMorphologyVisible && mode === "visual";
    this.setProductionMorphologyVisible(productionVisualVisible);
    this.setDesiColors(desiColors);
    this.modelRoot.visible = modelVisible;
    for (const [role, points] of this.modelPoints) {
      const transitionBridgeWeight =
        role === "constrained" ? getL9ToL10BridgeWeight(normalizedWeight) : 1;
      points.visible = transitionBridgeWeight > 0.001;
      const morphologyRole = productionVisualVisible ? getMorphologyRole(role) : undefined;
      points.material.opacity =
        (morphologyRole
          ? MORPHOLOGY_STYLE[morphologyRole].opacity
          : getWebPointOpacity(role, mode, this.webVisualVariant)) *
        normalizedWeight *
        transitionBridgeWeight;
      const sizeAttenuation = !morphologyRole;
      if (points.material.sizeAttenuation !== sizeAttenuation) {
        points.material.sizeAttenuation = sizeAttenuation;
        points.material.needsUpdate = true;
      }
      points.material.size = morphologyRole
        ? getProductionMorphologyPointSize(morphologyRole, pointScale)
        : getEvolvingWebPointSize(role, pointScale, displayScale);
    }
    if (this.modelEdges) {
      this.modelEdges.visible = !productionVisualVisible;
      this.modelEdges.material.opacity = (mode === "visual" ? 0.055 : 0.02) * normalizedWeight;
    }
    this.cellWeight =
      observedVisible && surveyView && this.cellPoints.size
        ? this.getObservedCellWeight(surveyView)
        : 0;
    for (const [tracer, points] of this.tracerPoints) {
      this.setTracerVisible(tracer, this.tracerVisibility[tracer]);
      const opacity = (mode === "visual" ? 0.2 : 0.84) * normalizedWeight;
      const cells = this.cellPoints.get(tracer);
      if (cells) {
        cells.material.opacity = opacity * this.cellWeight;
        cells.material.size = 3 * pointScale;
      }
      points.material.opacity = opacity * (1 - this.cellWeight);
      points.material.size = getCosmologicalSurveyPointSize(pointScale, displayScale);
    }
    this.shellRoot.visible = observedVisible && shellsVisible;
    this.footprintRoot.visible = footprintVisible;
    setLineOpacity(this.shellRoot, (mode === "visual" ? 0.08 : 0.3) * normalizedWeight);
    setLineOpacity(this.footprintRoot, (mode === "visual" ? 0.06 : 0.2) * normalizedWeight);
  }

  private getObservedCellWeight(view: NonNullable<CosmologicalSurveyLayerUpdate["surveyView"]>) {
    // The local extent of each survey beam protects close encounters anywhere
    // in the cone, including targets billions of light years from the observer.
    let nearest = Infinity;
    for (const bounds of this.beamBounds.values())
      nearest = Math.min(nearest, bounds.distanceToPoint(view.position));
    const unitsPerPixel =
      (2 * nearest * Math.tan((view.verticalFovDegrees * Math.PI) / 360)) /
      Math.max(1, view.heightPixels);
    const markerSize = getCosmologicalSurveyPointSize(1, 1);
    // Blend as individual markers shrink from two pixels to one.
    return clamp((2 * unitsPerPixel) / markerSize - 1, 0, 1);
  }

  setTracerVisible(tracer: DesiEdrTracerKind, visible: boolean) {
    this.tracerVisibility[tracer] = visible;
    const points = this.tracerPoints.get(tracer);
    if (points) points.visible = this.observedVisible && visible && this.cellWeight < 1;
    const cells = this.cellPoints.get(tracer);
    if (cells) cells.visible = this.observedVisible && visible && this.cellWeight > 0;
  }

  setWebVisualVariant(variant: EvolvingWebVisualVariant) {
    if (this.webVisualVariant === variant) return;
    this.webVisualVariant = variant;
    this.rebuildEvolvingWebGeometry();
  }

  getLoadState(): CosmologicalSurveyLoadState {
    return { ...this.loadState };
  }

  getManifest() {
    return this.manifest;
  }

  getObservedPack() {
    return this.observedPack;
  }

  getWebManifest() {
    return this.webManifest;
  }

  getObservedDetail() {
    if (!this.root.visible || !this.observedVisible) return null;
    if (this.cellWeight === 0) return "individual" as const;
    return this.cellWeight === 1 ? "aggregate" as const : "transition" as const;
  }

  getVisibleModelSampleCount() {
    if (!this.root.visible || !this.modelRoot.visible) return 0;
    return [...this.modelPoints.values()].reduce(
      (total, points) => total + (points.visible ? points.geometry.attributes.position.count : 0),
      0,
    );
  }

  getVisibleSampleCount() {
    if (!this.root.visible) return 0;
    const observed = [...this.tracerPoints.values(), ...this.cellPoints.values()].reduce(
      (total, points) => total + (points.visible ? points.geometry.attributes.position.count : 0),
      0,
    );
    return observed + this.getVisibleModelSampleCount();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.root.removeFromParent();
    this.root.traverse((object) => {
      if (
        object instanceof Points ||
        object instanceof LineLoop ||
        object instanceof LineSegments
      ) {
        object.geometry.dispose();
        object.material.dispose();
      }
    });
    this.tracerPoints.clear();
    this.cellPoints.clear();
    this.beamBounds.clear();
    this.modelPoints.clear();
    this.productionMorphologyBuffers = undefined;
    this.productionMorphologyPrototypePromise = undefined;
    this.root.clear();
    this.root.visible = false;
  }

  private async setAsset(asset: CosmologicalSurveyAsset) {
    if (this.disposed) return;
    this.clearRuntimeGeometry();
    const buffers = buildCosmologicalSurveyTracerBuffers(asset.pack, this.beamBounds);
    if (asset.webPack) {
      this.buildEvolvingWeb(asset.webPack);
      if (this.productionMorphologyEnabled) {
        await this.buildProductionMorphology(asset.pack, asset.webPack);
        if (this.disposed) return;
      }
    }
    for (const tracer of TRACER_ORDER) {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(buffers[tracer], 3));
      const material = new PointsMaterial({
        color: TRACER_COLORS[tracer],
        size: getCosmologicalSurveyPointSize(1, 1),
        sizeAttenuation: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      });
      const points = new Points(geometry, material);
      points.name = `desi-${tracer.toLowerCase()}-tracers`;
      points.frustumCulled = false;
      points.renderOrder = 3;
      this.tracerPoints.set(tracer, points);
      this.root.add(points);
    }
    if (asset.observedCells?.length) {
      const maxCount = asset.observedCells.reduce((max, cell) => Math.max(max, cell[3]), 1);
      const position = new Vector3();
      for (const tracer of TRACER_ORDER) {
        const cells = asset.observedCells.filter((cell) => cell[0] === tracer);
        if (!cells.length) continue;
        const positions = new Float32Array(cells.length * 3);
        const colors = new Float32Array(positions.length);
        cells.forEach(([, , , count, ra, dec, distanceGlyr], index) => {
          icrsDistanceToDisplayPosition(
            ra,
            dec,
            (distanceGlyr * 1e9) / PARSEC_LIGHT_YEARS,
            position,
          ).toArray(positions, index * 3);
          const intensity = 0.15 + (0.85 * Math.log1p(count)) / Math.log1p(maxCount);
          colors.fill(intensity, index * 3, index * 3 + 3);
        });
        const geometry = new BufferGeometry();
        geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
        geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
        const material = this.tracerPoints.get(tracer)!.material.clone();
        material.sizeAttenuation = false;
        material.vertexColors = true;
        const points = new Points(geometry, material);
        points.visible = false;
        points.name = `desi-${tracer.toLowerCase()}-observed-cells`;
        points.renderOrder = 3;
        this.root.add(points);
        this.cellPoints.set(tracer, points);
      }
    }
    buildSurveyGuides(this.shellRoot, this.footprintRoot, asset.pack, asset.manifest);
    this.manifest = asset.manifest;
    this.observedPack = asset.pack;
    this.webManifest = asset.webManifest;
    this.loadState = {
      status: "ready",
      sourceRecordCount: asset.pack.header.sourceRecordCount,
      displayTracerCount: asset.pack.header.tracerCount,
      rosetteCount: asset.manifest.rosettes.length,
      modelPointCount:
        this.productionMorphologyBuffers?.sampleCount ?? asset.webPack?.header.pointCount ?? 0,
    };
  }

  private buildEvolvingWeb(pack: EvolvingCosmicWebPack) {
    this.webPack = pack;
    const buffers = buildEvolvingWebBuffers(pack, this.webVisualVariant);
    for (const role of WEB_ROLE_ORDER) {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(buffers[role].positions, 3));
      geometry.setAttribute("color", new Float32BufferAttribute(buffers[role].colors, 3));
      const material = new PointsMaterial({
        size: getEvolvingWebPointSize(role, 1, 1),
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      });
      const points = new Points(geometry, material);
      points.name = `evolving-web-${role}`;
      points.frustumCulled = false;
      points.renderOrder = role === "node" ? 2 : 1;
      this.modelPoints.set(role, points);
      this.modelRoot.add(points);
    }

    if (pack.edges.length > 0) {
      const edgeGeometry = new BufferGeometry();
      const edgePositions = Float32Array.from(
        pack.edges,
        (coordinate) => coordinate * pack.header.radiusParsecs * PARSEC_DISPLAY_UNITS,
      );
      edgeGeometry.setAttribute("position", new Float32BufferAttribute(edgePositions, 3));
      const edgeMaterial = new LineBasicMaterial({
        color: "#b79535",
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      });
      this.modelEdges = new LineSegments(edgeGeometry, edgeMaterial);
      this.modelEdges.name = "evolving-web-diagnostic-ridges";
      this.modelEdges.frustumCulled = false;
      this.modelEdges.renderOrder = 0;
      this.modelRoot.add(this.modelEdges);
    }
  }

  private async buildProductionMorphology(pack: DesiEdrBinaryPack, webPack: EvolvingCosmicWebPack) {
    if (this.productionMorphologyBuffers) return;
    const morphology = await (this.productionMorphologyPrototypePromise ??
      loadCosmicWebMorphologyPrototype());
    if (this.disposed || this.productionMorphologyBuffers) return;
    this.productionMorphologyBuffers = buildProductionMorphologyBuffers(
      morphology,
      pack,
      [],
      webPack.header.radiusParsecs,
    );
    for (const role of MORPHOLOGY_ROLE_ORDER) {
      const points = this.modelPoints.get(MORPHOLOGY_TO_WEB_ROLE[role]);
      if (!points) continue;
      const buffers = this.productionMorphologyBuffers.roles[role];
      replacePointsGeometry(
        points,
        buffers.positions,
        this.desiColors ? buffers.desiColors : buffers.warmColors,
      );
    }
    if (this.loadState.status === "ready") {
      this.loadState = {
        ...this.loadState,
        modelPointCount: this.productionMorphologyBuffers.sampleCount,
      };
    }
  }

  private setDesiColors(enabled: boolean) {
    if (this.desiColors === enabled) return;
    this.desiColors = enabled;
    if (!this.productionMorphologyVisible || !this.productionMorphologyBuffers) return;
    for (const role of MORPHOLOGY_ROLE_ORDER) {
      this.modelPoints
        .get(MORPHOLOGY_TO_WEB_ROLE[role])
        ?.geometry.setAttribute(
          "color",
          new Float32BufferAttribute(
            enabled
              ? this.productionMorphologyBuffers.roles[role].desiColors
              : this.productionMorphologyBuffers.roles[role].warmColors,
            3,
          ),
        );
    }
  }

  private setProductionMorphologyVisible(visible: boolean) {
    this.productionMorphologyVisible = visible;
  }

  private rebuildEvolvingWebGeometry() {
    if (!this.webPack || this.modelPoints.size === 0) return;
    const buffers = buildEvolvingWebBuffers(this.webPack, this.webVisualVariant);
    for (const role of WEB_ROLE_ORDER) {
      const points = this.modelPoints.get(role);
      if (!points) continue;
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(buffers[role].positions, 3));
      geometry.setAttribute("color", new Float32BufferAttribute(buffers[role].colors, 3));
      points.geometry.dispose();
      points.geometry = geometry;
    }
  }

  private clearRuntimeGeometry() {
    for (const points of this.modelPoints.values()) {
      points.removeFromParent();
      points.geometry.dispose();
      points.material.dispose();
    }
    this.modelPoints.clear();
    this.productionMorphologyBuffers = undefined;
    this.productionMorphologyVisible = false;
    if (this.modelEdges) {
      this.modelEdges.removeFromParent();
      this.modelEdges.geometry.dispose();
      this.modelEdges.material.dispose();
      this.modelEdges = undefined;
    }
    for (const points of [...this.tracerPoints.values(), ...this.cellPoints.values()]) {
      points.removeFromParent();
      points.geometry.dispose();
      points.material.dispose();
    }
    this.tracerPoints.clear();
    this.cellPoints.clear();
    this.beamBounds.clear();
    for (const root of [this.shellRoot, this.footprintRoot]) {
      for (const child of [...root.children]) {
        child.removeFromParent();
        if (child instanceof LineLoop || child instanceof LineSegments) {
          child.geometry.dispose();
          child.material.dispose();
        }
      }
    }
  }
}

function getMorphologyRole(role: EvolvingWebPointRole): CosmicWebMorphologyRole | undefined {
  if (role === "diffuse") return "wall";
  if (role === "filament" || role === "node") return role;
  return undefined;
}

function replacePointsGeometry(
  points: Points<BufferGeometry, PointsMaterial>,
  positions: Float32Array,
  colors: Float32Array,
) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  points.geometry.dispose();
  points.geometry = geometry;
}

export function buildCosmologicalSurveyTracerBuffers(
  pack: Pick<DesiEdrBinaryPack, "tracers">,
  beamBounds?: Map<number, Box3>,
) {
  const positions: Record<DesiEdrTracerKind, number[]> = { QSO: [], ELG: [], LRG: [], BGS: [] };
  const position = new Vector3();
  for (const tracer of pack.tracers) {
    desiEdrTracerToDisplayPosition(tracer, position).toArray(
      positions[tracer.tracer],
      positions[tracer.tracer].length,
    );
    if (beamBounds) {
      let bounds = beamBounds.get(tracer.rosette);
      if (!bounds) {
        bounds = new Box3();
        beamBounds.set(tracer.rosette, bounds);
      }
      bounds.expandByPoint(position);
    }
  }
  return {
    QSO: new Float32Array(positions.QSO),
    ELG: new Float32Array(positions.ELG),
    LRG: new Float32Array(positions.LRG),
    BGS: new Float32Array(positions.BGS),
  };
}

export function buildProductionMorphologyBuffers(
  morphology: CosmicWebMorphologyPrototype,
  pack: Pick<DesiEdrBinaryPack, "tracers">,
  footprint: CosmologicalSurveyManifest["rosettes"],
  radiusParsecs: number,
): ProductionMorphologyBuffers {
  const normalizationRadiusGlyr = (radiusParsecs * PARSEC_LIGHT_YEARS) / 1_000_000_000;
  const prototype = buildCosmicWebSyntheticTracerPrototype(
    morphology,
    pack,
    footprint,
    0.3,
    normalizationRadiusGlyr,
  );
  const radialMix = buildDesiRadialTracerMix(pack, normalizationRadiusGlyr);
  const radiusDisplayUnits = radiusParsecs * PARSEC_DISPLAY_UNITS;
  const roles = Object.fromEntries(
    MORPHOLOGY_ROLE_ORDER.map((role) => {
      const normalizedPositions = combineTracerPositions(prototype.positionsByRole[role]);
      const style = MORPHOLOGY_STYLE[role];
      return [
        role,
        {
          positions: scalePositions(normalizedPositions, radiusDisplayUnits),
          warmColors: buildWarmMorphologyColors(
            normalizedPositions,
            new Color(style.nearColor),
            new Color(style.farColor),
          ),
          desiColors: buildRadialDesiColors(normalizedPositions, radialMix),
        },
      ];
    }),
  ) as Record<CosmicWebMorphologyRole, ProductionMorphologyRoleBuffers>;
  const observedReplacements = Object.fromEntries(
    TRACER_ORDER.map((tracer) => [
      tracer,
      scalePositions(prototype.observedReplacementPositions[tracer], radiusDisplayUnits),
    ]),
  ) as Record<DesiEdrTracerKind, Float32Array>;
  return { roles, observedReplacements, sampleCount: prototype.sampleCount };
}

function combineTracerPositions(positions: Record<DesiEdrTracerKind, Float32Array>) {
  const combined = new Float32Array(
    TRACER_ORDER.reduce((total, tracer) => total + positions[tracer].length, 0),
  );
  let offset = 0;
  for (const tracer of TRACER_ORDER) {
    combined.set(positions[tracer], offset);
    offset += positions[tracer].length;
  }
  return combined;
}

function scalePositions(positions: Float32Array, scale: number) {
  return Float32Array.from(positions, (coordinate) => coordinate * scale);
}

function buildWarmMorphologyColors(positions: Float32Array, nearColor: Color, farColor: Color) {
  const colors = new Float32Array(positions.length);
  const color = new Color();
  for (let index = 0; index < positions.length; index += 3) {
    const radius = Math.hypot(positions[index], positions[index + 1], positions[index + 2]);
    color.copy(nearColor).lerp(farColor, clamp(radius, 0, 1));
    colors[index] = color.r;
    colors[index + 1] = color.g;
    colors[index + 2] = color.b;
  }
  return colors;
}

function buildRadialDesiColors(
  positions: Float32Array,
  mix: ReturnType<typeof buildDesiRadialTracerMix>,
) {
  const colors = new Float32Array(positions.length);
  for (let index = 0; index < positions.length; index += 3) {
    const radius = Math.hypot(positions[index], positions[index + 1], positions[index + 2]);
    const fractions = sampleDesiRadialTracerMix(mix, radius);
    for (const tracer of TRACER_ORDER) {
      colors[index] += TRACER_COLORS[tracer].r * fractions[tracer];
      colors[index + 1] += TRACER_COLORS[tracer].g * fractions[tracer];
      colors[index + 2] += TRACER_COLORS[tracer].b * fractions[tracer];
    }
  }
  return colors;
}

export function buildEvolvingWebBuffers(
  pack: Pick<EvolvingCosmicWebPack, "points" | "header">,
  variant: EvolvingWebVisualVariant = "volume",
) {
  const positions: Record<EvolvingWebPointRole, number[]> = {
    diffuse: [],
    filament: [],
    node: [],
    constrained: [],
  };
  const colors: Record<EvolvingWebPointRole, number[]> = {
    diffuse: [],
    filament: [],
    node: [],
    constrained: [],
  };
  const nearColors: Readonly<Record<EvolvingWebPointRole, Color>> = {
    diffuse: new Color("#8c6108"),
    filament: new Color("#d99c1f"),
    node: new Color("#ffd66b"),
    constrained: new Color("#b79535"),
  };
  const farColors: Readonly<Record<EvolvingWebPointRole, Color>> = {
    diffuse: new Color("#4a3300"),
    filament: new Color("#8f5f00"),
    node: new Color("#cf8b0a"),
    constrained: new Color("#80651f"),
  };
  const color = new Color();
  for (const point of pack.points) {
    if (!isPointIncludedInWebVariant(point, variant)) continue;
    positions[point.role].push(
      point.x * pack.header.radiusParsecs * PARSEC_DISPLAY_UNITS,
      point.y * pack.header.radiusParsecs * PARSEC_DISPLAY_UNITS,
      point.z * pack.header.radiusParsecs * PARSEC_DISPLAY_UNITS,
    );
    const epoch = clamp(point.redshift / 3.5, 0, 1);
    color.copy(nearColors[point.role]).lerp(farColors[point.role], epoch);
    const densityBoost =
      point.role === "constrained"
        ? 0.08 + 0.92 * clamp(point.density, 0, 1)
        : 0.7 + 0.3 * clamp(point.density, 0, 1);
    colors[point.role].push(color.r * densityBoost, color.g * densityBoost, color.b * densityBoost);
  }
  return {
    diffuse: {
      positions: new Float32Array(positions.diffuse),
      colors: new Float32Array(colors.diffuse),
    },
    filament: {
      positions: new Float32Array(positions.filament),
      colors: new Float32Array(colors.filament),
    },
    node: {
      positions: new Float32Array(positions.node),
      colors: new Float32Array(colors.node),
    },
    constrained: {
      positions: new Float32Array(positions.constrained),
      colors: new Float32Array(colors.constrained),
    },
  };
}

export function isPointIncludedInWebVariant(
  point: Pick<EvolvingCosmicWebPack["points"][number], "role" | "z">,
  variant: EvolvingWebVisualVariant,
) {
  if (variant === "ridges") return point.role === "filament" || point.role === "node";
  if (variant === "slice") return Math.abs(point.z) <= 0.055;
  return true;
}

export function getCosmologicalSurveyPointSize(pointScale: number, displayScale: number) {
  return (
    BASE_POINT_SIZE_MPC *
    1_000_000 *
    PARSEC_DISPLAY_UNITS *
    clamp(pointScale, 0.5, 4) *
    displayScale
  );
}

export function getEvolvingWebPointSize(
  role: EvolvingWebPointRole,
  pointScale: number,
  displayScale: number,
) {
  return (
    WEB_POINT_SIZE_MPC[role] *
    1_000_000 *
    PARSEC_DISPLAY_UNITS *
    clamp(pointScale, 0.5, 4) *
    displayScale
  );
}

export function getProductionMorphologyPointSize(
  role: CosmicWebMorphologyRole,
  pointScale: number,
) {
  return MORPHOLOGY_STYLE[role].pointSizePixels * clamp(pointScale, 0.5, 4);
}

export function getL9ToL10BridgeWeight(l10Weight: number) {
  return 1 - smootherstep(0.42, 0.92, clamp(l10Weight, 0, 1));
}

function getWebPointOpacity(
  role: EvolvingWebPointRole,
  mode: CosmologicalSurveyDisplayMode,
  variant: EvolvingWebVisualVariant,
) {
  if (mode === "scientific") return role === "diffuse" ? 0.025 : 0.08;
  if (variant === "ridges") return role === "node" ? 0.78 : 0.4;
  if (variant === "slice") {
    if (role === "diffuse") return 0.15;
    if (role === "filament") return 0.48;
    if (role === "node") return 0.82;
  }
  if (role === "diffuse") return 0.08;
  if (role === "filament") return 0.22;
  if (role === "constrained") return 0.55;
  return 0.45;
}

function smootherstep(edge0: number, edge1: number, value: number) {
  const normalized = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return normalized * normalized * normalized * (normalized * (normalized * 6 - 15) + 10);
}

function buildSurveyGuides(
  shellRoot: Group,
  footprintRoot: Group,
  pack: Pick<DesiEdrBinaryPack, "tracers">,
  manifest: CosmologicalSurveyManifest,
) {
  const shellRadii = manifest.shells.map((shell) => ({
    ...shell,
    radius: getPackRadiusAtRedshift(pack, shell.redshift),
  }));
  const shellMaterial = new LineBasicMaterial({
    color: "#7ba9c9",
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
  shellMaterial.userData.baseOpacity = 1;
  const footprintMaterial = new LineBasicMaterial({
    color: "#3d6b86",
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
  footprintMaterial.userData.baseOpacity = 1;

  for (const rosette of manifest.rosettes) {
    const axis = icrsDistanceToDisplayPosition(
      rosette.centreIcrsDegrees.ra,
      rosette.centreIcrsDegrees.dec,
      1,
    ).normalize();
    const basisA = new Vector3()
      .crossVectors(Math.abs(axis.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0), axis)
      .normalize();
    const basisB = new Vector3().crossVectors(axis, basisA).normalize();
    const angle = (rosette.angularRadiusDegrees * Math.PI) / 180;

    for (const shell of shellRadii) {
      const geometry = createConeCrossSectionGeometry(axis, basisA, basisB, angle, shell.radius);
      const loop = new LineLoop(geometry, shellMaterial.clone());
      loop.name = `desi-rosette-${rosette.id}-z-${shell.redshift}`;
      loop.frustumCulled = false;
      shellRoot.add(loop);
    }

    const farRadius = shellRadii.at(-1)?.radius ?? 0;
    const axialDistance = farRadius * Math.cos(angle);
    const crossSectionRadius = farRadius * Math.sin(angle);
    const vertices: number[] = [];
    for (let index = 0; index < 4; index += 1) {
      const phase = (index / 4) * Math.PI * 2;
      const farPoint = axis
        .clone()
        .multiplyScalar(axialDistance)
        .addScaledVector(basisA, Math.cos(phase) * crossSectionRadius)
        .addScaledVector(basisB, Math.sin(phase) * crossSectionRadius);
      vertices.push(0, 0, 0, farPoint.x, farPoint.y, farPoint.z);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
    const lines = new LineSegments(geometry, footprintMaterial.clone());
    lines.name = `desi-rosette-${rosette.id}-coverage`;
    lines.frustumCulled = false;
    footprintRoot.add(lines);
  }
  shellMaterial.dispose();
  footprintMaterial.dispose();
}

function createConeCrossSectionGeometry(
  axis: Vector3,
  basisA: Vector3,
  basisB: Vector3,
  angle: number,
  radius: number,
) {
  const axialDistance = radius * Math.cos(angle);
  const crossSectionRadius = radius * Math.sin(angle);
  const centre = axis.clone().multiplyScalar(axialDistance);
  const vertices: number[] = [];
  for (let index = 0; index < 48; index += 1) {
    const phase = (index / 48) * Math.PI * 2;
    const point = centre
      .clone()
      .addScaledVector(basisA, Math.cos(phase) * crossSectionRadius)
      .addScaledVector(basisB, Math.sin(phase) * crossSectionRadius);
    point.toArray(vertices, vertices.length);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  return geometry;
}

function getPackRadiusAtRedshift(pack: Pick<DesiEdrBinaryPack, "tracers">, redshift: number) {
  let nearest = pack.tracers[0];
  for (const tracer of pack.tracers) {
    if (!nearest || Math.abs(tracer.redshift - redshift) < Math.abs(nearest.redshift - redshift)) {
      nearest = tracer;
    }
  }
  if (!nearest) return 0;
  return desiEdrTracerToDisplayPosition(nearest).length();
}

function setLineOpacity(root: Group, opacity: number) {
  root.traverse((object) => {
    if (object instanceof LineLoop || object instanceof LineSegments) {
      object.material.opacity = opacity;
    }
  });
}

async function loadBundledCosmologicalSurveyAsset(): Promise<CosmologicalSurveyAsset> {
  const [observed, webResponse, webManifestResponse] = await Promise.all([
    loadObservedDesiSurvey(),
    fetch(DEFAULT_EVOLVING_WEB_URL),
    fetch(DEFAULT_EVOLVING_WEB_MANIFEST_URL),
  ]);
  if (!webResponse.ok) {
    throw new Error(`Bundled evolving-web pack returned HTTP ${webResponse.status}`);
  }
  if (!webManifestResponse.ok) {
    throw new Error(`Bundled evolving-web manifest returned HTTP ${webManifestResponse.status}`);
  }
  return {
    ...observed,
    observedCells: await loadObservedDesiCells(observed.manifest),
    webPack: decodeEvolvingCosmicWebPack(await webResponse.arrayBuffer()),
    webManifest: (await webManifestResponse.json()) as EvolvingWebManifest,
  };
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}
