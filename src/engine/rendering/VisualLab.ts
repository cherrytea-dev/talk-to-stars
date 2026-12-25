import { rocheSurface } from "../../features/compact-objects/rocheGeometry";
import { getStellarSurfaceDetail } from "../../features/stellar/stellarVisualPolicy";
import { ExoplanetSurfaceTextureCache, syncPlanetClouds, type PlanetMaterial } from "./exoplanetSurfaceAppearance";
import {
  LAB_SUN_MAP,
  type LabCoronaMode,
  type StellarSurfaceId,
} from "../../labs/stellarSurfaceCatalog";
import {
  betterSunStudyColor,
  photosphereStudyColor,
  tintedPhotosphereStudy,
} from "./stellarSurfaceStudy";
import { createLabFlameCorona } from "./stellarLabCorona";
import { createCoronaNoise, createLabCoronaVolume } from "./stellarLabCoronaVolume";
import { createQuasarLabScene, type QuasarLabView } from "./quasarLabScene";
import { COMPACT_BINARY_TRANSFER_STUDIES } from "../../features/compact-objects/compactBinarySystems";
import { createBinaryFlowStudy, type FlowView } from "./binaryFlowStudy";
import {
  AdditiveBlending,
  AmbientLight,
  BackSide,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  MeshStandardNodeMaterial,
  NormalBlending,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Quaternion,
  RingGeometry,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createBrownDwarfPreviewMaterial } from "./brownDwarfSurface";
import {
  BROWN_DWARF_LAB_ASSET,
  BROWN_DWARF_LAB_SAMPLES,
  type BrownDwarfLabSettings,
} from "../../labs/brownDwarfLabCatalog";

import {
  ATLAS_VISUAL_BEAM_PROFILE,
  createBeamMap,
  type PulsarBeamProfile,
} from "../../features/neutron-stars/pulsarBeamProfiles";
import { getNeutronStarRecord } from "../../features/neutron-stars/neutronStarCatalog";
import {
  createNeutronStarVisual,
  createPulsarBeamTexture,
  type NeutronStarVisual,
} from "./neutronStarVisual";
import type { CatalogObject } from "../../catalog/types";
import { LANIAKEA_CF4_SNAPSHOT } from "../../features/cosmology/superclusterBasinCatalog";
import { LANIAKEA_DENSITY_VISUAL } from "../../features/cosmology/superclusterDensityVisual";
import {
  getLocalVolumePilotPosition,
  LOCAL_VOLUME_PILOT_OBJECTS,
  type LocalVolumePilotObject,
} from "../../features/extragalactic/localVolumePilotCatalog";
import {
  getSavedAtlasVisualSettings,
  normalizeAtlasVisualSettings,
  type AtlasVisualSettings,
} from "../../features/atlas/atlasVisualPreferences";
import {
  createGaiaSkyQuaternion,
  getSurfaceProfile,
  SOLAR_VISUALS,
  type RingProfile,
} from "../../features/solar/solarVisualCatalog";
import {
  getSolarFigureEquatorialRadius,
  resolveSolarFigure,
} from "../../features/solar/solarFigureCatalog";
import {
  normalizeResolvedStarEffects,
  RICH_CATALOGUE_STAR_STYLE,
  SUN_SURFACE_COLORS,
  SUN_RESOLVED_STAR_APPEARANCE,
  type ResolvedStarEffectSettings,
} from "../../features/stellar/stellarVisualPolicy";
import { remapStellarSurfaceLuminance } from "../../features/stellar/stellarCatalog";
import {
  getStellarGravityDarkening,
  resolveStellarFigure,
} from "../../features/stellar/stellarFigureCatalog";
import { getSavedResolvedStarEffectDefaults } from "../../features/stellar/stellarVisualPreferences";
import { worldSizeForScreenPixels } from "../../features/stellar/stellarLod";
import type { ExoplanetObject } from "../../features/stellar/trappistSystem";
import { KOTIKA_PLANET_ID, MEOWSA_STAR_ID } from "../../features/fictional/meowsaSystem";
import {
  addCatEars,
  createKotikaSurfaceTexture,
  getMeowsaStarColor,
  MEOWSA_SURFACE_URL,
} from "../../features/fictional/meowsaVisuals";
import {
  VISUAL_LAB_LANIAKEA_VARIANTS,
  VISUAL_LAB_MOONS,
  VISUAL_LAB_MILKY_WAY_VARIANTS,
  VISUAL_LAB_SOLAR_OBJECTS,
  VISUAL_LAB_STARS,
  V404_LAB_DONOR,
  VISUAL_LAB_TRAPPIST_PLANETS,
  type VisualLabGroupId,
  type VisualLabStarSample,
} from "../../labs/visualLabCatalog";
import {
  EXOPLANET_TEXTURE_SAMPLES,
  EXOPLANET_AUTO_PREVIEW_OBJECTS,
  type ExoplanetTexturePreviewOptions,
} from "../../labs/exoplanetTextureCatalog";
import { COSMIC_BACKGROUND_SAMPLES } from "../../labs/cosmicBackgroundCatalog";
import { PLANCK_CMB_SOURCE, WORLD_SPHERE_VARIANTS } from "../../labs/worldSphereCatalog";
import { createResolvedStarVisual, type ResolvedStarVisual } from "./resolvedStarVisual";
import {
  createBlackHoleVisual,
  type BlackHoleSettings,
  type BlackHoleVisual,
} from "./blackHoleVisual";
import { BLACK_HOLE_REFERENCE_INCLINATION_DEGREES } from "./blackHolePhysics";
import { createOrbitTrailGeometry } from "./orbitTrailGeometry";
import {
  createAtmosphereVisual,
  createCloudLayerVisual,
  createNightSurfaceVisual,
  type CloudLayerVisual,
} from "./planetaryEffects";
import {
  createArtisticMilkyWayComparison,
  createCurrentMilkyWayComparison,
  createGaiaDr3HybridMilkyWayComparison,
  createGaiaSky39MilkyWayComparisonSet,
  createGaiaSkyHazeMilkyWayComparison,
  createGaiaSkyMilkyWayComparison,
  createGaiaSkyParticleMilkyWayComparison,
} from "./milkyWayComparison";

interface VisualLabItem {
  id: string;
  root: Group;
  spinTarget?: Object3D;
  cloudLayer?: CloudLayerVisual;
  ownedTextures?: Texture[];
  stellarVisual?: ResolvedStarVisual;
  comparisonSurface?: {
    original: ResolvedStarVisual["photosphere"]["material"]["colorNode"];
    candidate: ReturnType<typeof tintedPhotosphereStudy>;
  };
  localVolumeVisual?: LocalVolumeVisual;
}

interface LocalVolumeVisual {
  definition: LocalVolumePilotObject;
  detail: Group;
  fieldSizeMpc: number;
  marker: Object3D;
  overviewLabel: Sprite;
  north: Vector3;
  focusDirection: Vector3;
  ownedTextures?: Texture[];
}

interface L3StarPreviewLayer {
  core: Sprite;
  halo: Sprite;
  brightnessBin: 0 | 1 | 2;
}

interface LaniakeaKernelRuntime {
  mesh: InstancedMesh;
  positions: Float32Array;
  scales: Float32Array;
  visual: Group;
  baseOpacity: number;
}

interface WorldSphereRuntime {
  sphere: Group;
}

type SceneGroupId = Exclude<VisualLabGroupId, "mercury-impact" | "comets">;

const GROUP_ORDER: readonly SceneGroupId[] = [
  "solar",
  "moons",
  "trappist",
  "exoplanet-textures",
  "easter-egg",
  "stars",
  "stellar-surfaces",
  "pulsars",
  "brown-dwarfs",
  "milky-way",
  "cosmic-backgrounds",
  "world-sphere",
  "local-volume",
  "laniakea",
  "cosmic-web",
  "l3-stars",
  "constellations",
  "mass-transfer",
  "orbits",
  "black-hole",
  "quasars",
];

const CAMERA_DISTANCE: Readonly<Record<SceneGroupId, number>> = {
  solar: 22,
  moons: 22,
  trappist: 18,
  "exoplanet-textures": 16,
  "easter-egg": 13,
  stars: 18,
  "stellar-surfaces": 3.7,
  pulsars: 16,
  "brown-dwarfs": 12,
  "milky-way": 33,
  "cosmic-backgrounds": 15,
  "world-sphere": 15,
  "local-volume": 52,
  laniakea: 24,
  "cosmic-web": 24,
  "cosmological-survey": 24,
  "l3-stars": 18,
  constellations: 18,
  "mass-transfer": 18,
  orbits: 18,
  "black-hole": 26,
  quasars: 17,
};

const DEFAULT_FIELD_OF_VIEW_DEGREES = 48;
const MIN_FIELD_OF_VIEW_DEGREES = 35;
const MAX_FIELD_OF_VIEW_DEGREES = 100;
const MILKY_WAY_COMPARISON_SPACING = 4.05;
const GAIA_SKY_MEDIUM_DISPLAY_SCALE = 0.44;
const GAIA_SKY_MEDIUM_VARIANT_IDS = new Set([
  "milky-way-gaia-sky-faithful",
  "milky-way-gaia-sky-close-up",
  "milky-way-gaia-sky-bulge",
]);
const MILKY_WAY_ITEM_IDS = new Set<string>(
  VISUAL_LAB_MILKY_WAY_VARIANTS.map((definition) => definition.id),
);
interface TrappistSurface {
  planet: ExoplanetObject;
  choice: { assetId: string | null };
}

export class VisualLab {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(DEFAULT_FIELD_OF_VIEW_DEGREES, 1, 0.05, 500);
  private readonly controls: OrbitControls;
  private quasarScene?: ReturnType<typeof createQuasarLabScene>;
  private readonly groupRoots = new Map<SceneGroupId, Group>();
  private readonly items = new Map<string, VisualLabItem>();
  private readonly textureLoader = new TextureLoader();
  private readonly textureCache = new Map<string, Texture>();
  private readonly exoplanetPreviewMaterials = new Map<string, PlanetMaterial>();
  private trappistSurfaces: readonly TrappistSurface[] = [];
  private readonly neutralExoplanetTextures = new ExoplanetSurfaceTextureCache(() => {
    this.setTrappistSurfaces(this.trappistSurfaces);
    this.setExoplanetTexturePreview(this.exoplanetPreview);
  });
  private readonly brownDwarfPreviews: ReturnType<typeof createBrownDwarfPreviewMaterial>[] = [];
  private exoplanetPreview: ExoplanetTexturePreviewOptions = {
    textured: true,
    tinted: true,
    color: "#d1a478",
  };
  private readonly ambientLight = new AmbientLight(new Color("#7d8ea4"), 0.08);
  private readonly keyLight = new PointLight(new Color("#fff1d0"), 42, 0, 1.2);
  private readonly skySphere: Mesh;
  private readonly resizeObserver: ResizeObserver;
  private activeGroup: SceneGroupId = "solar";
  private focusedItemId: string | null = null;
  private coronaNoise?: ReturnType<typeof createCoronaNoise>;
  private readonly coronaLayers = new WeakMap<
    ResolvedStarVisual,
    Partial<Record<"rim" | "volume", Mesh>>
  >();
  private stellarStudy?: ReturnType<VisualLab["createStellarStudy"]>;
  private starEffects = getSavedResolvedStarEffectDefaults();
  private atlasVisualSettings = getSavedAtlasVisualSettings();
  private readonly l3StarPreviewLayers: L3StarPreviewLayer[] = [];
  private readonly cosmicBackgroundMaterials: MeshBasicMaterial[] = [];
  private readonly worldSphereRuntimes: WorldSphereRuntime[] = [];
  private readonly worldSphereBaseMaterials: MeshBasicMaterial[] = [];
  private readonly worldSphereCmbMaterials: MeshBasicMaterial[] = [];
  private readonly worldSphereGalaxyMaterials: MeshBasicMaterial[] = [];
  private worldSphereBrightness = 0.48;
  private worldSphereContrast = 0.38;
  private worldSphereGalaxyDensity = 0.42;
  private worldSphereWarmth = 0;
  private pulsarMap?: DataTexture;
  private pulsarVisual?: NeutronStarVisual;
  private pulsarSeconds = 0;
  private pulsarPlaying = false;
  private flowStudy?: ReturnType<typeof createBinaryFlowStudy>;
  private flowPlaying = true;
  private blackHoleVisual?: BlackHoleVisual;
  private laniakeaCloudlets?: LaniakeaKernelRuntime;
  private laniakeaSoftField?: LaniakeaKernelRuntime;
  private laniakeaKernelScale = 1;
  private laniakeaGlow = 1;
  private readonly localVolumeVisuals: LocalVolumeVisual[] = [];
  private readonly localVolumeGatewayOverviews: Object3D[] = [];
  private localVolumeGuides?: Group;
  private readonly constellationPreviewStars: Sprite[] = [];
  private constellationPreviewLines?: LineSegments;
  private orbitPreviewGuide?: LineSegments;
  private orbitPreviewTrail?: Mesh;
  private orbitPreviewBody?: Mesh;
  private readonly orbitPreviewPath: Vector3[] = [];
  private orbitPreviewPhase = 0;
  private orbitPreviewUpdateElapsed = 0;
  private autoRotate = false;
  private skyVisible = true;
  private milkyWayRotationRadians = 0;
  private viewportRightInset = 0;
  private disposed = false;
  private previousFrameTime = performance.now();

