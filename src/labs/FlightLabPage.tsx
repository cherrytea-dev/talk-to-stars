import "./mobileFlight.css";
import { flushSync } from "react-dom";
import { MobileFlight, NavigatorHandle, NavigatorActions } from "./MobileFlight";
import type { TouchTarget } from "../engine/rendering/touchPicking";
import {
  EXOMOON_CANDIDATES_BY_ID,
  EXOMOON_SYSTEMS_BY_ID,
  exomoonTargetKind,
  type ExtrasolarBody,
} from "../features/stellar/exomoonCatalog";
import { ObjectPhenomena, RelatedReplay } from "./ReplayDiscovery";
import { EVENT_REPLAYS, findEventReplay, type EventReplay } from "../features/replay/eventReplay";
import { isFormationReplayTarget } from "../features/replay/formationReplay";
import {
  getCometEphemerisCoverage,
  getCometState,
  isCometId,
} from "../features/solar/cometEphemeris";
import {
  diameterComparison,
  formatDiameterRatio,
  planetaryDiameterComparison,
  type PlanetaryComparisonBody,
} from "./diameterComparison";
import { getStellarFigureProfile } from "../features/stellar/stellarFigureCatalog";
import { QUASAR_HOST } from "../features/extragalactic/quasarHost";
import { quasarAtlasView } from "../features/extragalactic/quasarAtlasView";
import { CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID } from "../features/cosmos/constellationSkyFigures";
import { resolveConstellationName } from "../features/cosmos/constellationNames";
import { ExoplanetAppearanceDisclosure } from "../features/stellar/ExoplanetAppearanceDisclosure";
import { StellarAppearanceFacts } from "../features/stellar/StellarAppearanceFacts";
import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";

import { RecentDiscoveries } from "../features/discoveries/RecentDiscoveries";
import { discoveries } from "../features/discoveries/discoveries";
import { LensStudy } from "../features/discoveries/LensStudy";
import { AUTHOR_MODE_KEY, authorMode } from "../app/authorMode";
import { DEFAULT_ATLAS_VISUAL_SETTINGS } from "../features/atlas/atlasVisualPreferences";
import { APP_VERSION } from "../app/appVersion";
import { formatDistance, formatSolarMultiple } from "../app/format";
import { querySystemTarget } from "../features/query/querySystemPresentation";
import { BinaryMassTransferDetails } from "../features/compact-objects/BinaryMassTransferDetails";
import {
  irradiationStudyFor,
  irradiationOverviewId,
} from "../features/compact-objects/irradiationStudies";
import { CataloguedStellarStructureCard } from "../features/stellar/CataloguedStellarStructureCard";
import {
  parseStellarTopologyTargetId,
  getStellarSubsystemTarget,
  stellarTopologyTargetId,
  canNavigateStellarEntity,
  getStellarSourceNavigationTarget,
} from "../features/stellar/stellarSystemTargets";
import type { CataloguedStellarStructure } from "../features/stellar/cataloguedStellarSystemTypes";
import {
  buildNavigatorTree,
  enrichedKnownSystemPlanets,
  normalizeNavigatorSearch,
  countNavigatorObjects,
  flattenNavigatorTree,
  findNavigatorTarget,
  getDefaultExpandedNavigatorIds,
  type CatalogMode,
  type CatalogScope,
  type NavigatorEntity,
  type NavigatorNode,
} from "../catalog/navigatorTree";
import {
  buildGlobalNavigatorSearchTree,
  searchGlobalNavigatorTree,
  getNavigatorEntityTypeLabel,
  type GlobalNavigatorSearchResult,
} from "../catalog/globalNavigatorSearch";
import {
  loadSavedNavigatorTargets,
  saveSavedNavigatorTargets,
  type SavedNavigatorTarget,
} from "../catalog/savedNavigatorTargets";
import { isLocalSolarLevel } from "../features/atlas/atlasLevels";
import {
  DEFAULT_ATLAS_HOST_CHAIN,
  getAtlasHostId,
  getAtlasHostName,
  getAtlasHostPath,
} from "../features/atlas/atlasHostChain";
import {
  areConstellationLayersAvailable,
  CONSTELLATION_STELLAR_OBJECTS_BY_ID,
} from "../features/cosmos/constellationCatalog";
import { CONSTELLATION_NAVIGATION_TARGETS_BY_ID } from "../features/cosmos/constellationSkyFigures";
import {
  getGalacticLandmarkDistanceLightYears,
  type GalacticLandmark,
} from "../features/cosmos/galacticLandmarks";
import {
  ATLAS_LANDMARKS_BY_ID as GALACTIC_LANDMARKS_BY_ID,
  formatBlackHoleMass,
  M33_NUCLEAR_BLACK_HOLE_NOTE,
  M33_NUCLEAR_LIMIT_SOURCE,
  getBlackHolesForGalaxy,
} from "../features/cosmos/blackHoleCatalog";
import { GALACTIC_CENTRE_SYSTEM_ID } from "../features/galactic-centre/galacticCentreCatalog";
import { CRAB_NEBULA, CRAB_SITELLE } from "../features/cosmos/crabNebula";
import {
  getGalaxyDistanceLightYears,
  LOCAL_GROUP_OBJECTS_BY_ID,
  type GalaxyObject,
} from "../features/cosmos/localGroupCatalog";
import { LOCAL_GROUP_RUNTIME_GALAXIES_BY_ID } from "../features/extragalactic/localGroupRuntimeGalaxyCatalog";
import { LOCAL_VOLUME_GALAXIES_BY_ID } from "../features/extragalactic/localVolumeRuntimeCatalog";
import {
  CLUSTER_SCALE_GALAXIES_BY_ID,
  CLUSTER_SCALE_STRUCTURES_BY_ID,
  type ClusterScaleStructure,
} from "../features/extragalactic/clusterScaleCatalog";
import { SUPERCLUSTER_BASIN_ENTITIES_BY_ID } from "../features/cosmology/superclusterBasinCatalog";
import {
  SMC_CEPHEID_DENSITY_RADIAL_KERNEL_PARSECS,
  SMC_CEPHEID_DENSITY_SAMPLE_COUNT,
  SMC_CEPHEID_DENSITY_SKY_KERNEL_PARSECS,
} from "../features/extragalactic/smcCepheidDensityModel";
import {
  SMC_RESOLVED_CEPHEID_SNAPSHOT,
  SMC_RESOLVED_CEPHEID_UNCERTAINTY_PARSECS,
} from "../features/extragalactic/smcResolvedCepheids";
import {
  isInsideMeowsaDiscoveryZone,
  isMeowsaSystemObject,
  KOTIKA_PLANET_ID,
  MEOWSA_HOST_GALAXY_ID,
} from "../features/fictional/meowsaSystem";
import { createKotikaLandingHref } from "../easter-eggs/kotika/kotikaLandingRoute";
import type { FlightLab } from "../engine/rendering/FlightLab";
import type { FlightLabState } from "../engine/rendering/types";
import { createFlightPanelStore, type FlightPanelStore } from "./flightPanelStore";
import { createFlightUrl, readFlightSnapshot } from "../engine/state/urlState";
import {
  getInitialCataloguedSystemId,
  getInitialStellarRuntimeObjects,
} from "./stellarRuntimeCatalog";
import { AU_KM, SOLAR_OBJECTS, SOLAR_OBJECTS_BY_ID } from "../features/solar/solarCatalog";
import {
  MODEL_END_ISO,
  MODEL_FRAME,
  MODEL_SOURCE_URL,
  MODEL_START_ISO,
} from "../features/solar/jplApproximate";
import { OUTER_SOLAR_LAYERS } from "../features/solar/outerSolarSystem";
import { ReplayTimeline } from "./ReplayTimeline";
import { getAtlasReplayTimeline } from "../features/replay/atlasReplay";
import { isMissionReplaySpacecraftId } from "../features/solar/spacecraftEphemeris";
import {
  isSmallBodyInspectionSatellite,
  SATELLITE_CATALOG_BY_ID,
} from "../features/solar/satelliteCatalog";
import { getSmallBodyAppearanceProfile } from "../features/solar/smallBodyAppearance";
import type { CelestialFigureDefinition } from "../features/celestial/celestialFigure";
import { SOLAR_FIGURES } from "../features/solar/solarFigureCatalog";
import { getVisualSatelliteOrbitScale, type SolarScaleMode } from "../features/solar/solarScale";
import { VISUAL_ASSETS_BY_ID } from "../features/solar/assetManifest";
import {
  GAIA_SKY_SOURCE_URL,
  getSurfaceProfile,
  PLANETARY_FACT_SHEET_URL,
  SOLAR_VISUALS,
} from "../features/solar/solarVisualCatalog";
import { SOLAR_ROTATIONS } from "../features/solar/solarRotationCatalog";
import {
  GAIA_REFERENCE_EPOCH,
  getAbsoluteMagnitudeG,
  getEstimatedStellarRadiusSolar,
  getStellarColor,
  getStellarDistance,
  STELLAR_OBJECTS,
  STELLAR_OBJECTS_BY_ID,
  type StellarObject,
} from "../features/stellar/stellarCatalog";
import { ExoplanetMeasurements } from "../features/stellar/ExoplanetMeasurements";
import { AstronomicalSymbol } from "./AstronomicalSymbol";
import {
  fetchGaiaSource,
  gaiaApiSourceToStellarObject,
  getStreamedCatalogueLabel,
} from "../features/stellar/gaiaApi";
import {
  fetchGaiaDr4Evidence,
  GAIA_DR4_ARCHIVE_URL,
  type GaiaDr4Evidence,
} from "../features/stellar/gaiaDr4Catalog";
import { NeutronStarCard } from "../features/neutron-stars/NeutronStarCard";
import { confirmedPlanetCount, planetCountLabel } from "../features/query/systemPlanetCounts";
import { NASA_EXOPLANET_ARCHIVE_SOURCE_URL } from "../features/stellar/exoplanetPilotCatalog";
import { PARSEC_LIGHT_YEARS } from "../features/stellar/coordinates";
import { ObservableUniverseControls } from "../features/cosmology/ObservableUniverseControls";
import {
  getCurrentSystemComponentModels,
  getCurrentSystemMotionModel,
  getCurrentSystemPlanets,
  getCurrentSystemStars,
  isPlanetarySystemRoot,
} from "../features/celestial/currentCelestialSystemSelectors";
import { getSolarNavigationHostId } from "../features/solar/solarSystemTopology";
import {
  ALL_KNOWN_EXOPLANETS_BY_ID,
  KNOWN_STELLAR_SYSTEMS_BY_ID,
  type ExoplanetObject,
  type KnownStellarSystem,
} from "../features/stellar/stellarSystemCatalog";
import type {
  CataloguedStellarSystem,
  MaterializedCataloguedStellarSystem,
} from "../features/stellar/cataloguedStellarSystem";
import {
  buildClusterScaleStructureDataSections,
  buildSuperclusterBasinDataSections,
  buildExoplanetDataSections,
  buildGalaxyDataSections,
  buildLandmarkDataSections,
  buildSolarObjectDataSections,
  buildGaiaDr4DataSection,
  buildStellarObjectDataSections,
  type ObjectDataSection,
} from "./objectDataSources";

interface HoveredObject {
  id: string;
  clientX: number;
  clientY: number;
  stellarPreview?: StellarObject;
}

type AtlasTransitionDirection = "outward" | "inward" | null;
const CatalogueQueryPanel = lazy(() =>
  import("../features/query/CatalogueQueryPanel").then((module) => ({
    default: module.CatalogueQueryPanel,
  })),
);

type NavigatorView = "recent" | "explore" | "saved" | "playable" | "queries";

interface AtlasTransitionSample {
  key: string;
  progress: number;
}

type PanelKey =
  "navigator" | "chat" | "object" | "view" | "time" | "camera" | "guide" | "technical";

type PanelVisibility = Record<PanelKey, boolean>;

const PANEL_STORAGE_KEY = "space-travel:panels";
const DEFAULT_PANEL_VISIBILITY: PanelVisibility = {
  navigator: true,
  chat: false,
  object: true,
  view: true,
  time: true,
  camera: true,
  guide: false,
  technical: false,
};
const PANEL_OPTIONS: readonly { id: PanelKey; label: string; note: string }[] = [
  { id: "navigator", label: "Navigator", note: "Catalog and journey" },
  { id: "chat", label: "Talk to Stars", note: "Ask about the atlas" },
  { id: "object", label: "Object", note: "Selected object details" },
  { id: "view", label: "View", note: "Scale and scientific layers" },
  { id: "time", label: "Time", note: "Simulation clock" },
  { id: "camera", label: "Camera", note: "Flight and target controls" },
  { id: "guide", label: "Help", note: "Controls and model accuracy" },
  { id: "technical", label: "Technical", note: "Renderer diagnostics" },
];
const CATALOG_SCOPE_OPTIONS: readonly {
  id: CatalogScope;
  level: string;
  label: string;
  testId?: string;
}[] = [
  { id: "solar", level: "L2–L1", label: "Stellar system" },
  { id: "stellar", level: "L3", label: "Stellar neighbourhood", testId: "stellar-catalog" },
  { id: "constellations", level: "L2–4", label: "Constellations", testId: "constellation-catalog" },
  { id: "milky-way", level: "L4", label: "Galaxy", testId: "milky-way-catalog" },
  { id: "galaxy", level: "L5", label: "Galaxy group", testId: "galaxy-catalog" },
  { id: "local-volume", level: "L6", label: "Local volume", testId: "local-volume-catalog" },
  { id: "cluster-scale", level: "L7", label: "Galaxy clusters", testId: "cluster-scale-catalog" },
  {
    id: "supercluster-basin",
    level: "L8",
    label: "Supercluster basin",
    testId: "supercluster-basin-catalog",
  },
];

const ATLAS_GALAXIES_BY_ID = new Map([
  ...LOCAL_GROUP_OBJECTS_BY_ID,
  ...LOCAL_GROUP_RUNTIME_GALAXIES_BY_ID,
  ...LOCAL_VOLUME_GALAXIES_BY_ID,
  ...CLUSTER_SCALE_GALAXIES_BY_ID,
  [QUASAR_HOST.id, QUASAR_HOST] as const,
]);

const INITIAL_STATE: FlightLabState = {
  backend: "WebGL 2 fallback",
  mode: "flight",
  fps: 0,
  frameTime: 0,
  drawCalls: 0,
  gpuStatus: "ok",
  gpuMessage: null,
  trailBufferUpdates: 0,
  trailBufferReallocations: 0,
  trailBufferUploadedBytes: 0,
  lastGpuFaultAt: null,
  lastGpuFaultMessage: null,
  catalogRecords: 0,
  aggregateLayers: 0,
  unresolvedCatalogFluxFraction: 0,
  modelSamples: 0,
  galaxyModelSamples: 0,
  galaxyFarModels: 0,
  galaxyDetailResident: 0,
  galaxyDetailQueued: 0,
  galaxyDetailJobs: 0,
  speed: 24,
  position: [0, 0, 0],
  localPosition: [0, 0, 0],
  origin: [0, 0, 0],
  selectedId: "earth",
  selectedDistance: 0,
  selectedInFrame: false,
  atlasLevel: "solar",
  hostChain: { ...DEFAULT_ATLAS_HOST_CHAIN },
  atlasBlend: 0,
  localGroupBlend: 0,
  atlasTransitionFrom: null,
  atlasTransitionTo: null,
  atlasTransitionProgress: 0,
  scaleMode: "overview",
  neutronStarSurfaceBand: "optical",
  fieldOfView: 95,
  scaleIndicatorsVisible: true,
  selectionCursorVisible: true,
  labelsVisible: true,
  orbitsVisible: true,
  orbitTrailsVisible: DEFAULT_ATLAS_VISUAL_SETTINGS.orbit.trailEnabled,
  axesVisible: false,
  atmospheresVisible: true,
  shadowsVisible: true,
  dwarfPlanetsVisible: true,
  transNeptunianObjectsVisible: true,
  smallBodiesVisible: true,
  cometsVisible: true,
  humanMadeObjectsVisible: true,
  kuiperBeltVisible: true,
  heliosphereVisible: false,
  oortCloudVisible: true,
  reconstructionVisible: true,
  provenanceMode: false,
  constellationStarsVisible: true,
  constellationFiguresVisible: true,
  blackHoleCatalogueVisible: false,
  superclusterBoundaryVisible: false,
  superclusterVelocityVisible: false,
  cosmologicalSurveyDesiColors: true,
  cosmologicalSurveyRealBeams: false,
  desiObservedDetail: null,
  observableUniverseReveal: 0,
  observableUniverseDistanceMpc: 0,
  observableUniverseLookbackTimeGyr: 0,
  observableUniverseRedshift: 0,
  observableUniverseFlightPhase: "survey-boundary",
  observableUniverseRadialMode: "lookback-time",
  observableUniverseTemperatureField: "observed",
  observableUniversePointScale: 1,
  observableUniverseLoadStatus: "idle",
  observableUniverseLoadMessage: null,
  l11BonusActive: false,
  l11BonusDistanceToSphere: null,
  isOrbitingSelected: false,
  isReplayingMission: false,
  smallBodyEncounterActive: false,
  simulationTime: new Date().toISOString(),
  timePaused: true,
  timeRate: 30,
  replayScenario: null,
  pointerLocked: false,
};

const TOUR_STOPS = [
  "neptune",
  "pluto",
  "makemake",
  "voyager-1",
  "oort-inner-edge",
  "proxima-centauri",
] as const;
const LOCAL_GROUP_TOUR_STOPS = [
  "milky-way",
  "large-magellanic-cloud",
  "small-magellanic-cloud",
  "andromeda-galaxy",
  "triangulum-galaxy",
] as const;
const LOCAL_VOLUME_TOUR_STOPS = [
  ...LOCAL_GROUP_TOUR_STOPS,
  "ngc-300-pilot",
  "m81-pilot",
  "centaurus-a-pilot",
  "m101-pilot",
] as const;

const compactLayoutQuery = "(max-width: 980px), (max-height: 640px)";
function subscribeToLayoutChange(notify: () => void) {
  const query = window.matchMedia(compactLayoutQuery);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}
function isCompactLayout() {
  return window.matchMedia(compactLayoutQuery).matches;
}

function subscribeToFullscreen(notify: () => void) {
  document.addEventListener("fullscreenchange", notify);
  return () => document.removeEventListener("fullscreenchange", notify);
}

function isAtlasFullscreen() {
  return document.fullscreenElement === document.documentElement;
}

const availablePanels = PANEL_OPTIONS.filter(({ id }) => authorMode || id !== "technical");


function LiveAtlasLevel({
  panels,
  direction,
}: {
  panels: FlightPanelStore;
  direction: AtlasTransitionDirection;
}) {
  return useSyncExternalStore(panels.subscribe, () =>
    getCameraAtlasLabel(panels.getSnapshot(), direction),
  );
}

function LiveDistance({ panels, displayScale }: { panels: FlightPanelStore; displayScale: boolean }) {
  const label = useSyncExternalStore(panels.subscribe, () =>
    displayScale ? "DISPLAY SCALE" : formatDistance(panels.getSnapshot().selectedDistance),
  );
  return label.endsWith("display u") ? null : <output>{label}</output>;
}

function SimulationDate({
  panels,
  disabled,
  onChange,
}: {
  panels: FlightPanelStore;
  disabled: boolean;
  onChange: (time: string) => void;
}) {
  const date = useSyncExternalStore(panels.subscribe, () =>
    panels.getSnapshot().simulationTime.slice(0, 10),
  );
  return (
    <input
      type="date"
      min={MODEL_START_ISO.slice(0, 10)}
      max={MODEL_END_ISO.slice(0, 10)}
      value={date}
      disabled={disabled}
      onChange={(event) => {
        const value = event.target.value;
        if (!value) return;
        const [year, month, day] = value.split("-").map(Number);
        const simulationDate = new Date(panels.getSnapshot().simulationTime);
        simulationDate.setUTCFullYear(year, month - 1, day);
        onChange(simulationDate.toISOString());
      }}
      aria-label="Simulation date"
      data-testid="simulation-time"
    />
  );
}