  static async create(container: HTMLElement) {
    const forceWebGL = new URLSearchParams(window.location.search).has("forceWebgl");
    const renderer = new WebGPURenderer({
      antialias: true,
      alpha: false,
      forceWebGL,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setClearColor(new Color("#010207"), 1);
    await renderer.init();
    container.append(renderer.domElement);
    const lab = new VisualLab(container, renderer);
    try {
      await Promise.all([lab.createMilkyWayGroup(), lab.createLaniakeaGroup()]);
      return lab;
    } catch (error) {
      lab.dispose();
      throw error;
    }
  }

  private constructor(
    private readonly container: HTMLElement,
    private readonly renderer: WebGPURenderer,
  ) {
    this.controls = new OrbitControls(this.camera, renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = 80;
    this.controls.target.set(0, 0, 0);

    this.scene.add(this.ambientLight, this.keyLight);
    this.keyLight.position.set(7, 4, 8);
    this.skySphere = this.createSkySphere();
    this.scene.add(this.skySphere);

    for (const groupId of GROUP_ORDER) {
      const root = new Group();
      root.visible = groupId === this.activeGroup;
      this.groupRoots.set(groupId, root);
      this.scene.add(root);
    }

    this.createCatalogGroup("solar", VISUAL_LAB_SOLAR_OBJECTS, 5, 0.92);
    this.createCatalogGroup("moons", VISUAL_LAB_MOONS, 5, 0.72);
    this.createTrappistGroup();
    this.createMeowsaGroup();
    this.createStarGroup();
    this.createCosmicBackgroundGroup();
    this.createWorldSphereGroup();
    this.createLocalVolumeGroup();
    this.createL3StarGroup();
    this.createConstellationGroup();
    this.createOrbitGroup();
    this.createBlackHoleGroup();

    this.resetCamera();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.renderer.setAnimationLoop(this.animate);
  }

  setGroup(groupId: SceneGroupId, selectedFlowId?: string) {
    this.restoreStellarComparisonSet();
    this.activeGroup = groupId;
    if (groupId === "quasars" && !this.quasarScene) {
      this.quasarScene = createQuasarLabScene(this.camera, this.controls);
      this.groupRoots.get("quasars")!.add(this.quasarScene.root);
    }
    this.flowStudy?.dispose();
    this.flowStudy = undefined;
    if (groupId === "mass-transfer")
      this.showFlowStudy(selectedFlowId ?? COMPACT_BINARY_TRANSFER_STUDIES[0].id);
    if (groupId === "pulsars") {
      if (!this.pulsarVisual) this.setPulsarBeamProfile(ATLAS_VISUAL_BEAM_PROFILE);
      this.pulsarSeconds = 0;
      this.pulsarVisual?.updateNeutronStar(0, 0, 0, true);
    }
    if (groupId === "exoplanet-textures" && this.exoplanetPreviewMaterials.size === 0) {
      this.createExoplanetTextureGroup();
    }
    if (groupId === "brown-dwarfs" && this.brownDwarfPreviews.length === 0)
      this.createBrownDwarfGroup();
    this.renderer.setPixelRatio(
      groupId === "black-hole"
        ? Math.min(window.devicePixelRatio, 0.85)
        : Math.min(window.devicePixelRatio, 1.5),
    );
    this.resize();
    for (const [id, root] of this.groupRoots) root.visible = id === groupId;
    if (groupId === "milky-way") {
      this.milkyWayRotationRadians = 0;
      this.applyMilkyWayRotation();
    }
    this.skySphere.visible =
      this.skyVisible &&
      groupId !== "quasars" &&
      groupId !== "pulsars" &&
      groupId !== "cosmic-backgrounds" &&
      groupId !== "world-sphere" &&
      groupId !== "laniakea" &&
      groupId !== "cosmic-web";
    this.keyLight.color.set(groupId === "trappist" ? "#ff9b72" : "#fff1d0");
    this.resetCamera();
  }

  private showFlowStudy(systemId: string) {
    this.flowStudy?.dispose();
    this.flowStudy = createBinaryFlowStudy(
      systemId,
      this.loadNeutralStellarTexture(),
      this.loadTexture("/assets/gaia-edr3-sky.png")!,
    );
    this.groupRoots.get("mass-transfer")!.add(this.flowStudy.root);
    this.setFlowView("oblique");
  }

  setFlowPlaying(value: boolean) {
    this.flowPlaying = value;
  }
  setFlowView(view: FlowView) {
    const study = this.flowStudy;
    if (!study) return;
    const near = view === "inner" || view === "conjunction";
    const aspect = Math.max(
      0.2,
      (this.container.clientWidth - this.viewportRightInset) /
        Math.max(this.container.clientHeight, 1),
    );
    const distance = near
      ? study.radius * (view === "conjunction" ? 115 : 24)
      : (study.separation * 1.29) /
        (Math.min(1.5, aspect) * Math.tan((this.camera.fov * Math.PI) / 360));
    const angle = view === "top" ? 0.01 : view === "edge" ? 87 : near ? 64 : 50;
    this.camera.up.set(0, 1, 0);
    this.controls.target.copy(near ? study.to : new Vector3());
    if (view === "conjunction") this.camera.position.set(1, 0.08, 0.1).normalize();
    else
      this.camera.position.set(
        0,
        Math.cos((angle * Math.PI) / 180),
        Math.sin((angle * Math.PI) / 180),
      );
    this.camera.position.multiplyScalar(distance).add(this.controls.target);
    this.camera.near = near ? study.radius * 0.05 : distance / 2000;
    this.camera.far = Math.max(500, study.separation * 60);
    this.camera.updateProjectionMatrix();
    this.controls.minDistance = study.radius * 2.2;
    this.controls.maxDistance = study.separation * 30;
    this.controls.update();
  }
  focusObject(id: string) {
    if (
      this.activeGroup === "mass-transfer" &&
      COMPACT_BINARY_TRANSFER_STUDIES.some((s) => s.id === id)
    ) {
      this.showFlowStudy(id);
      return;
    }
    const item = this.items.get(id);
    if (!item) return;
    this.restoreStellarComparisonSet();
    this.focusedItemId = id;
    if (id === V404_LAB_DONOR.id) {
      this.setStellarSurfaceView("disk", id);
      return;
    }
    if (this.activeGroup === "black-hole") {
      this.setBlackHoleView(BLACK_HOLE_REFERENCE_INCLINATION_DEGREES);
      return;
    }
    const target = new Vector3();
    item.root.getWorldPosition(target);
    if (item.localVolumeVisual) {
      const { fieldSizeMpc, focusDirection, north } = item.localVolumeVisual;
      const distance = (fieldSizeMpc * 0.72) / Math.tan((this.camera.fov * Math.PI) / 360);
      this.camera.up.copy(north);
      this.camera.near = Math.max(0.000_01, distance / 500);
      this.camera.updateProjectionMatrix();
      this.controls.minDistance = Math.max(0.000_1, fieldSizeMpc * 0.12);
      this.controls.maxDistance = 80;
      this.controls.target.copy(target);
      this.camera.position.copy(target).addScaledVector(focusDirection, distance);
      this.controls.update();
      this.updateLocalVolumeLod();
      return;
    }
    const direction = this.camera.position.clone().sub(this.controls.target).normalize();
    this.controls.minDistance =
      this.activeGroup === "milky-way" ? 0.25 : this.activeGroup === "laniakea" ? 1.5 : 2.5;
    const distance =
      this.activeGroup === "milky-way"
        ? 7.2
        : this.activeGroup === "cosmic-backgrounds" || this.activeGroup === "world-sphere"
          ? 5.6
          : this.activeGroup === "laniakea"
            ? 7.8
            : this.activeGroup === "local-volume"
              ? 3.4
              : 4.3;
    this.controls.target.copy(target);
    this.camera.position.copy(target).addScaledVector(direction, distance);
    this.controls.update();
  }

  setQuasarView(view: QuasarLabView) {
    this.quasarScene?.setView(view);
  }

  setQuasarJetTilt(degrees: number) {
    this.quasarScene?.setTilt(degrees);
  }

  setAutoRotate(enabled: boolean) {
    this.autoRotate = enabled;
  }

  setSkyVisible(visible: boolean) {
    this.skyVisible = visible;
    this.skySphere.visible =
      visible &&
      this.activeGroup !== "quasars" &&
      this.activeGroup !== "pulsars" &&
      this.activeGroup !== "cosmic-backgrounds" &&
      this.activeGroup !== "world-sphere" &&
      this.activeGroup !== "laniakea";
  }

  setAmbientIntensity(intensity: number) {
    this.ambientLight.intensity = intensity;
  }

  setLightAzimuth(degrees: number) {
    const radians = (degrees * Math.PI) / 180;
    this.keyLight.position.set(Math.sin(radians) * 10, 4, Math.cos(radians) * 10);
  }

  setFieldOfView(degrees: number) {
    this.camera.fov = Math.min(
      MAX_FIELD_OF_VIEW_DEGREES,
      Math.max(MIN_FIELD_OF_VIEW_DEGREES, degrees),
    );
    this.camera.updateProjectionMatrix();
  }

  setLaniakeaKernelScale(scale: number) {
    this.laniakeaKernelScale = Math.min(1.8, Math.max(0.5, scale));
    this.updateLaniakeaCloudlets();
    this.updateLaniakeaSoftField();
  }

  setLaniakeaGlow(glow: number) {
    this.laniakeaGlow = Math.min(2, Math.max(0.25, glow));
    for (const runtime of [this.laniakeaCloudlets, this.laniakeaSoftField]) {
      if (runtime?.mesh.material instanceof MeshBasicMaterial) {
        runtime.mesh.material.opacity = runtime.baseOpacity * this.laniakeaGlow;
      }
    }
  }

  setWorldSphereBrightness(brightness: number) {
    this.worldSphereBrightness = Math.min(1.6, Math.max(0.2, brightness));
    this.updateWorldSphereAppearance();
  }

  setWorldSphereContrast(contrast: number) {
    this.worldSphereContrast = Math.min(1, Math.max(0, contrast));
    this.updateWorldSphereAppearance();
  }

  setWorldSphereGalaxyDensity(density: number) {
    this.worldSphereGalaxyDensity = Math.min(1, Math.max(0, density));
    this.updateWorldSphereAppearance();
  }

  setWorldSphereWarmth(warmth: number) {
    this.worldSphereWarmth = Math.min(1, Math.max(-1, warmth));
    this.updateWorldSphereAppearance();
  }

  setWorldSphereRotation(degrees: number) {
    const radians = (degrees * Math.PI) / 180;
    for (const runtime of this.worldSphereRuntimes) {
      runtime.sphere.rotation.y = Math.PI + radians;
    }
  }

  setStarEffects(next: Partial<ResolvedStarEffectSettings>) {
    this.starEffects = normalizeResolvedStarEffects({ ...this.starEffects, ...next });
    for (const item of this.items.values()) item.stellarVisual?.setEffects(this.starEffects);
  }

  setAtlasVisualSettings(next: AtlasVisualSettings) {
    this.atlasVisualSettings = normalizeAtlasVisualSettings(next);
    this.updateCosmicBackgroundPreview();
    this.updateL3StarPreview();
    this.updateConstellationPreview();
    this.updateOrbitPreviewAppearance();
  }

  previewL2Glow() {
    const focusedItem = this.focusedItemId ? this.items.get(this.focusedItemId) : undefined;
    const item = focusedItem?.stellarVisual
      ? focusedItem
      : [...this.items.values()].find((candidate) => candidate.stellarVisual);
    if (!item?.stellarVisual) return;
    for (const candidate of this.items.values()) {
      if (candidate.stellarVisual) candidate.root.visible = candidate.id === item.id;
    }
    this.focusedItemId = item.id;
    const target = new Vector3();
    item.root.getWorldPosition(target);
    const direction = this.camera.position.clone().sub(this.controls.target).normalize();
    if (direction.lengthSq() < 1e-8) direction.set(0, 0, 1);
    this.controls.target.copy(target);
    this.camera.position.copy(target).addScaledVector(direction, 64);
    this.controls.update();
  }

  private restoreStellarComparisonSet() {
    for (const item of this.items.values()) {
      if (item.stellarVisual) item.root.visible = true;
    }
  }

  setViewportRightInset(pixels: number) {
    this.viewportRightInset = Math.max(0, pixels);
    this.resize();
  }

  setRenderingEnabled(enabled: boolean) {
    this.renderer.setAnimationLoop(enabled ? this.animate : null);
    if (enabled) this.resize();
  }

  resetCamera() {
    const distance =
      this.activeGroup === "exoplanet-textures" && this.exoplanetPreview.auto
        ? 10
        : CAMERA_DISTANCE[this.activeGroup];
    this.focusedItemId = null;
    this.camera.up.set(0, 1, 0);
    this.camera.far = 500;
    this.camera.near = 0.05;
    this.camera.updateProjectionMatrix();
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = 80;
    this.controls.target.set(0, 0, 0);
    this.camera.position.set(0, this.activeGroup === "local-volume" ? 8 : 1.4, distance);
    this.controls.update();
    this.updateLocalVolumeLod();
    if (this.activeGroup === "mass-transfer") this.setFlowView("oblique");
    if (this.activeGroup === "quasars") this.setQuasarView("engine");
    if (this.activeGroup === "stellar-surfaces") this.setStellarSurfaceView("disk");
    if (this.activeGroup === "pulsars") this.setPulsarView("side");
    if (this.activeGroup === "black-hole")
      this.setBlackHoleView(BLACK_HOLE_REFERENCE_INCLINATION_DEGREES);
  }

  setPulsarBeamProfile(profile: PulsarBeamProfile) {
    if (this.pulsarMap) {
      this.pulsarMap.image.data = createBeamMap(profile);
      this.pulsarMap.needsUpdate = true;
      return;
    }
    this.pulsarMap = createPulsarBeamTexture(profile);
    this.pulsarVisual = createNeutronStarVisual(
      0.5,
      getNeutronStarRecord("J0534+2200")!,
      this.pulsarMap,
    );
    this.pulsarVisual.setOpacity(1);
    const { photosphere, corona, distantGlow } = this.pulsarVisual;
    this.groupRoots.get("pulsars")!.add(photosphere, corona, distantGlow);
  }

  setPulsarSpin(playing: boolean) {
    this.pulsarPlaying = playing;
  }

  setPulsarView(view: "side" | "pole") {
    if (!this.pulsarVisual) return;
    const direction = this.pulsarVisual.getMagneticAxis(new Vector3());
    const distance = view === "side" ? CAMERA_DISTANCE.pulsars : 9;
    if (view === "side") direction.cross(new Vector3(0, 1, 0)).normalize();
    this.controls.target.set(0, 0, 0);
    this.camera.position.copy(direction).multiplyScalar(distance);
    this.controls.update();
  }

  setBlackHoleSettings(settings: Partial<BlackHoleSettings>) {
    this.blackHoleVisual?.setSettings(settings);
  }

  setBlackHoleView(inclinationDegrees: number) {
    const angle = (inclinationDegrees * Math.PI) / 180;
    this.controls.target.set(0, 0, 0);
    this.controls.minDistance = 14;
    this.controls.maxDistance = 65;
    this.camera.up.set(0, 1, 0);
    this.camera.position.set(0, 26 * Math.cos(angle), 26 * Math.sin(angle));
    this.controls.update();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.quasarScene?.dispose();
    this.controls.dispose();
    this.flowStudy?.dispose();
    this.scene.traverse((object) => {
      if (object instanceof Mesh || object instanceof Points) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      } else if (object instanceof Sprite) {
        object.material.map?.dispose();
        object.material.dispose();
      }
    });
    for (const item of this.items.values()) {
      item.stellarVisual?.disposeDetachedPhotosphereMaterial();
      item.ownedTextures?.forEach((texture) => texture.dispose());
    }
    this.pulsarVisual?.disposeDetachedPhotosphereMaterial();
    this.pulsarMap?.dispose();
    this.coronaNoise?.dispose();
    this.neutralExoplanetTextures.dispose();
    for (const texture of this.textureCache.values()) texture.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private createCatalogGroup(
    groupId: "solar" | "moons",
    definitions: readonly CatalogObject[],
    columns: number,
    modelScale: number,
  ) {
    const root = this.groupRoots.get(groupId);
    if (!root) return;
    definitions.forEach((definition, index) => {
      const item = this.createSolarModel(definition, modelScale);
      this.placeItem(item.root, index, definitions.length, columns, 3.5, 3.4);
      root.add(item.root);
      this.items.set(definition.id, {
        id: definition.id,
        root: item.root,
        spinTarget: item.mesh,
        cloudLayer: item.cloudLayer,
      });
    });
  }

  private createSolarModel(definition: CatalogObject, modelScale: number) {
    const root = new Group();
    const visual = SOLAR_VISUALS[definition.id];
    const surface = getSurfaceProfile(visual, "overview");
    const texture = this.loadTexture(surface?.textureUrl);
    const mesh = new Mesh(
      new SphereGeometry(1, 64, 40),
      definition.id === "sun"
        ? new MeshBasicMaterial({
            color: new Color(SUN_SURFACE_COLORS.overview),
            map: this.loadTexture("/assets/solar-system-scope-sun-2k.jpg"),
          })
        : new MeshStandardMaterial({
            color: new Color(texture ? "#ffffff" : definition.color),
            map: texture,
            roughness: 0.86,
            metalness: 0.02,
          }),
    );
    const figure = resolveSolarFigure(definition, modelScale);
    mesh.scale.set(
      figure.displaySemiAxes.equatorialMajor,
      figure.displaySemiAxes.polar,
      figure.displaySemiAxes.equatorialMinor,
    );
    mesh.rotation.z = ((visual?.axialTiltDegrees ?? 0) * Math.PI) / 180;
    const nightTexture = this.loadTexture(visual?.nightSurface?.textureUrl);
    if (nightTexture) {
      const nightSurface = createNightSurfaceVisual({
        texture: nightTexture,
        lightPosition: this.keyLight.position,
        widthSegments: 64,
        heightSegments: 40,
      });
      mesh.add(nightSurface.mesh);
    }
    const cloudProfile = visual?.cloudLayer;
    const cloudTexture = this.loadTexture(cloudProfile?.textureUrl);
    const cloudLayer =
      cloudProfile && cloudTexture
        ? createCloudLayerVisual({
            texture: cloudTexture,
            lightPosition: this.keyLight.position,
            scale: cloudProfile.readableScale,
            widthSegments: 64,
            heightSegments: 40,
          })
        : undefined;
    if (cloudLayer) mesh.add(cloudLayer.root);
    root.add(mesh);

    if (visual?.atmosphere) {
      const atmosphere = createAtmosphereVisual({
        color: visual.atmosphere.color,
        opacity: visual.atmosphere.opacity,
        lightPosition: this.keyLight.position,
      });
      const atmosphereFigure = resolveSolarFigure(
        definition,
        modelScale * visual.atmosphere.readableScale,
      );
      atmosphere.mesh.scale.set(
        atmosphereFigure.displaySemiAxes.equatorialMajor,
        atmosphereFigure.displaySemiAxes.polar,
        atmosphereFigure.displaySemiAxes.equatorialMinor,
      );
      atmosphere.mesh.rotation.copy(mesh.rotation);
      root.add(atmosphere.mesh);
    }

    if (visual?.rings) {
      const ringRadius = getSolarFigureEquatorialRadius(definition, modelScale);
      const geometry = new RingGeometry(
        ringRadius * visual.rings.innerRadius,
        ringRadius * visual.rings.outerRadius,
        256,
      );
      mapRingTextureRadially(
        geometry,
        ringRadius * visual.rings.innerRadius,
        ringRadius * visual.rings.outerRadius,
      );
      const ring = new Mesh(
        geometry,
        new MeshBasicMaterial({
          color: "#ffffff",
          map:
            visual.rings.kind === "reconstructed radial map"
              ? this.loadTexture(visual.rings.textureUrl)
              : createProceduralRingTexture(visual.rings),
          transparent: true,
          alphaTest: 0.01,
          side: DoubleSide,
          depthWrite: false,
        }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.rotation.z = mesh.rotation.z;
      root.add(ring);
    }

    root.add(this.createLabel(definition.name, -1.45));
    return { root, mesh, cloudLayer };
  }

  private createTrappistGroup() {
    const root = this.groupRoots.get("trappist");
    if (!root) return;
    VISUAL_LAB_TRAPPIST_PLANETS.forEach((definition, index) => {
      const item = this.createExoplanetModel(definition);
      this.placeItem(item.root, index, VISUAL_LAB_TRAPPIST_PLANETS.length, 4, 3.7, 3.7);
      root.add(item.root);
      this.items.set(definition.id, {
        id: definition.id,
        root: item.root,
        spinTarget: item.mesh,
      });
    });
  }

  private createBrownDwarfGroup() {
    const group = this.groupRoots.get("brown-dwarfs")!;
    const surface = this.loadTexture(BROWN_DWARF_LAB_ASSET.localUrl);
    if (!surface) throw new Error("Missing brown dwarf preview artwork");
    BROWN_DWARF_LAB_SAMPLES.forEach((sample, index) => {
      const preview = createBrownDwarfPreviewMaterial(surface, sample);
      this.brownDwarfPreviews.push(preview);
      const root = new Group();
      const mesh = new Mesh(new SphereGeometry(1.18, 80, 56), preview.material);
      root.add(mesh, this.createLabel(sample.name, -1.62, 3.3));
      this.placeItem(root, index, BROWN_DWARF_LAB_SAMPLES.length, 2, 4.1, 3.9);
      group.add(root);
      this.items.set(sample.id, { id: sample.id, root, spinTarget: mesh });
    });
  }

  setBrownDwarfPreview(settings: Partial<BrownDwarfLabSettings>) {
    for (const preview of this.brownDwarfPreviews) preview.setSettings(settings);
  }

  private createExoplanetTextureGroup() {
    const group = this.groupRoots.get("exoplanet-textures")!;
    EXOPLANET_TEXTURE_SAMPLES.forEach((sample, index) => {
      const root = new Group();
      const material = new MeshStandardMaterial({ roughness: 0.82, metalness: 0 });
      const mesh = new Mesh(new SphereGeometry(0.95, 64, 40), material);
      root.add(mesh, this.createLabel(sample.name, -1.4, 2.9));
      this.placeItem(root, index, EXOPLANET_TEXTURE_SAMPLES.length, 4, 3.3, 3.65);
      group.add(root);
      this.items.set(sample.id, { id: sample.id, root, spinTarget: mesh });
      this.exoplanetPreviewMaterials.set(sample.id, material);
    });
    EXOPLANET_AUTO_PREVIEW_OBJECTS.forEach((sample, index) => {
      const root = new Group();
      const material = new MeshStandardNodeMaterial({ roughness: 0.82, metalness: 0 });
      const mesh = new Mesh(new SphereGeometry(1.3, 64, 40), material);
      root.add(mesh, this.createLabel(sample.name, -1.8, 3.2));
      root.position.x = (index - 0.5) * 4;
      group.add(root);
      this.items.set(sample.id, { id: sample.id, root, spinTarget: mesh });
      this.exoplanetPreviewMaterials.set(sample.id, material);
    });
    this.setExoplanetTexturePreview(this.exoplanetPreview);
  }

  setExoplanetTexturePreview(options: ExoplanetTexturePreviewOptions) {
    const layoutChanged = Boolean(options.auto) !== Boolean(this.exoplanetPreview.auto);
    this.exoplanetPreview = { ...options };
    for (const sample of EXOPLANET_TEXTURE_SAMPLES) {
      const material = this.exoplanetPreviewMaterials.get(sample.id);
      if (!material) continue;
      this.items.get(sample.id)!.root.visible = !options.auto;
      if (options.auto) continue;
      const url = options.textured ? sample.asset?.localUrl : undefined;
      const texture = url
        ? options.tinted
          ? this.neutralExoplanetTextures.get(sample.id)
          : this.loadTexture(url)
        : null;
      if (material.map !== texture) {
        material.map = texture;
        material.needsUpdate = true;
      }
      material.color.set(!texture || options.tinted ? options.color : "#ffffff");
    }
    for (const [index, sample] of EXOPLANET_AUTO_PREVIEW_OBJECTS.entries()) {
      const item = this.items.get(sample.id);
      const material = this.exoplanetPreviewMaterials.get(sample.id);
      if (!item || !material) continue;
      item.root.visible = Boolean(options.auto);
      const asset =
        index === 1 && options.textured
          ? EXOPLANET_TEXTURE_SAMPLES.find((candidate) => candidate.id === options.auto?.assetId)
              ?.asset
          : null;
      const texture = asset
        ? options.tinted
          ? this.neutralExoplanetTextures.get(asset.id)
          : this.loadTexture(asset.localUrl)
        : null;
      if (material.map !== texture) {
        material.map = texture;
        material.needsUpdate = true;
      }
      material.color.set(
        !texture || options.tinted ? (options.auto?.color ?? options.color) : "#ffffff",
      );
      syncPlanetClouds(material, options.tinted ? options.auto?.scarletKelvin : undefined);
    }
    if (layoutChanged && this.activeGroup === "exoplanet-textures") this.resetCamera();
  }

  setTrappistSurfaces(surfaces: readonly TrappistSurface[]) {
    this.trappistSurfaces = surfaces;
    for (const { planet, choice } of surfaces) {
      const mesh = this.items.get(planet.id)?.spinTarget;
      if (!(mesh instanceof Mesh) || !(mesh.material instanceof MeshStandardMaterial)) continue;
      const texture = choice.assetId ? this.neutralExoplanetTextures.get(choice.assetId) : null;
      if (mesh.material.map !== texture) {
        mesh.material.map = texture;
        mesh.material.needsUpdate = true;
      }
    }
  }

  private createExoplanetModel(definition: ExoplanetObject) {
    const root = new Group();
    const mesh = new Mesh(
      new SphereGeometry(1, 64, 40),
      new MeshStandardMaterial({
        color: new Color(definition.color),
        roughness: 0.82,
        metalness: 0,
      }),
    );
    mesh.scale.setScalar(definition.radiusEarth);
    root.add(mesh, this.createLabel(definition.name, -1.35));
    return { root, mesh };
  }

  private createMeowsaGroup() {
    const group = this.groupRoots.get("easter-egg");
    if (!group) return;

    const starRoot = new Group();
    const starVisual = createResolvedStarVisual({
      surface: this.loadNeutralStellarTexture(MEOWSA_SURFACE_URL),
      tint: getMeowsaStarColor(),
      radius: 0.95,
      seed: MEOWSA_STAR_ID,
      temperatureKelvin: 5_772,
      segments: 72,
      effects: this.starEffects,
    });
    addCatEars(starVisual.photosphere, "star");
    starRoot.position.x = -2.35;
    starRoot.add(
      starVisual.distantGlow,
      starVisual.corona,
      starVisual.photosphere,
      this.createLabel("Мяуса · fictional star", -1.72, 3.8),
    );

    const planetRoot = new Group();
    const planetTexture = createKotikaSurfaceTexture();
    const planet = new Mesh(
      new SphereGeometry(1, 72, 45),
      new MeshStandardMaterial({
        color: "#ffffff",
        map: planetTexture,
        roughness: 0.78,
        metalness: 0,
      }),
    );
    planet.scale.setScalar(0.82);
    addCatEars(planet, "planet");
    planetRoot.position.x = 2.35;
    planetRoot.add(planet, this.createLabel("Планета Котика · fictional world", -1.48, 4.5));

    group.add(starRoot, planetRoot);
    this.items.set(MEOWSA_STAR_ID, {
      id: MEOWSA_STAR_ID,
      root: starRoot,
      spinTarget: starVisual.photosphere,
      stellarVisual: starVisual,
    });
    this.items.set(KOTIKA_PLANET_ID, {
      id: KOTIKA_PLANET_ID,
      root: planetRoot,
      spinTarget: planet,
    });
  }

  private createStellarStudy() {
    const visual = createResolvedStarVisual({
      surface: this.loadNeutralStellarTexture(),
      radius: 1,
      seed: "sun",
      temperatureKelvin: 5772,
      segments: 96,
      tint: SUN_SURFACE_COLORS.overview,
      effects: this.starEffects,
      appearance: SUN_RESOLVED_STAR_APPEARANCE,
    });
    visual.setOpacity(1);
    const root = new Group();
    this.groupRoots.get("stellar-surfaces")!.add(root);
    root.add(visual.photosphere, visual.corona, visual.distantGlow);
    this.items.set("stellar-surface-study", {
      id: "stellar-surface-study",
      root,
      stellarVisual: visual,
    });
    return {
      visual,
      canonical: visual.photosphere.material.colorNode,
      betterSun: betterSunStudyColor(),
      photosphere: photosphereStudyColor(),
    };
  }

  setStellarSurface(id: StellarSurfaceId, corona: LabCoronaMode, showSpicules: boolean) {
    const study = (this.stellarStudy ??= this.createStellarStudy());
    const material = study.visual.photosphere.material;
    const colorNode =
      id === "better-sun"
        ? study.betterSun
        : id === "photosphere"
          ? study.photosphere
          : study.canonical;
    if (colorNode !== material.colorNode) {
      material.colorNode = colorNode;
      material.needsUpdate = true;
    }
    if (id === "scope-4k" || id === "atlas") {
      study.visual.setSurface(
        this.loadNeutralStellarTexture(id === "scope-4k" ? LAB_SUN_MAP : undefined),
      );
    }
    this.setLabCorona(study.visual, corona);
    study.visual.spicules.visible = showSpicules;
  }

  private setLabCorona(visual: ResolvedStarVisual, mode: LabCoronaMode, tint?: string, seed = 0) {
    let layers = this.coronaLayers.get(visual);
    if (mode !== "atlas" && !layers?.[mode]) {
      layers ??= {};
      const shell =
        mode === "rim"
          ? createLabFlameCorona(tint)
          : createLabCoronaVolume((this.coronaNoise ??= createCoronaNoise()), tint, seed);
      visual.photosphere.add(shell);
      layers[mode] = shell;
      this.coronaLayers.set(visual, layers);
    }
    if (layers?.rim) layers.rim.visible = mode === "rim";
    if (layers?.volume) layers.volume.visible = mode === "volume";
    visual.corona.visible = mode === "atlas";
  }

  setStarComparison(mode: LabCoronaMode) {
    for (const [index, star] of VISUAL_LAB_STARS.entries()) {
      if (star.rocheMassRatio !== undefined) continue;
      const item = this.items.get(star.id)!;
      const visual = item.stellarVisual!;
      const material = visual.photosphere.material;
      const solar = star.id === "star-sun-current";
      const tint = solar ? undefined : star.color;
      if (mode !== "atlas" && !item.comparisonSurface) {
        item.comparisonSurface = {
          original: material.colorNode,
          candidate: tintedPhotosphereStudy(tint, getStellarGravityDarkening(star.id)),
        };
      }
      if (item.comparisonSurface) {
        const node =
          mode === "atlas" ? item.comparisonSurface.original : item.comparisonSurface.candidate;
        if (material.colorNode !== node) {
          material.colorNode = node;
          material.needsUpdate = true;
        }
      }
      this.setLabCorona(visual, mode, tint, star.seed === "sun" ? 0 : index);
      visual.spicules.visible = mode === "atlas";
    }
  }

  setStellarSurfaceView(view: "disk" | "limb", starId?: string) {
    const mesh = starId ? this.items.get(starId)?.stellarVisual?.photosphere : undefined;
    this.controls.minDistance = 0.22;
    this.controls.maxDistance = 12;
    if (view === "limb") {
      const x =
        starId === V404_LAB_DONOR.id && mesh ? (mesh.geometry.boundingBox?.max.x ?? 1) : -0.98;
      const y = starId === V404_LAB_DONOR.id ? 0.08 : 0.22;
      this.controls.target.set(x, y, 0.04);
      this.camera.position.set(x, y, 0.93);
    } else {
      this.controls.target.set(0, 0, 0);
      this.camera.position.set(0, 0, CAMERA_DISTANCE["stellar-surfaces"]);
    }
    if (mesh) {
      mesh.localToWorld(this.controls.target);
      mesh.localToWorld(this.camera.position);
      this.controls.minDistance *= mesh.scale.x;
      this.controls.maxDistance *= mesh.scale.x;
    }
    this.controls.update();
  }

  private createStarGroup() {
    const root = this.groupRoots.get("stars");
    if (!root) return;
    const surface = this.loadNeutralStellarTexture();
    VISUAL_LAB_STARS.forEach((definition, index) => {
      const item = this.createStarModel(definition, surface);
      this.placeItem(item.root, index, VISUAL_LAB_STARS.length, 4, 4.2, 4.3);
      root.add(item.root);
      this.items.set(definition.id, {
        id: definition.id,
        root: item.root,
        spinTarget: item.mesh,
        stellarVisual: item.visual,
      });
    });
  }

  private createLocalVolumeGroup() {
    const root = this.groupRoots.get("local-volume");
    if (!root) return;

    const guides = new Group();
    this.localVolumeGuides = guides;
    for (const radiusMpc of [1, 5, 10, 20]) {
      const guide = createDistanceGuide(radiusMpc);
      const label = this.createLabel(`${radiusMpc} Mpc`, 0.42, 1.15, 0.28);
      label.position.x = radiusMpc;
      guide.add(label);
      guides.add(guide);
    }
    root.add(guides);

    for (const [index, definition] of LOCAL_VOLUME_PILOT_OBJECTS.entries()) {
      const item = this.createLocalVolumeMarker(definition, index);
      item.root.position.fromArray(getLocalVolumePilotPosition(definition));
      root.add(item.root);
      const localVolumeVisual = this.createLocalVolumeDetail(definition, item.marker, item.label);
      if (localVolumeVisual) {
        item.root.add(localVolumeVisual.detail);
        this.localVolumeVisuals.push(localVolumeVisual);
      } else {
        this.localVolumeGatewayOverviews.push(item.marker, item.label);
      }
      this.items.set(definition.id, {
        id: definition.id,
        root: item.root,
        ownedTextures: [item.texture, ...(localVolumeVisual?.ownedTextures ?? [])],
        localVolumeVisual,
      });
    }
  }

  private createCosmicBackgroundGroup() {
    const root = this.groupRoots.get("cosmic-backgrounds");
    if (!root) return;

    const referenceSamples = COSMIC_BACKGROUND_SAMPLES.filter(
      ({ presentation }) => presentation !== "sky-globe",
    );
    const globeSamples = COSMIC_BACKGROUND_SAMPLES.filter(
      ({ presentation }) => presentation === "sky-globe",
    );

    referenceSamples.forEach((definition, index) => {
      const item = new Group();
      const maxWidth = 3.2;
      const maxHeight = 1.75;
      const width = Math.min(maxWidth, maxHeight * definition.aspectRatio);
      const height = width / definition.aspectRatio;
      const frame = new Mesh(
        new PlaneGeometry(width + 0.12, height + 0.12),
        new MeshBasicMaterial({ color: "#15202b", toneMapped: false }),
      );
      frame.position.z = -0.018;
      const panel = new Mesh(
        new PlaneGeometry(width, height),
        new MeshBasicMaterial({
          map: this.loadTexture(definition.textureUrl),
          color: "#ffffff",
          toneMapped: false,
        }),
      );
      this.cosmicBackgroundMaterials.push(panel.material);
      const label = this.createLabel(definition.name, -height / 2 - 0.36, 3.1, 0.34);
      item.add(frame, panel, label);
      item.position.set((index - (referenceSamples.length - 1) / 2) * 3.75, 3.05, 0);
      root.add(item);
      this.items.set(definition.id, { id: definition.id, root: item });
    });

    globeSamples.forEach((definition, index) => {
      const item = new Group();
      const radius = 1.72;
      const globe = new Mesh(
        new SphereGeometry(radius, 96, 64),
        new MeshBasicMaterial({
          map: this.loadTexture(definition.textureUrl),
          color: "#ffffff",
          toneMapped: false,
        }),
      );
      // A celestial sphere is normally viewed from its centre. Seen as a globe
      // from outside, its handedness is deliberately reversed: this is the
      // literal "inside-out" preview requested for side-by-side comparison.
      globe.scale.x = -1;
      globe.rotation.y = Math.PI;
      const rim = new Mesh(
        new RingGeometry(radius, radius + 0.045, 128),
        new MeshBasicMaterial({
          color: "#294253",
          transparent: true,
          opacity: 0.9,
          toneMapped: false,
        }),
      );
      rim.position.z = 0.01;
      const label = this.createLabel(definition.name, -radius - 0.48, 3.7, 0.4);
      item.add(globe, rim, label);
      item.position.set((index - (globeSamples.length - 1) / 2) * 4.65, -1.15, 0);
      root.add(item);
      this.cosmicBackgroundMaterials.push(globe.material);
      this.items.set(definition.id, { id: definition.id, root: item, spinTarget: globe });
    });
    this.updateCosmicBackgroundPreview();
  }

  private createWorldSphereGroup() {
    const group = this.groupRoots.get("world-sphere");
    if (!group) return;

    const cmbTexture = this.createPlanckCmbTexture();
    const galaxyTexture = this.loadTexture(
      "/assets/cosmic-background-lab/derived-deep-galaxy-bake.png",
    );
    const radius = 1.72;

    WORLD_SPHERE_VARIANTS.forEach((definition, index) => {
      const root = new Group();
      const sphere = new Group();

      const baseMaterial = new MeshBasicMaterial({
        color: new Color("#07090d"),
        depthWrite: false,
        depthTest: false,
        toneMapped: false,
      });
      const baseSphere = new Mesh(new SphereGeometry(radius - 0.04, 72, 40), baseMaterial);
      baseSphere.renderOrder = -30;
      sphere.add(baseSphere);
      this.worldSphereBaseMaterials.push(baseMaterial);

      if (definition.id !== "world-sphere-deep-galaxies") {
        const cmbMaterial = new MeshBasicMaterial({
          map: cmbTexture,
          color: new Color("#d2d8df"),
          transparent: true,
          opacity: 0.55,
          blending: AdditiveBlending,
          depthWrite: false,
          depthTest: false,
          toneMapped: false,
        });
        const cmbSphere = new Mesh(new SphereGeometry(radius - 0.02, 72, 40), cmbMaterial);
        cmbSphere.renderOrder = -29;
        sphere.add(cmbSphere);
        this.worldSphereCmbMaterials.push(cmbMaterial);
      }

      if (definition.id !== "world-sphere-cmb") {
        const galaxyMaterial = new MeshBasicMaterial({
          map: galaxyTexture,
          color: new Color("#f2e2c6"),
          transparent: true,
          opacity: 0.28,
          blending: AdditiveBlending,
          depthWrite: false,
          depthTest: false,
          toneMapped: false,
        });
        const galaxySphere = new Mesh(new SphereGeometry(radius, 72, 40), galaxyMaterial);
        galaxySphere.renderOrder = -28;
        sphere.add(galaxySphere);
        this.worldSphereGalaxyMaterials.push(galaxyMaterial);
      }

      sphere.scale.x = -1;
      sphere.rotation.y = Math.PI;
      const rim = new Mesh(
        new RingGeometry(radius, radius + 0.045, 128),
        new MeshBasicMaterial({
          color: "#294253",
          transparent: true,
          opacity: 0.9,
          toneMapped: false,
        }),
      );
      rim.position.z = 0.01;
      const label = this.createLabel(definition.name, -radius - 0.48, 3.7, 0.4);
      root.add(sphere, rim, label);
      root.position.set((index - (WORLD_SPHERE_VARIANTS.length - 1) / 2) * 4.65, 0, 0);
      group.add(root);
      this.worldSphereRuntimes.push({ sphere });
      this.items.set(definition.id, {
        id: definition.id,
        root,
        spinTarget: sphere,
      });
    });

    this.updateWorldSphereAppearance();
  }

  private createPlanckCmbTexture() {
    const cacheKey = "generated:planck-cmb-quiet-equirectangular";
    const cached = this.textureCache.get(cacheKey);
    if (cached) return cached;

    const target = document.createElement("canvas");
    target.width = 1024;
    target.height = 512;
    const targetContext = target.getContext("2d");
    targetContext?.fillRect(0, 0, target.width, target.height);
    const texture = new CanvasTexture(target);
    texture.colorSpace = SRGBColorSpace;
    this.textureCache.set(cacheKey, texture);

    const sourceTexture = this.textureLoader.load(PLANCK_CMB_SOURCE.textureUrl, (loaded) => {
      const image = loaded.image as CanvasImageSource & { width: number; height: number };
      const source = document.createElement("canvas");
      source.width = image.width;
      source.height = image.height;
      const sourceContext = source.getContext("2d", { willReadFrequently: true });
      const outputContext = target.getContext("2d");
      if (!sourceContext || !outputContext) return;
      sourceContext.drawImage(image, 0, 0);
      const sourcePixels = sourceContext.getImageData(0, 0, source.width, source.height);
      const output = outputContext.createImageData(target.width, target.height);
      const cropLeft = source.width * 0.037;
      const cropTop = source.height * 0.221;
      const cropWidth = source.width * 0.927;
      const cropHeight = source.height * 0.701;
      const cropCentreX = cropLeft + cropWidth / 2;
      const cropCentreY = cropTop + cropHeight / 2;

      for (let y = 0; y < target.height; y += 1) {
        const latitude = Math.PI / 2 - ((y + 0.5) / target.height) * Math.PI;
        let theta = latitude;
        for (let iteration = 0; iteration < 6; iteration += 1) {
          const numerator = 2 * theta + Math.sin(2 * theta) - Math.PI * Math.sin(latitude);
          const denominator = 2 + 2 * Math.cos(2 * theta);
          if (Math.abs(denominator) < 1e-6) break;
          theta -= numerator / denominator;
        }
        const mollweideY = Math.sin(theta);
        for (let x = 0; x < target.width; x += 1) {
          const longitude = ((x + 0.5) / target.width) * Math.PI * 2 - Math.PI;
          const mollweideX = (longitude * Math.cos(theta)) / Math.PI;
          const sourceX = Math.max(
            0,
            Math.min(source.width - 1, Math.round(cropCentreX + mollweideX * cropWidth * 0.5)),
          );
          const sourceY = Math.max(
            0,
            Math.min(source.height - 1, Math.round(cropCentreY - mollweideY * cropHeight * 0.5)),
          );
          const sourceOffset = (sourceY * source.width + sourceX) * 4;
          const outputOffset = (y * target.width + x) * 4;
          const luminance =
            sourcePixels.data[sourceOffset] * 0.2126 +
            sourcePixels.data[sourceOffset + 1] * 0.7152 +
            sourcePixels.data[sourceOffset + 2] * 0.0722;
          const quietLuminance = Math.max(0, Math.min(255, 72 + (luminance - 128) * 0.55));
          output.data[outputOffset] = quietLuminance;
          output.data[outputOffset + 1] = quietLuminance;
          output.data[outputOffset + 2] = quietLuminance;
          output.data[outputOffset + 3] = 255;
        }
      }
      outputContext.putImageData(output, 0, 0);
      texture.needsUpdate = true;
      loaded.dispose();
    });
    sourceTexture.colorSpace = SRGBColorSpace;
    return texture;
  }

  private async createLaniakeaGroup() {
    const root = this.groupRoots.get("laniakea");
    if (!root) return;

    const { assets, display } = LANIAKEA_CF4_SNAPSHOT;
    const response = await fetch(assets.density.url);
    if (!response.ok) throw new Error(`Unable to load ${assets.density.url}: ${response.status}`);
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength !== display.densityPositionBytes + display.pointCount) {
      throw new Error("Unexpected Laniakea density payload length in Visual Lab");
    }

    const sourcePositions = new Float32Array(buffer.slice(0, display.densityPositionBytes));
    const intensities = new Uint8Array(buffer, display.densityPositionBytes, display.pointCount);
    const positions = centreLaniakeaDensity(sourcePositions, intensities);
    const variants = [
      this.createLaniakeaPointPreview(positions, intensities),
      this.createLaniakeaCloudletPreview(positions, intensities),
      this.createLaniakeaSoftFieldPreview(positions, intensities),
    ];

    variants.forEach(({ visual, ownedTextures }, index) => {
      const definition = VISUAL_LAB_LANIAKEA_VARIANTS[index];
      const item = new Group();
      visual.scale.setScalar(2.7);
      item.position.x = (index - 1) * 6.4;
      item.add(visual, this.createLabel(definition.name, -3.4, 4.4, 0.42));
      root.add(item);
      this.items.set(definition.id, {
        id: definition.id,
        root: item,
        spinTarget: visual,
        ownedTextures,
      });
    });
  }

  private createLaniakeaPointPreview(positions: Float32Array, intensities: Uint8Array) {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions.slice(), 3));
    geometry.setAttribute(
      "color",
      new Float32BufferAttribute(createLaniakeaDensityColors(intensities, 0.2), 3),
    );
    const points = new Points(
      geometry,
      new PointsMaterial({
        size: 0.032,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
    );
    points.frustumCulled = false;
    const visual = new Group();
    visual.add(points);
    return { visual, ownedTextures: undefined };
  }

  private createLaniakeaCloudletPreview(positions: Float32Array, intensities: Uint8Array) {
    const geometry = new SphereGeometry(1, 8, 6);
    const baseOpacity = 0.009;
    const material = new MeshBasicMaterial({
      color: "#ffffff",
      transparent: true,
      opacity: baseOpacity,
      depthTest: false,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    });
    const cloudlets = new InstancedMesh(geometry, material, intensities.length);
    const scales = new Float32Array(intensities.length);
    const color = new Color();
    const low = new Color(LANIAKEA_DENSITY_VISUAL.lowDensityColor);
    const high = new Color(LANIAKEA_DENSITY_VISUAL.highDensityColor);
    for (let index = 0; index < intensities.length; index += 1) {
      const strength = intensities[index] / 255;
      scales[index] = 0.025 + Math.pow(strength, 0.72) * 0.072;
      cloudlets.setColorAt(index, color.copy(low).lerp(high, Math.pow(strength, 1.25)));
    }
    if (cloudlets.instanceColor) cloudlets.instanceColor.needsUpdate = true;
    cloudlets.frustumCulled = false;
    cloudlets.renderOrder = 2;
    const visual = new Group();
    visual.add(cloudlets);
    this.laniakeaCloudlets = {
      mesh: cloudlets,
      positions,
      scales,
      visual,
      baseOpacity,
    };
    this.updateLaniakeaCloudlets();
    return { visual, ownedTextures: undefined };
  }

  private createLaniakeaSoftFieldPreview(positions: Float32Array, intensities: Uint8Array) {
    const visual = new Group();
    const texture = createLaniakeaSplatTexture();
    const baseOpacity = 0.022;
    const geometry = new PlaneGeometry(2, 2);
    const material = new MeshBasicMaterial({
      map: texture,
      color: "#ffffff",
      side: DoubleSide,
      transparent: true,
      opacity: baseOpacity,
      alphaTest: 0.002,
      depthTest: false,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    });
    const splats = new InstancedMesh(geometry, material, intensities.length);
    const scales = new Float32Array(intensities.length);
    const dummy = new Object3D();
    const color = new Color();
    const low = new Color(LANIAKEA_DENSITY_VISUAL.lowDensityColor);
    const high = new Color(LANIAKEA_DENSITY_VISUAL.highDensityColor);
    for (let index = 0; index < intensities.length; index += 1) {
      const strength = intensities[index] / 255;
      scales[index] = 0.05 + Math.pow(strength, 0.78) * 0.115;
      dummy.position.fromArray(positions, index * 3);
      dummy.scale.setScalar(scales[index]);
      dummy.updateMatrix();
      splats.setMatrixAt(index, dummy.matrix);
      splats.setColorAt(index, color.copy(low).lerp(high, Math.pow(strength, 1.3)));
    }
    splats.instanceMatrix.needsUpdate = true;
    if (splats.instanceColor) splats.instanceColor.needsUpdate = true;
    splats.frustumCulled = false;
    splats.renderOrder = 3;
    visual.add(splats);
    this.laniakeaSoftField = { mesh: splats, positions, scales, visual, baseOpacity };
    return { visual, ownedTextures: [texture] };
  }

  private updateLaniakeaCloudlets() {
    const runtime = this.laniakeaCloudlets;
    if (!runtime) return;
    const dummy = new Object3D();
    for (let index = 0; index < runtime.scales.length; index += 1) {
      dummy.position.fromArray(runtime.positions, index * 3);
      dummy.scale.setScalar(runtime.scales[index] * this.laniakeaKernelScale);
      dummy.updateMatrix();
      runtime.mesh.setMatrixAt(index, dummy.matrix);
    }
    runtime.mesh.instanceMatrix.needsUpdate = true;
  }

  private updateLaniakeaSoftField() {
    const runtime = this.laniakeaSoftField;
    if (!runtime || this.activeGroup !== "laniakea") return;
    runtime.visual.updateWorldMatrix(true, false);
    const visualWorldQuaternion = new Quaternion();
    runtime.visual.getWorldQuaternion(visualWorldQuaternion);
    const localBillboardQuaternion = visualWorldQuaternion
      .invert()
      .multiply(this.camera.quaternion);
    const dummy = new Object3D();
    for (let index = 0; index < runtime.scales.length; index += 1) {
      dummy.position.fromArray(runtime.positions, index * 3);
      dummy.quaternion.copy(localBillboardQuaternion);
      dummy.scale.setScalar(runtime.scales[index] * this.laniakeaKernelScale);
      dummy.updateMatrix();
      runtime.mesh.setMatrixAt(index, dummy.matrix);
    }
    runtime.mesh.instanceMatrix.needsUpdate = true;
  }

  private updateCosmicBackgroundPreview() {
    const brightness = this.atlasVisualSettings.deepSpace.brightness;
    for (const material of this.cosmicBackgroundMaterials) {
      material.color.setRGB(brightness, brightness, brightness);
    }
  }

  private updateWorldSphereAppearance() {
    const brightness = this.worldSphereBrightness;
    const neutralTint = new Color("#cfd7df");
    const edgeTint = new Color(this.worldSphereWarmth < 0 ? "#a9c8e5" : "#e3c7a8");
    const tint = neutralTint.lerp(edgeTint, Math.abs(this.worldSphereWarmth));
    for (const material of this.worldSphereBaseMaterials) {
      material.color.setRGB(0.018 * brightness, 0.022 * brightness, 0.03 * brightness);
    }
    for (const material of this.worldSphereCmbMaterials) {
      material.color.copy(tint).multiplyScalar(brightness);
      material.opacity = 0.05 + this.worldSphereContrast * 0.5;
    }
    for (const material of this.worldSphereGalaxyMaterials) {
      material.color.setRGB(brightness, brightness * 0.91, brightness * 0.78);
      material.opacity = this.worldSphereGalaxyDensity * 0.9;
    }
  }

  private createLocalVolumeMarker(definition: LocalVolumePilotObject, index: number) {
    const root = new Group();
    const isObserved = definition.representation === "observed-cutout";
    const texture = isObserved
      ? createObservedGalaxyMarkerTexture(definition)
      : definition.representation === "derived-model"
        ? createMilkyWayModelTexture()
        : createClusterGatewayTexture();
    let marker: Object3D;
    if (definition.kind === "cluster") {
      marker = new Sprite(
        new SpriteMaterial({
          map: texture,
          color: "#ffffff",
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
          toneMapped: false,
        }),
      );
      marker.scale.setScalar(1.15);
    } else if (definition.morphology) {
      // Unlike a Sprite, this plate stays fixed in the J2000 frame as the camera moves.
      // A single 30x magnification keeps relative D26 sizes honest.
      const sizeMpc = (definition.morphology.physicalMajorKpc / 1_000) * 1.35 * 30;
      marker = new Mesh(
        new PlaneGeometry(sizeMpc, sizeMpc),
        new MeshBasicMaterial({
          map: texture,
          color: "#ffffff",
          transparent: true,
          side: DoubleSide,
          depthTest: true,
          depthWrite: false,
          blending: isObserved ? NormalBlending : AdditiveBlending,
          toneMapped: false,
        }),
      );
      orientLocalVolumeOverview(marker, definition);
    } else {
      marker = new Group();
    }
    marker.renderOrder = 4;
    const label = this.createLabel(
      `${definition.name} · ${formatPilotDistance(definition.distanceMpc)}`,
      index % 2 === 0 ? -0.58 : 0.58,
      definition.kind === "cluster" ? 2.4 : 1.9,
      0.3,
    );
    root.add(marker, label);
    return { root, texture, marker, label };
  }

  private createLocalVolumeDetail(
    definition: LocalVolumePilotObject,
    marker: Object3D,
    overviewLabel: Sprite,
  ): LocalVolumeVisual | undefined {
    const morphology = definition.morphology;
    if (!morphology) return undefined;

    if (definition.representation === "derived-model") {
      const model = createMilkyWayLocalModel(morphology.physicalMajorKpc / 1_000);
      const detail = model.root;
      const galacticNorth = sphericalDirection(192.859_48, 27.128_25);
      const galacticCentre = sphericalDirection(definition.raDegrees, definition.decDegrees);
      const galacticEast = galacticNorth.clone().cross(galacticCentre).normalize();
      detail.quaternion.setFromRotationMatrix(
        new Matrix4().makeBasis(galacticCentre, galacticEast, galacticNorth),
      );
      detail.visible = false;
      return {
        definition,
        detail,
        fieldSizeMpc: (morphology.physicalMajorKpc / 1_000) * 1.35,
        marker,
        overviewLabel,
        north: galacticCentre,
        focusDirection: galacticNorth,
        ownedTextures: [model.texture],
      };
    }

    const observation = definition.observation;
    if (!observation) return undefined;
    const fieldSizeMpc = angularSizeToPhysicalMpc(
      definition.distanceMpc,
      observation.fieldOfViewDegrees,
    );
    const detail = new Group();
    const texture = this.loadTexture(observation.imagePath);
    const plate = new Mesh(
      new PlaneGeometry(fieldSizeMpc, fieldSizeMpc),
      new MeshBasicMaterial({
        map: texture,
        color: "#ffffff",
        side: DoubleSide,
        depthWrite: true,
        toneMapped: false,
      }),
    );
    plate.renderOrder = 2;
    detail.add(plate);

    const border = createRectangleLine(fieldSizeMpc, fieldSizeMpc, "#81a9c6", 0.72);
    border.position.z = fieldSizeMpc * 0.002;
    detail.add(border);

    if (morphology.positionAngleDegrees != null) {
      const majorMpc = morphology.physicalMajorKpc / 1_000;
      const isophote = createEllipseLine(
        majorMpc,
        majorMpc * morphology.axisRatio,
        "#8de6ff",
        0.88,
      );
      isophote.rotation.z = Math.PI / 2 + (morphology.positionAngleDegrees * Math.PI) / 180;
      isophote.position.z = fieldSizeMpc * 0.004;
      detail.add(isophote);
    }

    const radial = sphericalDirection(definition.raDegrees, definition.decDegrees);
    const east = sphericalEast(definition.raDegrees);
    const north = sphericalNorth(definition.raDegrees, definition.decDegrees);
    const west = east.multiplyScalar(-1);
    detail.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(west, north, radial));
    detail.visible = false;
    return {
      definition,
      detail,
      fieldSizeMpc,
      marker,
      overviewLabel,
      north,
      focusDirection: radial,
    };
  }

  private updateLocalVolumeLod() {
    const viewportHeight = Math.max(this.container.clientHeight, 1);
    const fovScale = 2 * Math.tan((this.camera.fov * Math.PI) / 360);
    const focusedVisual = this.focusedItemId
      ? this.items.get(this.focusedItemId)?.localVolumeVisual
      : undefined;
    const isolateFocused = this.activeGroup === "local-volume" && focusedVisual != null;
    if (this.localVolumeGuides) this.localVolumeGuides.visible = !isolateFocused;
    for (const overview of this.localVolumeGatewayOverviews) overview.visible = !isolateFocused;
    for (const definition of LOCAL_VOLUME_PILOT_OBJECTS) {
      const root = this.items.get(definition.id)?.root;
      if (root) root.visible = !isolateFocused || definition.id === this.focusedItemId;
    }
    for (const visual of this.localVolumeVisuals) {
      const worldPosition = new Vector3();
      visual.detail.getWorldPosition(worldPosition);
      const distance = Math.max(this.camera.position.distanceTo(worldPosition), 0.000_001);
      const projectedPixels = (visual.fieldSizeMpc / (distance * fovScale)) * viewportHeight;
      const isFocused =
        this.activeGroup === "local-volume" && this.focusedItemId === visual.definition.id;
      visual.detail.visible =
        this.activeGroup === "local-volume" &&
        (isFocused || (!isolateFocused && projectedPixels >= 28));
      visual.marker.visible = !isolateFocused && !isFocused && projectedPixels < 180;
      visual.overviewLabel.visible = !isolateFocused && !isFocused && projectedPixels < 260;
    }
  }

  private async createMilkyWayGroup() {
    const groupRoot = this.groupRoots.get("milky-way");
    if (!groupRoot) return;
    const gaiaSky39Set = await createGaiaSky39MilkyWayComparisonSet();
    const visuals = [
      createCurrentMilkyWayComparison(),
      createArtisticMilkyWayComparison(),
      await createGaiaSkyMilkyWayComparison(),
      await createGaiaSkyParticleMilkyWayComparison(),
      await createGaiaDr3HybridMilkyWayComparison(),
      await createGaiaSkyHazeMilkyWayComparison(),
      ...gaiaSky39Set,
    ];

    visuals.forEach((visual, index) => {
      const definition = VISUAL_LAB_MILKY_WAY_VARIANTS[index];
      visual.root.position.x = (index - (visuals.length - 1) / 2) * MILKY_WAY_COMPARISON_SPACING;
      if (GAIA_SKY_MEDIUM_VARIANT_IDS.has(definition.id)) {
        visual.spinTarget.scale.set(
          GAIA_SKY_MEDIUM_DISPLAY_SCALE,
          -GAIA_SKY_MEDIUM_DISPLAY_SCALE,
          GAIA_SKY_MEDIUM_DISPLAY_SCALE,
        );
      }
      const label =
        definition.id === "milky-way-artistic"
          ? "ESO · NASA/JPL-Caltech/ESO/R. Hurt"
          : definition.name;
      visual.root.add(this.createLabel(label, -3.05));
      groupRoot.add(visual.root);
      this.items.set(definition.id, {
        id: definition.id,
        root: visual.root,
        spinTarget: visual.spinTarget,
        ownedTextures: visual.textures,
      });
    });
  }

  private createStarModel(definition: VisualLabStarSample, surface: Texture) {
    const root = new Group();
    const readableRadius = Math.min(
      1.72,
      Math.max(0.58, 0.62 + Math.log2(definition.radiusSolar + 1) * 0.42),
    );
    const figure = resolveStellarFigure(definition.id, definition.radiusSolar, readableRadius);
    const roche = definition.rocheMassRatio;
    const visual = createResolvedStarVisual({
      surface: roche !== undefined ? getStellarSurfaceDetail("overview") : surface,
      surfaceRadiusFactor: roche !== undefined ? rocheSurface(roche) : undefined,
      tint: definition.color,
      radius: readableRadius,
      axisRatios: figure.axisRatios,
      gravityDarkening: getStellarGravityDarkening(definition.id),
      seed: definition.seed ?? definition.id,
      temperatureKelvin: definition.temperatureKelvin,
      segments: definition.segments,
      effects: this.starEffects,
      appearance: definition.appearance,
    });
    const mesh = visual.photosphere;
    if (roche !== undefined) {
      mesh.geometry.computeBoundingBox();
      visual.setOpacity(1);
    }
    root.add(
      visual.distantGlow,
      visual.corona,
      mesh,
      this.createLabel(
        `${definition.name} · ${definition.temperatureKelvin.toLocaleString()} K`,
        -1.75,
      ),
    );
    return { root, mesh, visual };
  }

  private createL3StarGroup() {
    const root = this.groupRoots.get("l3-stars");
    if (!root) return;
    const coreTexture = createCatalogueStarTexture("core");
    const haloTexture = createCatalogueStarTexture("halo");
    const colors = ["#fff0c8", "#dcecff", "#a9c9ff", "#ffad7b", "#ffe2aa"] as const;
    let seed = 0x13a7_5eed;
    const random = () => {
      seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
      return seed / 0x1_0000_0000;
    };

    for (let index = 0; index < 96; index += 1) {
      const angle = random() * Math.PI * 2;
      const radius = Math.pow(random(), 1.7);
      const position = new Vector3(
        Math.cos(angle) * radius * 7.2,
        Math.sin(angle) * radius * 5.2,
        (random() - 0.5) * 2.4,
      );
      const brightnessRoll = random();
      const brightnessBin: 0 | 1 | 2 = brightnessRoll < 0.2 ? 0 : brightnessRoll < 0.58 ? 1 : 2;
      const color = colors[Math.floor(random() * colors.length)];
      const halo = new Sprite(
        new SpriteMaterial({
          map: haloTexture,
          color,
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
          toneMapped: false,
        }),
      );
      const core = new Sprite(
        new SpriteMaterial({
          map: coreTexture,
          color,
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
          toneMapped: false,
        }),
      );
      halo.position.copy(position);
      core.position.copy(position);
      halo.renderOrder = 2;
      core.renderOrder = 3;
      root.add(halo, core);
      this.l3StarPreviewLayers.push({ core, halo, brightnessBin });
    }
    root.add(this.createLabel("L3 rich stars · dense overlap preview", -6.1));
    this.items.set("l3-star-preview", { id: "l3-star-preview", root });
    this.updateL3StarPreview();
  }

  private updateL3StarPreview() {
    const viewportHeight = Math.max(this.container.clientHeight, 1);
    const settings = this.atlasVisualSettings.l3Stars;
    for (const { core, halo, brightnessBin } of this.l3StarPreviewLayers) {
      const distance = this.camera.position.distanceTo(core.position);
      const coreSize = worldSizeForScreenPixels(
        distance,
        this.camera.fov,
        viewportHeight,
        RICH_CATALOGUE_STAR_STYLE.visualCorePixels[brightnessBin] * settings.radiusScale,
      );
      const haloSize = worldSizeForScreenPixels(
        distance,
        this.camera.fov,
        viewportHeight,
        RICH_CATALOGUE_STAR_STYLE.visualHaloPixels[brightnessBin] * settings.radiusScale,
      );
      core.scale.setScalar(coreSize);
      halo.scale.setScalar(haloSize);
      core.material.opacity =
        RICH_CATALOGUE_STAR_STYLE.visualCoreOpacities[brightnessBin] * settings.brightness;
      halo.material.opacity =
        RICH_CATALOGUE_STAR_STYLE.visualHaloOpacities[brightnessBin] * settings.brightness;
    }
  }

  private createConstellationGroup() {
    const root = this.groupRoots.get("constellations");
    if (!root) return;
    const positions = [
      new Vector3(-5.2, 3.2, 0),
      new Vector3(-2.8, 1.7, 0),
      new Vector3(-0.8, 0.3, 0),
      new Vector3(1.2, 0.1, 0),
      new Vector3(3.2, -0.2, 0),
      new Vector3(5.1, 2.4, 0),
      new Vector3(-0.3, -3.2, 0),
      new Vector3(2.4, -3.5, 0),
    ];
    const segments = [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [2, 6],
      [3, 7],
    ] as const;
    const linePositions = segments.flatMap(([from, to]) => [
      ...positions[from].toArray(),
      ...positions[to].toArray(),
    ]);
    const lineGeometry = new BufferGeometry();
    lineGeometry.setAttribute("position", new Float32BufferAttribute(linePositions, 3));
    this.constellationPreviewLines = new LineSegments(
      lineGeometry,
      new LineBasicMaterial({
        color: new Color("#6fe9ff"),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    root.add(this.constellationPreviewLines);
    const markerTexture = createStarMarkerTexture();
    positions.forEach((position, index) => {
      const star = new Sprite(
        new SpriteMaterial({
          map: markerTexture,
          color: index % 3 === 0 ? "#ffd6a2" : "#d9ecff",
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
          toneMapped: false,
        }),
      );
      star.position.copy(position);
      root.add(star);
      this.constellationPreviewStars.push(star);
    });
    root.add(this.createLabel("Orion sample · L2 constellation treatment", -5.2));
    this.items.set("constellation-preview", { id: "constellation-preview", root });
    this.updateConstellationPreview();
  }

  private updateConstellationPreview() {
    const settings = this.atlasVisualSettings.constellation;
    if (this.constellationPreviewLines?.material instanceof LineBasicMaterial) {
      this.constellationPreviewLines.material.opacity = Math.min(1, 0.46 * settings.lineBrightness);
    }
    const scale = settings.starDiameterPixels * 0.16;
    for (const star of this.constellationPreviewStars) {
      star.scale.setScalar(scale);
      star.material.opacity = Math.min(1, 0.88 * settings.starBrightness);
    }
  }

  private createOrbitGroup() {
    const root = this.groupRoots.get("orbits");
    if (!root) return;
    const segmentCount = 256;
    for (let index = 0; index <= segmentCount; index += 1) {
      const angle = (index / segmentCount) * Math.PI * 2;
      this.orbitPreviewPath.push(new Vector3(Math.cos(angle) * 7, Math.sin(angle) * 4.2, 0));
    }
    const guidePositions: number[] = [];
    for (let index = 0; index < segmentCount; index += 1) {
      guidePositions.push(
        ...this.orbitPreviewPath[index].toArray(),
        ...this.orbitPreviewPath[index + 1].toArray(),
      );
    }
    const guideGeometry = new BufferGeometry();
    guideGeometry.setAttribute("position", new Float32BufferAttribute(guidePositions, 3));
    this.orbitPreviewGuide = new LineSegments(
      guideGeometry,
      new LineBasicMaterial({ color: "#5d9ac2", transparent: true, depthWrite: false }),
    );
    this.orbitPreviewBody = new Mesh(
      new SphereGeometry(0.28, 32, 20),
      new MeshBasicMaterial({ color: "#ffd092", toneMapped: false }),
    );
    root.add(this.orbitPreviewGuide, this.orbitPreviewBody);
    root.add(this.createLabel("Orbit + directional motion trail", -5.4));
    this.items.set("orbit-preview", {
      id: "orbit-preview",
      root,
      spinTarget: this.orbitPreviewBody,
    });
    this.updateOrbitPreviewAppearance();
  }

  private updateOrbitPreviewAppearance() {
    if (this.orbitPreviewGuide?.material instanceof LineBasicMaterial) {
      const brightness = this.atlasVisualSettings.orbit.orbitBrightness;
      this.orbitPreviewGuide.material.color.set("#5d9ac2").multiplyScalar(Math.max(0, brightness));
      this.orbitPreviewGuide.material.opacity = 0.34 * Math.min(1, brightness);
      const blending = brightness > 1 ? AdditiveBlending : NormalBlending;
      if (this.orbitPreviewGuide.material.blending !== blending) {
        this.orbitPreviewGuide.material.blending = blending;
        this.orbitPreviewGuide.material.needsUpdate = true;
      }
    }
    const root = this.groupRoots.get("orbits");
    if (!root || this.orbitPreviewPath.length === 0) return;
    if (this.orbitPreviewTrail) {
      root.remove(this.orbitPreviewTrail);
      this.orbitPreviewTrail.geometry.dispose();
      const materials = Array.isArray(this.orbitPreviewTrail.material)
        ? this.orbitPreviewTrail.material
        : [this.orbitPreviewTrail.material];
      materials.forEach((material) => material.dispose());
      this.orbitPreviewTrail = undefined;
    }
    const settings = this.atlasVisualSettings.orbit;
    if (!settings.trailEnabled) return;
    const index = Math.floor(this.orbitPreviewPhase * (this.orbitPreviewPath.length - 1));
    const geometry = createOrbitTrailGeometry(
      this.orbitPreviewPath,
      this.orbitPreviewPath[index],
      new Color("#78cfff"),
      settings,
      0.28 * 0.2,
      this.camera.position.clone().sub(root.position),
    );
    this.orbitPreviewTrail = new Mesh(
      geometry,
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: settings.trailOpacity,
        depthTest: true,
        depthWrite: false,
        side: DoubleSide,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
    );
    this.orbitPreviewTrail.renderOrder = 4;
    root.add(this.orbitPreviewTrail);
  }

  private createBlackHoleGroup() {
    const root = this.groupRoots.get("black-hole");
    if (!root) return;
    const sky = this.loadTexture("/assets/gaia-edr3-sky.png");
    if (!sky) return;
    this.blackHoleVisual = createBlackHoleVisual(sky);
    const item = new Group();
    item.add(this.blackHoleVisual.mesh);
    root.add(item);
    this.items.set("sagittarius-a-star", { id: "sagittarius-a-star", root: item });
  }

  private createSkySphere() {
    const texture = this.loadTexture("/assets/gaia-edr3-sky.png");
    const sky = new Mesh(
      new SphereGeometry(180, 48, 24),
      new MeshBasicMaterial({
        map: texture,
        color: new Color("#394653"),
        side: BackSide,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    sky.quaternion.copy(createGaiaSkyQuaternion());
    sky.renderOrder = -20;
    return sky;
  }

  private createLabel(text: string, y: number, width = 3.4, height = 0.5) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 76;
    const context = canvas.getContext("2d");
    if (context) {
      context.font = "600 26px Inter, system-ui, sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillStyle = "rgba(3,7,14,0.76)";
      context.roundRect(10, 8, 492, 60, 10);
      context.fill();
      context.fillStyle = "#dceeff";
      context.fillText(text.toUpperCase(), 256, 39, 472);
    }
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    const sprite = new Sprite(
      new SpriteMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }),
    );
    sprite.position.y = y;
    sprite.scale.set(width, height, 1);
    sprite.renderOrder = 10;
    return sprite;
  }

  private loadTexture(url: string | undefined) {
    if (!url) return null;
    const cached = this.textureCache.get(url);
    if (cached) return cached;
    const texture = this.textureLoader.load(url, (loaded) => {
      loaded.colorSpace = SRGBColorSpace;
    });
    texture.colorSpace = SRGBColorSpace;
    this.textureCache.set(url, texture);
    return texture;
  }

  private loadNeutralStellarTexture(url = "/assets/solar-system-scope-sun-2k.jpg") {
    const key = `neutral:${url}`;
    const cached = this.textureCache.get(key);
    if (cached) return cached;
    const texture = this.textureLoader.load(url, (loaded) => {
      if (this.disposed) return;
      const image = loaded.image as CanvasImageSource & { width: number; height: number };
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return;
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      for (let index = 0; index < pixels.data.length; index += 4) {
        const luminance =
          pixels.data[index] * 0.2126 +
          pixels.data[index + 1] * 0.7152 +
          pixels.data[index + 2] * 0.0722;
        const detail = remapStellarSurfaceLuminance(luminance);
        pixels.data[index] = detail;
        pixels.data[index + 1] = detail;
        pixels.data[index + 2] = detail;
      }
      context.putImageData(pixels, 0, 0);
      loaded.image = canvas as unknown as HTMLImageElement;
      loaded.colorSpace = SRGBColorSpace;
      loaded.needsUpdate = true;
    });
    texture.colorSpace = SRGBColorSpace;
    this.textureCache.set(key, texture);
    return texture;
  }

  private placeItem(
    root: Group,
    index: number,
    count: number,
    columns: number,
    horizontalGap: number,
    verticalGap: number,
  ) {
    const rows = Math.ceil(count / columns);
    const row = Math.floor(index / columns);
    const column = index % columns;
    const itemsInRow = Math.min(columns, count - row * columns);
    root.position.set(
      (column - (itemsInRow - 1) / 2) * horizontalGap,
      ((rows - 1) / 2 - row) * verticalGap,
      0,
    );
  }

  private applyMilkyWayRotation() {
    for (const definition of VISUAL_LAB_MILKY_WAY_VARIANTS) {
      this.items.get(definition.id)?.spinTarget?.rotation.set(0, this.milkyWayRotationRadians, 0);
    }
  }

  private readonly animate = (time: number) => {
    if (this.disposed) return;
    const elapsed = Math.max(0, Math.min((time - this.previousFrameTime) / 1_000, 0.1));
    this.previousFrameTime = time;
    if (this.autoRotate) {
      if (this.activeGroup === "brown-dwarfs")
        for (const preview of this.brownDwarfPreviews) preview.advance(elapsed);
      this.milkyWayRotationRadians =
        (this.milkyWayRotationRadians + elapsed * 0.22) % (Math.PI * 2);
      this.applyMilkyWayRotation();
      for (const item of this.items.values()) {
        if (!MILKY_WAY_ITEM_IDS.has(item.id)) item.spinTarget?.rotateY(elapsed * 0.22);
      }
    }
    for (const item of this.items.values()) item.cloudLayer?.root.rotateY(elapsed * 0.004);
    for (const item of this.items.values()) {
      if (!item.stellarVisual) continue;
      const worldPosition = new Vector3();
      item.root.getWorldPosition(worldPosition);
      const distance = this.camera.position.distanceTo(worldPosition);
      const glowSize = worldSizeForScreenPixels(
        distance,
        this.camera.fov,
        Math.max(this.container.clientHeight, 1),
        this.starEffects.systemGlowPixels,
      );
      item.stellarVisual.setDistantGlow(
        this.activeGroup === "stars" && this.focusedItemId === item.id ? 1 : 0,
        glowSize,
      );
    }
    if (this.orbitPreviewBody && this.orbitPreviewPath.length > 1) {
      this.orbitPreviewPhase = (this.orbitPreviewPhase + elapsed * 0.045) % 1;
      const pathIndex = Math.floor(this.orbitPreviewPhase * (this.orbitPreviewPath.length - 1));
      this.orbitPreviewBody.position.copy(this.orbitPreviewPath[pathIndex]);
      this.orbitPreviewUpdateElapsed += elapsed;
      if (this.activeGroup === "orbits" && this.orbitPreviewUpdateElapsed >= 0.08) {
        this.orbitPreviewUpdateElapsed = 0;
        this.updateOrbitPreviewAppearance();
      }
    }
    this.controls.autoRotate =
      this.autoRotate && (this.activeGroup === "black-hole" || this.activeGroup === "quasars");
    this.controls.update();
    if (this.activeGroup === "quasars") this.quasarScene?.update(time, this.container.clientHeight);
    if (this.activeGroup === "black-hole") {
      this.blackHoleVisual?.update(
        this.camera,
        elapsed,
        this.viewportRightInset / Math.max(this.container.clientWidth, 1),
      );
    }
    if (this.activeGroup === "pulsars") {
      if (this.pulsarPlaying) this.pulsarSeconds += elapsed;
      this.pulsarVisual?.updateNeutronStar(this.pulsarSeconds, 0, 0, true);
    }
    this.flowStudy?.update(
      this.camera,
      this.container.clientHeight,
      this.flowPlaying ? elapsed : 0,
    );
    if (this.activeGroup === "l3-stars") this.updateL3StarPreview();
    if (this.activeGroup === "local-volume") this.updateLocalVolumeLod();
    this.updateLaniakeaSoftField();
    this.skySphere.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
  };

  private resize() {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.clearViewOffset();
    const rightInset = Math.min(this.viewportRightInset, Math.max(0, width - 1));
    if (rightInset > 0) {
      // Move the optical centre into the unobscured canvas area while keeping
      // the renderer full-screen behind the controls.
      this.camera.setViewOffset(width, height, rightInset / 2, 0, width, height);
    } else {
      this.camera.updateProjectionMatrix();
    }
    this.renderer.setSize(width, height, false);
  }
}

function centreLaniakeaDensity(source: Float32Array, intensities: Uint8Array) {
  const centred = source.slice();
  const centroid = new Vector3();
  let totalWeight = 0;
  for (let index = 0; index < intensities.length; index += 1) {
    const weight = 0.25 + intensities[index] / 255;
    centroid.x += source[index * 3] * weight;
    centroid.y += source[index * 3 + 1] * weight;
    centroid.z += source[index * 3 + 2] * weight;
    totalWeight += weight;
  }
  if (totalWeight > 0) centroid.divideScalar(totalWeight);
  for (let index = 0; index < intensities.length; index += 1) {
    centred[index * 3] -= centroid.x;
    centred[index * 3 + 1] -= centroid.y;
    centred[index * 3 + 2] -= centroid.z;
  }
  return centred;
}

function createLaniakeaDensityColors(intensities: Uint8Array, floor: number) {
  const colors = new Float32Array(intensities.length * 3);
  const low = new Color(LANIAKEA_DENSITY_VISUAL.lowDensityColor);
  const high = new Color(LANIAKEA_DENSITY_VISUAL.highDensityColor);
  const working = new Color();
  for (let index = 0; index < intensities.length; index += 1) {
    const strength = intensities[index] / 255;
    working.copy(low).lerp(high, floor + (1 - floor) * Math.pow(strength, 1.4));
    working.toArray(colors, index * 3);
  }
  return colors;
}

function createLaniakeaSplatTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  if (!context) return texture;
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255,255,255,0.95)");
  gradient.addColorStop(0.18, "rgba(255,255,255,0.58)");
  gradient.addColorStop(0.48, "rgba(255,255,255,0.16)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  texture.needsUpdate = true;
  return texture;
}

function angularSizeToPhysicalMpc(distanceMpc: number, angularSizeDegrees: number) {
  return 2 * distanceMpc * Math.tan((angularSizeDegrees * Math.PI) / 360);
}

function sphericalDirection(raDegrees: number, decDegrees: number) {
  const ra = (raDegrees * Math.PI) / 180;
  const dec = (decDegrees * Math.PI) / 180;
  return new Vector3(Math.cos(dec) * Math.cos(ra), Math.sin(dec), Math.cos(dec) * Math.sin(ra));
}

function sphericalEast(raDegrees: number) {
  const ra = (raDegrees * Math.PI) / 180;
  return new Vector3(-Math.sin(ra), 0, Math.cos(ra));
}

function sphericalNorth(raDegrees: number, decDegrees: number) {
  const ra = (raDegrees * Math.PI) / 180;
  const dec = (decDegrees * Math.PI) / 180;
  return new Vector3(-Math.sin(dec) * Math.cos(ra), Math.cos(dec), -Math.sin(dec) * Math.sin(ra));
}

function orientLocalVolumeOverview(marker: Object3D, definition: LocalVolumePilotObject) {
  if (definition.representation === "derived-model") {
    const galacticNorth = sphericalDirection(192.859_48, 27.128_25);
    const galacticCentre = sphericalDirection(definition.raDegrees, definition.decDegrees);
    const galacticEast = galacticNorth.clone().cross(galacticCentre).normalize();
    marker.quaternion.setFromRotationMatrix(
      new Matrix4().makeBasis(galacticCentre, galacticEast, galacticNorth),
    );
    return;
  }

  const radial = sphericalDirection(definition.raDegrees, definition.decDegrees);
  const west = sphericalEast(definition.raDegrees).multiplyScalar(-1);
  const north = sphericalNorth(definition.raDegrees, definition.decDegrees);
  marker.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(west, north, radial));
}

function createRectangleLine(width: number, height: number, color: string, opacity: number) {
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(
      [
        -halfWidth,
        -halfHeight,
        0,
        halfWidth,
        -halfHeight,
        0,
        halfWidth,
        -halfHeight,
        0,
        halfWidth,
        halfHeight,
        0,
        halfWidth,
        halfHeight,
        0,
        -halfWidth,
        halfHeight,
        0,
        -halfWidth,
        halfHeight,
        0,
        -halfWidth,
        -halfHeight,
        0,
      ],
      3,
    ),
  );
  return new LineSegments(
    geometry,
    new LineBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
}

function createEllipseLine(major: number, minor: number, color: string, opacity: number) {
  const ring = new Mesh(
    new RingGeometry(0.485, 0.5, 128),
    new MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: DoubleSide,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  ring.scale.set(major, minor, 1);
  ring.renderOrder = 8;
  return ring;
}

function createMilkyWayLocalModel(majorMpc: number) {
  const texture = createMilkyWayModelTexture();
  const root = new Group();
  const disc = new Mesh(
    new CircleGeometry(majorMpc / 2, 128),
    new MeshBasicMaterial({
      map: texture,
      color: "#d8e8ff",
      transparent: true,
      opacity: 0.9,
      side: DoubleSide,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
  );
  const edge = createEllipseLine(majorMpc, majorMpc, "#8de6ff", 0.9);
  edge.position.z = majorMpc * 0.004;
  root.add(disc, edge);
  return { root, texture };
}

function createMilkyWayModelTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  if (!context) return texture;

  context.translate(256, 256);
  const disc = context.createRadialGradient(0, 0, 4, 0, 0, 248);
  disc.addColorStop(0, "rgba(255,244,220,0.98)");
  disc.addColorStop(0.12, "rgba(218,231,255,0.86)");
  disc.addColorStop(0.7, "rgba(112,164,224,0.24)");
  disc.addColorStop(1, "rgba(35,72,126,0)");
  context.fillStyle = disc;
  context.beginPath();
  context.arc(0, 0, 250, 0, Math.PI * 2);
  context.fill();
  context.lineCap = "round";
  for (let arm = 0; arm < 4; arm += 1) {
    context.beginPath();
    for (let step = 0; step <= 150; step += 1) {
      const progress = step / 150;
      const angle = arm * (Math.PI / 2) + progress * Math.PI * 2.25;
      const radius = 22 + progress * 214;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (step === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.strokeStyle = "rgba(188,220,255,0.28)";
    context.lineWidth = 15;
    context.stroke();
  }
  texture.needsUpdate = true;
  return texture;
}

function createDistanceGuide(radiusMpc: number) {
  const segments = 192;
  const positions: number[] = [];
  for (let index = 0; index < segments; index += 1) {
    const from = (index / segments) * Math.PI * 2;
    const to = ((index + 1) / segments) * Math.PI * 2;
    positions.push(
      Math.cos(from) * radiusMpc,
      0,
      Math.sin(from) * radiusMpc,
      Math.cos(to) * radiusMpc,
      0,
      Math.sin(to) * radiusMpc,
    );
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  const guide = new Group();
  guide.add(
    new LineSegments(
      geometry,
      new LineBasicMaterial({
        color: radiusMpc >= 10 ? "#73465c" : "#315d73",
        transparent: true,
        opacity: radiusMpc === 20 ? 0.34 : 0.24,
        depthWrite: false,
      }),
    ),
  );
  return guide;
}

function createObservedGalaxyMarkerTexture(definition: LocalVolumePilotObject) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const observation = definition.observation;
  const morphology = definition.morphology;
  if (!context || !observation || !morphology) return texture;

  const image = document.createElement("img");
  image.decoding = "async";
  image.addEventListener(
    "load",
    () => {
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const source = context.getImageData(0, 0, canvas.width, canvas.height);
      const output = context.createImageData(canvas.width, canvas.height);
      const width = canvas.width;
      const height = canvas.height;
      const luminance = new Float32Array(width * height);
      const integral = new Float32Array((width + 1) * (height + 1));
      const backgroundSamples: number[] = [];

      for (let y = 0; y < height; y += 1) {
        let rowSum = 0;
        for (let x = 0; x < width; x += 1) {
          const pixel = (y * width + x) * 4;
          const value =
            source.data[pixel] * 0.2126 +
            source.data[pixel + 1] * 0.7152 +
            source.data[pixel + 2] * 0.0722;
          luminance[y * width + x] = value;
          rowSum += value;
          integral[(y + 1) * (width + 1) + x + 1] = integral[y * (width + 1) + x + 1] + rowSum;
          if ((x < 32 || x >= width - 32 || y < 32 || y >= height - 32) && x % 4 === 0) {
            backgroundSamples.push(value);
          }
        }
      }
      backgroundSamples.sort((left, right) => left - right);
      const background = backgroundSamples[Math.floor(backgroundSamples.length / 2)] ?? 0;
      const positionAngle = morphology.positionAngleDegrees ?? 0;
      const theta = ((90 - positionAngle) * Math.PI) / 180;
      const cosTheta = Math.cos(theta);
      const sinTheta = Math.sin(theta);
      const majorRadius = width / (2 * 1.35);
      const minorRadius = majorRadius * Math.max(morphology.axisRatio, 0.12);
      const blurRadius = 4;

      for (let y = 0; y < height; y += 1) {
        const minY = Math.max(0, y - blurRadius);
        const maxY = Math.min(height - 1, y + blurRadius);
        for (let x = 0; x < width; x += 1) {
          const minX = Math.max(0, x - blurRadius);
          const maxX = Math.min(width - 1, x + blurRadius);
          const integralWidth = width + 1;
          const sum =
            integral[(maxY + 1) * integralWidth + maxX + 1] -
            integral[minY * integralWidth + maxX + 1] -
            integral[(maxY + 1) * integralWidth + minX] +
            integral[minY * integralWidth + minX];
          const smooth = sum / ((maxX - minX + 1) * (maxY - minY + 1));
          const dx = x - width / 2;
          const dy = y - height / 2;
          const majorOffset = dx * cosTheta + dy * sinTheta;
          const minorOffset = -dx * sinTheta + dy * cosTheta;
          const radius = Math.hypot(
            majorOffset / (majorRadius * 1.08),
            minorOffset / (minorRadius * 1.28),
          );
          const mask = clamp01((1.08 - radius) / 0.18);
          const index = y * width + x;
          const pointSignal = luminance[index] - background;
          const diffuseSignal = smooth - background;
          const alpha =
            mask * clamp01((diffuseSignal - 0.8) / 17 + Math.max(0, pointSignal - 18) / 105);
          const displayLuminance = Math.max(0, Math.min(255, 52 + pointSignal * 4.2));
          const pixel = index * 4;
          output.data[pixel] = displayLuminance;
          output.data[pixel + 1] = displayLuminance;
          output.data[pixel + 2] = displayLuminance;
          output.data[pixel + 3] = Math.round(alpha * 255);
        }
      }

      context.putImageData(output, 0, 0);
      texture.needsUpdate = true;
    },
    { once: true },
  );
  image.src = observation.imagePath;
  return texture;
}

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

function createClusterGatewayTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  if (!context) return texture;

  const haze = context.createRadialGradient(128, 128, 4, 128, 128, 118);
  haze.addColorStop(0, "rgba(172,221,238,0.3)");
  haze.addColorStop(0.38, "rgba(121,189,214,0.12)");
  haze.addColorStop(1, "rgba(84,142,166,0)");
  context.fillStyle = haze;
  context.fillRect(0, 0, 256, 256);
  for (let index = 0; index < 42; index += 1) {
    const angle = index * 2.399_963;
    const radius = 9 + Math.sqrt(index / 42) * 90;
    const x = 128 + Math.cos(angle) * radius;
    const y = 128 + Math.sin(angle) * radius * 0.72;
    const size = index % 7 === 0 ? 4.2 : 2.2;
    context.beginPath();
    context.arc(x, y, size, 0, Math.PI * 2);
    context.fillStyle = index % 5 === 0 ? "#ffffff" : "#8dc9de";
    context.fill();
  }
  texture.needsUpdate = true;
  return texture;
}

function formatPilotDistance(distanceMpc: number) {
  return `${distanceMpc < 0.1 ? distanceMpc.toFixed(2) : distanceMpc.toFixed(1)} Mpc`;
}

function mapRingTextureRadially(geometry: RingGeometry, innerRadius: number, outerRadius: number) {
  const positions = geometry.attributes.position;
  const uvs = geometry.attributes.uv;
  const radialSpan = outerRadius - innerRadius;
  for (let index = 0; index < positions.count; index += 1) {
    const radius = Math.hypot(positions.getX(index), positions.getY(index));
    uvs.setXY(index, Math.max(0, Math.min(1, (radius - innerRadius) / radialSpan)), 0.5);
  }
  uvs.needsUpdate = true;
}

function createProceduralRingTexture(profile: RingProfile) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 4;
  const context = canvas.getContext("2d");
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  if (!context || profile.kind !== "procedural radial model") return texture;

  const pixels = context.createImageData(canvas.width, canvas.height);
  const span = profile.outerRadius - profile.innerRadius;
  for (let x = 0; x < canvas.width; x += 1) {
    const radius = profile.innerRadius + ((x + 0.5) / canvas.width) * span;
    const band = profile.bands.find(
      (candidate) => radius >= candidate.innerRadius && radius <= candidate.outerRadius,
    );
    const color = new Color(band?.color ?? "#000000");
    for (let y = 0; y < canvas.height; y += 1) {
      const offset = (y * canvas.width + x) * 4;
      pixels.data[offset] = Math.round(color.r * 255);
      pixels.data[offset + 1] = Math.round(color.g * 255);
      pixels.data[offset + 2] = Math.round(color.b * 255);
      pixels.data[offset + 3] = Math.round((band?.opacity ?? 0) * 255);
    }
  }
  context.putImageData(pixels, 0, 0);
  texture.needsUpdate = true;
  return texture;
}

function createCatalogueStarTexture(kind: "core" | "halo") {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  const texture = new CanvasTexture(canvas);
  if (!context) return texture;
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (kind === "core") {
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.18, "rgba(255,255,255,1)");
    gradient.addColorStop(0.48, "rgba(255,255,255,0.8)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
  } else {
    gradient.addColorStop(0, "rgba(255,255,255,0.72)");
    gradient.addColorStop(0.16, "rgba(255,255,255,0.38)");
    gradient.addColorStop(0.5, "rgba(255,255,255,0.1)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  texture.needsUpdate = true;
  return texture;
}

function createStarMarkerTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  if (!context) return texture;
  const glow = context.createRadialGradient(64, 64, 1, 64, 64, 62);
  glow.addColorStop(0, "rgba(255,255,255,1)");
  glow.addColorStop(0.12, "rgba(255,255,255,0.96)");
  glow.addColorStop(0.42, "rgba(190,225,255,0.34)");
  glow.addColorStop(1, "rgba(140,205,255,0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, 128, 128);
  texture.needsUpdate = true;
  return texture;
}