export function FlightLabPage() {
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const interfaceMenuRef = useRef<HTMLDivElement>(null);
  const labRef = useRef<FlightLab | null>(null);
  const atlasTransitionSampleRef = useRef<AtlasTransitionSample | null>(null);
  const atlasTransitionDirectionRef = useRef<AtlasTransitionDirection>(null);
  const previousAtlasLevelRef = useRef<FlightLabState["atlasLevel"]>(INITIAL_STATE.atlasLevel);
  const [panels] = useState(() => createFlightPanelStore(INITIAL_STATE));
  const [atlasTransitionDirection, setAtlasTransitionDirection] =
    useState<AtlasTransitionDirection>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [panelMenuOpen, setPanelMenuOpen] = useState(false);
  const versionPresses = useRef({ count: 0, last: -Infinity });
  const [authorControlVisible, setAuthorControlVisible] = useState(authorMode);
  const compact = useSyncExternalStore(subscribeToLayoutChange, isCompactLayout);
  const nativeFullscreen = useSyncExternalStore(subscribeToFullscreen, isAtlasFullscreen);
  const [expandedScene, setExpandedScene] = useState(false);
  const fullscreen = nativeFullscreen || expandedScene;
  const [desktopPanels, setDesktopPanels] = useState<PanelVisibility>(loadPanelVisibility);
  const [compactPanel, setCompactPanel] = useState<PanelKey | null>(() => {
    if (findEventReplay(new URLSearchParams(window.location.search).get("scenario"))) return "time";
    if (new URLSearchParams(window.location.search).has("catalogQuery")) return "navigator";
    try {
      const saved = localStorage.getItem(PANEL_STORAGE_KEY + ":compact");
      if (saved === "closed" || saved === "object") return null;
      return availablePanels.find(({ id }) => id === saved)?.id ?? "navigator";
    } catch {
      return "navigator";
    }
  });
  const panelVisible = (key: PanelKey) =>
    !expandedScene && (key !== "technical" || authorMode) && (compact ? compactPanel === key : desktopPanels[key]);
  const [notice, setNotice] = useState("");
  const [objectReturn, setObjectReturn] = useState<"navigator" | "chat" | null>(null);
  const [sceneTarget, setSceneTarget] = useState<string | null>(null);
  const [touchChoices, setTouchChoices] = useState<TouchTarget[]>([]);
  const [canBack, setCanBack] = useState(false);
  const [fullNavigator, setFullNavigator] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  // iOS may shrink only the visual viewport when the search keyboard opens.
  useEffect(() => {
    const viewport = window.visualViewport;
    const stack = stackRef.current;
    if (!viewport || !compact || compactPanel !== "navigator" || !stack) return;
    const fitKeyboard = () => {
      const covered = window.innerHeight - viewport.height - viewport.offsetTop;
      if (viewport.scale === 1 && covered > 80) {
        stack.style.setProperty("--keyboard-inset", covered + "px");
      } else stack.style.removeProperty("--keyboard-inset");
    };
    fitKeyboard();
    viewport.addEventListener("resize", fitKeyboard);
    viewport.addEventListener("scroll", fitKeyboard);
    return () => {
      viewport.removeEventListener("resize", fitKeyboard);
      viewport.removeEventListener("scroll", fitKeyboard);
      stack.style.removeProperty("--keyboard-inset");
    };
  }, [compact, compactPanel, expandedScene]);
  const [search, setSearch] = useState("");
  const [navigatorView, setNavigatorView] = useState<NavigatorView>(() =>
    new URLSearchParams(window.location.search).has("catalogQuery") ? "queries" : "explore",
  );
  const [queryPanelOpened, setQueryPanelOpened] = useState(
    navigatorView === "queries" || desktopPanels.chat || compactPanel === "chat",
  );
  const [allSavedTargets, setSavedNavigatorTargets] = useState<SavedNavigatorTarget[]>(() =>
    loadSavedNavigatorTargets(window.localStorage),
  );
  const savedNavigatorTargets = useMemo(
    () =>
      authorMode ? allSavedTargets : allSavedTargets.filter(({ id }) => !isMeowsaSystemObject(id)),
    [allSavedTargets],
  );
  const [catalogScope, setCatalogScope] = useState<CatalogScope>("solar");
  const [catalogMode, setCatalogMode] = useState<CatalogMode>("all");
  const [focusedConstellationId, setFocusedConstellationId] = useState<string | null>(null);
  const [expandedNavigatorIds, setExpandedNavigatorIds] = useState<ReadonlySet<string>>(
    () => new Set(["solar:group:root"]),
  );
  const [remoteStars, setRemoteStars] = useState<StellarObject[]>([]);
  const [cataloguedSearchSystems, setCataloguedSearchSystems] = useState<CataloguedStellarSystem[]>(
    [],
  );
  const [materializedCataloguedSystems, setMaterializedCataloguedSystems] = useState<
    MaterializedCataloguedStellarSystem[]
  >([]);
  const [catalogueInspection, setCatalogueInspection] = useState<
    CataloguedStellarStructure | undefined
  >();
  const [exoplanetCatalogueStatus, setExoplanetCatalogueStatus] = useState<"idle" | "loading">(
    "idle",
  );
  const [gaiaLookupStatus, setGaiaLookupStatus] = useState<
    "idle" | "loading" | "not-found" | "error"
  >("idle");
  const [hovered, setHovered] = useState<HoveredObject | null>(null);
  const [tourIndex, setTourIndex] = useState(0);
  const [journeyActive, setJourneyActive] = useState(false);
  const labState = useSyncExternalStore(
    panels.subscribe,
    panelVisible("technical") ? panels.getSnapshot : panels.getPageSnapshot,
  );
  const meowsaDiscoveryAvailable = useSyncExternalStore(
    panels.subscribe,
    () => authorMode && isInsideMeowsaDiscoveryZone(panels.getSnapshot().position),
  );

  const selectedObject = SOLAR_OBJECTS_BY_ID.get(labState.selectedId);
  const selectedSatelliteRecord = SATELLITE_CATALOG_BY_ID.get(labState.selectedId);
  const selectedSmallBodyProfile =
    selectedSatelliteRecord && isSmallBodyInspectionSatellite(labState.selectedId)
      ? getSmallBodyAppearanceProfile(selectedSatelliteRecord)
      : undefined;
  const displayScale =
    labState.smallBodyEncounterActive && selectedSmallBodyProfile?.radiusEvidence === "unknown";
  const selectedBoundSystem = materializedCataloguedSystems.find((system) =>
    system.sourceBindings?.some((binding) => binding.objectId === labState.selectedId),
  );
  const selectedBoundTarget = selectedBoundSystem
    ? getStellarSourceNavigationTarget(selectedBoundSystem, labState.selectedId)
    : undefined;
  const selectedTopologyAddress = parseStellarTopologyTargetId(labState.selectedId);
  const selectedCataloguedSystem = materializedCataloguedSystems.find(
    ({ descriptor }) =>
      descriptor.id === (selectedTopologyAddress?.systemId ?? labState.selectedId),
  );
  const selectedExomoonKind = exomoonTargetKind(labState.selectedId);
  const selectedExoplanet: ExtrasolarBody | undefined =
    EXOMOON_SYSTEMS_BY_ID.get(labState.selectedId)?.host ??
    EXOMOON_CANDIDATES_BY_ID.get(labState.selectedId) ??
    ALL_KNOWN_EXOPLANETS_BY_ID.get(labState.selectedId) ??
    materializedCataloguedSystems
      .flatMap(({ planets }) => planets)
      .find(({ id }) => id === labState.selectedId);
  const selectedStellarSystem =
    KNOWN_STELLAR_SYSTEMS_BY_ID.get(labState.selectedId) ??
    (selectedTopologyAddress && selectedCataloguedSystem
      ? getStellarSubsystemTarget(
          selectedCataloguedSystem.descriptor,
          selectedCataloguedSystem.topology,
          selectedTopologyAddress.nodeId,
        )
      : selectedCataloguedSystem?.descriptor) ??
    (selectedBoundTarget && "targetKind" in selectedBoundTarget ? selectedBoundTarget : undefined);
  const selectedStar =
    STELLAR_OBJECTS_BY_ID.get(labState.selectedId) ??
    CONSTELLATION_STELLAR_OBJECTS_BY_ID.get(labState.selectedId) ??
    remoteStars.find((object) => object.id === labState.selectedId) ??
    materializedCataloguedSystems
      .flatMap(({ stars }) => stars)
      .find(({ id }) => id === labState.selectedId) ??
    (selectedBoundTarget && "sourceId" in selectedBoundTarget ? selectedBoundTarget : undefined);
  const selectedGalaxy = ATLAS_GALAXIES_BY_ID.get(labState.selectedId);
  const selectedClusterStructure = CLUSTER_SCALE_STRUCTURES_BY_ID.get(labState.selectedId);
  const selectedSuperclusterEntity = SUPERCLUSTER_BASIN_ENTITIES_BY_ID.get(labState.selectedId);
  const selectedLandmark = GALACTIC_LANDMARKS_BY_ID.get(labState.selectedId);
  const selectedName =
    selectedSuperclusterEntity?.name ??
    selectedClusterStructure?.name ??
    selectedGalaxy?.name ??
    selectedLandmark?.name ??
    selectedExoplanet?.name ??
    selectedStellarSystem?.name ??
    selectedStar?.name ??
    selectedObject?.name ??
    "Unknown target";
  const selectedStatus = selectedExomoonKind
    ? `JWST · ${selectedExomoonKind.toUpperCase()}`
    : selectedSuperclusterEntity
    ? selectedSuperclusterEntity.entityType === "supercluster-basin"
      ? "SUPERCLUSTER BASIN · INFERRED CF4 WATERSHED"
      : "PECULIAR-VELOCITY FIELD · INFERRED ATTRACTOR"
    : selectedClusterStructure
      ? "GALAXY CLUSTER · CATALOGUE MEMBERS"
      : selectedLandmark
        ? selectedLandmark.landmarkType === "supernova-remnant"
          ? "SUPERNOVA REMNANT · OBSERVED DATA / DERIVED 3D"
          : `GALACTIC CENTRE · ${selectedLandmark.status.toUpperCase()}`
        : selectedGalaxy
          ? selectedGalaxy.id === QUASAR_HOST.id
            ? "3C 273 · ACTIVE GALACTIC NUCLEUS"
            : selectedGalaxy.id === "small-magellanic-cloud"
              ? `VMC + OGLE-IV · ${selectedGalaxy.status.toUpperCase()}`
              : `${
                  "atlasScope" in selectedGalaxy
                    ? selectedGalaxy.atlasScope === "local-group-catalogue"
                      ? "MCCONNACHIE J/AJ/144/4"
                      : selectedGalaxy.atlasScope === "cluster-scale"
                        ? CLUSTER_SCALE_GALAXIES_BY_ID.get(selectedGalaxy.id)?.distanceMeasurement
                          ? "VCC / FCC · INDIVIDUAL SBF DISTANCE"
                          : "VCC / FCC · CLUSTER MEAN DISTANCE"
                        : "UNGC + RC3"
                    : "NED"
                } · ${selectedGalaxy.status.toUpperCase()}`
          : selectedExoplanet
            ? selectedExoplanet.fictional
              ? "FICTIONAL · FAMILY EASTER EGG"
              : "NASA EXOPLANET ARCHIVE · CONFIRMED"
            : selectedStellarSystem
              ? `${selectedStellarSystem.sourceLabel.toUpperCase()} · STELLAR SYSTEM`
              : selectedStar
                ? (selectedStar.catalogLabel ?? "GAIA DR3")
                : (selectedObject?.status.toUpperCase() ?? "UNKNOWN");
  const selectedVisual = selectedObject ? SOLAR_VISUALS[selectedObject.id] : undefined;
  const selectedRotation = selectedObject ? SOLAR_ROTATIONS[selectedObject.id] : undefined;
  const selectedFigure = selectedObject ? SOLAR_FIGURES[selectedObject.id] : undefined;
  const selectedSurface = getSurfaceProfile(selectedVisual, labState.scaleMode);
  const selectedSurfaceAsset = selectedSurface
    ? VISUAL_ASSETS_BY_ID.get(selectedSurface.assetId)
    : undefined;
  const selectedVisualOrbitScale = selectedObject
    ? getVisualSatelliteOrbitScale(selectedObject)
    : 1;
  const selectedDataSections = selectedSuperclusterEntity
    ? buildSuperclusterBasinDataSections(selectedSuperclusterEntity)
    : selectedClusterStructure
      ? buildClusterScaleStructureDataSections(selectedClusterStructure)
      : selectedLandmark
        ? buildLandmarkDataSections(selectedLandmark)
        : selectedGalaxy
          ? buildGalaxyDataSections(selectedGalaxy)
          : selectedExoplanet
            ? buildExoplanetDataSections(selectedExoplanet)
            : selectedStar
              ? buildStellarObjectDataSections(selectedStar)
              : selectedObject
                ? buildSolarObjectDataSections(
                    selectedObject,
                    selectedVisual,
                    selectedSurface,
                    selectedSurfaceAsset,
                  )
                : [];
  const selectedNavigatorEntity: NavigatorEntity | undefined =
    selectedSuperclusterEntity ??
    selectedClusterStructure ??
    selectedGalaxy ??
    selectedLandmark ??
    selectedExoplanet ??
    selectedStellarSystem ??
    selectedStar ??
    selectedObject;
  const selectedNavigatorScope: CatalogScope = selectedSuperclusterEntity
    ? "supercluster-basin"
    : selectedClusterStructure ||
        (selectedGalaxy && CLUSTER_SCALE_GALAXIES_BY_ID.has(selectedGalaxy.id))
      ? "cluster-scale"
      : selectedGalaxy && LOCAL_VOLUME_GALAXIES_BY_ID.has(selectedGalaxy.id)
        ? "local-volume"
        : selectedGalaxy
          ? "galaxy"
          : selectedLandmark
            ? "milky-way"
            : selectedExoplanet || selectedObject
              ? "solar"
              : "stellar";
  const informationNavigatorEntity = catalogueInspection?.descriptor ?? selectedNavigatorEntity;
  const informationName = catalogueInspection?.descriptor.name ?? selectedName;
  const informationScope: CatalogScope = catalogueInspection ? "stellar" : selectedNavigatorScope;
  const hoveredObject = hovered
    ? (hovered.stellarPreview ??
      SOLAR_OBJECTS_BY_ID.get(hovered.id) ??
      STELLAR_OBJECTS_BY_ID.get(hovered.id) ??
      remoteStars.find((object) => object.id === hovered.id) ??
      EXOMOON_CANDIDATES_BY_ID.get(hovered.id) ??
      ALL_KNOWN_EXOPLANETS_BY_ID.get(hovered.id) ??
      materializedCataloguedSystems
        .flatMap(({ planets }) => planets)
        .find(({ id }) => id === hovered.id) ??
      KNOWN_STELLAR_SYSTEMS_BY_ID.get(hovered.id) ??
      materializedCataloguedSystems.find(({ descriptor }) => descriptor.id === hovered.id)
        ?.descriptor ??
      GALACTIC_LANDMARKS_BY_ID.get(hovered.id) ??
      CLUSTER_SCALE_STRUCTURES_BY_ID.get(hovered.id) ??
      SUPERCLUSTER_BASIN_ENTITIES_BY_ID.get(hovered.id) ??
      ATLAS_GALAXIES_BY_ID.get(hovered.id))
    : undefined;
  const navigatorTree = useMemo(
    () =>
      buildNavigatorTree(
        catalogScope,
        catalogMode,
        remoteStars,
        labState.hostChain.localStructureId ?? labState.hostChain.stellarSystemId,
        meowsaDiscoveryAvailable,
        [
          ...materializedCataloguedSystems.map(({ descriptor }) => descriptor),
          ...(catalogueInspection ? [catalogueInspection.descriptor] : []),
        ],
        materializedCataloguedSystems,
        labState.hostChain.galaxyId,
      ),
    [
      catalogMode,
      catalogScope,
      labState.hostChain.galaxyId,
      labState.hostChain.stellarSystemId,
      labState.hostChain.localStructureId,
      meowsaDiscoveryAvailable,
      materializedCataloguedSystems,
      remoteStars,
      catalogueInspection,
    ],
  );
  const navigatorSearchTree = useMemo(
    () =>
      buildGlobalNavigatorSearchTree(
        "solar",
        "all",
        remoteStars,
        labState.hostChain.localStructureId ?? labState.hostChain.stellarSystemId,
        meowsaDiscoveryAvailable,
        [
          ...new Map(
            [
              ...materializedCataloguedSystems.map(({ descriptor }) => descriptor),
              ...cataloguedSearchSystems,
              ...(catalogueInspection ? [catalogueInspection.descriptor] : []),
            ].map((system) => [system.id, system] as const),
          ).values(),
        ],
        materializedCataloguedSystems,
        labState.hostChain.galaxyId,
      ),
    [
      labState.hostChain.galaxyId,
      cataloguedSearchSystems,
      labState.hostChain.stellarSystemId,
      labState.hostChain.localStructureId,
      materializedCataloguedSystems,
      meowsaDiscoveryAvailable,
      remoteStars,
      catalogueInspection,
    ],
  );
  const navigatorSearchResults = useMemo(
    () => searchGlobalNavigatorTree(navigatorSearchTree, search),
    [navigatorSearchTree, search],
  );
  const eventResults = useMemo(() => {
    const query = normalizeNavigatorSearch(search);
    return EVENT_REPLAYS.filter(({ id, title, aliases, subject }) =>
      normalizeNavigatorSearch([id, title, aliases, subject].join(" ")).includes(query),
    );
  }, [search]);
  const playableNavigatorResults = useMemo(
    () => navigatorView === "playable"
      ? searchGlobalNavigatorTree(navigatorSearchTree, search, true)
          .filter(({ node }) => isNavigatorPlayable(node.entity.id))
      : [],
    [navigatorSearchTree, navigatorView, search],
  );
  const savedNavigatorTargetIds = useMemo(
    () => new Set(savedNavigatorTargets.map(({ id }) => id)),
    [savedNavigatorTargets],
  );
  const visibleSavedNavigatorTargets = useMemo(() => {
    const normalized = normalizeNavigatorSearch(search);
    if (!normalized) return savedNavigatorTargets;
    return savedNavigatorTargets.filter((target) =>
      [target.label, target.meta, ...target.breadcrumb].some((text) =>
        normalizeNavigatorSearch(text).includes(normalized),
      ),
    );
  }, [savedNavigatorTargets, search]);
  const gaiaLookupEligible =
    navigatorView === "explore" &&
    /^\d{10,22}$/.test(search.trim()) &&
    !STELLAR_OBJECTS.some((object) => object.sourceId === search.trim());

  useEffect(() => {
    const sourceId = search.trim();
    if (navigatorView !== "explore" || !/^\d{10,22}$/.test(sourceId)) {
      return;
    }
    if (STELLAR_OBJECTS.some((object) => object.sourceId === sourceId)) {
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      setGaiaLookupStatus("loading");
      void fetchGaiaSource(sourceId, controller.signal)
        .then((source) => {
          if (!source) {
            setGaiaLookupStatus("not-found");
            return;
          }
          const object = gaiaApiSourceToStellarObject(source);
          setRemoteStars((current) =>
            current.some((candidate) => candidate.id === object.id)
              ? current
              : [...current, object],
          );
          labRef.current?.addStellarObject(object);
          setGaiaLookupStatus("idle");
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          setGaiaLookupStatus("error");
        });
    }, 350);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [navigatorView, search]);

  useEffect(() => {
    const query = normalizeNavigatorSearch(search);
    if (navigatorView !== "explore" || query.length < 2) {
      const timeout = window.setTimeout(() => {
        setCataloguedSearchSystems([]);
        setExoplanetCatalogueStatus("idle");
      }, 0);
      return () => window.clearTimeout(timeout);
    }

    let cancelled = false;
    const timeout = window.setTimeout(() => {
      setExoplanetCatalogueStatus("loading");
      void import("../features/stellar/cataloguedStellarSystem")
        .then(({ searchCataloguedStellarSystems }) => {
          if (!cancelled) setCataloguedSearchSystems([...searchCataloguedStellarSystems(query)]);
        })
        .finally(() => {
          if (!cancelled) setExoplanetCatalogueStatus("idle");
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [navigatorView, search]);

  useEffect(() => {
    const host = canvasHostRef.current;
    let cancelled = false;
    if (!host) return;

    setStatus("loading");
    const query = new URLSearchParams(window.location.search);
    let restoredInspection = false;
    const initialSnapshot =
      readFlightSnapshot() ??
      (query.get("visit") === QUASAR_HOST.id
        ? quasarAtlasView(query.get("view") === "nucleus")
        : null);
    void import("../engine/rendering/FlightLab")
      .then(async ({ FlightLab }) => {
        // StrictMode and route changes can abandon this effect while the import
        // is pending. Do not allocate a renderer for an unmounted scene.
        if (cancelled) return undefined;
        const initialStellarObjects: StellarObject[] = getInitialStellarRuntimeObjects();
        const initialCataloguedSystems: MaterializedCataloguedStellarSystem[] = [];
        if (initialSnapshot?.materializedSourceId) {
          const sourceId = initialSnapshot.materializedSourceId;
          const data = initialSnapshot.materializedStarData;
          if (data) {
            const dr4Id = initialSnapshot.materializedDr4SourceId;
            const catalogLabel = dr4Id ? "Gaia DR4" : getStreamedCatalogueLabel(sourceId);
            const designation = `${catalogLabel} ${dr4Id ?? sourceId}`;
            initialStellarObjects.push({
              id: `gaia-catalog-${sourceId}`,
              sourceId,
              designation,
              name: designation,
              catalogLabel,
              aliases: dr4Id ? [`Gaia DR3 ${sourceId}`] : [],
              ...(dr4Id
                ? {
                    catalogUrl: GAIA_DR4_ARCHIVE_URL,
                    astrometryKind: "catalogue-source" as const,
                    astrometryBasis: "Gaia DR4 astrometry at J2017.5 from the shared snapshot.",
                  }
                : {}),
              raDegrees: data[0],
              decDegrees: data[1],
              parallaxMas: data[2],
              parallaxErrorMas: data[3],
              apparentMagnitudeG: data[4],
              bpRp: data[5],
              temperatureKelvin: data[6] > 0 ? data[6] : undefined,
              summary: "A stellar source restored from the shared astrometric snapshot.",
            });
          } else {
            try {
              const source = await fetchGaiaSource(sourceId);
              if (source) initialStellarObjects.push(gaiaApiSourceToStellarObject(source));
            } catch {
              // Old source-only links still restore the scene if the optional lookup is offline.
            }
          }
        }
        const requestedSystemId = getInitialCataloguedSystemId(initialSnapshot);
        if (requestedSystemId) {
          const { materializeCataloguedStellarSystemWithPhotometry } =
            await import("../features/stellar/cataloguedStellarSystem");
          const materialized =
            await materializeCataloguedStellarSystemWithPhotometry(requestedSystemId);
          if (materialized) initialCataloguedSystems.push(materialized);
        }
        if (initialSnapshot?.catalogueInspectionId) {
          const { getCataloguedStellarSystemStructure } =
            await import("../features/stellar/cataloguedStellarSystem");
          const inspection = getCataloguedStellarSystemStructure(
            initialSnapshot.catalogueInspectionId,
          );
          if (inspection && !canNavigateStellarEntity(inspection.descriptor) && !cancelled) {
            restoredInspection = true;
            setCatalogueInspection(inspection);
          }
        }
        if (cancelled) return undefined;
        if (initialCataloguedSystems.length > 0) {
          setMaterializedCataloguedSystems(initialCataloguedSystems);
        }
        setRemoteStars((current) => [
          ...new Map(
            [...current, ...initialStellarObjects].map((object) => [object.id, object] as const),
          ).values(),
        ]);
        return FlightLab.create(host, {
          initialSnapshot,
          initialStellarObjects,
          initialCataloguedSystems,
          onCataloguedSystemMaterialized: (system) => {
            setMaterializedCataloguedSystems((current) =>
              current.some(({ descriptor }) => descriptor.id === system.descriptor.id)
                ? current
                : [...current, system],
            );
            setExpandedNavigatorIds(
              (current) =>
                new Set([
                  ...current,
                  `solar:group:${system.descriptor.id}:stars`,
                  ...system.topology.nodes
                    .filter((node) => node.kind === "barycentre")
                    .map(
                      (node) =>
                        `solar:object:${stellarTopologyTargetId(system.descriptor.id, node.id)}`,
                    ),
                ]),
            );
          },
          onStateChange: (nextState) => {
            setCanBack(Boolean(labRef.current?.canGoBack));
            const previous = panels.getSnapshot();
            if (
              nextState.selectedId !== previous.selectedId ||
              (nextState.mode === "fly-to" && previous.mode !== "fly-to")
            ) {
              setSceneTarget(null);
              setTouchChoices([]);
            }
            const motion = getAtlasTransitionMotion(
              nextState,
              atlasTransitionSampleRef.current,
              atlasTransitionDirectionRef.current,
              previousAtlasLevelRef.current,
            );
            atlasTransitionSampleRef.current = motion.sample;
            atlasTransitionDirectionRef.current = motion.direction;
            previousAtlasLevelRef.current = nextState.atlasLevel;
            setAtlasTransitionDirection(motion.direction);
            panels.publish(nextState);
          },
          onHoverChange: setHovered,
          onSceneTarget: (id, choices) => {
            setTouchChoices(choices ?? []);
            if (id && choices && isCompactLayout() && !panels.getSnapshot().replayScenario) setCompactPanel(null);
            if (id) {
              setCatalogueInspection(undefined);
              setFocusedConstellationId(null);
            }
            setSceneTarget(id);
          },
          onStellarObjectPromoted: (object) => {
            setRemoteStars((current) =>
              current.some((candidate) => candidate.id === object.id)
                ? current
                : [...current, object],
            );
          },
        });
      })
      .then((lab) => {
        if (!lab) return;
        if (cancelled) {
          lab.dispose();
          return;
        }
        labRef.current = lab;
        if (findEventReplay(initialSnapshot?.scenarioId)) {
          setDesktopPanels((current) => ({ ...current, time: true }));
        } else if (
          initialSnapshot?.showObjectDetails ||
          (restoredInspection && !query.has("catalogQuery"))
        ) {
          if (isCompactLayout()) setCompactPanel("object");
          else setDesktopPanels((current) => ({ ...current, object: true }));
        }
        setStatus("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setStatus("error");
        setErrorMessage(error instanceof Error ? error.message : "Unknown renderer error");
      });

    return () => {
      cancelled = true;
      labRef.current?.dispose();
      labRef.current = null;
    };
  }, [panels]);

  useEffect(() => {
    const id = labState.selectedId;
    if (status !== "ready" || !/^gaia-catalog-\d{10,22}$/.test(id)) return;
    let cancelled = false;
    void import("../features/stellar/cataloguedStellarSystem").then(async (catalogue) => {
      const resolution = catalogue.resolveCataloguedStellarSource(id);
      if (cancelled) return;
      if (resolution.status === "ambiguous") {
        setNotice(
          "This Gaia source has ambiguous multiple-system assignments; no system was chosen automatically.",
        );
        return;
      }
      if (resolution.status !== "matched") return;
      const descriptor = catalogue.getCataloguedStellarSystemDescriptor(
        resolution.identity.systemId,
      );
      if (!descriptor || !canNavigateStellarEntity(descriptor)) {
        setCatalogueInspection(
          catalogue.getCataloguedStellarSystemStructure(resolution.identity.systemId),
        );
        return;
      }
      const system = await catalogue.materializeCataloguedStellarSystemWithPhotometry(
        descriptor.id,
      );
      if (cancelled || !system) return;
      if (labRef.current?.addCataloguedStellarSystem(system) === false) {
        setNotice(
          "Catalogue component identities conflict with an active system; no duplicate system was added.",
        );
        return;
      }
      setMaterializedCataloguedSystems((current) =>
        current.some((s) => s.descriptor.id === system.descriptor.id)
          ? current
          : [...current, system],
      );
    });
    return () => {
      cancelled = true;
    };
  }, [labState.selectedId, status]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 2_400);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PANEL_STORAGE_KEY, JSON.stringify(desktopPanels));
    } catch {
      // Local storage may be disabled; panel controls still work for this session.
    }
  }, [desktopPanels]);

  useEffect(() => {
    try {
      localStorage.setItem(PANEL_STORAGE_KEY + ":compact", compactPanel ?? "closed");
    } catch {
      // Keep the current sheet usable with storage disabled.
    }
  }, [compactPanel]);

  useEffect(() => {
    try {
      saveSavedNavigatorTargets(window.localStorage, allSavedTargets);
    } catch {
      // Local storage may be disabled; saved targets still work for this session.
    }
  }, [allSavedTargets]);

  useEffect(() => {
    if (!panelMenuOpen) return;

    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (interfaceMenuRef.current?.contains(event.target as Node)) return;
      setPanelMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPanelMenuOpen(false);
        interfaceMenuRef.current?.querySelector("button")?.focus();
      }
    };

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [panelMenuOpen]);

  const dismissPanelMenu = () => {
    setPanelMenuOpen(false);
    interfaceMenuRef.current?.querySelector("button")?.focus();
  };

  useEffect(() => {
    const handleNavigationHistory = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        event.defaultPrevented ||
        event.repeat ||
        !(event.ctrlKey || event.metaKey) ||
        event.altKey ||
        (target instanceof HTMLElement &&
          (target.isContentEditable || target.closest("input,textarea,select,dialog[open]")))
      )
        return;
      const key = event.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      const direction = key === "y" || event.shiftKey ? "redo" : "undo";
      if (labRef.current?.stepNavigationHistory(direction)) {
        event.preventDefault();
        event.stopPropagation();
        setFocusedConstellationId(null);
        setCatalogueInspection(undefined);
      }
    };
    // Navigator rows stop key propagation to keep their local keyboard controls separate.
    window.addEventListener("keydown", handleNavigationHistory, true);
    return () => window.removeEventListener("keydown", handleNavigationHistory, true);
  }, []);

  const openPanel = (panel: PanelKey) => {
    if (panel === "chat") setQueryPanelOpened(true);
    if (compact) {
      if (panel === "object" && compactPanel !== "object") {
        setObjectReturn(compactPanel === "navigator" || compactPanel === "chat" ? compactPanel : null);
      }
      setCompactPanel(panel);
    } else {
      setDesktopPanels((current) => {
        const next = { ...current, [panel]: true };
        if (panel === "chat") next.navigator = false;
        if (panel === "navigator") next.chat = false;
        return next;
      });
    }
  };

  const togglePanel = (panel: PanelKey) => {
    if (!panelVisible(panel)) openPanel(panel);
    else if (compact) {
      setCompactPanel(null);
      dismissPanelMenu();
    } else {
      setDesktopPanels((current) => ({ ...current, [panel]: false }));
    }
  };

  const showEssentials = () => {
    setDesktopPanels(DEFAULT_PANEL_VISIBILITY);
    setPanelMenuOpen(false);
  };

  const hideAllPanels = () => {
    setDesktopPanels(
      Object.fromEntries(PANEL_OPTIONS.map(({ id }) => [id, false])) as PanelVisibility,
    );
    setPanelMenuOpen(false);
  };

  const handleShare = async (showObjectDetails = false) => {
    const lab = labRef.current;
    if (!lab) return;

    const flightUrl = new URL(
      createFlightUrl({
        ...lab.getSnapshot(),
        catalogueInspectionId: catalogueInspection?.descriptor.id,
        showObjectDetails,
      }),
    );
    if (showObjectDetails) flightUrl.searchParams.delete("catalogQuery");
    const url = flightUrl.href;
    if (!showObjectDetails) window.history.replaceState(null, "", url);
    try {
      await navigator.clipboard.writeText(url);
      setNotice(showObjectDetails ? "Object link copied" : "Flight link copied");
    } catch {
      window.history.replaceState(null, "", url);
      setNotice(
        showObjectDetails ? "Object link in the address bar" : "Flight state saved in the address bar",
      );
    }
  };

  const ensureCataloguedSystem = async (id: string, savedSystemId?: string) => {
    const existing = materializedCataloguedSystems.find(
      ({ descriptor, stars, planets, sourceBindings }) =>
        descriptor.id === (parseStellarTopologyTargetId(id)?.systemId ?? id) ||
        stars.some((star) => star.id === id) ||
        planets.some((planet) => planet.id === id) ||
        sourceBindings?.some((binding) => binding.objectId === id),
    );
    if (existing) {
      // React state and the lazily created renderer can become ready in either
      // order. Registration is idempotent, so always reconcile the scene
      // before selecting or flying to an already materialized target.
      labRef.current?.addCataloguedStellarSystem(existing);
      return existing;
    }
    const descriptor = cataloguedSearchSystems.find((system) => system.id === id);
    const {
      getCataloguedStellarSystemForObject: findSystem,
      getCataloguedStellarSystemDescriptor,
      getCataloguedStellarSystemStructure,
    } = await import("../features/stellar/cataloguedStellarSystem");
    const systemId =
      parseStellarTopologyTargetId(id)?.systemId ??
      descriptor?.id ??
      savedSystemId ??
      getCataloguedStellarSystemDescriptor(id)?.id ??
      findSystem(id)?.id;
    if (!systemId) return undefined;
    const systemDescriptor = getCataloguedStellarSystemDescriptor(systemId);
    if (systemDescriptor && !canNavigateStellarEntity(systemDescriptor)) {
      setCatalogueInspection(getCataloguedStellarSystemStructure(systemId));
      return undefined;
    }
    const { materializeCataloguedStellarSystemWithPhotometry, materializeCataloguedStellarSystem } =
      await import("../features/stellar/cataloguedStellarSystem");
    const enriched = materializeCataloguedStellarSystemWithPhotometry(systemId);
    // Keep an optional remote photometry lookup from blocking discovery flights.
    const materialized = navigatorView === "recent"
      ? (await Promise.race([enriched, new Promise<undefined>((resolve) => setTimeout(resolve, 2500))]))
        ?? materializeCataloguedStellarSystem(systemId)
      : await enriched;
    if (!materialized) return undefined;
    if (labRef.current?.addCataloguedStellarSystem(materialized) === false) {
      setNotice(
        "Catalogue component identities conflict with an active system; no duplicate system was added.",
      );
      return undefined;
    }
    setMaterializedCataloguedSystems((current) =>
      current.some(
        ({ descriptor: currentDescriptor }) => currentDescriptor.id === materialized.descriptor.id,
      )
        ? current
        : [...current, materialized],
    );
    return materialized;
  };

  const toggleSavedNavigatorTarget = (
    entity: NavigatorEntity,
    label: string,
    breadcrumb: readonly string[],
    scope: CatalogScope = catalogScope,
  ) => {
    const isSaved = savedNavigatorTargetIds.has(entity.id);
    if (isSaved) {
      setSavedNavigatorTargets((current) => current.filter(({ id }) => id !== entity.id));
      setNotice(`${label} removed from Saved`);
      return;
    }

    const materializedSystem = materializedCataloguedSystems.find(
      ({ descriptor, stars, planets, sourceBindings }) =>
        descriptor.id === entity.id ||
        stars.some(({ id }) => id === entity.id) ||
        planets.some(({ id }) => id === entity.id) ||
        sourceBindings?.some((binding) => binding.objectId === entity.id),
    );
    const catalogSystemId =
      materializedSystem?.descriptor.id ??
      ("semimajorAxisAu" in entity ? entity.systemId : undefined) ??
      ("targetKind" in entity && entity.targetKind === "stellar-subsystem" && "systemId" in entity
        ? String(entity.systemId)
        : undefined) ??
      ("cataloguedPlanetCount" in entity ? entity.id : undefined);
    const target: SavedNavigatorTarget = {
      id: entity.id,
      scope,
      label,
      meta: getNavigatorEntityMeta(entity),
      color: getNavigatorEntityColor(entity),
      breadcrumb,
      sourceId: "sourceId" in entity ? entity.sourceId : undefined,
      catalogSystemId,
      spatialNavigation: canNavigateStellarEntity(entity),
      savedAt: Date.now(),
    };
    setSavedNavigatorTargets((current) => [target, ...current]);
    setNotice(`${label} saved to Navigator`);
  };

  const ensureSavedNavigatorTarget = async (target: SavedNavigatorTarget) => {
    const system = await ensureCataloguedSystem(target.id, target.catalogSystemId);
    if (system) return;
    if (
      target.sourceId &&
      /^\d{10,22}$/.test(target.sourceId) &&
      !STELLAR_OBJECTS_BY_ID.has(target.id) &&
      !remoteStars.some(({ id }) => id === target.id)
    ) {
      try {
        const source = await fetchGaiaSource(target.sourceId);
        if (source) {
          const object = gaiaApiSourceToStellarObject(source);
          setRemoteStars((current) =>
            current.some(({ id }) => id === object.id) ? current : [...current, object],
          );
          labRef.current?.addStellarObject(object);
        }
      } catch {
        setNotice(`${target.label} could not be restored from Gaia`);
      }
    }
    await ensureCataloguedSystem(target.id, target.catalogSystemId);
  };

  const selectSavedNavigatorTarget = async (target: SavedNavigatorTarget) => {
    await ensureSavedNavigatorTarget(target);
    await selectNavigatorTarget(target.id, true);
  };

  const visitSavedNavigatorTarget = async (target: SavedNavigatorTarget) => {
    await ensureSavedNavigatorTarget(target);
    await visit(target.id, target.catalogSystemId);
  };

  const isCometAvailable = (id: string) => {
    if (!isCometId(id) || getCometState(id, Date.parse(panels.getSnapshot().simulationTime))) return true;
    const coverage = getCometEphemerisCoverage(id);
    setNotice(
      `Comet trajectory available ${new Date(coverage.startTimeMs).toISOString().slice(0, 10)}–${new Date(coverage.endTimeMs).toISOString().slice(0, 10)}. Change simulation date to visit.`,
    );
    return false;
  };

  const selectNavigatorTarget = async (id: string, revealDetails = false) => {
    if (!isCometAvailable(id)) return;
    if (CONSTELLATION_NAVIGATION_TARGETS_BY_ID.has(id)) {
      setFocusedConstellationId(id);
      if (compact) setCompactPanel(null);
      else setDesktopPanels((current) => ({ ...current, view: false }));
      labRef.current?.focusConstellation(id);
      return;
    }
    setFocusedConstellationId(null);
    setCatalogueInspection(undefined);
    await ensureCataloguedSystem(id);
    const { getCataloguedStellarSystemDescriptor } =
      await import("../features/stellar/cataloguedStellarSystem");
    const descriptor = getCataloguedStellarSystemDescriptor(id);
    if (descriptor && !canNavigateStellarEntity(descriptor)) {
      openPanel("object");
      return;
    }
    labRef.current?.selectObject(id);
    if (revealDetails) openPanel("object");
  };

  const visit = async (id: string, savedSystemId?: string, view?: "beam", signal?: AbortSignal) => {
    signal?.throwIfAborted();
    if (!isCometAvailable(id)) return false;
    const lab = labRef.current;
    if (CONSTELLATION_NAVIGATION_TARGETS_BY_ID.has(id)) {
      await selectNavigatorTarget(id);
      return !!lab;
    }
    setFocusedConstellationId(null);
    setCatalogueInspection(undefined);
    const cataloguedSystem = await ensureCataloguedSystem(id, savedSystemId);
    if (
      !cataloguedSystem &&
      cataloguedSearchSystems.some((s) => s.id === id && !canNavigateStellarEntity(s))
    )
      return;
    const { getCataloguedStellarSystemDescriptor } =
      await import("../features/stellar/cataloguedStellarSystem");
    const directDescriptor = getCataloguedStellarSystemDescriptor(savedSystemId ?? id);
    if (
      directDescriptor &&
      (!canNavigateStellarEntity(directDescriptor) ||
        (!cataloguedSystem && !KNOWN_STELLAR_SYSTEMS_BY_ID.has(directDescriptor.id)))
    )
      return;
    signal?.throwIfAborted();
    if (!lab || lab !== labRef.current) return false;
    if (!lab.flyToObject(id, view)) return false;
    if (compact) {
      setCompactPanel(null);
      setFullNavigator(false);
    }
    if (cataloguedSystem) {
      setCatalogScope("solar");
      setExpandedNavigatorIds(
        new Set([
          "solar:group:root",
          `solar:group:${cataloguedSystem.descriptor.id}:stars`,
          `solar:group:${cataloguedSystem.descriptor.id}:exoplanets`,
          ...cataloguedSystem.topology.nodes
            .filter((n) => n.kind === "barycentre")
            .map(
              (n) =>
                `solar:object:${stellarTopologyTargetId(cataloguedSystem.descriptor.id, n.id)}`,
            ),
        ]),
      );
    }
    return true;
  };

  const replayScenario = async (id: string) => {
    const lab = labRef.current;
    if (!lab) return;
    const event = findEventReplay(id);
    if (event) {
      setCatalogueInspection(undefined);
      setHovered(null);
      setSceneTarget(null);
      lab.replaySelectedScenario(event.id);
      openPanel("time");
      return;
    }
    const study = irradiationStudyFor(id);
    if (study || isGalacticCentrePlaybackTarget(id)) {
      const overviewId = study ? irradiationOverviewId(study) : GALACTIC_CENTRE_SYSTEM_ID;
      const inOverview =
        isLocalSolarLevel(labState.atlasLevel) &&
        labState.hostChain.stellarSystemId === (study?.systemId ?? GALACTIC_CENTRE_SYSTEM_ID) &&
        labState.selectedId === overviewId;
      const beamView = study?.response.kind === "pulsed-beam" && labState.scaleMode === "overview";
      if (!inOverview) {
        await visit(overviewId, undefined, beamView ? "beam" : undefined);
        if (labRef.current !== lab || lab.getSnapshot().selectedId !== overviewId) return;
      } else if (beamView) {
        lab.flyToSelected("beam");
      }
      setSearch("");
      openPanel("time");
      const rate = study?.playbackRate;
      if (!study) lab.setTimeRate(ONE_YEAR_PER_SECOND);
      else if (rate && (rate.apply === "always" || labState.timeRate === 30))
        lab.setTimeRate(rate.daysPerSecond);
      lab.playTime();
      return;
    }
    if (!isFormationReplayTarget(id) && id !== CRAB_NEBULA.id && id !== "jupiter" && !isCometId(id) && !isMissionReplaySpacecraftId(id)) return;
    setFocusedConstellationId(null);
    setCatalogueInspection(undefined);
    lab.selectObject(id);
    lab.replaySelectedScenario();
    openPanel("time");
  };

  const inspectSmallBody = (id: string) => {
    const lab = labRef.current;
    if (!lab || !isSmallBodyInspectionAvailable(id)) return;
    setFocusedConstellationId(null);
    lab.selectObject(id);
    lab.inspectSelectedSmallBody();
    if (compact) setCompactPanel(null);
  };

  const landOnKotika = () => {
    const lab = labRef.current;
    const atlasSearch = lab
      ? new URL(createFlightUrl(lab.getSnapshot())).search
      : window.location.search;
    window.location.assign(createKotikaLandingHref(atlasSearch));
  };

  const changeCatalogScope = (scope: CatalogScope) => {
    setCatalogScope(scope);
    setExpandedNavigatorIds(new Set([`${scope}:group:root`]));
    if (scope === "galaxy") {
      setJourneyActive(false);
      setTourIndex(0);
    }
  };

  const changeNavigatorView = (view: NavigatorView) => {
    if (view === "queries") setQueryPanelOpened(true);
    setNavigatorView(view);
  };

  const changeCatalogMode = (mode: CatalogMode) => {
    setCatalogMode(mode);
    setExpandedNavigatorIds(
      getDefaultExpandedNavigatorIds(
        buildNavigatorTree(
          catalogScope,
          mode,
          remoteStars,
          labState.hostChain.stellarSystemId,
          meowsaDiscoveryAvailable,
        ),
      ),
    );
  };

  const selectSearchResult = async (result: GlobalNavigatorSearchResult) => {
    setCatalogMode("all");
    setCatalogScope(result.scope);
    setExpandedNavigatorIds(new Set(result.ancestorIds));
    await selectNavigatorTarget(result.node.entity.id, true);
  };

  const catalogHostId =
    catalogScope === "supercluster-basin"
      ? (labState.hostChain.superclusterBasinId ?? "laniakea")
      : catalogScope === "cluster-scale"
        ? (labState.hostChain.clusterScaleId ?? "nearby-cluster-volume")
        : catalogScope === "solar"
          ? (labState.hostChain.localStructureId ?? labState.hostChain.stellarSystemId)
          : catalogScope === "stellar" || catalogScope === "constellations"
            ? (labState.hostChain.localStructureId ?? labState.hostChain.stellarNeighbourhoodId)
            : catalogScope === "milky-way"
              ? meowsaDiscoveryAvailable
                ? MEOWSA_HOST_GALAXY_ID
                : labState.hostChain.galaxyId
              : labState.hostChain.galaxyGroupId;
  const catalogHostName =
    materializedCataloguedSystems.find(({ descriptor }) => descriptor.id === catalogHostId)
      ?.descriptor.name ?? getAtlasHostName(catalogHostId);

  const journeyStops =
    labState.atlasLevel === "local-volume" || catalogScope === "local-volume"
      ? LOCAL_VOLUME_TOUR_STOPS
      : labState.atlasLevel === "local-group" || catalogScope === "galaxy"
        ? LOCAL_GROUP_TOUR_STOPS
        : TOUR_STOPS;

  const startOrContinueJourney = () => {
    if (!journeyActive) {
      setJourneyActive(true);
      setTourIndex(0);
      visit(journeyStops[0]);
      return;
    }

    if (tourIndex >= journeyStops.length - 1) {
      setJourneyActive(false);
      return;
    }

    const nextIndex = tourIndex + 1;
    setTourIndex(nextIndex);
    visit(journeyStops[nextIndex]);
  };

  const currentJourneyName = getObjectName(journeyStops[tourIndex]);
  const nextJourneyName = getObjectName(journeyStops[tourIndex + 1]);
  const chatVisible = panelVisible("chat");
  const navigatorVisible = panelVisible("navigator");
  const workspaceVisible = chatVisible || navigatorVisible;
  // Keep the originating list mounted under the compact card, including its scroll position.
  const returnTo = compact && panelVisible("object") ? objectReturn : null;
  const keepNavigator = navigatorVisible || returnTo === "navigator";
  const keepChat = chatVisible || returnTo === "chat";
  const rightPanelsOpen = workspaceVisible || panelVisible("object");
  const beamStudy = irradiationStudyFor(labState.selectedId);
  const visiblePanelCount = availablePanels.filter(({ id }) => panelVisible(id)).length;

  const isTravelling = labState.mode === "fly-to";
  const replayId = labState.replayScenario?.id;
  const activeEvent = findEventReplay(replayId);
  const sceneDetailsAvailable =
    status === "ready" &&
    !panelVisible("object") &&
    !isTravelling &&
    !activeEvent &&
    !labState.l11BonusActive &&
    !labState.highlightedConstellationId &&
    labState.selectedInFrame &&
    !!selectedNavigatorEntity;
  const openSceneDetails = () => {
    setExpandedScene(false);
    setCatalogueInspection(undefined);
    setFocusedConstellationId(null);
    openPanel("object");
  };
  const orbitDisabled = status !== "ready" || (labState.smallBodyEncounterActive && isTravelling);
  const toggleOrbit = () => labRef.current?.orbitSelected();
  const toggleFullscreen = async () => {
    if (expandedScene) {
      setExpandedScene(false);
      return;
    }
    if (nativeFullscreen) {
      try {
        await document.exitFullscreen();
      } catch {
        setNotice("Use the browser controls to exit fullscreen.");
      }
      return;
    }
    if (document.fullscreenEnabled && typeof document.documentElement.requestFullscreen === "function") {
      try {
        await document.documentElement.requestFullscreen({ navigationUI: "hide" });
        return;
      } catch {
        // Embedded browsers can expose the API but reject fullscreen for this page.
      }
    }
    setPanelMenuOpen(false);
    setExpandedScene(true);
  };
  const travelLabel = isTravelling
    ? "Cancel travel"
    : selectedSmallBodyProfile
      ? labState.smallBodyEncounterActive
        ? `Return to ${SOLAR_OBJECTS_BY_ID.get(getSolarNavigationHostId(selectedObject?.id ?? "") ?? "")?.name ?? "system"}`
        : "Inspect up close"
      : "Fly to";

  const runTravelAction = () => {
    const lab = labRef.current;
    if (!lab) return;
    if (isTravelling) {
      lab.cancelTravel();
      if (compact) setSceneTarget(lab.getSnapshot().selectedId ?? null);
    } else if (labState.smallBodyEncounterActive) lab.exitSmallBodyEncounter();
    else if (selectedSmallBodyProfile) lab.inspectSelectedSmallBody();
    else lab.flyToSelected();
  };
  const openSceneSearch = () => {
    flushSync(() => {
      setExpandedScene(false);
      setFullNavigator(false);
      setNavigatorView("explore");
      setCompactPanel("navigator");
    });
    searchInput.current?.focus();
    searchInput.current?.select();
  };
  const showDock = compact && (compactPanel === null || expandedScene) &&
    status === "ready" && !activeEvent && !labState.l11BonusActive && !labState.highlightedConstellationId;
  const mobileChoices = useMemo(() => touchChoices.flatMap(hit => {
    const entity = hit.stellarPreview ?? findNavigatorTarget(navigatorSearchTree,hit.id)?.node.entity
      ?? remoteStars.find(star=>star.id === hit.id);
    return entity && canNavigateStellarEntity(entity) ? [{hit,entity}] : [];
  }), [touchChoices,navigatorSearchTree,remoteStars]);
  const largeNavigator = fullNavigator || navigatorView === "queries" || navigatorView === "recent";
  const replayStartMs = Date.parse(labState.replayScenario?.startTime ?? "");
  const replayEndMs = Date.parse(labState.replayScenario?.endTime ?? "");
  const replayTimeMs = Date.parse(labState.simulationTime);
  const replayTimeline = useMemo(
    () => (replayId ? getAtlasReplayTimeline(replayId, replayStartMs, replayEndMs) : null),
    [replayId, replayStartMs, replayEndMs],
  );
  const comparison = activeEvent?.comparison;
  const variant = labState.replayScenario?.variant ?? 0;
  const observer = labState.replayScenario?.eventObserver ?? false;
  const eventLegend = activeEvent?.setting?.legend?.(replayTimeMs / 1000, variant);
  const eventScales = activeEvent?.setting?.scales;
  const eventRuler = labState.replayScenario?.ruler;
  const lockedScale = eventScales?.find(({view}) => view === labState.replayScenario?.eventView);
  const milestones = comparison?.options[variant]?.milestones ?? replayTimeline?.milestones;
  const cue = activeEvent && milestones?.filter(({timeMs}) => timeMs <= replayTimeMs).at(-1);
  const replayMilestone = milestones?.find(
    (milestone) => Math.abs(milestone.timeMs - replayTimeMs) < 1,
  );

  return (
    <main
      className={`flight-lab ${expandedScene ? "flight-lab--expanded" : ""} ${compact ? "flight-lab--compact" : ""} ${rightPanelsOpen ? "flight-lab--navigator-open" : ""} ${labState.l11BonusActive ? "flight-lab--l11bonus" : ""}`}
    >
      <div
        ref={canvasHostRef}
        className="canvas-host"
        data-testid="flight-canvas"
        aria-label="Talk to Stars interactive 3D atlas"
      >
        {eventRuler && !isTravelling && (
          <div className="replay-measures">
            <div>
              <span>{eventRuler.readout}</span>
              {eventRuler.meter && (
                <div className="replay-meter">
                  {eventRuler.meter.label}
                  <div aria-hidden="true">
                    <i style={{width: eventRuler.meter.fraction * 100 + "%"}} />
                    {eventRuler.meter.marker !== undefined && (
                      <b style={{left: eventRuler.meter.marker * 100 + "%"}} />
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="replay-ruler" style={{width: eventRuler.pixels}}
              title="Distance at the focal plane in astronomical units">
              {eventRuler.label}
            </div>
          </div>
        )}
      </div>
      <div className="space-vignette" aria-hidden="true" />
      {labState.selectionCursorVisible && (
        <div className="crosshair" aria-hidden="true">
          <span />
        </div>
      )}
      <div className="atlas-status-messages">
        {labState.l11BonusActive && (
          <div className="l11bonus-badge" role="status" data-testid="l11bonus-badge">
            <strong>FICTIONAL EASTER EGG</strong>
            <span>Drag the L11 sphere to rotate · fly into it to return</span>
          </div>
        )}
        {labState.smallBodyEncounterActive && selectedSmallBodyProfile && (
          <div className="small-body-encounter-badge" role="status">
            <strong>ILLUSTRATIVE APPEARANCE</strong>
            <span>
              {selectedSmallBodyProfile.radiusEvidence === "unknown"
                ? "Size unknown · display scale"
                : "Physical radius · illustrative shape and surface"}
            </span>
            <small>Simulation time paused</small>
          </div>
        )}
        {!compact && sceneDetailsAvailable && sceneTarget === labState.selectedId && (
          <div role="status" aria-label="Selected object">
            <button type="button" className="notice scene-target-name" onClick={openSceneDetails}
              aria-label={`Open details for ${selectedName}`}>
              {selectedName}
              {!compact && <ObjectInfoIcon />}
            </button>
          </div>
        )}
        {notice && (
          <div className="notice" role="status">
            {notice}
          </div>
        )}
      </div>

      {showDock && selectedNavigatorEntity && canNavigateStellarEntity(selectedNavigatorEntity) && (
        <MobileFlight key={labState.selectedId + ":" + mobileChoices.length}
          name={selectedName} selected={selectedNavigatorEntity} nodes={navigatorSearchTree}
          open={sceneTarget === labState.selectedId} travelling={isTravelling}
          action={travelLabel} canBack={canBack} choices={mobileChoices}
          onSelect={(hit, fly) => {
            const lab = labRef.current;
            if (!lab) return;
            lab.selectTouchTarget(hit);
            if (fly && lab.getSnapshot().selectedId === hit.id) lab.flyToSelected();
          }}
          onVisit={id => void visit(id)}
          onClose={() => {setSceneTarget(null); setTouchChoices([]);}}
          onOpen={() => setSceneTarget(labState.selectedId)}
          onSearch={openSceneSearch} onDetails={openSceneDetails}
          onExpand={() => {setExpandedScene(false);setFullNavigator(false);openPanel("navigator");}}
          onBack={() => {
            const lab = labRef.current;
            if (!lab?.stepNavigationHistory("back")) return;
            setFocusedConstellationId(null);
            setCatalogueInspection(undefined);
            setTouchChoices([]);
            setSceneTarget(lab.getSnapshot().selectedId ?? null);
          }}
          onCenter={() => labRef.current?.centerSelected()}
          onTravel={runTravelAction}
        />
      )}

      <header className="top-bar glass-panel">
        <h1>
          <button
            type="button"
            className="top-bar-home"
            aria-label="Talk to Stars · Home: Earth and Moon"
            onClick={() => {
              const url = new URL(window.location.href);
              url.searchParams.delete("catalogQuery");
              url.searchParams.delete("details");
              window.history.replaceState(null, "", url);
              labRef.current?.reset();
            }}
          >
            Talk to Stars
          </button>
          <button
            type="button"
            className="atlas-version"
            aria-label={`Version ${APP_VERSION}`}
            onClick={() => {
              const now = performance.now();
              const presses = versionPresses.current;
              presses.count = now - presses.last > 1000 ? 1 : presses.count + 1;
              presses.last = now;
              if (presses.count === 5) {
                presses.count = 0;
                setAuthorControlVisible(true);
                setPanelMenuOpen(true);
              }
            }}
          >
            {APP_VERSION}
          </button>
        </h1>
        <output className="sr-only" data-testid="lab-status">
          {status === "loading" ? "INITIALIZING" : status === "ready" ? "READY" : "OFFLINE"}
        </output>
        <div className="interface-menu" ref={interfaceMenuRef}>
          <button
            className={`panel-menu-button ${panelMenuOpen ? "panel-menu-button--open" : ""}`}
            onClick={() => setPanelMenuOpen((open) => !open)}
            aria-expanded={panelMenuOpen}
            aria-controls="interface-panels-menu"
            aria-label={`Panels (${visiblePanelCount})`}
            data-testid="panel-menu"
          >
            <span className="panel-menu-label">Panels ({visiblePanelCount})</span>
            <svg
              className="panel-menu-icon"
              viewBox="0 0 16 16"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              aria-hidden="true"
            >
              <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
              <path d="M9.5 3v10" />
            </svg>
          </button>
          {panelMenuOpen && (
            <div
              className="panel-menu-popover glass-panel"
              id="interface-panels-menu"
              aria-label="Interface panels"
            >
              <div className="panel-menu-heading">
                <strong>Interface</strong>
                <small>One place for every window</small>
              </div>
              {authorControlVisible && (
                <div className="panel-menu-presets">
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        window.localStorage.setItem(AUTHOR_MODE_KEY, authorMode ? "off" : "on");
                      } catch {
                        setNotice("Allow browser storage to change author mode");
                        return;
                      }
                      const snapshot = labRef.current?.getSnapshot();
                      if (snapshot) {
                        const url = createFlightUrl({
                          ...snapshot,
                          catalogueInspectionId: catalogueInspection?.descriptor.id,
                        });
                        window.history.replaceState(null, "", url);
                      }
                      window.location.reload();
                    }}
                  >
                    {authorMode ? "Disable author mode" : "Enable author mode"}
                  </button>
                </div>
              )}
              {compact ? (
                <div className="panel-menu-list" role="radiogroup" aria-label="Visible panel">
                  {[...availablePanels, { id: null, label: "Show scene only", note: "" }].map(
                    (option) => (
                      <label key={option.id ?? "scene"}>
                        <span>
                          <strong>{option.label}</strong>
                          {option.note && <small>{option.note}</small>}
                        </span>
                        <input
                          type="radio"
                          name="compact-panel"
                          checked={compactPanel === option.id}
                          onChange={() => {
                            if (option.id) openPanel(option.id);
                            else setCompactPanel(null);
                          }}
                          onClick={(event) => {
                            if (event.detail > 0) dismissPanelMenu();
                          }}
                          data-testid={`select-panel-${option.id ?? "scene"}`}
                        />
                      </label>
                    ),
                  )}
                </div>
              ) : (
                <>
                  <div className="panel-menu-list">
                    {availablePanels.map((option) => (
                      <button
                        key={option.id}
                        role="switch"
                        aria-checked={panelVisible(option.id)}
                        className={panelVisible(option.id) ? "active" : ""}
                        onClick={() => togglePanel(option.id)}
                        data-testid={`toggle-panel-${option.id}`}
                      >
                        <span>
                          <strong>{option.label}</strong>
                          <small>{option.note}</small>
                        </span>
                        <i aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                  <div className="panel-menu-presets">
                    <button onClick={showEssentials}>Essentials</button>
                    <button onClick={hideAllPanels}>Hide all</button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
        <output
          className="top-bar-atlas-level"
          aria-label="Current atlas level"
          data-testid="top-bar-atlas-level"
          title={getAtlasHostPath(labState.hostChain).join(" → ")}
        >
          <LiveAtlasLevel panels={panels} direction={atlasTransitionDirection} />
        </output>
        {(compact || fullscreen) && (
          <div className="mobile-flight-actions" role="group" aria-label="Flight shortcuts">
            <button
              type="button"
              role="switch"
              aria-checked={labState.isOrbitingSelected}
              disabled={orbitDisabled}
              onClick={toggleOrbit}
              title={`Orbit ${selectedName}`}
            >
              Orbit
            </button>
            {compact && sceneDetailsAvailable && (
              <button type="button" onClick={openSceneDetails}
                aria-label={`Object information for ${selectedName}`} title={selectedName}>
                <ObjectInfoIcon />
              </button>
            )}
            <button
              type="button"
              aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              title={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              onClick={() => void toggleFullscreen()}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={fullscreen
                  ? "M3 8h5V3m8 0v5h5m0 8h-5v5M8 21v-5H3"
                  : "M8 3H3v5m13-5h5v5m0 8v5h-5M8 21H3v-5"} />
              </svg>
            </button>
          </div>
        )}
      </header>

      {panelVisible("view") && (
        <section className="view-panel glass-panel" aria-label="View settings">
          <PanelCloseButton panel="view" label="View" onClose={togglePanel} />
          <div className="panel-heading">
            <h2>View</h2>
          </div>
          <div className="view-control-groups">
            <section className="view-control-group" aria-labelledby="view-general-heading">
              <h3 id="view-general-heading">General</h3>
              <div className="scale-controls">
                <div className="scale-mode-toggle" role="radiogroup" aria-label="Object size mode">
                  <button
                    role="radio"
                    aria-checked={labState.scaleMode === "overview"}
                    className={labState.scaleMode === "overview" ? "active" : ""}
                    onClick={() => labRef.current?.setScaleMode("overview")}
                    disabled={labState.smallBodyEncounterActive}
                    data-testid="scale-overview"
                  >
                    Visual
                  </button>
                  <button
                    role="radio"
                    aria-checked={labState.scaleMode === "true"}
                    className={labState.scaleMode === "true" ? "active" : ""}
                    onClick={() => labRef.current?.setScaleMode("true")}
                    disabled={labState.smallBodyEncounterActive}
                    data-testid="scale-true"
                  >
                    Scientific
                  </button>
                </div>
              </div>
              <label className="view-fov-control">
                <span>Field of view</span>
                <output>
                  {labState.fieldOfView < 10
                    ? labState.fieldOfView.toFixed(1)
                    : Math.round(labState.fieldOfView)}
                  °
                </output>
                <input
                  type="range"
                  min="40"
                  max="110"
                  step="1"
                  value={labState.fieldOfView}
                  disabled={labState.smallBodyEncounterActive}
                  onChange={(event) => labRef.current?.setFieldOfView(Number(event.target.value))}
                  aria-label="Field of view"
                  data-testid="wide-view"
                />
              </label>
              <div className="view-toggle-list">
                <ViewToggle
                  label="Selection cursor"
                  checked={labState.selectionCursorVisible}
                  onChange={(checked) => labRef.current?.setSelectionCursorVisible(checked)}
                  testId="selection-cursor"
                  title="Show the center crosshair and the ring around the selected object. Saved for all objects and display modes."
                />
                <ViewToggle
                  label="Labels"
                  checked={labState.labelsVisible}
                  onChange={(checked) => labRef.current?.setLabelsVisible(checked)}
                  testId="scene-labels"
                  title="Show names and text annotations in the scene. Saved for all objects and display modes."
                />
                <ViewToggle
                  label="Scale guides"
                  checked={labState.scaleIndicatorsVisible}
                  onChange={(checked) => labRef.current?.setScaleIndicatorsVisible(checked)}
                  testId="scale-indicators"
                  title="Show scale measurements across every Atlas level"
                />
                <ViewToggle
                  label="Catalogue + reconstruction"
                  checked={labState.reconstructionVisible}
                  onChange={(checked) => labRef.current?.setReconstructionVisible(checked)}
                  testId="reconstruction-layer"
                />
                <ViewToggle
                  label="Provenance colours"
                  checked={labState.provenanceMode}
                  onChange={(checked) => labRef.current?.setProvenanceMode(checked)}
                  testId="provenance-colours"
                />
                <ViewToggle
                  label="Shadows"
                  checked={labState.shadowsVisible}
                  onChange={(checked) => labRef.current?.setShadowsVisible(checked)}
                  testId="shadows-layer"
                  title="Turn off to show the complete surface texture"
                />
              </div>
              <details className="view-notes">
                <summary>Display notes</summary>
                <p className="scale-note" data-testid="scale-description">
                  {getScaleDescription(labState.scaleMode)}
                </p>
                {labState.provenanceMode && (
                  <div className="provenance-legend" aria-label="Data provenance legend">
                    <span data-status="observed">Observed</span>
                    <span data-status="derived">Derived</span>
                    <span data-status="inferred">Inferred</span>
                    <span data-status="simulated">Simulated</span>
                    <span data-status="illustrative">Illustrative</span>
                  </div>
                )}
              </details>
            </section>

            {(labState.atlasLevel === "local-group" || labState.atlasLevel === "local-volume") && (
              <section className="view-control-group" aria-labelledby="view-black-holes-heading">
                <h3 id="view-black-holes-heading">Black holes</h3>
                <div className="view-toggle-list">
                  <ViewToggle
                    label="Full black hole catalogue"
                    checked={labState.blackHoleCatalogueVisible}
                    onChange={(checked) => labRef.current?.setBlackHoleCatalogueVisible(checked)}
                    testId="black-hole-catalogue-layer"
                  />
                </div>
                <p className="scale-note">
                  A resolved selected galaxy shows its central black hole. Reveal its stellar-mass
                  catalogue here; selected targets stay visible at every level.
                </p>
              </section>
            )}

            {labState.atlasLevel === "supercluster-basin" && (
              <section className="view-control-group" aria-labelledby="view-laniakea-heading">
                <h3 id="view-laniakea-heading">L8 · Laniakea</h3>
                <div className="view-toggle-list" aria-label="Laniakea scientific layers">
                  <ViewToggle
                    label="Boundary"
                    checked={labState.superclusterBoundaryVisible}
                    onChange={(checked) => labRef.current?.setSuperclusterBoundaryVisible(checked)}
                    testId="supercluster-boundary-layer"
                  />
                  <ViewToggle
                    label="Velocities"
                    checked={labState.superclusterVelocityVisible}
                    onChange={(checked) => labRef.current?.setSuperclusterVelocityVisible(checked)}
                    testId="supercluster-velocity-layer"
                  />
                </div>
                <details className="view-notes">
                  <summary>Scientific meaning</summary>
                  <p className="scale-note">
                    Boundary is the inferred CF4 watershed. Velocity lines are integral lines of the
                    reconstructed peculiar-velocity field, not future galaxy trajectories.
                  </p>
                </details>
              </section>
            )}

            {labState.atlasLevel === "cosmological-survey" && labState.scaleMode === "overview" && (
              <section className="view-control-group" aria-labelledby="view-l10-heading">
                <h3 id="view-l10-heading">L10 · Cosmic web</h3>
                <a
                  className="visual-lab-launch"
                  href="/lab/quasars"
                  target="_blank"
                  rel="noreferrer"
                >
                  Explore DESI quasar fields ↗
                </a>
                <div className="view-toggle-list" aria-label="L10 visual layers">
                  <ViewToggle
                    label="DESI colors"
                    checked={labState.cosmologicalSurveyDesiColors}
                    onChange={(checked) => labRef.current?.setCosmologicalSurveyDesiColors(checked)}
                    testId="cosmological-survey-desi-colors"
                    title="Colour the model by the smoothed DESI tracer mix at each radius"
                  />
                  <ViewToggle
                    label="Real beams"
                    checked={labState.cosmologicalSurveyRealBeams}
                    onChange={(checked) => labRef.current?.setCosmologicalSurveyRealBeams(checked)}
                    testId="cosmological-survey-real-beams"
                    title="Show observed DESI catalogue positions and distant grouped counts"
                  />
                </div>
                <details className="view-notes">
                  <summary>Scientific meaning</summary>
                  <p className="scale-note">
                    DESI colors apply the observed tracer mix by radius to the synthetic web. Real
                    beams show individual catalogue positions up close. At a distance each mark
                    represents a sky cell, redshift interval and tracer class. Brighter marks
                    contain more catalogue objects.
                  </p>
                </details>
              </section>
            )}

            {!labState.l11BonusActive &&
              (labState.atlasLevel === "cosmological-survey" ||
                labState.atlasLevel === "observable-universe") && (
                <ObservableUniverseControls
                  journeyProgress={labState.observableUniverseReveal}
                  distanceFromObserverMpc={labState.observableUniverseDistanceMpc}
                  lookbackTimeGyr={labState.observableUniverseLookbackTimeGyr}
                  redshift={labState.observableUniverseRedshift}
                  phase={labState.observableUniverseFlightPhase}
                  radialMode={labState.observableUniverseRadialMode}
                  temperatureField={labState.observableUniverseTemperatureField}
                  pointScale={labState.observableUniversePointScale}
                  loadStatus={labState.observableUniverseLoadStatus}
                  loadMessage={labState.observableUniverseLoadMessage}
                  onRadialModeChange={(mode) =>
                    labRef.current?.setObservableUniverseRadialMode(mode)
                  }
                  onTemperatureFieldChange={(field) =>
                    labRef.current?.setObservableUniverseTemperatureField(field)
                  }
                  onPointScaleChange={(scale) =>
                    labRef.current?.setObservableUniversePointScale(scale)
                  }
                />
              )}

            {labState.l11BonusActive && (
              <section className="view-control-group l11bonus-controls">
                <h3>L11bonus · Cats outside the universe</h3>
                <p className="scale-note">
                  FICTIONAL EASTER EGG · excluded from scientific telemetry, search, catalogue
                  counts and provenance.
                </p>
                <p className="scale-note">
                  The sphere uses the selected L11 Planck/SMICA display field. Drag it to rotate;
                  fly through its surface to return.
                </p>
                <p className="scale-note">
                  Universe-sphere distance: {labState.l11BonusDistanceToSphere?.toFixed(2) ?? "—"}
                </p>
                <button
                  type="button"
                  onClick={() => labRef.current?.returnToL11FromBonus()}
                  data-testid="return-from-l11bonus"
                >
                  Restore L11 now
                </button>
              </section>
            )}

            {areConstellationLayersAvailable(labState.atlasLevel, labState.hostChain) && (
              <section className="view-control-group" aria-labelledby="view-sky-heading">
                <h3 id="view-sky-heading">Celestial sphere</h3>
                <div className="view-toggle-list" aria-label="Constellation layers">
                  <ViewToggle
                    label="Constellation stars"
                    checked={labState.constellationStarsVisible}
                    onChange={(checked) => labRef.current?.setConstellationStarsVisible(checked)}
                    testId="constellation-stars-layer"
                  />
                  <ViewToggle
                    label="Line figures"
                    checked={labState.constellationFiguresVisible}
                    onChange={(checked) => labRef.current?.setConstellationFiguresVisible(checked)}
                    testId="constellation-figures-layer"
                  />
                </div>
                <details className="view-notes">
                  <summary>About sky layers</summary>
                  <p className="scale-note constellation-layer-note">
                    At L2, constellation stars and line figures can be shown independently. Figures
                    are labelled by constellation, follow a Western chart tradition and do not imply
                    physical links.
                  </p>
                </details>
              </section>
            )}
          </div>
          {isLocalSolarLevel(labState.atlasLevel) ? (
            <>
              <div className="view-control-groups view-control-groups--solar">
                <section className="view-control-group" aria-labelledby="view-bodies-heading">
                  <h3 id="view-bodies-heading">Bodies</h3>
                  <div className="view-toggle-list" aria-label="Body layers">
                    <ViewToggle
                      label="Orbits"
                      checked={labState.orbitsVisible}
                      onChange={(checked) => labRef.current?.setOrbitsVisible(checked)}
                      testId="orbits-layer"
                    />
                    <ViewToggle
                      label="Motion trails"
                      checked={labState.orbitTrailsVisible}
                      onChange={(checked) => labRef.current?.setOrbitTrailsVisible(checked)}
                      testId="orbit-trails-layer"
                    />
                    <ViewToggle
                      label="Body axes"
                      checked={labState.axesVisible}
                      onChange={(checked) => labRef.current?.setAxesVisible(checked)}
                      testId="axes-layer"
                      title="Show the rotation axes of celestial bodies"
                    />
                    <ViewToggle
                      label="Atmospheres"
                      checked={labState.atmospheresVisible}
                      onChange={(checked) => labRef.current?.setAtmospheresVisible(checked)}
                      testId="atmospheres-layer"
                    />
                  </div>
                </section>
                <section className="view-control-group" aria-labelledby="view-populations-heading">
                  <h3 id="view-populations-heading">Populations &amp; regions</h3>
                  <div className="view-toggle-list" aria-label="Solar System populations">
                    <ViewToggle
                      label="Dwarf planets"
                      checked={labState.dwarfPlanetsVisible}
                      onChange={(checked) => labRef.current?.setDwarfPlanetsVisible(checked)}
                      testId="dwarf-planets-layer"
                    />
                    <ViewToggle
                      label="Trans-Neptunian objects"
                      checked={labState.transNeptunianObjectsVisible}
                      onChange={(checked) =>
                        labRef.current?.setTransNeptunianObjectsVisible(checked)
                      }
                      testId="trans-neptunian-objects-layer"
                    />
                    <ViewToggle
                      label="Asteroid field"
                      checked={labState.smallBodiesVisible}
                      onChange={(checked) => labRef.current?.setSmallBodiesVisible(checked)}
                      testId="small-bodies-layer"
                    />
                    <ViewToggle
                      label="Comets"
                      checked={labState.cometsVisible}
                      onChange={(checked) => labRef.current?.setCometsVisible(checked)}
                      testId="comets-layer"
                    />
                    <ViewToggle
                      label="Human-made objects"
                      checked={labState.humanMadeObjectsVisible}
                      onChange={(checked) => labRef.current?.setHumanMadeObjectsVisible(checked)}
                      testId="human-made-layer"
                    />
                    <ViewToggle
                      label="Kuiper field"
                      checked={labState.kuiperBeltVisible}
                      onChange={(checked) => labRef.current?.setKuiperBeltVisible(checked)}
                      testId="kuiper-layer"
                    />
                    <ViewToggle
                      label="Heliosphere"
                      checked={labState.heliosphereVisible}
                      onChange={(checked) => labRef.current?.setHeliosphereVisible(checked)}
                      testId="heliosphere-layer"
                    />
                    <ViewToggle
                      label="Oort Cloud"
                      checked={labState.oortCloudVisible}
                      onChange={(checked) => labRef.current?.setOortCloudVisible(checked)}
                      testId="oort-layer"
                    />
                  </div>
                  <details className="view-notes view-model-notes">
                    <summary>Model notes</summary>
                    <div
                      className="outer-layer-legend"
                      aria-label="Outer Solar System model status"
                    >
                      {OUTER_SOLAR_LAYERS.map((layer) => (
                        <a key={layer.id} href={layer.sourceUrl} target="_blank" rel="noreferrer">
                          <strong>{layer.label}</strong>
                          <span>{layer.status}</span>
                          <small>{layer.note}</small>
                        </a>
                      ))}
                    </div>
                  </details>
                </section>
              </div>
            </>
          ) : (
            <div className="level-layer-note" data-testid="level-layer-note">
              <strong>
                {labState.atlasLevel === "observable-universe"
                  ? "L11 · OBSERVABLE UNIVERSE"
                  : labState.atlasLevel === "cosmological-survey"
                    ? "L10 · EVOLVING COSMIC WEB"
                    : labState.atlasLevel === "nearby-cosmic-web"
                      ? "L9 · NEARBY COSMIC WEB"
                      : labState.atlasLevel === "supercluster-basin"
                        ? "L8 · SUPERCLUSTER BASIN"
                        : labState.atlasLevel === "galaxy-cluster"
                          ? "L7 · GALAXY CLUSTER SCALE"
                          : labState.atlasLevel === "local-volume"
                            ? "L6 · LOCAL VOLUME"
                            : labState.atlasLevel === "local-group"
                              ? "L5 · GALAXY GROUP"
                              : labState.atlasLevel === "galactic"
                                ? "L4 · GALAXY"
                                : "L3 · STELLAR NEIGHBOURHOOD"}
              </strong>
              {labState.desiObservedDetail && (
                <span data-testid="desi-observed-detail">
                  {labState.desiObservedDetail === "aggregate"
                    ? "DESI · Grouped counts by sky cell, redshift and tracer class. Brighter marks contain more objects."
                    : labState.desiObservedDetail === "individual"
                      ? "DESI · Individual catalogue positions from the display sample."
                      : "DESI · Blending individual catalogue positions and grouped counts."}
                </span>
              )}
              <span>
                {labState.atlasLevel === "observable-universe"
                  ? "L11 keeps the observer inside the past light cone. Planck SMICA is an observed component-separated temperature field with its mask; optional inpainting and every cosmic-history or horizon guide remain explicitly derived."
                  : labState.atlasLevel === "cosmological-survey"
                    ? labState.scaleMode === "overview"
                      ? "Visual mode joins the observed 2MRS boundary to a freely navigable, synthetic all-sky network of voids, walls, filaments and nodes. DESI colors transfer only the smoothed observed tracer mix by radius; Real beams overlay observed catalogue points up close and grouped counts at a distance."
                      : "Scientific mode shows DESI observations with redshift and lookback-time shells."
                    : labState.atlasLevel === "nearby-cosmic-web"
                      ? "L9 is the nearby all-sky 2MRS cosmic-web context. Zooming outward blends it into L10’s evolving model volume and separately identified DESI observations."
                      : labState.atlasLevel === "supercluster-basin"
                        ? "L8 shows Laniakea as basin label 1 of the ungrouped CF4 peculiar-velocity reconstruction. Density is visible by default; boundary and velocity-field integral lines are optional inferred layers."
                        : labState.atlasLevel === "galaxy-cluster"
                          ? "L7 shows a bright high-confidence VCC/FCC census of Virgo and Fornax. Member directions are catalogued. Matched galaxies use published individual SBF distances with uncertainties; remaining galaxies use explicitly labelled cluster-mean distances. Visual reconstructs every member in 3D using its catalogue morphology and illustrative size/orientation; Scientific retains catalogue markers. The cluster itself has no glowing area."
                          : labState.atlasLevel === "local-volume"
                            ? "Every catalogue galaxy in the Local Group and nearby UNGC volume has a Visual 3D model. Published size and sky shape constrain it; missing extents use labelled illustrative size proxies, and unknown orientation/depth remain model assumptions. Scientific and Catalogue only retain plates and markers."
                            : labState.atlasLevel === "local-group"
                              ? "Galaxy centres and distances are observed; light profiles are disclosed display models."
                              : labState.atlasLevel === "galactic"
                                ? "Gaia points are observed sources; the Galactic structure layer is a disclosed derived model."
                                : "Local Solar System layers are hidden at this atlas level."}
              </span>
            </div>
          )}
        </section>
      )}

      {(rightPanelsOpen || queryPanelOpened) && (
        <div ref={stackRef} className="right-panel-stack" hidden={!rightPanelsOpen}
          data-sheet={compact && navigatorVisible ? largeNavigator ? "full" : "normal" : undefined}
          data-searching={(compact && navigatorVisible && !!search.trim() && navigatorView !== "queries" && navigatorView !== "recent") || undefined}
          data-explore={navigatorView === "explore" || undefined}>
          {(workspaceVisible || returnTo || queryPanelOpened) && (
            <aside
              hidden={!workspaceVisible}
              className={`targets-panel solar-panel glass-panel${chatVisible ? " targets-panel--chat" : ""}`}
              aria-label={chatVisible ? "Talk to Stars" : "Space navigator"}
            >
              <PanelCloseButton
                panel={chatVisible ? "chat" : "navigator"}
                label={chatVisible ? "Talk to Stars" : "Navigator"}
                onClose={togglePanel}
              />
              {compact && navigatorVisible && (
                <NavigatorHandle expanded={largeNavigator} onResize={(next) => {
                  if (next === "closed") setCompactPanel(null);
                  if (next !== "full" && (navigatorView === "recent" || navigatorView === "queries"))
                    setNavigatorView("explore");
                  setFullNavigator(next === "full");
                }}/>
              )}
              <div className="atlas-panel-switcher" role="group" aria-label="Atlas panels">
                <button
                  type="button"
                  aria-pressed={navigatorVisible}
                  onClick={() => openPanel("navigator")}
                >
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <circle cx="10" cy="10" r="8" />
                    <path d="m13.5 6.5-2 5-5 2 2-5z" />
                  </svg>
                  Navigator
                </button>
                <button type="button" aria-pressed={chatVisible} onClick={() => openPanel("chat")}>
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M4 3.5h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9l-5 3v-3a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z" />
                    <path d="M6 8.8h8" />
                  </svg>
                  Talk to Stars
                </button>
              </div>

              <div
                className="navigator-view-tabs"
                role="tablist"
                aria-label="Navigator view"
                hidden={!navigatorVisible}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={navigatorView === "explore"}
                  className={navigatorView === "explore" ? "active" : ""}
                  onClick={() => changeNavigatorView("explore")}
                >
                  Explore
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={navigatorView === "saved"}
                  className={navigatorView === "saved" ? "active" : ""}
                  onClick={() => changeNavigatorView("saved")}
                  data-testid="navigator-saved-tab"
                >
                  Saved <small>{savedNavigatorTargets.length}</small>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={navigatorView === "playable"}
                  className={navigatorView === "playable" ? "active" : ""}
                  onClick={() => changeNavigatorView("playable")}
                >
                  Playable
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={navigatorView === "queries"}
                  className={navigatorView === "queries" ? "active" : ""}
                  onClick={() => changeNavigatorView("queries")}
                >
                  Queries
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={navigatorView === "recent"}
                  className={navigatorView === "recent" ? "recent-tab active" : "recent-tab"}
                  onClick={() => changeNavigatorView("recent")}
                >
                  Recent discoveries
                </button>
              </div>

              {queryPanelOpened && (
                <div
                  className="navigator-query-content"
                  hidden={!keepChat && navigatorView !== "queries"}
                >
                  <Suspense fallback={<p role="status">Loading queries…</p>}>
                    <CatalogueQueryPanel
                      navigatorTree={navigatorSearchTree}
                      onVisitTarget={async (id, signal) =>
                        status === "ready" && !!(await visit(id, undefined, undefined, signal))
                      }
                      inputMode={keepChat ? "chat" : "filters"}
                      active={chatVisible || (navigatorVisible && navigatorView === "queries")}
                      navigationReady={status === "ready"}
                      highlightedConstellationId={labState.highlightedConstellationId}
                      onOrientConstellation={async (name) => {
                        if (name === null) {
                          setFocusedConstellationId(null);
                          labRef.current?.clearConstellationHighlight();
                          return;
                        }
                        const id = resolveConstellationName(name);
                        if (!id) throw new Error("Unknown constellation.");
                        await selectNavigatorTarget(`constellation-${id.toLowerCase()}`);
                      }}
                      onSelect={async (id, entity, revealDetails) => {
                        if (entity === "constellation_stars") {
                          if (!CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID.has(id))
                            throw new Error("Constellation figure star is unavailable.");
                          await selectNavigatorTarget(id, revealDetails);
                          return;
                        }
                        if (entity === "pulsars" || entity === "atnf") {
                          const { NEUTRON_STAR_SPATIAL_OBJECTS_BY_ID } =
                            await import("../features/neutron-stars/neutronStarCatalog");
                          if (!NEUTRON_STAR_SPATIAL_OBJECTS_BY_ID.has(id))
                            throw new Error("ATNF object is unavailable for navigation.");
                          await selectNavigatorTarget(id, revealDetails);
                          return;
                        }
                        if (entity === "objects") {
                          if (GALACTIC_LANDMARKS_BY_ID.get(id)?.landmarkType !== "black-hole")
                            throw new Error("Object is unavailable for navigation.");
                          await selectNavigatorTarget(id, revealDetails);
                          return;
                        }
                        const system = await ensureCataloguedSystem(id);
                        if (id !== "sun" && !KNOWN_STELLAR_SYSTEMS_BY_ID.has(id) && !system)
                          throw new Error(
                            "This system is available in the scientific table but cannot currently be materialized in the scene.",
                          );
                        await selectNavigatorTarget(system ? querySystemTarget(system) : id, revealDetails);
                      }}
                      onVisit={async (id, entity) => {
                        if (entity === "constellation_stars") {
                          if (!CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID.has(id))
                            throw new Error("Constellation figure star is unavailable.");
                          await visit(id);
                          return;
                        }
                        if (entity === "pulsars" || entity === "atnf") {
                          const {
                            NEUTRON_STAR_SPATIAL_OBJECTS_BY_ID,
                            NEUTRON_STAR_SYSTEM_ID_BY_OBJECT_ID,
                          } = await import("../features/neutron-stars/neutronStarCatalog");
                          if (!NEUTRON_STAR_SPATIAL_OBJECTS_BY_ID.has(id))
                            throw new Error("ATNF object is unavailable for navigation.");
                          await visit(id, NEUTRON_STAR_SYSTEM_ID_BY_OBJECT_ID.get(id));
                          return;
                        }
                        if (entity === "objects") {
                          if (GALACTIC_LANDMARKS_BY_ID.get(id)?.landmarkType !== "black-hole")
                            throw new Error("Object is unavailable for navigation.");
                          await visit(id, id);
                          return;
                        }
                        const system = await ensureCataloguedSystem(id);
                        if (id !== "sun" && !KNOWN_STELLAR_SYSTEMS_BY_ID.has(id) && !system)
                          throw new Error(
                            "This system is available in the scientific table but cannot currently be materialized in the scene.",
                          );
                        await visit(system ? querySystemTarget(system) : id, id);
                      }}
                    />
                  </Suspense>
                </div>
              )}

              {keepNavigator && navigatorView === "recent" && (
                <RecentDiscoveries
                  announcements={discoveries}
                  LensStudy={LensStudy}
                  ready={status === "ready"}
                  fly={async (id, period, systemId) => {
                    const success = await visit(id, systemId);
                    if (success && period) {
                      labRef.current?.setTimeRate(period / 32);
                      labRef.current?.playTime();
                    }
                    return success;
                  }}
                />
              )}
              {keepNavigator && navigatorView !== "queries" && navigatorView !== "recent" && (
                <>
                  <label className="object-search">
                    <span className="sr-only">
                      {navigatorView === "saved" ? "Search saved objects" : navigatorView === "playable" ? "Search playable objects" : "Search objects"}
                    </span>
                    <input
                      ref={searchInput}
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder={
                        navigatorView === "saved"
                          ? "Search saved objects…"
                          : navigatorView === "playable"
                            ? "Search playable objects…"
                            : compact ? "Search all levels…" : "Search all levels: Castor, Earth, M31…"
                      }
                      type="search"
                    />
                  </label>
                  {navigatorView === "explore" && (
                    <>
                      <div className="catalog-scope" role="tablist" aria-label="Atlas scope">
                        {CATALOG_SCOPE_OPTIONS.map((scope) => (
                          <button
                            key={scope.id}
                            role="tab"
                            aria-label={`${scope.id === "solar" && labState.hostChain.localStructureId ? "L2" : scope.level} ${labState.hostChain.localStructureId && scope.id === "solar" ? "Remnant structure" : labState.hostChain.localStructureId && scope.id === "stellar" ? "Remnant vicinity" : scope.label}`}
                            aria-selected={catalogScope === scope.id}
                            className={catalogScope === scope.id ? "active" : ""}
                            onClick={() => changeCatalogScope(scope.id)}
                            data-testid={scope.testId}
                          >
                            <small>
                              {scope.id === "solar" && labState.hostChain.localStructureId
                                ? "L2"
                                : scope.level}
                            </small>
                            <span>
                              {labState.hostChain.localStructureId && scope.id === "solar"
                                ? "Remnant structure"
                                : labState.hostChain.localStructureId && scope.id === "stellar"
                                  ? "Remnant vicinity"
                                  : scope.label}
                            </span>
                          </button>
                        ))}
                      </div>

                      <div className="catalog-context">
                        <span>Current host</span>
                        <strong>{catalogHostName}</strong>
                      </div>

                      <div className="catalog-toolbar" aria-label="Catalog detail">
                        <span>Objects</span>
                        <div role="group" aria-label="Catalog density">
                          <button
                            className={catalogMode === "key" ? "active" : ""}
                            aria-pressed={catalogMode === "key"}
                            onClick={() => changeCatalogMode("key")}
                          >
                            Key
                          </button>
                          <button
                            className={catalogMode === "all" ? "active" : ""}
                            aria-pressed={catalogMode === "all"}
                            onClick={() => changeCatalogMode("all")}
                          >
                            All
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  {navigatorView === "explore" &&
                    gaiaLookupEligible &&
                    gaiaLookupStatus !== "idle" && (
                      <p className="catalog-lookup-status" data-testid="gaia-lookup-status">
                        {gaiaLookupStatus === "loading"
                          ? "Querying Gaia DR3…"
                          : gaiaLookupStatus === "not-found"
                            ? "No positive-parallax Gaia DR3 source found"
                            : "Gaia catalogue service is temporarily unavailable"}
                      </p>
                    )}
                  {navigatorView === "explore" && exoplanetCatalogueStatus === "loading" && (
                    <p className="catalog-lookup-status" data-testid="exoplanet-catalogue-status">
                      Searching catalogue systems…
                    </p>
                  )}

                  <div className="solar-target-list navigator-scroll-region">
                    {navigatorView === "saved" ? (
                      <NavigatorSavedResults
                        targets={visibleSavedNavigatorTargets}
                        hasSavedTargets={savedNavigatorTargets.length > 0}
                        selectedId={
                          focusedConstellationId ??
                          catalogueInspection?.descriptor.id ??
                          labState.selectedId
                        }
                        onSelect={selectSavedNavigatorTarget}
                        onVisit={visitSavedNavigatorTarget}
                        onRemove={(target) =>
                          setSavedNavigatorTargets((current) =>
                            current.filter(({ id }) => id !== target.id),
                          )
                        }
                        onReplay={replayScenario}
                        replayReady={status === "ready"}
                        onInspectSmallBody={inspectSmallBody}
                        onLandKotika={landOnKotika}
                      />
                    ) : navigatorView === "playable" || search.trim() ? (
                      <NavigatorSearchResults
                        events={eventResults}
                        activeEvent={activeEvent}
                        results={navigatorView === "playable" ? playableNavigatorResults : navigatorSearchResults}
                        selectedId={
                          focusedConstellationId ??
                          catalogueInspection?.descriptor.id ??
                          labState.selectedId
                        }
                        savedTargetIds={savedNavigatorTargetIds}
                        onSelect={selectSearchResult}
                        onVisit={(result) => visit(result.node.entity.id)}
                        onToggleSaved={toggleSavedNavigatorTarget}
                        onReplay={replayScenario}
                        replayReady={status === "ready"}
                        onInspectSmallBody={inspectSmallBody}
                        onLandKotika={landOnKotika}
                      />
                    ) : (
                      <NavigatorTree
                        nodes={navigatorTree}
                        scope={catalogScope}
                        expandedIds={expandedNavigatorIds}
                        selectedId={
                          focusedConstellationId ??
                          catalogueInspection?.descriptor.id ??
                          labState.selectedId
                        }
                        savedTargetIds={savedNavigatorTargetIds}
                        onExpandedIdsChange={setExpandedNavigatorIds}
                        onSelect={selectNavigatorTarget}
                        onVisit={visit}
                        onToggleSaved={toggleSavedNavigatorTarget}
                        onReplay={replayScenario}
                        replayReady={status === "ready"}
                        onInspectSmallBody={inspectSmallBody}
                        onLandKotika={landOnKotika}
                      />
                    )}
                  </div>
                  {navigatorView === "explore" && (
                    <details className="journey-card">
                      <summary>Guided journey</summary>
                      <div className="journey-heading">
                        <div>
                          <strong>
                            {journeyStops === LOCAL_VOLUME_TOUR_STOPS
                              ? "The Local Volume"
                              : journeyStops === LOCAL_GROUP_TOUR_STOPS
                                ? "The Local Group"
                                : "Edge of the Solar System"}
                          </strong>
                        </div>
                        {journeyActive && (
                          <span>
                            {tourIndex + 1}/{journeyStops.length}
                          </span>
                        )}
                      </div>
                      <p>
                        {journeyActive
                          ? `Current stop · ${currentJourneyName}`
                          : journeyStops === LOCAL_VOLUME_TOUR_STOPS
                            ? "Local Group → NGC 300 → M81 → Centaurus A → M101"
                            : journeyStops === LOCAL_GROUP_TOUR_STOPS
                              ? "Milky Way → Magellanic Clouds → Andromeda → Triangulum"
                              : "Neptune → Kuiper Belt → Voyager → Oort Cloud → Proxima"}
                      </p>
                      <div className="journey-actions">
                        <button className="tour-button" onClick={startOrContinueJourney}>
                          {!journeyActive
                            ? "Start journey"
                            : nextJourneyName
                              ? `Continue · ${nextJourneyName}`
                              : "Finish journey"}
                        </button>
                        {journeyActive && (
                          <button
                            className="journey-end-button"
                            onClick={() => setJourneyActive(false)}
                          >
                            End
                          </button>
                        )}
                      </div>
                    </details>
                  )}
                </>
              )}
            </aside>
          )}

          {panelVisible("object") && (
            <aside className="object-panel glass-panel" aria-label="Selected object details">
              <PanelCloseButton panel="object" label="Object" onClose={togglePanel} />
              {returnTo && (
                <button type="button" className="object-back" onClick={() => openPanel(returnTo)}>
                  ← {returnTo === "chat" ? "Talk to Stars" : navigatorView === "queries" ? "Queries" : "Navigator"}
                </button>
              )}
              <div className="panel-heading object-panel-heading">
                <div>
                  <p className="eyebrow">
                    {activeEvent ? "EVENT · ILLUSTRATIVE MODEL" : catalogueInspection
                      ? "CATALOGUE · STRUCTURE ONLY"
                      : `SELECTED · ${selectedStatus}`}
                  </p>
                  <div className="object-panel-title">
                    <h2>{activeEvent?.title ?? informationName}</h2>
                    {!activeEvent && !catalogueInspection && selectedObject && (
                      <AstronomicalSymbol objectId={selectedObject.id} name={selectedObject.name} />
                    )}
                  </div>
                </div>
                <div className="object-panel-heading-actions">
                  {activeEvent ? null : catalogueInspection ? (
                    <output>Structure only</output>
                  ) : (
                    <LiveDistance panels={panels} displayScale={displayScale} />
                  )}
                  {!activeEvent && informationNavigatorEntity && (
                    <button
                      type="button"
                      className="navigator-inspect-button"
                      onClick={() => void handleShare(true)}
                      title="Copy link to this object"
                      aria-label={`Copy object link for ${informationName}`}
                    >
                      <LinkIcon />
                    </button>
                  )}
                  {!activeEvent && informationNavigatorEntity && (
                    <NavigatorBookmarkButton
                      label={informationName}
                      saved={savedNavigatorTargetIds.has(informationNavigatorEntity.id)}
                      onClick={() =>
                        toggleSavedNavigatorTarget(
                          informationNavigatorEntity,
                          informationName,
                          [getCatalogScopeLabel(informationScope), informationName],
                          informationScope,
                        )
                      }
                    />
                  )}
                </div>
              </div>
              <article
                className="object-card"
                aria-label={`${activeEvent?.title ?? catalogueInspection?.descriptor.name ?? selectedName} information`}
              >
                {!activeEvent && !catalogueInspection && status === "ready" && (
                  <ObjectPhenomena id={labState.selectedId} onPlay={replayScenario} />
                )}
                {activeEvent ? (
                  <div className="visual-metadata event-details">
                    <strong>{activeEvent.subject}</strong>
                    <RelatedReplay event={activeEvent} onPlay={replayScenario} />
                    <p>{activeEvent.note}</p>
                    {activeEvent.observation && (
                      <a href={activeEvent.observation.url} target="_blank" rel="noreferrer">
                        {activeEvent.observation.source} ↗
                      </a>
                    )}
                    <a href={activeEvent.sourceUrl} target="_blank" rel="noreferrer">{activeEvent.source} ↗</a>
                  </div>
                ) : catalogueInspection ? (
                  <CataloguedStellarStructureCard structure={catalogueInspection} />
                ) : selectedClusterStructure ? (
                  <ClusterScaleStructureCard structure={selectedClusterStructure} />
                ) : selectedLandmark ? (
                  <>
                    <GalacticLandmarkCard object={selectedLandmark} />
                  </>
                ) : selectedGalaxy ? (
                  <>
                    {selectedGalaxy.id === QUASAR_HOST.id && (
                      <div className="primary-actions">
                        <button
                          className="primary-button"
                          type="button"
                          onClick={() => labRef.current?.flyToQuasarNucleus()}
                        >
                          Fly to accretion disk
                        </button>
                        <button
                          className="primary-button"
                          type="button"
                          onClick={() => labRef.current?.flyToSelected()}
                        >
                          View host galaxy
                        </button>
                      </div>
                    )}
                    <GalaxyObjectCard
                      object={selectedGalaxy}
                      onSelectBlackHole={(id) => void selectNavigatorTarget(id)}
                    />
                  </>
                ) : selectedStar?.neutronStar ? (
                  <NeutronStarCard
                    object={selectedStar}
                    surfaceBand={labState.neutronStarSurfaceBand}
                    onSurfaceBandChange={(band) => labRef.current?.setNeutronStarSurfaceBand(band)}
                    visual={labState.scaleMode === "overview"}
                  />
                ) : selectedExoplanet ? (
                  <ExoplanetObjectCard
                    object={selectedExoplanet}
                    visual={labState.scaleMode === "overview"}
                  />
                ) : selectedStellarSystem ? (
                  <StellarSystemCard
                    system={selectedStellarSystem}
                    materialized={selectedCataloguedSystem}
                  />
                ) : selectedStar ? (
                  <StellarObjectCard object={selectedStar} />
                ) : selectedObject ? (
                  <>
                    <p>{selectedObject.summary}</p>
                    {selectedSmallBodyProfile && (
                      <div
                        className="small-body-disclosure"
                        data-testid="small-body-appearance-disclosure"
                      >
                        <strong>REAL OBJECT · ILLUSTRATIVE APPEARANCE</strong>
                        <span>Shape · {selectedSmallBodyProfile.shape.label}</span>
                        <span>Surface · {selectedSmallBodyProfile.material.label}</span>
                        <span>
                          Size ·{" "}
                          {selectedSmallBodyProfile.radiusEvidence === "measured"
                            ? "measured catalogue radius"
                            : "unknown; normalized inspection scale"}
                        </span>
                        <span>Rotation · not modeled</span>
                      </div>
                    )}
                    <dl>
                      {isPhysicalCatalogBody(selectedObject) &&
                      selectedSmallBodyProfile?.radiusEvidence !== "unknown" &&
                      !selectedObject.physicalRadiusIsPlaceholder ? (
                        <div>
                          <dt>Radius</dt>
                          <dd>{formatKilometres(selectedObject.physicalRadiusKm)}</dd>
                        </div>
                      ) : selectedSmallBodyProfile?.radiusEvidence === "unknown" ||
                        selectedObject.physicalRadiusIsPlaceholder ? (
                        <div>
                          <dt>Radius</dt>
                          <dd>Unknown</dd>
                        </div>
                      ) : (
                        <div>
                          <dt>Representation</dt>
                          <dd>Navigation marker</dd>
                        </div>
                      )}
                      {selectedObject.meanOrbitRadiusKm && (
                        <div>
                          <dt>Mean orbit</dt>
                          <dd>{formatOrbit(selectedObject.meanOrbitRadiusKm)}</dd>
                        </div>
                      )}
                      {selectedFigure && (
                        <div>
                          <dt>Figure</dt>
                          <dd>{formatCelestialFigure(selectedFigure)}</dd>
                        </div>
                      )}
                      {selectedObject.orbitalPeriodDays && (
                        <div>
                          <dt>Period</dt>
                          <dd>{formatPeriod(selectedObject.orbitalPeriodDays)}</dd>
                        </div>
                      )}
                      {labState.scaleMode === "overview" && selectedVisualOrbitScale > 1.005 && (
                        <div>
                          <dt>
                            {selectedObject.id === "pluto" ? "Visual system" : "Visual orbit"}
                          </dt>
                          <dd>{selectedVisualOrbitScale.toFixed(1)}× expanded</dd>
                        </div>
                      )}
                    </dl>
                    {(selectedObject.type === "planet" ||
                      selectedObject.type === "moon" ||
                      selectedObject.type === "dwarf-planet") &&
                      selectedSmallBodyProfile?.radiusEvidence !== "unknown" && (
                        <PlanetSizeComparison object={selectedObject} />
                      )}
                    <p className="object-fact">{selectedObject.facts[0]}</p>
                    {isFormationReplayTarget(selectedObject.id) && (
                      <button
                        className="secondary-button"
                        type="button"
                        disabled={status !== "ready"}
                        onClick={() => void replayScenario(selectedObject.id)}
                      >
                        ▶ Play formation film
                      </button>
                    )}
                    {isCometId(selectedObject.id) && (
                      <div className="visual-metadata">
                        <p>
                          JPL Horizons trajectory:{" "}
                          {new Date(getCometEphemerisCoverage(selectedObject.id).startTimeMs)
                            .toISOString()
                            .slice(0, 10)}
                          –
                          {new Date(getCometEphemerisCoverage(selectedObject.id).endTimeMs)
                            .toISOString()
                            .slice(0, 10)}
                          . Position is unavailable beyond this interval.
                        </p>
                        <p>
                          {selectedObject.id === "67p"
                            ? "Nucleus: ESA/Rosetta/NAVCAM shape model; lighting and rotation are illustrative."
                            : "Nucleus: a generic irregular model; the actual shape is not represented."}{" "}
                          Known nucleus radii are approximate. {" "}
                          Dust trajectories are modeled using assumed emission, with an illustrative
                          distance-based activity fade; brightness and size are not measured.
                          In Atlas, the tail appears for the selected comet within about 4 AU of the
                          Sun; zoom out from the nucleus to see it.
                        </p>
                        {selectedObject.id === "hale-bopp" && (
                          <button
                            className="secondary-button"
                            type="button"
                            onClick={() => labRef.current?.setSimulationTime("1997-04-01T00:00:00Z")}
                          >
                            Show Hale–Bopp near perihelion · 1997
                          </button>
                        )}
                        {selectedObject.id === "67p" && (
                          <a
                            href="/assets/comet-67p/ATTRIBUTION.md"
                            target="_blank"
                            rel="noreferrer"
                          >
                            67P model credit and license ↗
                          </a>
                        )}
                      </div>
                    )}
                  </>
                ) : null}
                {!activeEvent && selectedObject && (selectedVisual || selectedRotation) && (
                  <div className="visual-metadata">
                    {selectedRotation ? (
                      <>
                        <span>ROTATION PERIOD · {selectedRotation.periodHours.toFixed(2)} h</span>
                        <span>
                          {selectedObject.id === "triton"
                            ? "POLE · PRECESSING MODEL"
                            : selectedRotation.pole
                              ? `POLE · RA ${selectedRotation.pole[0].toFixed(2)}° / DEC ${selectedRotation.pole[1].toFixed(2)}°`
                              : "POLE · UNKNOWN"}
                        </span>
                        <p>
                          {selectedRotation.note ??
                            "Observed period and pole; surface longitude phase is illustrative."}
                        </p>
                        <a href={selectedRotation.sourceUrl} target="_blank" rel="noreferrer">
                          Rotation source
                        </a>
                      </>
                    ) : (
                      selectedVisual && (
                        <span>AXIAL TILT · {selectedVisual.axialTiltDegrees.toFixed(2)}°</span>
                      )
                    )}
                    {selectedSurface && (
                      <>
                        <strong>{selectedSurface.kind.toUpperCase()}</strong>
                        <p>{selectedSurface.note}</p>
                      </>
                    )}
                    {selectedVisual?.atmosphere && (
                      <>
                        <strong>ATMOSPHERE · DISPLAY MODEL</strong>
                        <p>{selectedVisual.atmosphere.note}</p>
                      </>
                    )}
                  </div>
                )}
                {!activeEvent && !catalogueInspection && (
                  <BinaryMassTransferDetails
                    systems={materializedCataloguedSystems}
                    selectedId={labState.selectedId}
                    onVisit={(id) => void visit(id)}
                  />
                )}
                {!activeEvent && !catalogueInspection && (
                  <ObjectDataDetails
                    sections={selectedDataSections}
                    gaiaSourceId={selectedStar?.sourceId}
                  />
                )}
              </article>
            </aside>
          )}
        </div>
      )}

      {(panelVisible("time") || panelVisible("camera")) && (
        <div className="flight-controls-stack">
          {panelVisible("time") && (
            <section
              className={`time-panel glass-panel${replayTimeline ? " time-panel--replay" : ""}`}
              aria-label="Simulation time"
            >
              <PanelCloseButton panel="time" label="Time" onClose={togglePanel} />
              <div className="panel-heading">
                <h2 className="time-title">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                  </svg>
                  Time
                </h2>
                <button
                  type="button"
                  className="time-info-button"
                  aria-label={replayTimeline ? "Replay information" : "Time and reference frame"}
                  popoverTarget="time-reference"
                >
                  <span aria-hidden="true">i</span>
                </button>
                <div id="time-reference" className="time-reference" popover="auto">
                  {replayTimeline ? (
                    <>
                      <strong>{replayTimeline.title}</strong>
                      {replayTimeline.coverage && (
                        <p>
                          Trajectory samples cover{" "}
                          {new Date(replayTimeline.coverage.startTimeMs).toISOString().slice(0, 10)}{" "}
                          to{" "}
                          {new Date(replayTimeline.coverage.endTimeMs).toISOString().slice(0, 10)}.
                          Interpolation uses {replayTimeline.interpolation}.
                        </p>
                      )}
                      {replayTimeline.note && <p>{replayTimeline.note}</p>}
                      <a href={replayTimeline.sourceUrl} target="_blank" rel="noreferrer">
                        {replayTimeline.source}
                      </a>
                      {activeEvent?.observation && (
                        <p><a href={activeEvent.observation.url} target="_blank" rel="noreferrer">
                          {activeEvent.observation.source} ↗
                        </a></p>
                      )}
                      {replayMilestone && (
                        <p>
                          <a href={replayMilestone.sourceUrl} target="_blank" rel="noreferrer">
                            {replayMilestone.label} source
                          </a>
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      Dates use UTC as an approximation to TDB. The Solar System reference frame is{" "}
                      {MODEL_FRAME}.
                    </>
                  )}
                </div>
              </div>
              <div className={replayTimeline ? "time-controls replay-controls" : "time-controls"}>
                {replayTimeline ? (
                  <button
                    type="button"
                    aria-label="Exit replay"
                    onClick={() => labRef.current?.exitReplay()}
                  >
                    Exit
                  </button>
                ) : (
                  <>
                    <button
                      className="time-now-button"
                      onClick={() => labRef.current?.resetTimeToNow()}
                      disabled={labState.smallBodyEncounterActive}
                    >
                      Now
                    </button>
                    <SimulationDate
                      panels={panels}
                      disabled={labState.smallBodyEncounterActive}
                      onChange={(time) => labRef.current?.setSimulationTime(time)}
                    />
                    <select
                      value={labState.timeRate}
                      disabled={labState.smallBodyEncounterActive}
                      onChange={(event) => labRef.current?.setTimeRate(Number(event.target.value))}
                      aria-label="Simulation speed"
                      data-testid="time-rate"
                    >
                      {!TIME_RATE_PRESETS.some(([rate]) => rate === labState.timeRate) && (
                        <option value={labState.timeRate}>
                          {formatSimulationRate(labState.timeRate)}
                        </option>
                      )}
                      {TIME_RATE_PRESETS.map(([rate, label]) => (
                        <option key={rate} value={rate}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </>
                )}
                <button
                  onClick={() => labRef.current?.toggleTime()}
                  disabled={labState.smallBodyEncounterActive}
                  className={
                    labState.timePaused && !labState.smallBodyEncounterActive
                      ? "play-action"
                      : undefined
                  }
                  data-testid="toggle-time"
                >
                  {labState.smallBodyEncounterActive
                    ? "Inspection"
                    : labState.timePaused
                      ? "▶ Play"
                      : "Ⅱ Pause"}
                </button>
              </div>
              {activeEvent && cue && (
                <div className="replay-caption">
                  {activeEvent.observation && <div><strong>{activeEvent.observation.caption}</strong></div>}
                  {activeEvent.setting && <div><strong>{isTravelling ? activeEvent.setting.arrival : activeEvent.setting.clock(replayTimeMs/1000,variant)}</strong></div>}
                  {isTravelling && activeEvent.setting ? <button type="button" onClick={()=>labRef.current?.skipReplayFlight()}>Skip flight</button> : <><strong>{cue.label}</strong> {cue.description}</>}
                </div>
              )}
              {comparison && (
                <div className="replay-comparison">
                  <label className="camera-replay-follow">
                    {comparison.label}
                    <select value={variant}
                      onChange={event => labRef.current?.setEventComparison(Number(event.target.value))}>
                      {comparison.options.map(({label},index)=><option key={label} value={index}>{label}</option>)}
                    </select>
                  </label>
                  {eventLegend && (
                    <label className="camera-replay-follow">
                      <input type="checkbox" checked={observer}
                        onChange={event => labRef.current?.setEventObserver(event.target.checked)} />
                      Lensing
                    </label>
                  )}
                  {activeEvent && !isTravelling && (
                    <RelatedReplay event={activeEvent} onPlay={replayScenario} />
                  )}
                </div>
              )}
              {!isTravelling && (eventScales || !!eventLegend?.length) && (
                <div className="replay-legend">
                  {eventScales && (
                    <label className="camera-replay-follow">
                      Scale
                      <select value={lockedScale?.view ?? 0}
                        onChange={event => labRef.current?.setEventView(Number(event.target.value))}>
                        <option value={0}>Smooth</option>
                        {eventScales.map(({view, label}) => (
                          <option key={view} value={view}>Fixed · {label}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  {eventLegend?.map(({color, label}) => (
                    <span key={color}><i style={{ backgroundColor: color }} />{label}</span>
                  ))}
                </div>
              )}
              {replayTimeline && milestones && (
                <ReplayTimeline
                  key={replayId}
                  formatTime={replayTimeline.formatTime}
                  startMs={replayStartMs}
                  endMs={replayEndMs}
                  timeMs={replayTimeMs}
                  milestones={milestones}
                  onSeek={(timeMs) => labRef.current?.seekReplay(timeMs)}
                />
              )}
              {!replayTimeline &&
                beamStudy?.response.kind === "pulsed-beam" &&
                isLocalSolarLevel(labState.atlasLevel) &&
                labState.scaleMode === "overview" && (
                  <button
                    className="beam-view-button"
                    onClick={() => replayScenario(labState.selectedId)}
                  >
                    View from beam
                  </button>
                )}
            </section>
          )}
          {panelVisible("camera") && (
            <section className="telemetry-panel glass-panel" aria-label="Camera controls">
              <PanelCloseButton panel="camera" label="Camera" onClose={togglePanel} />
              <div className="panel-heading camera-heading">
                <h2 className="camera-title">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z" />
                    <circle cx="12" cy="13" r="3" />
                  </svg>
                  Camera
                </h2>
              </div>
              <div className="camera-row">
                <strong className="selected-target" data-testid="selected-target">
                  {activeEvent?.title ?? selectedName}
                </strong>
                <div className="telemetry-actions">
                  {labState.replayScenario?.formationFollow && (
                    <label className="camera-replay-follow">
                      Follow
                      <select
                        aria-label="Follow formation body"
                        value={labState.replayScenario.formationFollow}
                        onChange={(event) => {
                          const body = event.currentTarget.value;
                          if (isFormationReplayTarget(body)) labRef.current?.setFormationFollow(body);
                        }}
                      >
                        <option value="venus">Venus</option>
                        <option value="mercury">Mercury</option>
                      </select>
                    </label>
                  )}
                  {activeEvent && (
                    <label className="camera-replay-follow">
                      View
                      <select aria-label="Event view" value={labState.replayScenario?.manualCamera ? -1 : labState.replayScenario?.eventView ?? 0}
                        onChange={(event) => labRef.current?.setEventView(Number(event.target.value))}>
                        {labState.replayScenario?.manualCamera && <option value={-1} disabled>Manual</option>}
                        {activeEvent.views.map((view, index) => <option key={view} value={index}>{view}</option>)}
                      </select>
                    </label>
                  )}
                  {!activeEvent && (isFormationReplayTarget(labState.selectedId) ||
                    selectedObject?.type === "spacecraft" ||
                    selectedObject?.type === "comet" ||
                    selectedObject?.id === "jupiter" ||
                    selectedLandmark?.id === CRAB_NEBULA.id) && (
                    <button
                      className="secondary-button mission-replay-button"
                      onClick={() => {
                        if (labState.replayScenario?.id === labState.selectedId)
                          labRef.current?.exitReplay();
                        else void replayScenario(labState.selectedId);
                      }}
                      disabled={
                        status !== "ready" ||
                        (isTravelling && labState.replayScenario?.id !== labState.selectedId)
                      }
                      data-testid="replay-mission"
                    >
                      <span aria-hidden="true">
                        {labState.replayScenario?.id === labState.selectedId ? "■" : "▶"}
                      </span>{" "}
                      {labState.replayScenario?.id === labState.selectedId
                        ? isFormationReplayTarget(labState.selectedId) ||
                          selectedObject?.type === "comet" ||
                          selectedObject?.id === "jupiter"
                          ? "Stop replay"
                          : selectedLandmark?.id === CRAB_NEBULA.id
                            ? "Stop evolution"
                            : "Stop mission"
                        : isFormationReplayTarget(labState.selectedId)
                          ? "Play formation film"
                          : selectedObject?.type === "comet"
                            ? "Comet flyby"
                            : selectedObject?.id === "jupiter"
                              ? "Shoemaker–Levy 9"
                              : selectedLandmark?.id === CRAB_NEBULA.id
                                ? "Replay evolution"
                                : "Mission"}
                    </button>
                  )}
                  {!activeEvent && <button
                    className={`primary-button camera-travel-button${isTravelling ? " camera-travel-button--cancel" : ""}`}
                    onClick={runTravelAction}
                    disabled={status !== "ready"}
                    data-testid={selectedSmallBodyProfile ? "inspect-small-body" : "fly-to-target"}
                  >
                    <span aria-hidden="true">{isTravelling ? "×" : "↗"}</span> {travelLabel}
                  </button>}
                  <button
                    className={`secondary-button ${labState.isOrbitingSelected ? "secondary-button--active" : ""}`}
                    onClick={toggleOrbit}
                    disabled={orbitDisabled}
                    data-testid="orbit-target"
                    role="switch"
                    aria-checked={labState.isOrbitingSelected}
                    title="Keep the target centered as you move around it. Turn off to return to free flight."
                  >
                    <span className="camera-target-icon" aria-hidden="true">
                      ◎
                    </span>{" "}
                    Orbit <span className="camera-switch" aria-hidden="true" />
                  </button>
                  <button
                    className="camera-share-button"
                    onClick={() => void handleShare()}
                    aria-label="Copy link"
                    title="Copy link to this view"
                  >
                    <LinkIcon />
                  </button>
                </div>
              </div>
              <span hidden data-testid="flight-mode">
                {getCameraStatus(labState, selectedName)}
              </span>
            </section>
          )}
        </div>
      )}

      {panelVisible("technical") && (
        <aside className="debug-panel glass-panel" aria-label="Technical telemetry">
          <PanelCloseButton panel="technical" label="Technical" onClose={togglePanel} />
          <a
            className="visual-lab-launch visual-lab-launch--technical"
            href="/lab/visuals?forceWebgl=1"
            target="_blank"
            rel="noreferrer"
            aria-label="Open Visual Lab in a new tab"
          >
            Visual Lab ↗
          </a>
          <div>
            <span>BACKEND</span>
            <strong>{labState.backend}</strong>
          </div>
          <div>
            <span>FPS</span>
            <strong>{labState.fps.toFixed(0)}</strong>
          </div>
          <div>
            <span>FRAME</span>
            <strong>{labState.frameTime.toFixed(1)} ms</strong>
          </div>
          <div>
            <span>DRAWS</span>
            <strong data-testid="draw-call-count">{labState.drawCalls}</strong>
          </div>
          <div>
            <span>GPU STATUS</span>
            <strong data-testid="gpu-status">
              {labState.gpuStatus === "ok" ? "OK" : labState.gpuStatus.toUpperCase()}
            </strong>
          </div>
          {labState.gpuMessage && (
            <div>
              <span>GPU MESSAGE</span>
              <strong data-testid="gpu-message">{labState.gpuMessage}</strong>
            </div>
          )}
          <div>
            <span>TRAIL BUFFER UPDATES</span>
            <strong data-testid="trail-buffer-updates">{labState.trailBufferUpdates}</strong>
          </div>
          <div>
            <span>TRAIL REALLOCATIONS</span>
            <strong data-testid="trail-buffer-reallocations">
              {labState.trailBufferReallocations}
            </strong>
          </div>
          <div>
            <span>TRAIL UPLOAD</span>
            <strong>{formatByteCount(labState.trailBufferUploadedBytes)}</strong>
          </div>
          {labState.lastGpuFaultAt && (
            <div>
              <span>LAST GPU FAULT</span>
              <strong data-testid="last-gpu-fault">
                {new Date(labState.lastGpuFaultAt).toLocaleString()} ·{" "}
                {labState.lastGpuFaultMessage}
              </strong>
            </div>
          )}
          <div>
            <span>CATALOG RECORDS · RESOLVED</span>
            <strong data-testid="catalog-record-count">{labState.catalogRecords}</strong>
          </div>
          <div>
            <span>AGGREGATE LAYERS</span>
            <strong data-testid="aggregate-layer-count">{labState.aggregateLayers}</strong>
          </div>
          {labState.aggregateLayers > 0 && (
            <div>
              <span>AGGREGATE FLUX · UNRESOLVED</span>
              <strong data-testid="unresolved-catalog-flux">
                {(labState.unresolvedCatalogFluxFraction * 100).toFixed(1)}%
              </strong>
            </div>
          )}
          <div>
            <span>MODEL SAMPLES · DISPLAY</span>
            <strong data-testid="model-sample-count">{labState.modelSamples}</strong>
          </div>
          <div>
            <span>GALAXY DENSITY SAMPLES · DERIVED</span>
            <strong data-testid="galaxy-model-sample-count">{labState.galaxyModelSamples}</strong>
          </div>
          <div>
            <span>DISTANT GALAXIES · SIMPLIFIED 3D</span>
            <strong data-testid="galaxy-far-model-count">{labState.galaxyFarModels}</strong>
          </div>
          <div>
            <span>DETAILED GALAXIES · CACHE / 8</span>
            <strong data-testid="galaxy-detail-resident">{labState.galaxyDetailResident}</strong>
          </div>
          <div>
            <span>GALAXY JOBS · QUEUED / ACTIVE</span>
            <strong data-testid="galaxy-detail-queue">
              {labState.galaxyDetailQueued} / {labState.galaxyDetailJobs}
            </strong>
          </div>
          <div>
            <span>ATLAS LEVEL</span>
            <strong data-testid="atlas-level">
              {labState.l11BonusActive
                ? "BONUS · FICTIONAL EASTER EGG"
                : getTechnicalLevelLabel(labState.atlasLevel, labState.hostChain.stellarSystemId)}
            </strong>
          </div>
          <div>
            <span>CURRENT HOST</span>
            <strong data-testid="atlas-host">
              {labState.l11BonusActive
                ? "Outside the scientific Atlas"
                : getAtlasHostName(getAtlasHostId(labState.hostChain, labState.atlasLevel))}
            </strong>
          </div>
          <div>
            <span>ATLAS BLEND</span>
            <strong data-testid="atlas-blend">
              {labState.l11BonusActive
                ? "FICTIONAL SCENE · NO SCIENTIFIC PROVENANCE"
                : labState.atlasLevel === "galaxy-cluster"
                  ? "OBSERVER-CENTRED CLUSTER SCALE"
                  : labState.atlasLevel === "observable-universe"
                    ? "OBSERVER-CENTRED PAST LIGHT CONE · PLANCK SMICA"
                    : labState.atlasLevel === "cosmological-survey"
                      ? labState.scaleMode === "overview"
                        ? "2MRS-CONDITIONED HYBRID FIELD · DESI AVAILABLE"
                        : "DESI OBSERVED LIGHT CONES"
                      : labState.atlasLevel === "supercluster-basin"
                        ? "CF4 PECULIAR-VELOCITY BASIN"
                        : labState.atlasLevel === "local-volume"
                          ? "PHYSICAL LOCAL VOLUME"
                          : labState.atlasLevel === "galactic" ||
                              labState.atlasLevel === "local-group"
                            ? `${Math.round(labState.localGroupBlend * 100)}% GALAXY GROUP`
                            : `${Math.round(labState.atlasBlend * 100)}% STELLAR NEIGHBOURHOOD`}
            </strong>
          </div>
          <div>
            <span>TARGET DISTANCE</span>
            <strong data-testid="target-distance">
              {displayScale ? "DISPLAY SCALE" : formatDistance(labState.selectedDistance)}
            </strong>
          </div>
          <div>
            <span>DISPLAY POSITION</span>
            <strong data-testid="absolute-position">{formatPosition(labState.position)}</strong>
          </div>
          <div>
            <span>ORIGIN</span>
            <strong data-testid="origin-offset">{formatPosition(labState.origin)}</strong>
          </div>
          <div>
            <span>FRAME</span>
            <strong>
              {labState.l11BonusActive
                ? "FICTIONAL DISPLAY SPACE"
                : isLocalSolarLevel(labState.atlasLevel)
                  ? MODEL_FRAME
                  : labState.atlasLevel === "observable-universe"
                    ? "PLANCK GALACTIC HEALPIX → ECLIPJ2000"
                    : labState.atlasLevel === "cosmological-survey"
                      ? labState.scaleMode === "overview"
                        ? "2MRS BOUNDARY + STATISTICAL FIELD → ECLIPJ2000"
                        : "DESI ICRS → ECLIPJ2000"
                      : labState.atlasLevel === "supercluster-basin"
                        ? "SUPERGALACTIC → ECLIPJ2000"
                        : "ICRS → ECLIPJ2000"}
            </strong>
          </div>
          <div>
            <span>UP</span>
            <strong>+Z ECLIPTIC NORTH</strong>
          </div>
          <div>
            <span>REFERENCE</span>
            <strong>+X J2000 EQUINOX</strong>
          </div>
        </aside>
      )}

      {panelVisible("guide") && (
        <section className="help-panel glass-panel" aria-label="Help and model accuracy">
          <PanelCloseButton panel="guide" label="Help" onClose={togglePanel} />
          <div>
            <div>
              <p className="eyebrow">GUIDE</p>
              <h2>Controls & accuracy</h2>
            </div>
          </div>
          <dl className="touch-controls-guide">
            <div>
              <dt>Tap an object or its label</dt>
              <dd>Choose Fly to or Center below. Tap the name for details, or tap nearby again to cycle targets.</dd>
            </div>
            <div>
              <dt>Hold to magnify</dt>
              <dd>Slide to aim, then lift to select. Tap empty space to collapse the controls.</dd>
            </div>
            <div>
              <dt>Drag the scene</dt>
              <dd>Look around or orbit with one finger</dd>
            </div>
            <div>
              <dt>Twist two fingers</dt>
              <dd>Roll the view around your line of sight</dd>
            </div>
            <div>
              <dt>Spread / pinch two fingers</dt>
              <dd>Move closer / farther away</dd>
            </div>
            <div>
              <dt>Navigator</dt>
              <dd>Tap Search to find a destination. Drag Navigator up for filters, down to collapse. Tap ↗ to fly or ← to go back.</dd>
            </div>
            <div>
              <dt>Panels</dt>
              <dd>Open controls or return to the full scene</dd>
            </div>
          </dl>
          <dl className="desktop-controls-guide">
            <div>
              <dt>WASD / arrows</dt>
              <dd>Move</dd>
            </div>
            <div>
              <dt>Drag</dt>
              <dd>Look or orbit</dd>
            </div>
            <div>
              <dt>Wheel</dt>
              <dd>Dolly / orbit distance</dd>
            </div>
            <div>
              <dt>Ctrl / Cmd + Z</dt>
              <dd>Undo selection or flight · add Shift to redo</dd>
            </div>
            <div>
              <dt>
                <button
                  type="button"
                  className="mouse-look-button"
                  aria-pressed={labState.pointerLocked}
                  onClick={() => void labRef.current?.requestPointerLock()}
                >
                  Mouse look
                </button>
              </dt>
              <dd>Turn continuously · Esc releases the pointer</dd>
            </div>
            <div>
              <dt>Space · C</dt>
              <dd>Rise · descend</dd>
            </div>
            <div>
              <dt>Q / [ · E / ]</dt>
              <dd>Roll counterclockwise · clockwise</dd>
            </div>
            <div>
              <dt>Shift</dt>
              <dd>Hold for temporary Orbit / Free camera</dd>
            </div>
            <div>
              <dt>1–9</dt>
              <dd>Relative flight rate · slow to fast</dd>
            </div>
            <div>
              <dt>Double-click</dt>
              <dd>Select and center an object</dd>
            </div>
            <div>
              <dt>Press and hold</dt>
              <dd>Fly to the pointed object</dd>
            </div>
            <div>
              <dt>Navigator double-click</dt>
              <dd>Fly to the catalog object</dd>
            </div>
            <div>
              <dt>R</dt>
              <dd>Home near Earth</dd>
            </div>
          </dl>
          <p>
            Planet positions and orbit guides follow the JPL approximate model for 1800–2050. Moon
            phases remain illustrative until a Horizons/SPICE provider is added.
          </p>
          <details>
            <summary>Model & accuracy</summary>
            <p>
              Scientific coordinates use ECLIPJ2000 (+Z north). Planet orbit guides are generated
              from the same approximate elements as their positions.
            </p>
            <p>
              The background is the ESA/Gaia EDR3 integrated all-sky colour map. Atmospheres are
              lightweight display shells, not radiative-transfer simulations.
            </p>
            <p>
              Gaia DR3 is the primary nearby-star catalogue; exceptionally bright stars absent from
              Gaia, such as Alpha Centauri A and B, use disclosed Hipparcos and literature
              astrometry. Marker sizes are visual; spatial distances are derived from measured
              parallax. Point colour follows the disclosed colour index or effective temperature,
              and three display-brightness bins follow the source catalogue magnitude. Scientific
              keeps compact unresolved cores, while Visual adds a display halo. The integrated Gaia
              sky fades continuously as the real 3D sources take over in L3.
            </p>
            <p>
              Visual mode may expand an entire satellite system by one shared scale factor;
              Scientific mode keeps physical satellite distances.
            </p>
            <div className="provenance-links">
              <a href={MODEL_SOURCE_URL} target="_blank" rel="noreferrer">
                JPL model and nominal errors ↗
              </a>
              <a href={GAIA_SKY_SOURCE_URL} target="_blank" rel="noreferrer">
                ESA/Gaia EDR3 sky ↗
              </a>
              <a href={PLANETARY_FACT_SHEET_URL} target="_blank" rel="noreferrer">
                NASA planetary facts ↗
              </a>
            </div>
          </details>
        </section>
      )}

      {hovered && hoveredObject && (
        <div className="object-preview glass-panel" style={previewPosition(hovered)} role="tooltip">
          <span
            style={{
              background:
                "sourceId" in hoveredObject
                  ? `#${getStellarColor(hoveredObject).getHexString()}`
                  : "sourceLabel" in hoveredObject
                    ? "#ffe0a8"
                    : hoveredObject.color,
            }}
          />
          <div>
            <small>
              {("sourceId" in hoveredObject
                ? `${hoveredObject.catalogLabel ?? "GAIA DR3"} STAR`
                : "semimajorAxisAu" in hoveredObject
                  ? (exomoonTargetKind(hoveredObject.id) ?? "CONFIRMED EXOPLANET")
                  : "sourceLabel" in hoveredObject
                    ? (exomoonTargetKind(hoveredObject.id) ?? "STELLAR SYSTEM")
                    : "landmarkType" in hoveredObject
                      ? hoveredObject.landmarkType
                      : "entityType" in hoveredObject
                        ? hoveredObject.entityType
                        : "structureType" in hoveredObject
                          ? "galaxy cluster"
                          : "morphology" in hoveredObject
                            ? `${hoveredObject.morphology} galaxy`
                            : getCatalogTypeLabel(hoveredObject)
              ).toUpperCase()}
            </small>
            <strong>{hoveredObject.name}</strong>
            <p>{hoveredObject.summary}</p>
            <span className="object-preview-controls">
              CLICK · SELECT &nbsp; DOUBLE-CLICK · CENTER &nbsp; HOLD · FLY TO
            </span>
          </div>
        </div>
      )}

      {status === "error" && (
        <section className="error-panel glass-panel" role="alert">
          <p className="eyebrow">RENDERER ERROR</p>
          <h2>Solar Lab could not start</h2>
          <p>{errorMessage}</p>
          <a href="/lab/solar?forceWebgl=1">Retry with WebGL 2</a>
        </section>
      )}
    </main>
  );
}

function StellarObjectCard({ object }: { object: StellarObject }) {
  if (object.neutronStar) return <NeutronStarCard object={object} />;
  const distance = getStellarDistance(object);
  const radiusSolar = getEstimatedStellarRadiusSolar(object);
  const figure = getStellarFigureProfile(object.id);
  const {
    reference: sunDiameter,
    object: starDiameter,
    label: scaleLabel,
  } = diameterComparison(radiusSolar, "Sun", object.name);
  if (object.fictional) {
    return (
      <>
        <p>{object.summary}</p>
        <dl>
          <div>
            <dt>Placement</dt>
            <dd>Inside the projected disk of Andromeda</dd>
          </div>
          <div>
            <dt>Visual</dt>
            <dd>Sun-like procedural star with cat ears</dd>
          </div>
          <div>
            <dt>Temperature</dt>
            <dd>{Math.round(object.temperatureKelvin ?? 5_772).toLocaleString("en-US")} K</dd>
          </div>
        </dl>
        <p className="object-fact">{object.designation} · not scientific data</p>
      </>
    );
  }
  return (
    <>
      <p>{object.summary}</p>
      {object.displayRepresentation && (
        <p className="object-fact">{object.displayRepresentation}</p>
      )}
      {object.id === "m33-x-7:donor" && (
        <p>
          Ultraviolet and X-ray observations support accretion from the donor wind and suggest
          additional overflow toward the black hole. Atlas shows the adopted binary orbit. The gas
          path and its brightness are unconstrained in this scene.{" "}
          <a href="https://doi.org/10.1051/0004-6361/202243683" target="_blank" rel="noreferrer">
            Ramachandran et al. (2022)
          </a>
        </p>
      )}
      {figure?.orientation && (
        <p>
          Rotation axis · inclination {figure.orientation.inclinationDegrees}°, sky position angle{" "}
          {figure.orientation.positionAngleDegrees}°.{" "}
          {figure.rotationPeriodHours === undefined
            ? "Atlas holds this surface at a fixed phase."
            : `The surface turns once in ${figure.rotationPeriodHours.toFixed(2)} simulation hours.`}{" "}
          <a href={figure.orientation.sourceUrl} target="_blank" rel="noreferrer">
            Orientation source
          </a>
        </p>
      )}
      {object.stellarAppearance && <StellarAppearanceFacts model={object.stellarAppearance} />}
      <dl>
        <div>
          <dt>Distance</dt>
          <dd>{distance.lightYears.toFixed(3)} ly</dd>
        </div>
        <div>
          <dt>Uncertainty</dt>
          <dd>
            {object.astrometryKind === "system-anchor" &&
            object.distanceLowParsecs === undefined &&
            object.distanceHighParsecs === undefined
              ? "Not specified · system anchor"
              : `±${(distance.uncertaintyParsecs * 1_000).toFixed(3)} mpc`}
          </dd>
        </div>
        <div>
          <dt>{object.magnitudeLabel ?? "Gaia G"}</dt>
          <dd>
            {(object.apparentMagnitudeG ?? object.photometry?.apparentMagnitude)?.toFixed(2) ??
              "Unknown"}{" "}
            mag
          </dd>
        </div>
        <div>
          <dt>Absolute {object.magnitudeLabel === "Johnson V" ? "V" : "G"}</dt>
          <dd>{getAbsoluteMagnitudeG(object)?.toFixed(2) ?? "Unknown"} mag</dd>
        </div>
        <div>
          <dt>{object.colorIndexLabel ?? "BP−RP"}</dt>
          <dd>{object.bpRp?.toFixed(2) ?? "Unknown"} mag</dd>
        </div>
        {object.temperatureKelvin && !object.stellarAppearance && (
          <div>
            <dt>Temperature</dt>
            <dd>{Math.round(object.temperatureKelvin).toLocaleString("en-US")} K</dd>
          </div>
        )}
        <div>
          <dt>
            {object.astrometryKind === "catalogue-source"
              ? "ICRS · catalogue epoch"
              : object.displayRepresentation
                ? "ICRS · system anchor"
                : `ICRS · epoch ${GAIA_REFERENCE_EPOCH.toFixed(1)}`}
          </dt>
          <dd>
            {object.raDegrees.toFixed(4)}° / {object.decDegrees.toFixed(4)}°
          </dd>
        </div>
      </dl>
      {object.id !== "sun" && !object.displayRepresentation && (
        <section className="stellar-size-comparison" aria-label="Size compared with the Sun">
          <div className="stellar-size-copy">
            <strong>
              {object.radiusSolar ? "SIZE · MEASURED MODEL" : "SIZE · DERIVED ESTIMATE"}
            </strong>
            <span>
              {radiusSolar.toFixed(3)} R☉ · {scaleLabel}
            </span>
          </div>
          <div className="stellar-size-plot" aria-hidden="true">
            <div>
              <StarSizeGlyph
                className="stellar-size-glyph stellar-size-glyph--reference"
                style={{ width: sunDiameter, height: sunDiameter }}
              />
              <small>Sun</small>
            </div>
            <div>
              <StarSizeGlyph
                className="stellar-size-glyph stellar-size-glyph--comparison"
                style={{ width: starDiameter, height: starDiameter }}
              />
              <small>{object.name}</small>
            </div>
          </div>
          <div className="stellar-size-metrics" aria-label="Star comparison metrics">
            <span>Ø: {radiusSolar.toFixed(3)}× Sun</span>
          </div>
          <p>
            {object.radiusBasis ??
              "Estimated from Gaia G and effective temperature; not a direct radius measurement."}
          </p>
        </section>
      )}
      <p className="object-fact">{object.designation}</p>
    </>
  );
}

function ExoplanetObjectCard({ object, visual }: { object: ExtrasolarBody; visual: boolean }) {
  return (
    <>
      <p>{object.summary}</p>
      <dl>
        <div>
          <dt>Radius</dt>
          <dd>
            {object.radiusEarth.toFixed(3)} R⊕{basisSuffix(object.radiusBasis)}
          </dd>
        </div>
        {"radiusJupiter" in object ? (
          <>
            <div>
              <dt>Mass</dt>
              <dd>{object.massJupiter} M♃ · Modelled</dd>
            </div>
            <div>
              <dt>Effective temperature</dt>
              <dd>≈ {object.temperatureKelvin} K</dd>
            </div>
            <div>
              <dt>Cluster distance</dt>
              <dd>≈ {object.distanceParsecs} pc</dd>
            </div>
            <div>
              <dt>Stellar host</dt>
              <dd>{object.stellarHost}</dd>
            </div>
          </>
        ) : (
          <>
            <div>
              <dt>Mass</dt>
              <dd>
                {object.massEarth === null ? "Unknown" : `${object.massEarth.toFixed(3)} M⊕`}
                {basisSuffix(object.massBasis)}
              </dd>
            </div>
            <div>
              <dt>Semi-major axis</dt>
              <dd>
                {object.semimajorAxisAu.toFixed(5)} AU{basisSuffix(object.semimajorAxisBasis)}
              </dd>
            </div>
            <div>
              <dt>Orbital period</dt>
              <dd>
                {object.orbitalPeriodDays.toFixed(6)} days{basisSuffix(object.orbitalPeriodBasis)}
              </dd>
            </div>
            <div>
              <dt>Host</dt>
              <dd>{object.hostName}</dd>
            </div>
            <div>
              <dt>Orbit display</dt>
              <dd>
                {basisLabel(object.visualizationBasis ?? (object.fictional ? "illustrative" : "real"))}{" "}
                geometry · {basisLabel(object.phaseBasis ?? "illustrative")} phase
              </dd>
            </div>
          </>
        )}
      </dl>
      {!object.fictional && <ExoplanetMeasurements key={object.id} planet={object} />}
      <ExoplanetAppearanceDisclosure planet={object} mode={visual ? "visual" : "scientific"} />
      <PlanetSizeComparison object={object} />
      <p className="object-fact">
        {object.fictional
          ? "Family easter egg · unique procedural surface · not scientific data."
          : exoplanetBasisDisclosure(object)}
      </p>
    </>
  );
}

function basisSuffix(basis: ExoplanetObject["visualizationBasis"]) {
  return basis ? ` · ${basisLabel(basis)}` : "";
}

function basisLabel(basis: NonNullable<ExoplanetObject["visualizationBasis"]>) {
  return basis[0].toUpperCase() + basis.slice(1);
}

function exoplanetBasisDisclosure(object: ExtrasolarBody) {
  if ("radiusJupiter" in object) return EXOMOON_SYSTEMS_BY_ID.get(object.id)?.transitNote;
  if ("periodErrors" in object) {
    return "The transit model assumes a circular orbit. Orientation and phase are illustrative. Positions are not predictions.";
  }
  if (object.visualizationBasis === "modelled") {
    return "At least one orbital value is derived from catalogue measurements; the instantaneous phase remains illustrative.";
  }
  if (object.visualizationBasis === "illustrative") {
    return "At least one missing value or orbital centre uses an explicit illustrative fallback; catalogue values remain separately labelled.";
  }
  return "Catalogue geometry is retained; the rendered orbital plane and instantaneous phase are disclosed reconstructions.";
}

function StellarSystemCard({
  system,
  materialized,
}: {
  system: KnownStellarSystem | CataloguedStellarSystem;
  materialized?: MaterializedCataloguedStellarSystem;
}) {
  const stars = getCurrentSystemStars(system.id);
  const catalogued = "cataloguedStarCount" in system;
  const confirmed = system.fictional ? undefined : confirmedPlanetCount(system.id);
  const modelled = catalogued
    ? system.cataloguedPlanetCount
    : enrichedKnownSystemPlanets(system.id, materialized).length;
  const motionModel = getCurrentSystemMotionModel(system.id);
  const wideComponents = getCurrentSystemComponentModels(system.id).filter(
    (component) => component.orbitalPeriodDays,
  );
  return (
    <>
      <p>{system.summary}</p>
      <dl>
        <div>
          <dt>
            {catalogued && system.cataloguedCompactObjectCount !== undefined
              ? "Compact components"
              : "Stars"}
          </dt>
          <dd>
            {catalogued
              ? `${system.cataloguedCompactObjectCount ?? system.cataloguedStarCount} catalogued components`
              : stars.map((star) => star.name).join(" + ")}
          </dd>
        </div>
        {confirmed !== undefined && (
          <div>
            <dt>Confirmed planets</dt>
            <dd>{confirmed ?? "Unknown"}</dd>
          </div>
        )}
        {(modelled !== confirmed || system.fictional) && (
          <div>
            <dt>{system.fictional ? "Fictional planets" : "Planets in model"}</dt>
            <dd>{modelled}</dd>
          </div>
        )}
        {motionModel?.binaryPeriodDays ? (
          <div>
            <dt>Binary period</dt>
            <dd>
              {motionModel.binaryPeriodDays > 3_652.5
                ? `${(motionModel.binaryPeriodDays / 365.25).toFixed(2)} years`
                : `${motionModel.binaryPeriodDays.toFixed(5)} days`}
            </dd>
          </div>
        ) : null}
        {motionModel?.binaryEccentricity !== undefined ? (
          <div>
            <dt>Binary eccentricity</dt>
            <dd>{motionModel.binaryEccentricity.toFixed(5)}</dd>
          </div>
        ) : null}
        {wideComponents.map((component) => (
          <div key={component.id}>
            <dt>{component.name} outer period</dt>
            <dd>≈{Math.round(component.orbitalPeriodDays! / 365_250)} kyr</dd>
          </div>
        ))}
      </dl>
      {confirmed !== undefined && (
        <p className="object-fact">
          Planet counts use the pinned{" "}
          <a href={NASA_EXOPLANET_ARCHIVE_SOURCE_URL} target="_blank" rel="noreferrer">
            NASA Exoplanet Archive
          </a>{" "}
          catalogue.{confirmed === null ? " System membership is unresolved." : ""}
        </p>
      )}
      <p className="object-fact">
        {system.fictional ? (
          "Deliberately invented family system in Andromeda · not scientific data."
        ) : (
          <>
            {catalogued && system.representation
              ? system.representation
              : "Component orbits use hierarchical barycentric display ephemerides; projected, modelled and illustrative values remain disclosed separately. The displayed phase epoch is a reconstruction."}{" "}
            <a href={system.sourceUrl} target="_blank" rel="noreferrer">
              Source ↗
            </a>
          </>
        )}
      </p>
    </>
  );
}

const STAR_RAYS = [
  [0, 34, 0, 39],
  [22, 26, 25, 30],
  [31, 13, 36, 15],
  [34, -2, 39, -2],
  [29, -17, 34, -20],
  [17, -29, 20, -34],
  [2, -34, 3, -39],
  [-14, -31, -17, -36],
  [-27, -20, -31, -24],
  [-34, -5, -39, -6],
  [-32, 11, -37, 13],
  [-23, 25, -27, 29],
  [-9, 33, -10, 38],
] as const;

function StarSizeGlyph({ className, style }: { className: string; style: CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="-44 -44 88 88" focusable="false">
      <circle cx="0" cy="0" r="29" vectorEffect="non-scaling-stroke" />
      {STAR_RAYS.map(([x1, y1, x2, y2], index) => (
        <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

function BlackHoleSizeGlyph({ className, style }: { className: string; style: CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="-44 -44 88 88" focusable="false">
      <circle
        cx="0"
        cy="0"
        r="28"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function CircleSizeGlyph({ className, style }: { className: string; style: CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="-44 -44 88 88" focusable="false">
      <circle
        cx="0"
        cy="0"
        r="29"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function GalaxySizeGlyph({ className, style }: { className: string; style: CSSProperties }) {
  return <span className={className} style={style} />;
}

function PlanetSizeComparison({ object }: { object: PlanetaryComparisonBody }) {
  const comparison = planetaryDiameterComparison(object);
  if (!comparison) return null;
  const { reference, ratio } = comparison;
  const { name } = object;
  const {
    reference: referenceSize,
    object: objectSize,
    label: scaleLabel,
  } = diameterComparison(ratio, reference, name);
  return (
    <section className="stellar-size-comparison" aria-label={`Size compared with ${reference === "Moon" ? "the Moon" : reference}`}>
      <div className="stellar-size-copy">
        <strong>DIAMETER · {reference.toUpperCase()} REFERENCE</strong>
        <span>{formatDiameterRatio(ratio)}× {reference} diameter</span>
      </div>
      <div className="stellar-size-plot" aria-hidden="true">
        <div>
          <CircleSizeGlyph
            className="stellar-size-glyph stellar-size-glyph--reference"
            style={{ width: referenceSize, height: referenceSize }}
          />
          <small>{reference}</small>
        </div>
        <div>
          <CircleSizeGlyph
            className="stellar-size-glyph stellar-size-glyph--comparison"
            style={{ width: objectSize, height: objectSize }}
          />
          <small>{name}</small>
        </div>
      </div>
      <div className="stellar-size-metrics" aria-label="Diameter comparison metrics">
        <span>Ø: {formatDiameterRatio(ratio)}× {reference}</span>
      </div>
      <p>{scaleLabel}.</p>
    </section>
  );
}

function GalaxyObjectCard({
  object,
  onSelectBlackHole,
}: {
  object: GalaxyObject;
  onSelectBlackHole?: (id: string) => void;
}) {
  const distance = getGalaxyDistanceLightYears(object);
  const hasMeasuredExtent =
    object.majorDiameterParsecs > 0 && object.scientificRepresentation !== "catalogue-marker";
  const milkyWayDiameter = ATLAS_GALAXIES_BY_ID.get("milky-way")?.majorDiameterParsecs ?? 30_000;
  const relativeDiameter = object.majorDiameterParsecs / milkyWayDiameter;
  const {
    reference: milkyWaySize,
    object: objectSize,
    label: scaleLabel,
  } = diameterComparison(relativeDiameter, "Milky Way", object.name);
  return (
    <>
      <p>{object.summary}</p>
      {object.id === QUASAR_HOST.id && (
        <p>
          Disk scale is illustrative (12 light-days per model unit). The opening marks the inner
          edge of the emitting disk. Disk colours, jet depth and viewing angle are model choices.
        </p>
      )}
      {onSelectBlackHole && getBlackHolesForGalaxy(object.id).length > 0 && (
        <section aria-label={`Black holes in ${object.name}`}>
          <h3>Black holes</h3>
          {getBlackHolesForGalaxy(object.id).map((hole) => (
            <button
              type="button"
              key={hole.id}
              aria-label={`Select ${hole.name}`}
              onClick={() => onSelectBlackHole(hole.id)}
            >
              {hole.name}
            </button>
          ))}
        </section>
      )}
      {object.id === "triangulum-galaxy" && (
        <p>
          {M33_NUCLEAR_BLACK_HOLE_NOTE}{" "}
          <a href={M33_NUCLEAR_LIMIT_SOURCE.url} target="_blank" rel="noreferrer">
            Nuclear mass constraint
          </a>
        </p>
      )}
      <dl>
        <div>
          <dt>Distance from Sun</dt>
          <dd>
            {distance >= 1_000_000
              ? `${(distance / 1_000_000).toFixed(3)} Mly`
              : `${(distance / 1_000).toFixed(1)} kly`}
          </dd>
        </div>
        <div>
          <dt>Distance basis</dt>
          <dd>{object.distanceNote}</dd>
        </div>
        <div>
          <dt>Morphology</dt>
          <dd>{object.catalogueMorphology ?? object.morphology}</dd>
        </div>
        <div>
          <dt>Extent definition</dt>
          <dd>{object.extentDefinition ?? "Representative optical extent"}</dd>
        </div>
        {hasMeasuredExtent ? (
          <div>
            <dt>Published extent</dt>
            <dd>
              {object.majorDiameterParsecs < 1_000
                ? `${object.majorDiameterParsecs.toFixed(0)} × ${object.minorDiameterParsecs.toFixed(0)} pc`
                : `${(object.majorDiameterParsecs / 1_000).toFixed(1)} × ${(object.minorDiameterParsecs / 1_000).toFixed(1)} kpc`}
            </dd>
          </div>
        ) : (
          <div>
            <dt>Catalogue geometry</dt>
            <dd>Symbolic marker only · no ellipse inferred</dd>
          </div>
        )}
        {object.distanceUncertaintyParsecs && (
          <div>
            <dt>Distance uncertainty</dt>
            <dd>
              +
              {object.distanceUncertaintyParsecs.plus == null
                ? "not published"
                : `${(object.distanceUncertaintyParsecs.plus / 1_000).toFixed(0)} kpc`}
              {" / −"}
              {object.distanceUncertaintyParsecs.minus == null
                ? "not published"
                : `${(object.distanceUncertaintyParsecs.minus / 1_000).toFixed(0)} kpc`}
            </dd>
          </div>
        )}
        {object.groupMembership && (
          <div>
            <dt>Catalogue membership</dt>
            <dd>{object.groupMembership}</dd>
          </div>
        )}
        {object.id === "small-magellanic-cloud" && (
          <>
            <div>
              <dt>Resolved 3D tracers</dt>
              <dd>
                {SMC_RESOLVED_CEPHEID_SNAPSHOT.summary.records.toLocaleString()} Classical Cepheids
                · F/1O
              </dd>
            </div>
            <div>
              <dt>Line-of-sight depth</dt>
              <dd>
                {(SMC_RESOLVED_CEPHEID_SNAPSHOT.summary.minimumDistanceParsecs / 1_000).toFixed(1)}–
                {(SMC_RESOLVED_CEPHEID_SNAPSHOT.summary.maximumDistanceParsecs / 1_000).toFixed(1)}
                {" kpc"}
              </dd>
            </div>
            <div>
              <dt>Radial-coordinate basis</dt>
              <dd>
                Derived W(V,Ks) standard-candle distance · typical ±
                {(SMC_RESOLVED_CEPHEID_UNCERTAINTY_PARSECS / 1_000).toFixed(1)} kpc
              </dd>
            </div>
            <div>
              <dt>Population scope</dt>
              <dd>Young population tracer · not all SMC stars or gas</dd>
            </div>
            <div>
              <dt>Density LOD</dt>
              <dd>
                {SMC_CEPHEID_DENSITY_SAMPLE_COUNT.toLocaleString()} derived KDE samples ·{" "}
                {SMC_CEPHEID_DENSITY_SKY_KERNEL_PARSECS} pc sky /{" "}
                {SMC_CEPHEID_DENSITY_RADIAL_KERNEL_PARSECS} pc radial kernel
              </dd>
            </div>
          </>
        )}
        <div>
          <dt>ICRS centre</dt>
          <dd>
            {object.raDegrees.toFixed(4)}° / {object.decDegrees.toFixed(4)}°
          </dd>
        </div>
      </dl>
      {object.id !== "milky-way" && hasMeasuredExtent && (
        <section className="stellar-size-comparison" aria-label="Size compared with the Milky Way">
          <div className="stellar-size-copy">
            <strong>
              {object.scientificRepresentation === "published-half-light-model"
                ? "HALF-LIGHT EXTENT · PUBLISHED"
                : "OPTICAL SIZE · REPRESENTATIVE"}
            </strong>
            <span>
              {formatDiameterRatio(relativeDiameter)}× Milky Way diameter · {scaleLabel}
            </span>
          </div>
          <div className="stellar-size-plot" aria-hidden="true">
            <div>
              <GalaxySizeGlyph
                className="stellar-size-galaxy-glyph stellar-size-galaxy-glyph--reference"
                style={{ width: milkyWaySize, height: milkyWaySize }}
              />
              <small>Milky Way</small>
            </div>
            <div>
              {object.morphology === "elliptical" ? (
                <svg
                  aria-hidden="true"
                  width={objectSize}
                  height={objectSize}
                  viewBox="0 0 100 100"
                >
                  <ellipse
                    cx="50"
                    cy="50"
                    rx="48"
                    ry={(48 * object.minorDiameterParsecs) / object.majorDiameterParsecs}
                    fill="none"
                    stroke="currentColor"
                  />
                </svg>
              ) : (
                <GalaxySizeGlyph
                  className="stellar-size-galaxy-glyph stellar-size-galaxy-glyph--comparison"
                  style={{
                    width: objectSize,
                    height: objectSize,
                  }}
                />
              )}
              <small>{object.name}</small>
            </div>
          </div>
          <div className="stellar-size-metrics" aria-label="Galaxy comparison metrics">
            <span>Ø: {formatDiameterRatio(relativeDiameter)}× Milky Way</span>
          </div>
          <p>
            {object.id === "small-magellanic-cloud"
              ? "The optical extent is a reference footprint; L4 points are individually catalogued Cepheid tracers with derived distances, while the surrounding glow is a disclosed KDE display model."
              : object.scientificRepresentation === "published-half-light-model"
                ? "Ellipse and orientation are catalogued; the internal light texture is a derived display model."
                : "Centres and distances are catalogued; the rendered light profile is a display model."}
          </p>
        </section>
      )}
    </>
  );
}

function ClusterScaleStructureCard({ structure }: { structure: ClusterScaleStructure }) {
  const distanceMly = (structure.meanDistanceParsecs * PARSEC_LIGHT_YEARS) / 1_000_000;
  return (
    <>
      <p>{structure.summary}</p>
      <dl>
        <div>
          <dt>Mean distance</dt>
          <dd>{distanceMly.toFixed(1)} Mly</dd>
        </div>
        <div>
          <dt>Displayed members</dt>
          <dd>{structure.memberCount}</dd>
        </div>
        <div>
          <dt>Catalogue centroid</dt>
          <dd>
            {structure.centreRaDegrees.toFixed(3)}° / {structure.centreDecDegrees.toFixed(3)}°
          </dd>
        </div>
        <div>
          <dt>Catalogue sky coverage radius</dt>
          <dd>{structure.angularRadiusDegrees.toFixed(2)}°</dd>
        </div>
        <div>
          <dt>Representation</dt>
          <dd>Catalogue member group · label and navigation anchor</dd>
        </div>
      </dl>
    </>
  );
}

function GalacticLandmarkCard({ object }: { object: GalacticLandmark }) {
  const distance = getGalacticLandmarkDistanceLightYears(object);
  const eventHorizonDiameterSolar = object.physicalRadiusKm
    ? (object.physicalRadiusKm * 2) / 1_392_700
    : undefined;
  const comparison = eventHorizonDiameterSolar
    ? diameterComparison(eventHorizonDiameterSolar, "Sun", "Event horizon")
    : undefined;
  return (
    <>
      <p>{object.summary}</p>
      <dl>
        <div>
          <dt>Object class</dt>
          <dd>
            {object.landmarkType === "black-hole"
              ? `${object.blackHole?.massClass ?? "supermassive"} black hole`
              : object.landmarkType === "supernova-remnant"
                ? "supernova remnant · pulsar wind nebula"
                : object.landmarkType === "radio-core"
                  ? "observed radio core · black-hole candidate"
                  : "radio complex"}
          </dd>
        </div>
        <div>
          <dt>Distance from Sun</dt>
          <dd>
            {object.landmarkType === "supernova-remnant" ? "≈ " : ""}
            {(distance / 1_000).toFixed(2)} kly
          </dd>
        </div>
        {object.diameterParsecs && (
          <div>
            <dt>Approximate extent</dt>
            <dd>{CRAB_NEBULA.diameterLightYears} ly · assumed depth</dd>
          </div>
        )}
        {object.explosionYear && (
          <div>
            <dt>Supernova recorded</dt>
            <dd>{object.explosionYear} CE</dd>
          </div>
        )}
        {object.massSolar && (
          <div>
            <dt>Mass</dt>
            <dd>
              {formatBlackHoleMass(object.massSolar)}
              {object.blackHole?.massUncertaintySolar != null
                ? ` ± ${formatBlackHoleMass(object.blackHole.massUncertaintySolar)}`
                : ""}
            </dd>
          </div>
        )}
        {object.catalogueContext && (
          <>
            <div>
              <dt>Individual mass</dt>
              <dd>Unknown · radio-core marker only</dd>
            </div>
            <div>
              <dt>Position basis</dt>
              <dd>{object.catalogueContext.positionNote}</dd>
            </div>
            <div>
              <dt>Distance basis</dt>
              <dd>{object.catalogueContext.distanceNote}</dd>
            </div>
          </>
        )}
        <div>
          <dt>ICRS centre{object.blackHole ? ` · ${object.blackHole.positionEpoch}` : ""}</dt>
          <dd>
            {object.raDegrees.toFixed(4)}° / {object.decDegrees.toFixed(4)}°
          </dd>
        </div>
        <div>
          <dt>Representation</dt>
          <dd>{object.representation}</dd>
        </div>
        {object.blackHole && (
          <>
            <div>
              <dt>Host galaxy</dt>
              <dd>{object.blackHole.hostGalaxyName}</dd>
            </div>
            <div>
              <dt>Evidence</dt>
              <dd>{object.blackHole.evidence.replaceAll("-", " ")}</dd>
            </div>
            <div>
              <dt>Activity</dt>
              <dd>{object.blackHole.activity.replaceAll("-", " ")}</dd>
            </div>
            <div>
              <dt>Mass reference</dt>
              <dd>{object.blackHole.massNote}</dd>
            </div>
            <div>
              <dt>Distance basis</dt>
              <dd>{object.blackHole.distanceNote}</dd>
            </div>
            {object.blackHole.companion && (
              <div>
                <dt>Companion</dt>
                <dd>{object.blackHole.companion}</dd>
              </div>
            )}
            {object.blackHole.orbitalPeriodDays && (
              <div>
                <dt>Published binary period</dt>
                <dd>
                  {object.blackHole.orbitalPeriodDays.toLocaleString("en-US", {
                    maximumFractionDigits: 5,
                  })}{" "}
                  days · reference measurement; no orbit animation
                </dd>
              </div>
            )}
          </>
        )}
      </dl>
      {object.id === CRAB_NEBULA.id && (
        <p data-testid="crab-evolution-disclosure">
          Replay reverses a nonlinear collapse of the SITELLE gas geometry in 2016. Gas moves
          outward throughout forward playback. Early trajectories and brightness are illustrative,
          not recovered historical observations. Use the common Time panel to pause, seek or change
          speed.
        </p>
      )}
      {object.id === CRAB_NEBULA.id && (
        <p className="catalog-note">
          Image:{" "}
          <a href={CRAB_NEBULA.sourceUrl} target="_blank" rel="noreferrer">
            {CRAB_NEBULA.credit}
          </a>
          .{" "}
          <a href={CRAB_NEBULA.licenseUrl} target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
          . Gas geometry:{" "}
          <a href={CRAB_SITELLE.paperUrl} target="_blank" rel="noreferrer">
            Martin, Milisavljevic &amp; Drissen (2021)
          </a>{" "}
          (
          <a href={CRAB_SITELLE.licenseUrl} target="_blank" rel="noreferrer">
            GPL-3.0 data
          </a>
          ). Hubble colour projection and emission rendering by Talk to Stars.
        </p>
      )}
      {object.landmarkType === "black-hole" && (
        <section
          className="stellar-size-comparison horizon-comparison"
          aria-label="Black hole size compared with the Sun"
        >
          <div className="stellar-size-copy">
            <strong>EVENT HORIZON · SUN REFERENCE</strong>
            <span>{comparison?.label ?? "Diameter unavailable"}</span>
          </div>
          {comparison && (
            <div className="stellar-size-plot" aria-hidden="true">
              <div>
                <StarSizeGlyph
                  className="stellar-size-glyph stellar-size-glyph--reference"
                  style={{
                    width: comparison.reference,
                    height: comparison.reference,
                  }}
                />
                <small>Sun</small>
              </div>
              <div>
                <BlackHoleSizeGlyph
                  className="stellar-size-glyph stellar-size-glyph--comparison"
                  style={{
                    width: comparison.object,
                    height: comparison.object,
                  }}
                />
                <small>Event horizon</small>
              </div>
            </div>
          )}
          <dl className="horizon-metrics" aria-label="Black hole comparison metrics">
            <div>
              <dt>Mass</dt>
              <dd>{formatSolarMultiple(object.massSolar, "M☉")}</dd>
            </div>
            <div>
              <dt>Horizon diameter</dt>
              <dd>{formatSolarMultiple(eventHorizonDiameterSolar, "D☉")}</dd>
            </div>
          </dl>
        </section>
      )}
    </>
  );
}

function ObjectDataDetails({
  sections: baseSections,
  gaiaSourceId,
}: {
  sections: readonly ObjectDataSection[];
  gaiaSourceId?: string;
}) {
  const [gaiaEvidence, setGaiaEvidence] = useState<GaiaDr4Evidence>();
  useEffect(() => {
    if (!gaiaSourceId) return;
    let active = true;
    void fetchGaiaDr4Evidence(gaiaSourceId)
      .then((evidence) => {
        if (active) setGaiaEvidence(evidence);
      })
      .catch(() => {
        if (active) setGaiaEvidence(undefined);
      });
    return () => {
      active = false;
    };
  }, [gaiaSourceId]);
  const sections =
    gaiaEvidence && gaiaEvidence.measurement[0] === gaiaSourceId
      ? [...baseSections, buildGaiaDr4DataSection(gaiaEvidence)]
      : baseSections;
  if (sections.length === 0) return null;
  const sourceCount = new Set(
    sections.flatMap((section) => section.sources.map((source) => source.url)),
  ).size;
  return (
    <details className="object-data" data-testid="object-data">
      <summary>
        <span>DATA</span>
        <small>
          {sections.length} fields · {sourceCount} source{sourceCount === 1 ? "" : "s"}
        </small>
      </summary>
      <div className="object-data__content">
        {sections.map((section) => (
          <section key={section.id} className="object-data__section">
            <strong>{section.label}</strong>
            <p>{section.basis}</p>
            {section.sources.length > 0 ? (
              <div className="object-data__links">
                {section.sources.map((source) => (
                  <a
                    key={`${section.id}:${source.url}`}
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {source.label} ↗
                  </a>
                ))}
              </div>
            ) : (
              <span className="object-data__no-source">No external object-specific source</span>
            )}
          </section>
        ))}
      </div>
    </details>
  );
}

function PanelCloseButton({
  panel,
  label,
  onClose,
}: {
  panel: PanelKey;
  label: string;
  onClose: (panel: PanelKey) => void;
}) {
  return (
    <button
      className="panel-close-button"
      type="button"
      aria-label={`Close ${label} panel`}
      title={`Close ${label}`}
      data-testid={`close-panel-${panel}`}
      onClick={() => onClose(panel)}
    >
      ×
    </button>
  );
}

function ViewToggle({
  label,
  checked,
  onChange,
  testId,
  title,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  testId: string;
  title?: string;
}) {
  return (
    <button
      type="button"
      className="view-toggle"
      role="switch"
      aria-checked={checked}
      title={title}
      onClick={() => onChange(!checked)}
      data-testid={testId}
    >
      <span>{label}</span>
      <i aria-hidden="true" />
    </button>
  );
}

function formatPosition(position: readonly number[]) {
  return position.map(formatCoordinate).join("  /  ");
}

const ATLAS_LEVEL_LABELS = {
  body: ["L0", "Body Vicinity"],
  planetary: ["L1", "Planetary System"],
  solar: ["L2", "Stellar System"],
  stellar: ["L3", "Stellar Neighbourhood"],
  galactic: ["L4", "Galaxy"],
  "local-group": ["L5", "Local Galaxy Group"],
  "local-volume": ["L6", "Local Volume"],
  "galaxy-cluster": ["L7", "Galaxy Clusters"],
  "supercluster-basin": ["L8", "Supercluster Basin"],
  "nearby-cosmic-web": ["L9", "Nearby Cosmic Web"],
  "cosmological-survey": ["L10", "Evolving Cosmic Web"],
  "observable-universe": ["L11", "Observable Universe"],
} as const satisfies Record<FlightLabState["atlasLevel"], readonly [string, string]>;

function getTechnicalLevelLabel(level: FlightLabState["atlasLevel"], hostId: string) {
  if (level === "body") return "L0 · BODY";
  if (level === "planetary")
    return hostId === "sun" || isPlanetarySystemRoot(hostId)
      ? "L1 · PLANETARY"
      : "L1 · COMPACT OBJECT VICINITY";
  if (level === "local-group") return "L5 · GALAXY GROUP";
  return ATLAS_LEVEL_LABELS[level].join(" · ").toUpperCase();
}

export function getCameraAtlasLabel(
  state: AtlasLevelIndicatorState & Pick<FlightLabState, "hostChain">,
  direction: AtlasTransitionDirection = null,
) {
  if (state.l11BonusActive) return "Easter Egg (L11bonus)";
  if (
    state.atlasTransitionFrom &&
    state.atlasTransitionTo &&
    state.atlasTransitionProgress > 0.02 &&
    state.atlasTransitionProgress < 0.98
  ) {
    const fromLevel = direction === "inward" ? state.atlasTransitionTo : state.atlasTransitionFrom;
    const toLevel = direction === "inward" ? state.atlasTransitionFrom : state.atlasTransitionTo;
    const progress =
      direction === "inward" ? 1 - state.atlasTransitionProgress : state.atlasTransitionProgress;
    const from = ATLAS_LEVEL_LABELS[fromLevel][0];
    const to = ATLAS_LEVEL_LABELS[toLevel][0];
    return `${from} → ${to} · ${Math.round(progress * 100)}%`;
  }
  if (
    state.hostChain.localStructureId &&
    (state.atlasLevel === "solar" || state.atlasLevel === "stellar")
  )
    return state.atlasLevel === "solar" ? "Remnant Interior (L2)" : "Remnant Vicinity (L3)";
  if (
    state.atlasLevel === "planetary" &&
    state.hostChain.stellarSystemId !== "sun" &&
    !isPlanetarySystemRoot(state.hostChain.stellarSystemId)
  )
    return "Compact Object Vicinity (L1)";
  const [code, name] = ATLAS_LEVEL_LABELS[state.atlasLevel];
  return `${name} (${code})`;
}

type AtlasLevelIndicatorState = Pick<
  FlightLabState,
  | "atlasLevel"
  | "atlasTransitionFrom"
  | "atlasTransitionTo"
  | "atlasTransitionProgress"
  | "l11BonusActive"
>;

export function getAtlasTransitionMotion(
  state: AtlasLevelIndicatorState,
  previousSample: AtlasTransitionSample | null,
  previousDirection: AtlasTransitionDirection,
  previousLevel: FlightLabState["atlasLevel"],
): { sample: AtlasTransitionSample | null; direction: AtlasTransitionDirection } {
  if (!state.atlasTransitionFrom || !state.atlasTransitionTo) {
    return { sample: null, direction: null };
  }

  const sample = {
    key: `${state.atlasTransitionFrom}:${state.atlasTransitionTo}`,
    progress: state.atlasTransitionProgress,
  };
  let direction = previousDirection;

  if (previousSample?.key === sample.key) {
    const delta = sample.progress - previousSample.progress;
    if (delta > 0.0001) direction = "outward";
    if (delta < -0.0001) direction = "inward";
  } else {
    direction =
      previousLevel === state.atlasTransitionFrom
        ? "outward"
        : previousLevel === state.atlasTransitionTo
          ? "inward"
          : state.atlasLevel === state.atlasTransitionTo
            ? "inward"
            : "outward";
  }

  return { sample, direction };
}

function formatCoordinate(value: number) {
  const absolute = Math.abs(value);
  if (absolute >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (absolute >= 1_000) return `${(value / 1_000).toFixed(2)}k`;
  return value.toFixed(2);
}

function formatKilometres(value: number) {
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(value)} km`;
}

function formatCelestialFigure(figure: CelestialFigureDefinition) {
  if (figure.kind === "sphere") return "Spherical model";
  if (figure.kind === "procedural-irregular") return "Illustrative irregular model";
  if (figure.kind === "oblate-spheroid") {
    const flattening = 1 - figure.polarRadius / figure.equatorialRadius;
    return `Oblate spheroid · ${(flattening * 100).toFixed(2)}%`;
  }
  const unit = figure.unit === "km" ? "km" : "R☉";
  return `Triaxial · ${formatAxis(figure.semiAxes.equatorialMajor * 2)} × ${formatAxis(
    figure.semiAxes.equatorialMinor * 2,
  )} × ${formatAxis(figure.semiAxes.polar * 2)} ${unit}`;
}

function formatAxis(value: number) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(value);
}

function formatOrbit(value: number) {
  return value >= AU_KM * 0.1 ? `${(value / AU_KM).toFixed(2)} AU` : formatKilometres(value);
}

function formatPeriod(days: number) {
  return days < 700
    ? `${days.toFixed(days < 100 ? 1 : 0)} days`
    : `${(days / 365.256).toFixed(1)} years`;
}

function previewPosition(hovered: HoveredObject): React.CSSProperties {
  return {
    left: Math.min(hovered.clientX + 18, window.innerWidth - 270),
    top: Math.min(hovered.clientY + 18, window.innerHeight - 150),
  };
}

function getScaleDescription(mode: SolarScaleMode) {
  return mode === "true"
    ? "Scientific sizes · 1 unit = 1 million km; centres and orbits unchanged"
    : "Visual sizes · satellite systems may be expanded; heliocentric orbits stay scientific";
}

interface NavigatorTreeProps {
  nodes: readonly NavigatorNode[];
  scope: CatalogScope;
  expandedIds: ReadonlySet<string>;
  selectedId: string;
  savedTargetIds: ReadonlySet<string>;
  onExpandedIdsChange: (ids: ReadonlySet<string>) => void;
  onSelect: (id: string, revealDetails?: boolean) => void;
  onVisit: (id: string) => void;
  onToggleSaved: (
    entity: NavigatorEntity,
    label: string,
    breadcrumb: readonly string[],
    scope: CatalogScope,
  ) => void;
  onReplay: (id: string) => void;
  replayReady: boolean;
  onInspectSmallBody: (id: string) => void;
  onLandKotika: () => void;
}

function NavigatorTree({
  nodes,
  scope,
  expandedIds,
  selectedId,
  savedTargetIds,
  onExpandedIdsChange,
  onSelect,
  onVisit,
  onToggleSaved,
  onReplay,
  replayReady,
  onInspectSmallBody,
  onLandKotika,
}: NavigatorTreeProps) {
  const compact = useSyncExternalStore(subscribeToLayoutChange, isCompactLayout);
  const rows = useMemo(
    () => flattenNavigatorTree(nodes, expandedIds, { compactSingletonGroups: true }),
    [expandedIds, nodes],
  );
  const rowRefs = useRef(new Map<string, HTMLDivElement>());
  const selectedTarget = useMemo(() => findNavigatorTarget(nodes, selectedId), [nodes, selectedId]);
  const revealedTargetRef = useRef<typeof selectedTarget>(undefined);
  const [focusedId, setFocusedId] = useState(rows[0]?.node.id ?? "");
  const effectiveFocusedId = rows.some((row) => row.node.id === focusedId)
    ? focusedId
    : (rows[0]?.node.id ?? "");

  useEffect(() => {
    if (!selectedTarget || revealedTargetRef.current === selectedTarget) return;
    const next = new Set([...expandedIds, ...selectedTarget.ancestorIds]);
    if (next.size !== expandedIds.size) {
      onExpandedIdsChange(next);
      return;
    }
    const element = rowRefs.current.get(selectedTarget.node.id);
    if (!element) return;
    element.scrollIntoView({ block: "nearest", inline: "nearest" });
    // Reveal each selection once so manual scrolling and collapsing remain available.
    revealedTargetRef.current = selectedTarget;
  }, [expandedIds, onExpandedIdsChange, selectedTarget]);

  const focusRow = (id: string) => {
    setFocusedId(id);
    window.requestAnimationFrame(() => rowRefs.current.get(id)?.focus());
  };

  const toggle = (node: NavigatorNode, force?: boolean) => {
    if (node.children.length === 0) return;
    const next = new Set(expandedIds);
    const shouldExpand = force ?? !expandedIds.has(node.id);
    if (shouldExpand) next.add(node.id);
    else next.delete(node.id);
    onExpandedIdsChange(next);
  };

  const activate = (node: NavigatorNode) => {
    if (node.kind === "group") toggle(node);
    else onSelect(node.entity.id);
  };

  const onTreeKeyDown = (event: React.KeyboardEvent<HTMLDivElement>, index: number) => {
    const row = rows[index];
    if (!row) return;
    const node = row.node;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const offset = event.key === "ArrowDown" ? 1 : -1;
      const next = rows[Math.max(0, Math.min(rows.length - 1, index + offset))];
      if (next) focusRow(next.node.id);
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const next = event.key === "Home" ? rows[0] : rows.at(-1);
      if (next) focusRow(next.node.id);
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      if (node.children.length === 0) return;
      if (!expandedIds.has(node.id)) toggle(node, true);
      else if (rows[index + 1]?.parentId === node.id) focusRow(rows[index + 1].node.id);
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (node.children.length > 0 && expandedIds.has(node.id)) toggle(node, false);
      else if (row.parentId) focusRow(row.parentId);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      activate(node);
    }
  };

  return (
    <div className="navigator-tree" role="tree" aria-label="Catalog hierarchy">
      {rows.map((row, index) => {
        const { node } = row;
        const isGroup = node.kind === "group";
        const expanded = expandedIds.has(node.id);
        const selected = !isGroup && node.entity.id === selectedId;
        const count =
          node.id === "constellations:group:root"
            ? node.children.length
            : node.id === "cluster-scale:group:root"
              ? node.children.reduce((total, child) => total + child.children.length, 0)
              : !isGroup && node.children.length > 0
                ? node.children.length
                : countNavigatorObjects(node);
        return (
          <div
            key={node.id}
            ref={(element) => {
              if (element) rowRefs.current.set(node.id, element);
              else rowRefs.current.delete(node.id);
            }}
            className={`navigator-tree-row navigator-tree-row--${node.kind} ${
              selected ? "navigator-tree-row--selected" : ""
            } ${node.children.length === 0 && isGroup ? "navigator-tree-row--empty" : ""}`}
            role="treeitem"
            aria-level={row.depth}
            aria-expanded={node.children.length > 0 ? expanded : undefined}
            aria-selected={!isGroup ? selected : undefined}
            tabIndex={
              effectiveFocusedId === node.id || (!effectiveFocusedId && index === 0) ? 0 : -1
            }
            style={{ paddingLeft: compact ? Math.min(30, 4 + (row.depth - 1) * 9) : 7 + (row.depth - 1) * 14 }}
            onFocus={() => setFocusedId(node.id)}
            onClick={() => activate(node)}
            onDoubleClick={() => {
              if (!isGroup && canNavigateStellarEntity(node.entity)) onVisit(node.entity.id);
            }}
            onKeyDown={(event) => onTreeKeyDown(event, index)}
            data-testid={isGroup ? `tree-${node.id}` : `target-${node.entity.id}`}
          >
            {node.children.length > 0 ? (
              <button
                className="navigator-tree-marker"
                type="button"
                tabIndex={-1}
                aria-label={`${expanded ? "Collapse" : "Expand"} ${node.label}`}
                onClick={(event) => {
                  event.stopPropagation();
                  toggle(node);
                }}
              >
                {expanded ? "−" : "+"}
              </button>
            ) : (
              <span className="navigator-tree-marker" aria-hidden="true">
                {isGroup ? "·" : ""}
              </span>
            )}
            {!isGroup && (
              <span
                className="navigator-object-dot"
                style={{ "--target-color": getNavigatorEntityColor(node.entity) } as CSSProperties}
                aria-hidden="true"
              />
            )}
            <span className="navigator-tree-copy">
              <strong>{node.label}</strong>
              {!isGroup && <small>{getNavigatorEntityMeta(node.entity)}</small>}
            </span>
            {isGroup ? (
              <span className="navigator-tree-count">{count}</span>
            ) : (
              <>
                <NavigatorActions compact={compact} label={node.label}
                  details={!CONSTELLATION_NAVIGATION_TARGETS_BY_ID.has(node.entity.id) && (
                    <NavigatorDetailsButton label={node.label} onClick={() => onSelect(node.entity.id, true)} />
                  )}
                  fly={<button
                    className="navigator-fly-button"
                    type="button"
                    aria-label={`Fly to ${node.label}`}
                    disabled={!canNavigateStellarEntity(node.entity)}
                    title={`Fly to ${node.label}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onVisit(node.entity.id);
                    }}
                  >
                    ↗
                  </button>}
                  bookmark={<NavigatorBookmarkButton
                  label={node.label}
                  saved={savedTargetIds.has(node.entity.id)}
                  onClick={() => onToggleSaved(node.entity, node.label, row.breadcrumb, scope)}
                />}
                >
                  <NavigatorReplayButton
                    id={node.entity.id}
                    label={node.label}
                    onReplay={onReplay}
                    replayReady={replayReady}
                  />
                  {isSmallBodyInspectionAvailable(node.entity.id) && (
                    <button
                      className="navigator-inspect-button"
                      type="button"
                      aria-label={`Inspect ${node.label} up close`}
                      title={`Inspect ${node.label} up close`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onInspectSmallBody(node.entity.id);
                      }}
                    >
                      <NavigatorInspectIcon />
                    </button>
                  )}
                  {node.entity.id === KOTIKA_PLANET_ID && (
                    <button
                      className="navigator-inspect-button navigator-kotika-button"
                      type="button"
                      aria-label={`Land on ${node.label}`}
                      title={`Land on ${node.label}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onLandKotika();
                      }}
                    >
                      <NavigatorCatFaceIcon />
                    </button>
                  )}
                </NavigatorActions>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

function LinkIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 13a5 5 0 0 0 7.1 0l2.1-2.1a5 5 0 0 0-7.1-7.1l-1.2 1.2" />
      <path d="M14 11a5 5 0 0 0-7.1 0l-2.1 2.1a5 5 0 0 0 7.1 7.1l1.2-1.2" />
    </svg>
  );
}

function ObjectInfoIcon() {
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" stroke="currentColor"
      strokeWidth="1.3" strokeLinecap="round" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6" />
      <path d="M8 7v4M8 4.5v.5" />
    </svg>
  );
}

function NavigatorDetailsButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      className="navigator-inspect-button"
      type="button"
      aria-label={`View details for ${label}`}
      title={`View details for ${label}`}
      onDoubleClick={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      <ObjectInfoIcon />
    </button>
  );
}

function NavigatorSearchResults({
  events, activeEvent, results,
  selectedId,
  savedTargetIds,
  onSelect,
  onVisit,
  onToggleSaved,
  onReplay,
  replayReady,
  onInspectSmallBody,
  onLandKotika,
}: {
  events: readonly EventReplay[];
  activeEvent?: EventReplay;
  results: readonly GlobalNavigatorSearchResult[];
  selectedId: string;
  savedTargetIds: ReadonlySet<string>;
  onSelect: (result: GlobalNavigatorSearchResult) => void;
  onVisit: (result: GlobalNavigatorSearchResult) => void;
  onToggleSaved: (
    entity: NavigatorEntity,
    label: string,
    breadcrumb: readonly string[],
    scope: CatalogScope,
  ) => void;
  onReplay: (id: string) => void;
  replayReady: boolean;
  onInspectSmallBody: (id: string) => void;
  onLandKotika: () => void;
}) {
  const compact = useSyncExternalStore(subscribeToLayoutChange, isCompactLayout);
  if (!events.length && results.length === 0) {
    return <p className="navigator-empty-state">No matching objects across atlas levels</p>;
  }

  return (
    <div className="navigator-search-results" aria-label="Catalog search results">
      {events.map(({id,title,subject}) => (
        <div key={id} className={`navigator-search-result${id === activeEvent?.id ? " navigator-search-result--selected" : ""}`}
          onClick={() => { if (replayReady) onReplay(id); }}>
          <span className="navigator-object-dot" style={{"--target-color":"#efd28c"} as CSSProperties} aria-hidden="true" />
          <span className="navigator-tree-copy">
            <strong>{title}</strong>
            <small>{subject}</small>
          </span>
          <span className="navigator-row-actions">
            <NavigatorReplayButton id={id} label={title} onReplay={onReplay} replayReady={replayReady} />
          </span>
        </div>
      ))}
      {results.map((result) => (
        <div
          key={result.node.id}
          className={`navigator-search-result ${
            result.node.entity.id === selectedId ? "navigator-search-result--selected" : ""
          }`}
          data-testid={`target-${result.node.entity.id}`}
          tabIndex={0}
          role="button"
          title={
            canNavigateStellarEntity(result.node.entity)
              ? `Fly to ${result.node.label}`
              : `View details for ${result.node.label}`
          }
          onClick={() =>
            canNavigateStellarEntity(result.node.entity) ? onVisit(result) : onSelect(result)
          }
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.target !== event.currentTarget) return;
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              if (canNavigateStellarEntity(result.node.entity)) onVisit(result);
              else onSelect(result);
            }
          }}
        >
          <span
            className="navigator-object-dot"
            style={
              { "--target-color": getNavigatorEntityColor(result.node.entity) } as CSSProperties
            }
            aria-hidden="true"
          />
          <span className="navigator-tree-copy">
            <strong>{result.node.label}</strong>
            <small data-testid="navigator-object-type">
              {getNavigatorEntityTypeLabel(result.node.entity)}
            </small>
            <small>{getNavigatorEntityMeta(result.node.entity, false)}</small>
            <span className="navigator-breadcrumb">
              {result.breadcrumb.slice(0, -1).join(" › ")}
            </span>
          </span>
          <NavigatorActions compact={compact} label={result.node.label}
            details={!CONSTELLATION_NAVIGATION_TARGETS_BY_ID.has(result.node.entity.id) && (
              <NavigatorDetailsButton label={result.node.label} onClick={() => onSelect(result)} />
            )}
            fly={<button
              className="navigator-fly-button"
              type="button"
              aria-label={`Fly to ${result.node.label}`}
              disabled={!canNavigateStellarEntity(result.node.entity)}
              title={
                canNavigateStellarEntity(result.node.entity)
                  ? `Fly to ${result.node.label}`
                  : "Spatial navigation unavailable; select to inspect the catalogue structure"
              }
              onClick={(event) => {
                event.stopPropagation();
                event.currentTarget.focus({ preventScroll: true });
                onVisit(result);
              }}
            >
              ↗
            </button>}
            bookmark={<NavigatorBookmarkButton
            label={result.node.label}
            saved={savedTargetIds.has(result.node.entity.id)}
            onClick={() =>
              onToggleSaved(result.node.entity, result.node.label, result.breadcrumb, result.scope)
            }
          />}
          >
            <NavigatorReplayButton
              id={result.node.entity.id}
              label={result.node.label}
              onReplay={onReplay}
              replayReady={replayReady}
            />
            {isSmallBodyInspectionAvailable(result.node.entity.id) && (
              <button
                className="navigator-inspect-button"
                type="button"
                aria-label={`Inspect ${result.node.label} up close`}
                title={`Inspect ${result.node.label} up close`}
                onClick={(event) => {
                  event.stopPropagation();
                  onInspectSmallBody(result.node.entity.id);
                }}
              >
                <NavigatorInspectIcon />
              </button>
            )}
            {result.node.entity.id === KOTIKA_PLANET_ID && (
              <button
                className="navigator-inspect-button navigator-kotika-button"
                type="button"
                aria-label={`Land on ${result.node.label}`}
                title={`Land on ${result.node.label}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onLandKotika();
                }}
              >
                <NavigatorCatFaceIcon />
              </button>
            )}
          </NavigatorActions>
        </div>
      ))}
    </div>
  );
}

function NavigatorSavedResults({
  targets,
  hasSavedTargets,
  selectedId,
  onSelect,
  onVisit,
  onRemove,
  onReplay,
  replayReady,
  onInspectSmallBody,
  onLandKotika,
}: {
  targets: readonly SavedNavigatorTarget[];
  hasSavedTargets: boolean;
  selectedId: string;
  onSelect: (target: SavedNavigatorTarget) => void;
  onVisit: (target: SavedNavigatorTarget) => void;
  onRemove: (target: SavedNavigatorTarget) => void;
  onReplay: (id: string) => void;
  replayReady: boolean;
  onInspectSmallBody: (id: string) => void;
  onLandKotika: () => void;
}) {
  const compact = useSyncExternalStore(subscribeToLayoutChange, isCompactLayout);
  if (targets.length === 0) {
    return (
      <div className="navigator-empty-state navigator-saved-empty-state">
        <strong>{hasSavedTargets ? "No matching saved objects" : "No saved objects"}</strong>
        <span>
          {hasSavedTargets
            ? "Try a different search."
            : "Use the bookmark icon in Explore to keep destinations here."}
        </span>
      </div>
    );
  }

  return (
    <div className="navigator-search-results" aria-label="Saved Navigator objects">
      {targets.map((target) => (
        <div
          key={target.id}
          className={`navigator-search-result ${
            target.id === selectedId ? "navigator-search-result--selected" : ""
          }`}
          data-testid={`saved-target-${target.id}`}
          tabIndex={0}
          role="button"
          title={
            target.spatialNavigation === false
              ? `View details for ${target.label}`
              : `Fly to ${target.label}`
          }
          onClick={() => (target.spatialNavigation === false ? onSelect(target) : onVisit(target))}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.target !== event.currentTarget) return;
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              if (target.spatialNavigation === false) onSelect(target);
              else onVisit(target);
            }
          }}
        >
          <span
            className="navigator-object-dot"
            style={{ "--target-color": target.color } as CSSProperties}
            aria-hidden="true"
          />
          <span className="navigator-tree-copy">
            <strong>{target.label}</strong>
            <small>{target.meta}</small>
            <span className="navigator-breadcrumb">{target.breadcrumb.join(" › ")}</span>
          </span>
          <NavigatorActions compact={compact} label={target.label}
            details={!CONSTELLATION_NAVIGATION_TARGETS_BY_ID.has(target.id) && (
              <NavigatorDetailsButton label={target.label} onClick={() => onSelect(target)} />
            )}
            fly={<button
              className="navigator-fly-button"
              type="button"
              aria-label={`Fly to ${target.label}`}
              disabled={target.spatialNavigation === false}
              title={`Fly to ${target.label}`}
              onClick={(event) => {
                event.stopPropagation();
                event.currentTarget.focus({ preventScroll: true });
                onVisit(target);
              }}
            >
              ↗
            </button>}
            bookmark={<NavigatorBookmarkButton label={target.label} saved onClick={() => onRemove(target)} />}
          >
            <NavigatorReplayButton id={target.id} label={target.label} onReplay={onReplay} replayReady={replayReady} />
            {isSmallBodyInspectionAvailable(target.id) && (
              <button
                className="navigator-inspect-button"
                type="button"
                aria-label={`Inspect ${target.label} up close`}
                title={`Inspect ${target.label} up close`}
                onClick={(event) => {
                  event.stopPropagation();
                  onInspectSmallBody(target.id);
                }}
              >
                <NavigatorInspectIcon />
              </button>
            )}
            {target.id === KOTIKA_PLANET_ID && (
              <button
                className="navigator-inspect-button navigator-kotika-button"
                type="button"
                aria-label={`Land on ${target.label}`}
                title={`Land on ${target.label}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onLandKotika();
                }}
              >
                <NavigatorCatFaceIcon />
              </button>
            )}
          </NavigatorActions>
        </div>
      ))}
    </div>
  );
}

function getNavigatorEntityColor(entity: NavigatorEntity) {
  if ("targetType" in entity) return "#6fe9ff";
  if ("sourceId" in entity) return `#${getStellarColor(entity).getHexString()}`;
  if ("sourceLabel" in entity) return "#ffe0a8";
  return entity.color;
}

function getNavigatorEntityMeta(entity: NavigatorEntity, showKind = true) {
  const planetary = EXOMOON_SYSTEMS_BY_ID.get(entity.id);
  if (planetary) return `${planetary.host.region} · ${planetary.moons.length} exomoon candidates`;
  const moon = EXOMOON_CANDIDATES_BY_ID.get(entity.id);
  if (moon) return showKind
    ? `Exomoon candidate · ≈ ${moon.orbitalPeriodDays} d`
    : `≈ ${moon.radiusEarth} R⊕ · ≈ ${moon.orbitalPeriodDays} d`;
  if ("targetType" in entity) return `${entity.abbreviation} · Earth-sky line figure`;
  if ("sourceId" in entity) {
    return `${getStellarDistance(entity).lightYears.toFixed(2)} ly · ${entity.catalogLabel ?? "Gaia DR3"}`;
  }
  if ("semimajorAxisAu" in entity) {
    return `${entity.radiusEarth.toFixed(3)} R⊕ · ${entity.orbitalPeriodDays.toFixed(3)} d`;
  }
  if ("sourceLabel" in entity) {
    if ("cataloguedStarCount" in entity) {
      if (entity.cataloguedCompactObjectCount !== undefined)
        return `${entity.cataloguedCompactObjectCount} compact components · ${canNavigateStellarEntity(entity) ? "observed projection" : "structure only"}`;
      if (entity.topologySource === "atnf")
        return canNavigateStellarEntity(entity)
          ? `${entity.sourceLabel} · neutron star`
          : `${entity.sourceLabel} · distance unavailable`;
      if (entity.identityMatch === "ambiguous")
        return `${entity.cataloguedStarCount} stars · ambiguous Gaia match`;
      if (!canNavigateStellarEntity(entity))
        return `${entity.cataloguedStarCount} reported stars · structure only`;
      if ("targetKind" in entity && entity.targetKind === "stellar-subsystem")
        return `${entity.cataloguedStarCount} stellar components · barycentre`;
    }
    const stars = "cataloguedStarCount" in entity
      ? entity.cataloguedStarCount
      : getCurrentSystemStars(entity.id).length;
    const label = `${stars} ${stars === 1 ? "star" : "stars"}`;
    if (entity.fictional) {
      const count = getCurrentSystemPlanets(entity.id).length;
      return `${label} · ${count} fictional ${count === 1 ? "planet" : "planets"}`;
    }
    const planets = planetCountLabel(entity.id);
    return planets ? `${label} · ${planets}` : label;
  }
  if ("landmarkType" in entity) {
    return `${(getGalacticLandmarkDistanceLightYears(entity) / 1_000).toFixed(1)} kly · ${entity.landmarkType.replace("-", " ")}`;
  }
  if ("structureType" in entity) {
    return `${entity.memberCount} catalogue members · aggregate footprint`;
  }
  if ("morphology" in entity) {
    const morphology = entity.catalogueMorphology ?? entity.morphology;
    return `${(getGalaxyDistanceLightYears(entity) / 1_000).toFixed(0)} kly · ${morphology}`;
  }
  if ("catalogueRecordId" in entity) {
    const distanceParsecs = entity.radialCoordinate.distanceParsecs;
    const distanceLabel =
      distanceParsecs == null
        ? "host distance override"
        : `${((distanceParsecs * PARSEC_LIGHT_YEARS) / 1_000).toFixed(0)} kly`;
    const representation =
      entity.id === "small-magellanic-cloud"
        ? "resolved Cepheid host"
        : entity.displayKind === "oriented-half-light-model"
          ? "half-light model"
          : entity.displayKind === "catalogue-marker"
            ? "catalogue marker"
            : "catalogue anchor";
    return `${distanceLabel} · ${entity.catalogueMorphology ?? entity.morphologyFamily} · ${representation}`;
  }
  if ("entityType" in entity) {
    return entity.entityType === "supercluster-basin"
      ? "inferred CF4 watershed"
      : "reconstructed flow attractor";
  }
  return getCatalogTypeLabel(entity);
}

function isSmallBodyInspectionAvailable(id: string) {
  return SATELLITE_CATALOG_BY_ID.has(id) && isSmallBodyInspectionSatellite(id);
}

function NavigatorBookmarkButton({
  label,
  saved,
  onClick,
}: {
  label: string;
  saved: boolean;
  onClick: () => void;
}) {
  const action = saved ? "Remove" : "Save";
  return (
    <button
      className={`navigator-bookmark-button ${saved ? "navigator-bookmark-button--saved" : ""}`}
      type="button"
      aria-label={`${action} ${label} ${saved ? "from Saved" : "to Saved"}`}
      aria-pressed={saved}
      title={`${action} ${label} ${saved ? "from Saved" : "to Saved"}`}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M4 2.25h8v11.5L8 11.2l-4 2.55V2.25Z" />
      </svg>
    </button>
  );
}

function NavigatorInspectIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="6.75" cy="6.75" r="4.25" />
      <path d="m10 10 3.5 3.5" />
    </svg>
  );
}

function NavigatorCatFaceIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3.4 6.3 2.6 2.7 6 4.2a6.8 6.8 0 0 1 4 0l3.4-1.5-.8 3.6c.6.8.9 1.7.9 2.7 0 2.4-2.4 4.3-5.5 4.3S2.5 11.4 2.5 9c0-1 .3-1.9.9-2.7Z" />
      <circle cx="5.7" cy="8.2" r=".55" />
      <circle cx="10.3" cy="8.2" r=".55" />
      <path d="m7.2 10 1.6 0M8 10v1" />
    </svg>
  );
}

function getCatalogScopeLabel(scope: CatalogScope) {
  return CATALOG_SCOPE_OPTIONS.find(({ id }) => id === scope)?.label ?? "Catalog";
}

function getCatalogTypeLabel(object: (typeof SOLAR_OBJECTS)[number]) {
  if (object.type === "derived-boundary") return "derived boundary";
  if (object.type === "inferred-region") return "inferred region";
  if (object.type !== "moon") return object.type;
  const parentId = getSolarNavigationHostId(object.id);
  const parent = parentId ? SOLAR_OBJECTS_BY_ID.get(parentId) : undefined;
  return parent ? `moon of ${parent.name}` : object.type;
}

function isPhysicalCatalogBody(object: (typeof SOLAR_OBJECTS)[number]) {
  return (
    object.type !== "derived-boundary" &&
    object.type !== "inferred-region" &&
    object.type !== "spacecraft"
  );
}

function getObjectName(id: string | undefined) {
  if (!id) return undefined;
  return (
    SOLAR_OBJECTS_BY_ID.get(id)?.name ??
    STELLAR_OBJECTS_BY_ID.get(id)?.name ??
    EXOMOON_CANDIDATES_BY_ID.get(id)?.name ??
    ALL_KNOWN_EXOPLANETS_BY_ID.get(id)?.name ??
    KNOWN_STELLAR_SYSTEMS_BY_ID.get(id)?.name ??
    GALACTIC_LANDMARKS_BY_ID.get(id)?.name ??
    ATLAS_GALAXIES_BY_ID.get(id)?.name
  );
}

function loadPanelVisibility(): PanelVisibility {
  try {
    const stored = JSON.parse(
      window.localStorage.getItem(PANEL_STORAGE_KEY) ?? "null",
    ) as Partial<PanelVisibility> | null;
    if (!stored) return DEFAULT_PANEL_VISIBILITY;

    const panels = Object.fromEntries(
      PANEL_OPTIONS.map(({ id }) => [
        id,
        typeof stored[id] === "boolean" ? stored[id] : DEFAULT_PANEL_VISIBILITY[id],
      ]),
    ) as PanelVisibility;
    if (new URLSearchParams(window.location.search).has("catalogQuery"))
      return { ...panels, navigator: true, chat: false };
    return panels;
  } catch {
    return DEFAULT_PANEL_VISIBILITY;
  }
}

function getCameraStatus(state: FlightLabState, selectedName: string) {
  if (state.mode === "fly-to") {
    const destination = isFormationReplayTarget(state.replayScenario?.id ?? "") ? "Venus" : selectedName;
    return `TRAVELLING TO ${destination.toUpperCase()}`;
  }
  if (state.isOrbitingSelected) return `ORBITING ${selectedName.toUpperCase()}`;
  return "FREE FLIGHT";
}

function formatByteCount(bytes: number) {
  if (bytes < 1_024) return `${bytes} B`;
  if (bytes < 1_048_576) return `${(bytes / 1_024).toFixed(1)} KiB`;
  if (bytes < 1_073_741_824) return `${(bytes / 1_048_576).toFixed(1)} MiB`;
  return `${(bytes / 1_073_741_824).toFixed(2)} GiB`;
}

function isGalacticCentrePlaybackTarget(id: string) {
  return id === "sagittarius-a-star" || id === GALACTIC_CENTRE_SYSTEM_ID;
}

const ONE_YEAR_PER_SECOND = 365;
const TIME_RATE_PRESETS = [
  [1 / 86400, "Real time"],
  [1 / 24, "1 hour/s"],
  [1, "1 day/s"],
  [30, "30 days/s"],
  [ONE_YEAR_PER_SECOND, "1 year/s"],
] as const;

function formatSimulationRate(rateDaysPerSecond: number) {
  if (rateDaysPerSecond < 1) {
    return `${Number((rateDaysPerSecond * 24).toFixed(1))} hours/s`;
  }
  if (rateDaysPerSecond >= 300) {
    const yearsPerSecond = Number((rateDaysPerSecond / 365.25).toFixed(2));
    return `${yearsPerSecond} ${yearsPerSecond === 1 ? "year" : "years"}/s`;
  }
  return `${Number(rateDaysPerSecond.toFixed(1))} days/s`;
}

function isNavigatorPlayable(id: string) {
  return Boolean(
    isFormationReplayTarget(id) || irradiationStudyFor(id) || isGalacticCentrePlaybackTarget(id) ||
    id === CRAB_NEBULA.id || id === "jupiter" || isCometId(id) || isMissionReplaySpacecraftId(id),
  );
}

function NavigatorReplayButton({
  id,
  label,
  onReplay,
  replayReady,
}: {
  id: string;
  label: string;
  onReplay: (id: string) => void;
  replayReady: boolean;
}) {
  const study = irradiationStudyFor(id);
  const galacticCentre = isGalacticCentrePlaybackTarget(id);
  const formation = isFormationReplayTarget(id);
  const event = findEventReplay(id);
  if (!event && !isNavigatorPlayable(id)) return null;
  const action = event ? `Play ${event.title}` : formation
    ? formationFilmLabel(label)
    : galacticCentre
    ? "Play S-star orbits at 1 year/s"
    : (study?.playLabel ?? (id === "jupiter" ? "Replay Shoemaker–Levy 9 impacts" : isCometId(id) ? `Replay ${label} flyby` : `Replay ${label} ${id === CRAB_NEBULA.id ? "evolution" : "mission"}`));
  return (
    <button
      className="navigator-mission-button play-action"
      type="button"
      aria-label={action}
      title={action}
      disabled={!replayReady}
      onClick={(event) => {
        event.stopPropagation();
        onReplay(id);
      }}
    >
      <span aria-hidden="true">▶</span>
    </button>
  );
}

function formationFilmLabel(body: string) {
  return `Play formation film — ${body}`;
}
