import {
  EXOMOON_SYSTEMS,
  EXOMOON_SYSTEMS_BY_ID,
  type ExtrasolarBody,
} from "../../features/stellar/exomoonCatalog";
import { findEventReplay, type EventReplayId } from "../../features/replay/eventReplay";
import { createStellarSpriteTexture } from "./stellarSpriteTexture";
import { applyEventCamera, createEventReplayVisual, loadEventFiles, eventCameraFit } from "./eventReplayVisual";
import type { AtlasMercuryImpactScene } from "./atlasMercuryImpactScene";
import {
  FORMATION_APPROACH_MS, FORMATION_END_MS, formationFilmProgress, formationVenusSpin, type FormationBody,
} from "../../features/replay/formationReplay";
import { placeSolarLabel } from "./solarLabelLayout";
import { createOrbitGuideGeometry, getCometOrbitGuideDrawRange, getOrbitGuideDrawRange } from "./orbitGuideDetail";
import { QUASAR_HOST } from "../../features/extragalactic/quasarHost";
import { QUASAR_DISK_UNIT, QUASAR_INNER_AXIS, quasarAtlasView } from "../../features/extragalactic/quasarAtlasView";
import { createQuasarInnerEngine } from "./quasarInnerEngine";
import { createQuasarNucleusVisual } from "./quasarNucleusVisual";
import { rocheSurface } from "../../features/compact-objects/rocheGeometry";
import { BinaryMassTransferLayer } from "./binaryMassTransferVisual";
import { irradiationStudyFor, irradiationOverviewId } from "../../features/compact-objects/irradiationStudies";
import { createXrayBeamVisual, XRAY_BEAM_HALF_ANGLE, xraySweepDirection } from "./xrayBeamVisual";
import { ConstellationHighlightLayer } from "./ConstellationHighlightLayer";
import { resolveLocalStructureFrame } from "../../features/atlas/localStructureFrame";
import {
  getGalaxyFrameDistances,
  getGalaxyFrameEntryLevel,
  resolveGalaxyFrame,
} from "../../features/atlas/galaxyFrame";
import {
  createProjectedSeparationGuide,
  updateProjectedSeparationGuide,
} from "./projectedSeparationGuide";
import { applyTopologyBodyPositions } from "../../features/celestial/applyTopologyBodyPositions";
import { resolveGalaxyIdentity } from "../../features/extragalactic/localVolumeIdentityLinks";
import {
  AdditiveBlending,
  AmbientLight,
  BackSide,
  Box3,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LineBasicMaterial,
  LineBasicNodeMaterial,
  LineDashedNodeMaterial,
  LineSegments,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshBasicNodeMaterial,
  MeshStandardMaterial,
  MeshStandardNodeMaterial,
  NormalBlending,
  type Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  PointsNodeMaterial,
  Quaternion,
  Raycaster,
  RingGeometry,
  Scene,
  SphereGeometry,
  Sphere,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TextureLoader,
  Texture,
  Vector2,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import { materialColor, mul } from "three/tsl";
import { createOrbitTrailMaterial } from "./orbitTrailMaterial";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { AdaptivePixelRatio } from "./adaptivePixelRatio";

import {
  getSpacecraftMinimumDiameterPixels,
  getSpacecraftRenderRadius,
  shouldLoadSpacecraftModel,
  shouldShowSpacecraftModel,
} from "./spacecraftModelLod";
import {
  getSpacecraftPickRadiusPixels,
  shouldEnableSpacecraftPicking,
} from "./spacecraftInteraction";

import type { CatalogObject } from "../../catalog/types";
import {
  ATLAS_VISUAL_SETTINGS_STORAGE_KEY,
  getSavedAtlasVisualSettings,
  normalizeAtlasVisualSettings,
  saveAtlasVisualSettings,
  type AtlasVisualSettings,
  type OrbitVisualSettings,
} from "../../features/atlas/atlasVisualPreferences";
import {
  areConstellationLayersAvailable,
  getConstellationFiguresVisible,
} from "../../features/cosmos/constellationCatalog";
import {
  CONSTELLATION_SKY_FIGURES,
  CONSTELLATION_FIGURE_STELLAR_OBJECTS,
  CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID,
  CONSTELLATION_NAVIGATION_TARGETS_BY_ID,
  CONSTELLATION_SKY_STARS_BY_ID,
  getConstellationFigureMarkerStyle,
  getConstellationSkyLabelDirection,
  getConstellationSkyStarPosition,
} from "../../features/cosmos/constellationSkyFigures";
import { CONSTELLATION_DEPTH_POLICY } from "./constellationDepthPolicy";
import { getDistanceFromGalacticCentre } from "../../features/cosmos/galacticReference";
import {
  clampCrabTime,
  CRAB_REPLAY_VIEW_DISTANCE_FIELDS,
  CRAB_END_ISO,
  getCrabEvolutionFrame,
} from "../../features/cosmos/crabNebulaEvolution";
import {
  createScenarioPlayback,
  prepareScenarioPlayback,
  stepScenarioPlayback,
  seekScenarioPlayback,
  type ScenarioPlayback,
} from "../../features/replay/scenarioPlayback";
import {
  CRAB_FIELD_PARSECS,
  CRAB_NEBULA,
  getCrabExpansionCentre,
  getNebulaLod,
} from "../../features/cosmos/crabNebula";
import {
  createCrabNebulaVisual,
  getCrabNebulaOrientation,
  getNebulaEarthAlignment,
} from "./crabNebulaVisual";
import {
  getGalacticLandmarkArrivalDistance,
  getGalacticLandmarkPhysicalRadius,
  getGalacticLandmarkPosition,
  type GalacticLandmark,
} from "../../features/cosmos/galacticLandmarks";
import {
  ATLAS_LANDMARKS,
  BLACK_HOLES_BY_ID,
  getBlackHoleForSystem,
  getBlackHoleSystemId,
  isWithinBlackHoleFrame,
  isBlackHoleMarkerVisible,
} from "../../features/cosmos/blackHoleCatalog";
import { getBlackHolePhysicalModel } from "./blackHolePhysics";
import {
  getGalaxyDiameterDisplayUnits,
  getGalaxyPosition,
  LOCAL_GROUP_OBJECTS,
  type GalaxyObject,
} from "../../features/cosmos/localGroupCatalog";
import {
  LOCAL_VOLUME_GALAXIES,
  type LocalVolumeGalaxyObject,
} from "../../features/extragalactic/localVolumeRuntimeCatalog";
import {
  CLUSTER_SCALE_GALAXIES,
  CLUSTER_SCALE_STRUCTURES,
  isClusterScaleGalaxy,
  type ClusterScaleStructure,
} from "../../features/extragalactic/clusterScaleCatalog";
import {
  LANIAKEA_CF4_SNAPSHOT,
  SUPERCLUSTER_BASIN_ENTITIES_BY_ID,
} from "../../features/cosmology/superclusterBasinCatalog";
import { supergalacticMpcHToDisplay } from "../../features/cosmology/supergalacticCoordinates";
import { getViewportCoverageMpc } from "../../features/cosmology/superclusterBasinLod";
import {
  getObservableUniverseFlightTelemetry,
  getObservableUniverseJourneyProgress,
  getObservableUniverseSurveyContextWeight,
  getObservableUniverseTransition,
  getObservableUniverseWheelTravelScale,
  shouldPreloadObservableUniverse,
  updateObservableUniverseLevel,
} from "../../features/cosmology/observableUniverseTransition";
import {
  L11_OBSERVER_EVENT,
  PLANCK_2018_L11_COSMOLOGY,
  type ObservableUniverseRadialMode,
} from "../../features/cosmology/observableUniverseCoordinates";
import type { CmbTemperatureField } from "../../features/cosmology/observableUniverseVisual";
import {
  getLocalVolumeSpatialBudget,
  shouldShowLocalVolumeLabel,
} from "../../features/extragalactic/localVolumeSpatialLod";
import {
  isLocalGroupRuntimeGalaxyObject,
  LOCAL_GROUP_RUNTIME_OBJECTS,
} from "../../features/extragalactic/localGroupRuntimeGalaxyCatalog";
import {
  buildSmcCepheidDensityOffsets,
  SMC_CEPHEID_DENSITY_SAMPLE_COUNT,
} from "../../features/extragalactic/smcCepheidDensityModel";
import {
  getSmcResolvedCepheidCentrePosition,
  getSmcResolvedCepheidPosition,
  SMC_RESOLVED_CEPHEIDS,
} from "../../features/extragalactic/smcResolvedCepheids";
import {
  DEEP_SPACE_BACKGROUND_CUBE_URLS,
  L8_WORLD_SPHERE_BRIGHTNESS,
  L8_WORLD_SPHERE_CUBE_URLS,
  L8_WORLD_SPHERE_OPACITY,
  shouldUseL8WorldSphere,
} from "../../features/cosmos/deepSpaceBackground";
import {
  KOTIKA_PLANET_ID,
  MEOWSA_STAR_ID,
  MEOWSA_SYSTEM_ID,
  isMeowsaSystemObject,
  shouldHideMeowsaHostGalaxy,
  shouldShowMeowsaSystem,
} from "../../features/fictional/meowsaSystem";
import {
  captureL11BonusEntrySnapshot,
  getL11RestoreState,
  type L11BonusEntrySnapshot,
} from "../../features/fictional/observableUniverseBonus";
import {
  getL11BonusEntryRadiusMpc,
  getL11BonusReturnPosition,
  L11_BONUS_ENTRY_CAMERA_DISTANCE,
  L11_BONUS_UNIVERSE_SPHERE_LIFT,
  shouldEnterL11Bonus,
  shouldReturnFromL11Bonus,
} from "../../features/fictional/observableUniverseBonusTransition";
import {
  addCatEars,
  setCatEarShadowsVisible,
  MEOWSA_SURFACE_URL,
  neutralizeMeowsaSurface,
  createKotikaSurfaceTexture,
  getMeowsaStarColor,
} from "../../features/fictional/meowsaVisuals";
import {
  applyAtlasFarClippingFloor,
  BODY_LEVEL_EXIT_DIAMETER_PX,
  NEARBY_COSMIC_WEB_PRELOAD_MPC,
  createAtlasTransition,
  getClusterScaleTransition,
  getCosmologicalSurveyBackdropWeight,
  getCosmologicalSurveyTransition,
  getLaniakeaContextWeight,
  getLaniakeaL10ContextWeight,
  getNearbyCosmicWebContextWeight,
  getNearbyCosmicWebTransition,
  getSuperclusterBasinTransition,
  getAtlasLevelWeight,
  getStellarFrameVisualTransition,
  getStellarSystemDetailOpacity,
  getLocalAtlasTransition,
  isLocalSolarLevel,
  isAtlasTransitionInOverlap,
  resolveStellarFrame,
  shouldPreloadNearbyCosmicWeb,
  shouldPreloadCosmologicalSurvey,
  updateClusterScaleLevel,
  updateNearbyCosmicWebLevel,
  updateCosmologicalSurveyLevel,
  updateSuperclusterBasinLevel,
  updateLocalAtlasLevel,
  type AtlasTransition,
  type LocalAtlasMetrics,
  type StellarFrameVisualTransition,
} from "../../features/atlas/atlasLevels";
import {
  getAtlasLabelWorldHeight,
  getLocalGroupLabelOpacity,
  getLocalVolumeLabelOpacity,
  getRequiredGalaxyLabelRole,
} from "../../features/atlas/atlasLabelPolicy";
import {
  createAtlasHostChain,
  DEFAULT_ATLAS_HOST_CHAIN,
  getAtlasHostId,
  getAtlasHostName,
  withStellarSystemHost,
  type AtlasHostChain,
} from "../../features/atlas/atlasHostChain";
import {
  formatAtlasScaleFrameSize,
  getAtlasScaleFrameLadder,
  getDominantAtlasScaleFrameStep,
  isAtlasScaleFrameInsideObject,
} from "../../features/atlas/atlasScaleFrame";
import {
  AU_KM,
  DISPLAY_UNIT_KM,
  SOLAR_OBJECTS,
  SOLAR_OBJECTS_BY_ID,
} from "../../features/solar/solarCatalog";
import {
  createKuiperPopulation,
  createOortPointClouds,
  eclipticPositionKm,
  getOuterLayerOpacity,
  HELIOSPHERE_MODEL,
  INTERSTELLAR_FLOW_DIRECTION,
  usesOuterSolarRegionRenderer,
  VOYAGER_MISSIONS,
} from "../../features/solar/outerSolarSystem";
import {
  calculateOrbitOffsetsById,
  calculateSolarPositions,
  MODEL_END_ISO,
  MODEL_START_ISO,
} from "../../features/solar/jplApproximate";
import {
  isCatalogPointSatellite,
  isMajorSatellite,
  isMinorSatellite,
  isSmallBodyInspectionSatellite,
  SATELLITE_CATALOG_BY_ID,
  SATELLITE_CATALOG_RECORDS,
} from "../../features/solar/satelliteCatalog";
import { getSmallBodyAppearanceProfile } from "../../features/solar/smallBodyAppearance";
import {
  getSolarFigureBoundingRadius,
  getSolarFigureEquatorialRadius,
  resolveSolarFigure,
} from "../../features/solar/solarFigureCatalog";
import {
  PLUTO_BARYCENTER_ID,
  PLUTO_SYSTEM_OBJECT_IDS,
} from "../../features/solar/minorOrbitCatalog";
import {
  getDisplayOrbitGuide,
  getDisplayOrbitRadius,
  getDisplayPosition,
  getDisplayRadius,
  getReadableRadius,
  getVisualMinimumDiameterPixels,
  getVisualTrailMinimumWidthPixels,
  getOrbitCentreId,
  type SolarScaleMode,
  VISUAL_PLANET_MINIMUM_DIAMETER_PX,
} from "../../features/solar/solarScale";
import {
  hasSolarRotationAxis,
  solarRotationPole,
  SOLAR_ROTATIONS,
  synchronousRotation,
} from "../../features/solar/solarRotationCatalog";
import {
  createGaiaSkyQuaternion,
  getSurfaceProfile,
  getIllustrativeMoonSurfaceAsset,
  SOLAR_VISUALS,
  type RingProfile,
} from "../../features/solar/solarVisualCatalog";
import {
  getEstimatedStellarRadiusSolar,
  getEstimatedStellarRadiusDisplayUnits,
  getStellarColor,
  getStellarDisplayMagnitude,
  getStellarDisplayTemperature,
  getStellarDisplayExposure,
  getStellarSurfaceEmissionScale,
  getStellarPosition,
  getStellarSurfaceColor,
  STELLAR_OBJECTS,
  STELLAR_OBJECTS_BY_ID,
  type StellarObject,
} from "../../features/stellar/stellarCatalog";
import {
  getVisibleStellarPole,
  getStellarFigureProfile,
  getStellarGravityDarkening,
  resolveStellarFigure,
} from "../../features/stellar/stellarFigureCatalog";
import {
  applyStellarDetailWeight,
  getStellarLod,
  isStellarPointInFront,
  getStellarSystemGlowOpacity,
  projectedStellarDiameterPixels,
  type StellarLod,
  worldSizeForScreenPixels,
} from "../../features/stellar/stellarLod";
import {
  GAIA_MAX_VISIBLE_SOURCES,
  GaiaTileStream,
  selectGaiaPointLayers,
  type GaiaTileRecord,
} from "../../features/stellar/gaiaTileCatalog";
import { gaiaTileRecordToStellarObject } from "../../features/stellar/gaiaApi";
import {
  createLensedNeutronStarVisual,
  createPulsarBeamTexture,
  type NeutronStarVisual,
} from "./neutronStarVisual";
import { createPds70Disk, PDS70_RADIUS_AU, PDS70_ID } from "./pds70Disk";
import { createBrownDwarfVisual, type BrownDwarfVisual } from "./brownDwarfVisual";
import { BROWN_DWARF_SURFACE_ASSET } from "../../features/solar/assetManifest";
import {
  applyLocalObjectPrecision,
  cameraRelativePosition,
  getLocalObjectOrigin,
} from "./localObjectPrecision";
import { PulsarCatalogueLayer, type PulsarMarkerState } from "./pulsarCatalogueLayer";
import {
  pulsarMarkersVisible,
  pulsarMarkerDiameterPixels,
} from "../../features/neutron-stars/pulsarMarkerPolicy";
import { remainingStellarPointBudget } from "../../features/stellar/stellarPointBudget";
import {
  NEUTRON_STAR_SPATIAL_OBJECTS,
  NEUTRON_STAR_SYSTEM_ID_BY_OBJECT_ID,
  neutronGalaxyId,
} from "../../features/neutron-stars/neutronStarCatalog";
import { materializeCataloguedStellarSystem } from "../../features/stellar/cataloguedStellarSystem";
import {
  getGaiaPointSizePixels,
  shouldMaterializeGaiaSource,
  type GaiaInteractionIntent,
} from "../../features/stellar/gaiaInteraction";
import { GaiaScreenIndex } from "../../features/stellar/gaiaScreenIndex";
import { createGalacticDensityModel } from "../../features/stellar/galacticDensity";
import { RichCatalogueCrowdingGrid } from "../../features/stellar/richCatalogueCrowding";
import {
  getStellarSystemOverviewArrivalDistance,
  getVisibleStellarComponentIds,
} from "../../features/stellar/stellarSystemView";
import {
  blendGaiaUnresolvedFlux,
  getConstellationStarTransitionWeights,
  getGaiaCatalogueTransitionWeights,
  getGalacticDensityHandoffWeight,
  getRichCatalogueBrightnessBin,
  getRichCatalogueDensityContribution,
  getRichCatalogueInstanceLod,
  getStellarMarkerDiameter,
  getStellarVisualModel,
  getStellarSurfaceDetail,
  RICH_CATALOGUE_STAR_STYLE,
  shouldShowStellarSystemGlow,
  shouldUseResolvedStarRenderer,
  STREAMED_GAIA_POINT_STYLE,
  SUN_RESOLVED_STAR_APPEARANCE,
  SUN_SURFACE_COLORS,
} from "../../features/stellar/stellarVisualPolicy";
import { getSavedResolvedStarEffectDefaults } from "../../features/stellar/stellarVisualPreferences";
import {
  incidentIntensityAt,
  irradiatedDiskIntensity,
  visualXrayHeatingGain,
} from "../../features/stellar/stellarIrradiation";
import {
  galacticCartesianParsecsToDisplay,
  icrsDistanceToDisplayPosition,
  PARSEC_DISPLAY_UNITS,
} from "../../features/stellar/coordinates";
import { AU_DISPLAY_UNITS } from "../../features/solar/solarUnits";
import { ORBITAL_OBSERVATORY_IDS } from "../../features/solar/orbitalObservatoryCatalog";
import {
  getAtlasReplayDefinition,
  type AtlasReplayDefinition,
} from "../../features/replay/atlasReplay";
import { getSpacecraftEncounterDisplayPositions } from "./spacecraftEncounterDisplay";
import {
  getSpacecraftEphemerisCoverage,
  getSpacecraftState,
  isMissionReplaySpacecraftId,
  isSpacecraftId,
  SPACECRAFT_IDS,
  type SpacecraftId,
} from "../../features/solar/spacecraftEphemeris";
import {
  getSolarArrivalDistance,
  getSolarCameraClearanceDistance,
  getSolarSelectionTransitionAction,
} from "./solarNavigationPolicy";
import {
  MISSION_OVERVIEW_LAUNCH_HOLD_DAYS,
  MISSION_OVERVIEW_PULLBACK_END_DAYS,
  MISSION_REPLAY_CAMERA_SETTLE_SECONDS,
  shouldShowScaleIndicators,
} from "../../features/solar/missionReplay";
import { SPACECRAFT_MODEL_PROFILES } from "../../features/solar/spacecraftVisualCatalog";
import { activeReplayEvent, type ReplayTimelineEvent } from "../../features/replay/replayDirector";
import {
  getFormationFinaleFraming,
  getFormationFollowView,
  getReplayCloseupWeight,
  getReplayEventView,
  getReplayStartView,
  getSolarReplayFraming,
} from "../camera/replayCamera";
import { getSmallBodyEncounterView } from "../camera/smallBodyEncounterCamera";
import { getEarthPointingOrientation } from "./spacecraftOrientation";
import { createSpacecraftSilhouette } from "./spacecraftSilhouette";
import {
  getExoplanetOffset,
  getExoplanetRadiusDisplayUnits,
  KNOWN_STELLAR_SYSTEMS,
  KNOWN_STELLAR_SYSTEMS_BY_ID,
  type KnownStellarSystem,
} from "../../features/stellar/stellarSystemCatalog";
import {
  evaluateCataloguedTopologyOffsets,
  evaluateOrbitOffset,
  orientCataloguedOrbitPoint,
} from "../../features/stellar/cataloguedTopologyMotion";
import {
  parseStellarTopologyTargetId,
  stellarTopologyTargetId,
  stellarTopologyDescendantIds,
  getStellarSubsystemTarget,
  getStellarSubsystemRadiusAu,
  getConflictingStellarSystemId,
} from "../../features/stellar/stellarSystemTargets";
import { getStellarTopologyVisualLayout } from "../../features/stellar/stellarTopologyVisualLayout";
import { getCataloguedExoplanetOrbitGeometry } from "../../features/stellar/cataloguedExoplanetSystem";
import type {
  CataloguedStellarSystem,
  MaterializedCataloguedStellarSystem,
} from "../../features/stellar/cataloguedStellarSystemTypes";
import {
  getAllCurrentExoplanets,
  getCurrentStellarSystemForObject as getSystemForObject,
  getCurrentSystemAnchorObjectId,
  getCurrentSystemComponentModels,
  getCurrentComponentOrbit,
  getCurrentSystemLightVisibility as getStellarSystemLightVisibility,
  getCurrentSystemMotionModel,
  getCurrentSystemPlanets,
  getCurrentSystemStars,
  getCurrentSystemExomoons,
  isPlanetarySystemRoot,
} from "../../features/celestial/currentCelestialSystemSelectors";
import { CURRENT_CELESTIAL_TOPOLOGY_REGISTRY } from "../../features/celestial/currentCelestialTopologyRegistry";
import type {
  KeplerianOrbitGeometry,
  SystemOrbitRelation,
} from "../../features/celestial/celestialSystemTopology";
import { getImmediateCentreIdForObject } from "../../features/celestial/celestialTopologySelectors";
import {
  getSolarNavigationHostId,
  getSolarTopologyParentId,
  isSolarObjectInTopologySystem,
} from "../../features/solar/solarSystemTopology";
import { FlightController } from "../camera/FlightController";
import {
  farPlaneForDistance,
  limitTravelAtSphere,
  nearPlaneForTarget,
  suggestedSpeedForDistance,
} from "../camera/flightMath";
import type { FlightSnapshot } from "../state/urlState";
import { NavigationHistory, type NavigationCheckpoint } from "../state/navigationHistory";
import type { FlightLabState } from "./types";
import {
  CataloguedSystemApproachLoader,
  CATALOGUED_SYSTEM_APPROACH_ANCHORS,
} from "../../features/stellar/cataloguedSystemApproach";
import { TouchPicker, cycleTouchTarget, TOUCH_RADIUS, type TouchTarget } from "./touchPicking";
import { TouchLens } from "./touchLens";
import { choosePickCandidate } from "./picking";
import {
  atlasBlendForDistance,
  dampAtlasTransition,
  getAtlasSkyOpacities,
  mix,
} from "./atlasTransition";
import { summarizeSceneTelemetry } from "./sceneTelemetry";
import { createAtlasLabelSprite } from "./atlasLabelSprite";
import { markAtlasOverlay, renderAtlasScene } from "./atlasOverlayPass";
import { getBlackHoleReferenceOrientation } from "./blackHoleReferenceView";
import { createBlackHoleVisual, type BlackHoleVisual } from "./blackHoleVisual";
import {
  getBlackHoleLod,
  BLACK_HOLE_FLOW_OUTER_RADIUS_RS,
  BINARY_DISK_LENS_EXTENT_RS,
  BLACK_HOLE_LENS_EXTENT_RS,
} from "./blackHoleLod";
import {
  getSelectionCursorRadius,
  getSelectionCursorVisualState,
  getSelectionCursorInnerRadius,
} from "./selectionCursor";
import { createBlackHoleMarkerTexture, getBlackHoleMarkerLayout } from "./blackHoleMarker";
import {
  HOLD_PROGRESS_INNER_RADIUS,
  HOLD_PROGRESS_MIN_RADIUS_PIXELS,
  HOLD_PROGRESS_OUTER_RADIUS,
  HOLD_PROGRESS_SEGMENTS,
  resolveHoldProgressScale,
} from "./holdProgressVisual";
import {
  bindStellarFigureMotion,
  createResolvedStarVisual,
  setStellarSystemGlow,
  type ResolvedStarVisual,
} from "./resolvedStarVisual";
import {
  createOrbitTrailGeometry,
  updateOrbitTrailGeometry,
  type TrailGeometryUpdate,
} from "./orbitTrailGeometry";
import {
  buildSpacecraftEncounterTrailSamples,
  buildSpacecraftMotionPathSamples,
  buildSpacecraftTrajectorySamples,
  createSpacecraftTrajectoryTrail,
  spacecraftTrailsAllowed,
  type SpacecraftTrajectorySample,
  type SpacecraftTrajectoryTrail,
} from "./spacecraftTrajectoryTrail";
import {
  buildOrbitalObservatoryGuide,
  getActiveSpacecraftMotionPath,
  getSpacecraftMotionPaths,
  getSpacecraftMotionTrailDurationDays,
  shouldShowOrbitalObservatoryPath,
  type SpacecraftMotionPath,
} from "./orbitalObservatoryPaths";
import { createDynamicInstancedVec3Attribute } from "./dynamicInstancedAttribute";
import { enablePickProxyRaycasting, excludePickProxyFromColorPass } from "./pickProxyLayers";
import {
  advanceMoonTrailFadeProgress,
  getOrbitLocalContextOpacity,
  orbitGuideOpacity,
  getMoonTrailBuildContextKey,
  getMoonTrailFadeOpacity,
  shouldBuildMoonOrbit,
  shouldFadeOrbitTrail,
  shouldShowMoonTrail,
  shouldShowOrbitInLocalContext,
  shouldShowSolarOrbitLayers,
} from "./solarOrbitVisibility";
import { NEARBY_WHITE_DWARF_IDS } from "../../features/stellar/nearbyDwarfObjects";
import { getSelectedL1SystemId, isObjectInL1System } from "./localAtlasFocus";
import { createTrailUpdateKey, shouldRefreshTrailGeometry } from "./trailUpdateInvalidation";
import { getSolarBodyNaturalMaterialColor, getSolarOrbitTrailColor } from "./solarAppearance";
import { getCometState, isCometId } from "../../features/solar/cometEphemeris";
import { CometDustVisual } from "./cometDustVisual";
import { ShoemakerImpactVisual } from "./shoemakerImpactVisual";
import { cometReplayWindow } from "../../features/solar/cometReplay";
import { createGenericCometNucleusGeometry } from "./cometNucleusGeometry";
import { getSolarRuntimeLifecycleAction } from "./solarRuntimeLifecycle";
import { getSolarSystemAnchorVisibility } from "./solarSystemAnchorVisibility";
import { syncSolarSystemAnchor } from "./solarSystemAnchor";
import {
  ExoplanetSurfaceTextureCache,
  type PlanetMaterial,
  applyExoplanetSurfaceMaterials,
} from "./exoplanetSurfaceAppearance";
import { loadExoplanetAppearanceCatalog } from "../../features/stellar/exoplanetCatalogLoader";
import {
  resolveExoplanetAppearance,
  type ExoplanetAppearanceChoice,
} from "../../features/stellar/exoplanetAppearancePolicy";
import { applySurfaceLighting } from "./surfaceLighting";
import {
  createAtmosphereVisual,
  createCloudLayerVisual,
  createNightSurfaceVisual,
  type AtmosphereVisual,
  type CloudLayerVisual,
  type NightSurfaceVisual,
} from "./planetaryEffects";
import {
  getGalaxyImpostorScale,
  getGalaxyReconstructionBlend,
  getGalaxyReconstructionProfile,
  getGalaxyReconstructionOrientation,
} from "../../features/extragalactic/galaxyReconstruction";
import { createGalaxyReconstructionVisual } from "./galaxyReconstructionVisual";
import { GalaxyFarLayer } from "./galaxyFarLayer";
import { GalaxyDetailCache } from "./galaxyDetailCache";
import { getGalaxyApproachLod, getGalaxyIntegratedLightOpacity } from "./galaxyApproachLod";
import { createLocalVolumeGalaxyTexture } from "./localVolumeGalaxyTexture";
import { getLocalVolumeGalaxyLod, LOCAL_VOLUME_OBSERVED_FIELD_SCALE } from "./localVolumeGalaxyLod";
import { getLocalGroupGalaxyLod } from "./localGroupGalaxyLod";
import { getGaiaSkyMilkyWayPlacement } from "./milkyWayPlacement";
import type { MilkyWayComparisonVisual } from "./milkyWayComparison";
import {
  createCatalogSatelliteTrailBatch,
  type CatalogSatelliteTrailBatch,
} from "./catalogSatelliteTrail";
import {
  createSmallBodyEncounterVisual,
  type SmallBodyEncounterVisual,
} from "./smallBodyEncounterVisual";
import { NearbyCosmicWebLayer } from "./NearbyCosmicWebLayer";
import { CosmologicalSurveyLayer } from "./CosmologicalSurveyLayer";
import { SuperclusterBasinLayer } from "./SuperclusterBasinLayer";
import { ObservableUniverseLayer } from "./ObservableUniverseLayer";
import { ObservableUniverseBonusLayer } from "./ObservableUniverseBonusLayer";
import { AtlasScaleFrameLayer, type AtlasScaleFrameRenderSpec } from "./atlasScaleFrameLayer";

interface HoveredObject {
  id: string;
  clientX: number;
  clientY: number;
  stellarPreview?: StellarObject;
}

interface FlightLabOptions {
  initialSnapshot?: FlightSnapshot | null;
  initialStellarObjects?: readonly StellarObject[];
  initialCataloguedSystems?: readonly MaterializedCataloguedStellarSystem[];
  onStateChange?: (state: FlightLabState) => void;
  onHoverChange?: (hovered: HoveredObject | null) => void;
  onSceneTarget?: (id: string | null, candidates?: TouchTarget[]) => void;
  onStellarObjectPromoted?: (object: StellarObject) => void;
  onCataloguedSystemMaterialized?: (system: MaterializedCataloguedStellarSystem) => void;
}

interface ObjectRuntime {
  definition: CatalogObject;
  cameraClearance: Record<SolarScaleMode, number>;
  mesh: Mesh;
  pickProxy: Mesh;
  label: Sprite;
  axis: LineSegments;
  baseOrientation: Quaternion;
  surfaceTextureUrls?: Partial<Record<SolarScaleMode, string>>;
  surfaceTextures?: Partial<Record<SolarScaleMode, Texture>>;
  atmosphere?: AtmosphereVisual;
  nightSurface?: NightSurfaceVisual;
  nightTextureUrl?: string;
  cloudLayer?: CloudLayerVisual;
  cloudTextureUrl?: string;
  rings?: Mesh;
  ringTextureUrl?: string;
  stellarGlow?: Sprite;
  stellarVisual?: ResolvedStarVisual;
  stellarTint?: string;
  spacecraftModel?: Group;
  spacecraftSeparablePart?: { node: Object3D; attachedPosition: Vector3; travelOffset: Vector3 };
}

type AtlasStellarVisual = (ResolvedStarVisual | NeutronStarVisual | BrownDwarfVisual) & {
  updateFigureMotion?: ReturnType<typeof bindStellarFigureMotion>;
};

interface StellarRuntime {
  definition: StellarObject;
  position: Vector3;
  brightnessBin: number;
  photosphere?: Mesh;
  corona?: Sprite;
  pickProxy: Mesh;
  label: Sprite;
  marker?: Sprite;
  lod: StellarLod;
  visual?: AtlasStellarVisual;
}

interface ExoplanetRuntime {
  definition: ExtrasolarBody;
  canonicalSurface?: Texture;
  illustrativeSurface: Texture | null;
  appearanceChoice?: ExoplanetAppearanceChoice;
  position: Vector3;
  mesh: Mesh;
  opaqueMaterial: PlanetMaterial;
  fadeMaterial: PlanetMaterial;
  pickProxy: Mesh;
  label: Sprite;
  orbit?: LineSegments;
}

interface StellarOrbitRuntime {
  systemId: string;
  centreNodeId?: string;
  projectedOrbiterNodeId?: string;
  orbitId?: string;
  orbit: LineSegments;
  trail?: {
    mesh: Mesh<BufferGeometry, ReturnType<typeof createOrbitTrailMaterial>>;
    path: readonly Vector3[];
    color: Color;
    lastHeadOffset: Vector3;
  };
}

interface OrbitTrailRuntime {
  definition: CatalogObject;
  path: readonly Vector3[];
  trail: Mesh;
}

interface SmallBodyEncounterSnapshot {
  position: [number, number, number];
  quaternion: [number, number, number, number];
  fieldOfView: number;
  timePaused: boolean;
  speed: number;
  atlasLevel: FlightLabState["atlasLevel"];
  localSystemId: string | null;
}

interface SmallBodyEncounterRuntime {
  object: CatalogObject;
  parent: CatalogObject;
  visual: SmallBodyEncounterVisual;
  renderRadius: number;
  snapshot: SmallBodyEncounterSnapshot;
  pendingOrbit: boolean;
}

interface SmallBodyEncounterExitOptions {
  preserveCamera?: boolean;
  fieldOfView?: number;
  atlasLevel?: FlightLabState["atlasLevel"];
  localSystemId?: string | null;
}

interface MissionOverviewCameraPose {
  direction: Vector3;
  orientation: Quaternion;
}

type ScenarioReplayRuntime = ScenarioPlayback &
  AtlasReplayDefinition & {
    cameraAssistEnabled: boolean;
    cameraAssistEventId: string | null;
    cameraAssistInteractionRevision: number;
    cameraDirection?: Vector3;
    overviewCameraPose?: MissionOverviewCameraPose;
    formationLoad?: AbortController;
    formationFollow?: FormationBody;
    eventView?: number;
    variant?: number;
    eventObserver?: boolean;
    arrival?: {
      load: AbortController;
      files?: ArrayBuffer[];
      travelling: boolean;
      pose?: number[];
      selectedId: string;
      host: AtlasHostChain;
      level: FlightLabState["atlasLevel"];
    };
    returnClock?: { timeMs: number; paused: boolean; rate: number };
    returnView?: {
      position: [number, number, number];
      quaternion: [number, number, number, number];
      speed: number;
    };
  };

interface GalaxyRuntime {
  reconstructionOrientation: Quaternion;
  reconstructionProfile: ReturnType<typeof getGalaxyReconstructionProfile>;
  reconstruction: ReturnType<typeof createGalaxyReconstructionVisual> | null;
  definition: GalaxyObject;
  position: Vector3;
  mesh: Mesh;
  pickProxy: Mesh;
  label: Sprite;
  displayDiameter: number;
}

interface ClusterScaleRuntime {
  definition: ClusterScaleStructure;
  position: Vector3;
  footprintRadius: number;
  markerRadius: number;
  pickProxy: Mesh;
  label: Sprite;
}

interface GalacticLandmarkRuntime {
  definition: GalacticLandmark;
  position: Vector3;
  marker: Sprite;
  pickProxy: Mesh;
  label: Sprite;
  markerRadius: number;
  nebulaVisual?: ReturnType<typeof createCrabNebulaVisual>;
}

interface StellarSpriteLayers {
  core: InstancedMesh;
  halo: InstancedMesh;
  curatedCount: number;
  positions: Vector3[];
  objectIds: string[];
  baseColors: Color[];
  apparentMagnitudes: Float32Array;
  displayPositions: Vector3[];
  pointWeights: Float32Array;
  screenX: Float32Array;
  screenY: Float32Array;
  densityEnergy: Float32Array;
}

interface ConstellationFigureRuntimeSegment {
  from: string;
  to: string;
  fromPosition: Vector3;
  toPosition: Vector3;
}

interface ConstellationSkyFigureRuntime {
  figureId: string;
  label: Sprite;
  labelDirection: Vector3;
}

interface HoldProgressIndicator {
  root: Group;
  arc: Mesh;
}

const DEFAULT_SELECTED_ID = "earth";
const REBASE_DISTANCE = 1_000;
const STATE_UPDATE_INTERVAL = 0.1;
const DAY_MS = 86_400_000;
const J2000_UNIX_MS = Date.UTC(2000, 0, 1, 12);
const SELECTED_CATALOG_SATELLITE_DIAMETER_PX = 22;
const LABEL_HEIGHT_TO_DISTANCE = 0.04;
const LABEL_LANDMARKS = new Set(["sun", "earth", "jupiter", "saturn", "neptune", "pluto"]);
const SPHERE_NORTH = new Vector3(0, 1, 0);
const RING_NORMAL = new Vector3(0, 0, 1);
const TILT_AXIS = new Vector3(0, 0, 1);
const STELLAR_LEVEL_ENTER_DISTANCE = 1_200_000;
const GALACTIC_LEVEL_ENTER_DISTANCE = 2_500_000_000;
const GALACTIC_LEVEL_EXIT_DISTANCE = 1_800_000_000;
const CONSTELLATION_SKY_RADIUS = 2_650_000;
const SMC_RESOLVED_LOD_NEAR_DISTANCE = 16_000 * PARSEC_DISPLAY_UNITS;
const SMC_RESOLVED_LOD_FAR_DISTANCE = 30_000 * PARSEC_DISPLAY_UNITS;
const LOCAL_VOLUME_LEVEL_ENTER_DISTANCE = 1_200_000 * PARSEC_DISPLAY_UNITS;
const LOCAL_VOLUME_LEVEL_EXIT_DISTANCE = 900_000 * PARSEC_DISPLAY_UNITS;
const STELLAR_MARKER_ANGULAR_RADIUS = 0.006;
const MIN_STELLAR_ARRIVAL_DISTANCE = 0.5;
const STELLAR_ARRIVAL_RADIUS_MULTIPLIER = 4.5;
const PROVENANCE_COLORS = {
  Observed: new Color("#f5f7ff"),
  Derived: new Color("#4ad9ff"),
  Inferred: new Color("#b9ff36"),
  Simulated: new Color("#b38cff"),
  Illustrative: new Color("#ffb347"),
} as const;

const FORMATION_CONTEXT_BODIES = new Set(["sun", "mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune"]);
const FORMATION_CAMERA_DIRECTION = new Vector3(0, 0.985, 0.17).normalize();

export class FlightLab {
  readonly renderer: WebGPURenderer;
  readonly camera: PerspectiveCamera;

  private readonly scene = new Scene();
  private eventActor?: ReturnType<typeof createEventReplayVisual>;
  private readonly eventFocus = new Vector3();
  private formationActor?: AtlasMercuryImpactScene;
  private formationFollowDistance?: number;
  private readonly massTransferLayer = new BinaryMassTransferLayer();
  private xrayBeam?: ReturnType<typeof createXrayBeamVisual>;
  private pulsarPlaybackSeconds = 0;
  private beamContactTimeMs?: number;
  private readonly worldRoot = new Group();
  private readonly solarDetailsRoot = new Group();
  private readonly cometDustVisual = new CometDustVisual();
  private readonly shoemakerImpactVisual = new ShoemakerImpactVisual();
  private readonly orbitsRoot = new Group();
  private readonly orbitTrailsRoot = new Group();
  private readonly spacecraftTrailsRoot = new Group();
  private readonly spacecraftMotionTrails = new Map<
    SpacecraftId,
    { path: SpacecraftMotionPath; startTimeMs: number; trail: SpacecraftTrajectoryTrail }[]
  >();
  private readonly spacecraftOrbitGuideSamples = new Map<
    SpacecraftId,
    readonly SpacecraftTrajectorySample[]
  >();
  private readonly spacecraftEncounterTrails = new Map<string, SpacecraftTrajectoryTrail>();
  private activeSpacecraftEncounterTrail?: SpacecraftTrajectoryTrail;
  private readonly orbitTrailRuntimes = new Map<string, OrbitTrailRuntime>();
  private catalogSatelliteTrailBatch?: CatalogSatelliteTrailBatch;
  private moonTrailBuildContextKey = "";
  private readonly sunLight = new PointLight(new Color("#fff0cd"), 3.2, 0, 0);
  private readonly stellarSystemLights = new Map<string, PointLight>();
  private readonly controller: FlightController;
  private readonly raycaster = new Raycaster();
  private readonly pointer = new Vector2();
  private readonly originOffset = new Vector3();
  private readonly absoluteCameraPosition = new Vector3();
  private readonly objectRuntimes = new Map<string, ObjectRuntime>();
  private readonly navigationHistory = new NavigationHistory();
  private spacecraftModelLoader?: GLTFLoader;
  private spacecraftDracoLoader?: DRACOLoader;
  private readonly spacecraftModelSources = new Map<string, Promise<Group>>();
  private readonly spacecraftModelLoads = new Map<SpacecraftId, Promise<void>>();
  private readonly failedSpacecraftModelLoads = new Set<SpacecraftId>();
  private readonly stellarRuntimes = new Map<string, StellarRuntime>();
  private readonly exoplanetRuntimes = new Map<string, ExoplanetRuntime>();
  private exoplanetAppearanceCatalog:
    typeof import("../../features/stellar/exoplanetAppearanceCatalog") | null = null;
  private exoplanetAppearanceRequest: Promise<void> | null = null;
  private exoplanetAppearanceFailed = false;
  private readonly exoplanetSurfaceTextures = new ExoplanetSurfaceTextureCache(() => {
    if (!this.disposed) {
      this.syncExoplanetSurfaceTextures();
      this.syncSolarTexturesForCurrentScale();
    }
  });
  private readonly cataloguedStellarSystems = new Map<
    string,
    MaterializedCataloguedStellarSystem
  >();
  private readonly visualOrbitScales = new Map<string, ReadonlyMap<string, number>>();
  private readonly cataloguedNodePositions = new Map<string, Map<string, Vector3>>();
  private readonly cataloguedSystemApproach = new CataloguedSystemApproachLoader(
    CATALOGUED_SYSTEM_APPROACH_ANCHORS,
    (id) => this.cataloguedStellarSystems.has(id),
    (system) => this.addCataloguedStellarSystem(system),
  );
  private readonly galaxyRuntimes = new Map<string, GalaxyRuntime>();
  private readonly galaxyPlates = new Group();
  private readonly localGroupLabel: Sprite;
  private readonly localGroupLabelAnchor = new Vector3();
  private readonly localVolumeLabel: Sprite;
  private readonly clusterScaleRuntimes = new Map<string, ClusterScaleRuntime>();
  private readonly superclusterBasinLayer: SuperclusterBasinLayer;
  private readonly nearbyCosmicWebLayer: NearbyCosmicWebLayer;
  private readonly cosmologicalSurveyLayer: CosmologicalSurveyLayer;
  private readonly observableUniverseLayer: ObservableUniverseLayer;
  private readonly observableUniverseBonusLayer: ObservableUniverseBonusLayer;
  private readonly scaleIndicatorsRoot = new Group();
  private readonly atlasScaleFrameLayer: AtlasScaleFrameLayer;
  private readonly smcResolvedPopulation: Points;
  private readonly smcCepheidDensity: Points;
  private blackHoleVisual?: BlackHoleVisual;
  private neutronStarLensVisible = false;
  private blackHoleVisualId?: string;
  private blackHolePreviousSimulationTimeMs?: number;
  private readonly galacticLandmarkRuntimes = new Map<string, GalacticLandmarkRuntime>();
  private pdsDisk?: ReturnType<typeof createPds70Disk>;
  private readonly exoplanetOrbitsRoot = new Group();
  private readonly stellarComponentOrbitsRoot = new Group();
  private readonly stellarOrbitTrailsRoot = new Group();
  private readonly stellarOrbitRuntimes: StellarOrbitRuntime[] = [];
  private readonly stellarSystemLabels = new Map<string, Sprite>();
  private readonly touchLabels = new WeakMap<Mesh, Sprite>();
  private readonly touchLens = new TouchLens();
  private heldTargets: TouchTarget[] = [];
  private previousTouch?: { x: number; y: number; id: string; time: number };
  private readonly selectableMeshes: Mesh[] = [];
  private readonly satelliteCatalogPoints: Points;
  private readonly selectedCatalogSatelliteMarker: Mesh;
  private satellitePointIds: string[] = [];
  private smallBodyEncounter: SmallBodyEncounterRuntime | null = null;
  private readonly selectionRing: Mesh<RingGeometry, MeshBasicNodeMaterial>;
  private selectionRingInnerRadius = 0.97;
  private hoveredObjectId: string | null = null;
  private readonly holdProgressIndicator: HoldProgressIndicator;
  private readonly skySphere: Mesh<SphereGeometry, MeshBasicMaterial>;
  private readonly deepSpaceSphere: Mesh;
  private readonly l8WorldSphere: Mesh;
  private brownDwarfSurfaceTexture?: Texture;
  private stellarMarkerTexture?: Texture;
  private stellarHaloTexture?: Texture;
  private readonly asteroidBelt: Points;
  private readonly kuiperBelt: Points;
  private readonly heliosphereRoot: Group;
  private readonly oortCloudRoot: Group;
  private readonly stellarSpriteLayers: StellarSpriteLayers[];
  private readonly pulsarCatalogueLayer: PulsarCatalogueLayer;
  private compactRemnantCatalogueLayer?: PulsarCatalogueLayer;
  private readonly richCatalogueCrowdingGrid = new RichCatalogueCrowdingGrid();
  private readonly streamedGaia: Sprite;
  private readonly streamedGaiaPositionAttribute: InstancedBufferAttribute;
  private readonly streamedGaiaColorAttribute: InstancedBufferAttribute;
  private readonly overviewGaia: Sprite;
  private readonly overviewGaiaPositionAttribute: InstancedBufferAttribute;
  private readonly overviewGaiaColorAttribute: InstancedBufferAttribute;
  private readonly galacticDensity: Points;
  private milkyWayVisual?: MilkyWayComparisonVisual;
  private milkyWayVisualLoad?: Promise<void>;
  private milkyWayVisualLoadFailed = false;
  private readonly constellationFiguresRoot = new Group();
  private constellationHighlight?: ConstellationHighlightLayer;
  private constellationFigureSegments: readonly ConstellationFigureRuntimeSegment[] = [];
  private constellationSkyFigureSegments: readonly ConstellationFigureRuntimeSegment[] = [];
  private constellationSkyStarPositions = new Map<string, Vector3>();
  private readonly constellationSkyFigureLabels: ConstellationSkyFigureRuntime[] = [];
  private constellationFigurePositionAttribute?: Float32BufferAttribute;
  private constellationSkyFigurePositionAttribute?: Float32BufferAttribute;
  private constellationFigureMaterial?: LineBasicMaterial;
  private constellationSkyFigureMaterial?: LineBasicMaterial;
  private readonly gaiaTileStream: GaiaTileStream;
  private readonly gaiaTileInitialization: Promise<void>;
  private readonly solarSystemAnchor: Sprite;
  private readonly solarSystemAnchorHalo: Sprite;
  private readonly solarTextureLoader = new TextureLoader();
  private meowsaSurfaceTexture?: Texture;
  private readonly solarTexturesByUrl = new Map<string, Texture>();
  private solarRuntimeDormant = false;
  private stellarRuntimeDormant = false;
  private quasarCore?: ReturnType<typeof createQuasarNucleusVisual>;
  private quasarEngine?: ReturnType<typeof createQuasarInnerEngine>;
  private readonly galaxyFarLayer = new GalaxyFarLayer(
    LOCAL_GROUP_OBJECTS.length +
      LOCAL_GROUP_RUNTIME_OBJECTS.length +
      LOCAL_VOLUME_GALAXIES.length +
      CLUSTER_SCALE_GALAXIES.length + 1,
  );
  private readonly galaxyDetailCache = new GalaxyDetailCache((id, profile, data) => {
    const runtime = this.galaxyRuntimes.get(id)!;
    const visual = createGalaxyReconstructionVisual(runtime.definition, profile, data);
    visual.root.visible = false;
    this.worldRoot.add(visual.root);
    return visual;
  });
  private readonly plutoBarycentreMarker: Group;
  private readonly resizeObserver: ResizeObserver;
  private readonly backend: FlightLabState["backend"];
  private readonly options: FlightLabOptions;

  private selectedId = DEFAULT_SELECTED_ID;
  private atlasLevel: FlightLabState["atlasLevel"] = "solar";
  private cameraTransitionProgress: Partial<Record<AtlasTransition["from"], number>> = {};
  private solarStellarTransition = createAtlasTransition("solar", "stellar", 0);
  private stellarGalacticTransition = createAtlasTransition("stellar", "galactic", 0);
  private galacticLocalGroupTransition = createAtlasTransition("galactic", "local-group", 0);
  private localGroupLocalVolumeTransition = createAtlasTransition("local-group", "local-volume", 0);
  private localVolumeClusterTransition = createAtlasTransition("local-volume", "galaxy-cluster", 0);
  private clusterSuperclusterTransition = createAtlasTransition(
    "galaxy-cluster",
    "supercluster-basin",
    0,
  );
  private superclusterCosmicWebTransition = createAtlasTransition(
    "supercluster-basin",
    "nearby-cosmic-web",
    0,
  );
  private cosmicWebSurveyTransition = createAtlasTransition(
    "nearby-cosmic-web",
    "cosmological-survey",
    0,
  );
  private surveyUniverseTransition = createAtlasTransition(
    "cosmological-survey",
    "observable-universe",
    0,
  );
  private localAtlasTransition: AtlasTransition | null = null;
  private stellarFrameTransition: StellarFrameVisualTransition | null = null;
  private localStructureTransition: AtlasTransition | null = null;
  private localSystemId: string | null = null;
  private hostChain: AtlasHostChain = createAtlasHostChain(DEFAULT_ATLAS_HOST_CHAIN);
  private get localStellarSystemId() {
    return this.hostChain.stellarSystemId;
  }
  private set localStellarSystemId(value: string) {
    this.hostChain = withStellarSystemHost(this.hostChain, value);
  }
  private scaleMode: SolarScaleMode;
  private neutronStarSurfaceBand: FlightLabState["neutronStarSurfaceBand"] = "optical";
  private fieldOfView = 95;
  private readonly starEffects = getSavedResolvedStarEffectDefaults();
  private atlasVisualSettings = getSavedAtlasVisualSettings();
  private scaleIndicatorsVisible = true;
  private orbitsVisible = true;
  private orbitTrailsVisible = this.atlasVisualSettings.orbit.trailEnabled;
  private axesVisible = false;
  private atmospheresVisible = true;
  private shadowsVisible = true;
  private dwarfPlanetsVisible = true;
  private transNeptunianObjectsVisible = true;
  private smallBodiesVisible = true;
  private cometsVisible = true;
  private humanMadeObjectsVisible = true;
  private kuiperBeltVisible = true;
  private heliosphereVisible = false;
  private oortCloudVisible = true;
  private reconstructionVisible = true;
  private provenanceMode = false;
  private constellationStarsVisible = true;
  private blackHoleCatalogueVisible = false;
  private constellationFiguresVisible = true;
  private superclusterBoundaryVisible = this.atlasVisualSettings.superclusterBasin.boundaryVisible;
  private superclusterVelocityVisible = this.atlasVisualSettings.superclusterBasin.velocityVisible;
  private cosmologicalSurveyDesiColors = true;
  private cosmologicalSurveyRealBeams = false;
  private observableUniverseReveal = 0;
  private observableUniverseRadialMode: ObservableUniverseRadialMode = "lookback-time";
  private observableUniverseTemperatureField: CmbTemperatureField = "observed";
  private observableUniversePointScale = 1;
  private l11BonusActive = false;
  private l11BonusEntryArmed = true;
  private l11BonusSnapshot: L11BonusEntrySnapshot | null = null;
  private l11BonusDistanceToSphere = Number.POSITIVE_INFINITY;
  private orbitTargetId: string | null = null;
  private pendingOrbitId: string | null = null;
  private followTargetId: string | null = null;
  private holdTargetId: string | null = null;
  private holdStellarPreview: StellarObject | null = null;
  private holdProgress = 0;
  private scenarioReplay: ScenarioReplayRuntime | null = null;
  private physicalPositions = calculateSolarPositions(new Date());
  private simulationTimeMs = Date.now();
  private pulsarBeamMap?: Texture;
  private neutronRendererSeconds = 0;
  private receiverFlashOpacity = 0;
  private neutronExposureSeconds = 0;
  private timePaused = true;
  private timeRate = 30;
  private previousFrameTime = performance.now();
  private smoothedFrameTime = 16.67;
  private readonly pixelRatio: AdaptivePixelRatio;
  private stateUpdateElapsed = STATE_UPDATE_INTERVAL;
  private orbitGuideUpdateElapsed = 0;
  private orbitGuideGeneration = 0;
  private readonly pendingTrails = new Set<OrbitTrailRuntime>();
  private gaiaStreamUpdateElapsed = 0;
  private streamedGaiaCount = 0;
  private detailGaiaCount = 0;
  private overviewGaiaCount = 0;
  private streamedGaiaRecords: GaiaTileRecord[] = [];
  private residentGaiaRecords: readonly GaiaTileRecord[] = [];
  private readonly promotedGaiaSourceIds = new Set<string>();
  private readonly gaiaScreenIndex = new GaiaScreenIndex();
  private gaiaScreenIndexKey = "";
  private gaiaRecordVersion = 0;
  private unresolvedGaiaFluxFraction = 0;
  private detailGaiaUnresolvedFluxFraction = 0;
  private overviewGaiaUnresolvedFluxFraction = 0;
  private gpuStatus: FlightLabState["gpuStatus"] = "ok";
  private gpuMessage: string | null = null;
  private trailBufferUpdates = 0;
  private trailBufferReallocations = 0;
  private trailBufferUploadedBytes = 0;
  private trailUpdateElapsed = Number.POSITIVE_INFINITY;
  private lastTrailUpdateKey: string | null = null;
  private stellarTrailUpdateElapsed = Number.POSITIVE_INFINITY;
  private lastStellarTrailUpdateKey: string | null = null;
  private lastGpuFault = readStoredGpuFault();
  private disposed = false;

  static async create(container: HTMLElement, options: FlightLabOptions = {}) {
    const renderer = new WebGPURenderer({
      antialias: true,
      alpha: false,
      logarithmicDepthBuffer: true,
      forceWebGL: new URLSearchParams(window.location.search).has("forceWebgl"),
    });

    const pixelRatio = new AdaptivePixelRatio(window.devicePixelRatio);
    renderer.setPixelRatio(pixelRatio.current);
    renderer.setClearColor(new Color("#010207"), 1);
    await renderer.init();
    container.append(renderer.domElement);

    const lab = new FlightLab(container, renderer, pixelRatio, options);
    lab.installGpuDiagnostics();
    await lab.waitForTransitionAssets();
    await lab.precompileAtlasTransitionMaterials();
    lab.startRendering();
    return lab;
  }

  private constructor(
    private readonly container: HTMLElement,
    renderer: WebGPURenderer,
    pixelRatio: AdaptivePixelRatio,
    options: FlightLabOptions,
  ) {
    this.renderer = renderer;
    this.pixelRatio = pixelRatio;
    this.options = options;
    this.scaleMode = options.initialSnapshot?.scaleMode ?? "overview";
    this.simulationTimeMs = clampModelTime(
      findEventReplay(options.initialSnapshot?.scenarioId) ? Date.now() : Date.parse(options.initialSnapshot?.simulationTime ?? new Date().toISOString()),
    );
    this.timePaused = options.initialSnapshot?.timePaused ?? true;
    if (!options.initialSnapshot?.simulationTime) this.beamContactTimeMs = this.simulationTimeMs;
    this.timeRate = options.initialSnapshot?.timeRate ?? 30;
    this.physicalPositions = this.calculatePhysicalPositions();
    this.backend =
      "gpu" in navigator && !new URLSearchParams(window.location.search).has("forceWebgl")
        ? "WebGPU"
        : "WebGL 2 fallback";
    enablePickProxyRaycasting(this.raycaster);

    this.camera = new PerspectiveCamera(95, 1, 0.0005, 200_000_000_000_000_000);
    this.scene.add(this.worldRoot);
    this.worldRoot.add(this.solarDetailsRoot);
    this.solarDetailsRoot.add(this.cometDustVisual.root);
    this.solarDetailsRoot.add(this.shoemakerImpactVisual.root);
    this.solarDetailsRoot.add(
      this.orbitsRoot,
      this.orbitTrailsRoot,
      this.spacecraftTrailsRoot,
      this.sunLight,
    );
    this.worldRoot.add(new AmbientLight(new Color("#6d7e91"), 0.08));
    this.skySphere = this.createSkySphere();
    this.deepSpaceSphere = this.createDeepSpaceSphere();
    this.l8WorldSphere = this.createL8WorldSphere();
    this.scene.add(this.deepSpaceSphere, this.l8WorldSphere, this.skySphere);
    this.asteroidBelt = this.createAsteroidBelt();
    this.solarDetailsRoot.add(this.asteroidBelt);
    this.kuiperBelt = this.createKuiperBelt();
    this.heliosphereRoot = this.createHeliosphere();
    this.oortCloudRoot = this.createOortCloud();
    this.solarDetailsRoot.add(this.kuiperBelt, this.heliosphereRoot, this.oortCloudRoot);
    this.satelliteCatalogPoints = this.createSatelliteCatalogPoints();
    this.selectedCatalogSatelliteMarker = this.createSelectedCatalogSatelliteMarker();
    this.solarDetailsRoot.add(this.satelliteCatalogPoints, this.selectedCatalogSatelliteMarker);
    this.createSolarObjects();
    this.createSpacecraftTrails();
    this.stellarSpriteLayers = this.createStellarObjects();
    this.worldRoot.add(...this.stellarSpriteLayers.flatMap((layers) => [layers.halo, layers.core]));
    this.pulsarCatalogueLayer = new PulsarCatalogueLayer(NEUTRON_STAR_SPATIAL_OBJECTS);
    this.worldRoot.add(this.pulsarCatalogueLayer.mesh);
    this.worldRoot.add(
      this.exoplanetOrbitsRoot,
      this.stellarComponentOrbitsRoot,
      this.stellarOrbitTrailsRoot,
    );
    this.createKnownStellarSystems();
    const streamedGaiaLayers = this.createStreamedGaiaPoints();
    this.streamedGaia = streamedGaiaLayers.core;
    this.streamedGaiaPositionAttribute = streamedGaiaLayers.positionAttribute;
    this.streamedGaiaColorAttribute = streamedGaiaLayers.colorAttribute;
    const overviewGaiaLayers = this.createStreamedGaiaPoints();
    this.overviewGaia = overviewGaiaLayers.core;
    this.overviewGaiaPositionAttribute = overviewGaiaLayers.positionAttribute;
    this.overviewGaiaColorAttribute = overviewGaiaLayers.colorAttribute;
    this.galacticDensity = this.createGalacticDensityPoints();
    this.worldRoot.add(this.galacticDensity, this.streamedGaia, this.overviewGaia);
    this.createConstellationLayers();
    this.worldRoot.add(this.constellationFiguresRoot);
    this.createGalacticLandmarks();
    this.createGalaxyObjects();
    this.worldRoot.add(this.galaxyFarLayer.root);
    this.localGroupLabel = this.createLabel("Local Group");
    const milkyWay = this.galaxyRuntimes.get("milky-way")?.position;
    const andromeda = this.galaxyRuntimes.get("andromeda-galaxy")?.position;
    if (milkyWay && andromeda) this.localGroupLabelAnchor.copy(milkyWay).lerp(andromeda, 0.5);
    this.localGroupLabel.visible = false;
    this.worldRoot.add(this.localGroupLabel);
    this.localVolumeLabel = this.createLabel("Local Volume");
    this.localVolumeLabel.visible = false;
    this.worldRoot.add(this.localVolumeLabel);
    this.createClusterScaleStructures();
    this.superclusterBasinLayer = new SuperclusterBasinLayer();
    for (const proxy of this.superclusterBasinLayer.pickProxies) this.registerPickProxy(proxy);
    this.nearbyCosmicWebLayer = new NearbyCosmicWebLayer();
    this.cosmologicalSurveyLayer = new CosmologicalSurveyLayer();
    this.cosmologicalSurveyLayer.enableProductionMorphology();
    this.observableUniverseLayer = new ObservableUniverseLayer();
    this.observableUniverseBonusLayer = new ObservableUniverseBonusLayer();
    this.worldRoot.add(
      this.superclusterBasinLayer.root,
      this.nearbyCosmicWebLayer.root,
      this.cosmologicalSurveyLayer.root,
      this.observableUniverseLayer.root,
    );
    this.scene.add(this.observableUniverseBonusLayer.root);
    this.atlasScaleFrameLayer = new AtlasScaleFrameLayer();
    this.scaleIndicatorsRoot.name = "scale-indicators";
    this.scaleIndicatorsRoot.add(this.atlasScaleFrameLayer.root);
    this.worldRoot.add(this.scaleIndicatorsRoot);
    this.smcResolvedPopulation = this.createSmcResolvedPopulation();
    this.smcCepheidDensity = this.createSmcCepheidDensity();
    this.worldRoot.add(this.smcCepheidDensity, this.smcResolvedPopulation);
    this.gaiaTileStream = new GaiaTileStream((records) => this.updateStreamedGaia(records));
    this.gaiaTileInitialization = this.gaiaTileStream
      .initialize()
      .then(() => undefined)
      .catch(() => {
        // The curated bridge remains available if static tiles cannot be loaded.
      });
    this.solarSystemAnchor = this.createSolarSystemAnchor();
    this.solarSystemAnchorHalo = this.createSolarSystemAnchor(true);
    this.worldRoot.add(this.solarSystemAnchorHalo, this.solarSystemAnchor);
    this.plutoBarycentreMarker = this.createPlutoBarycentreMarker();
    this.solarDetailsRoot.add(this.plutoBarycentreMarker);
    this.updateStellarAppearance();
    this.updateKnownStellarSystems();
    this.rebuildOrbits();
    this.selectionRing = this.createSelectionRing();
    this.holdProgressIndicator = this.createHoldProgressIndicator();
    this.worldRoot.add(this.selectionRing, this.holdProgressIndicator.root);
    markAtlasOverlay(
      this.orbitsRoot,
      this.orbitTrailsRoot,
      this.spacecraftTrailsRoot,
      this.exoplanetOrbitsRoot,
      this.stellarComponentOrbitsRoot,
      this.stellarOrbitTrailsRoot,
      this.scaleIndicatorsRoot,
      this.constellationFiguresRoot,
      this.selectionRing,
      this.holdProgressIndicator.root,
      this.plutoBarycentreMarker,
      this.selectedCatalogSatelliteMarker,
      this.heliosphereRoot,
    );
    window.addEventListener("storage", this.handleAtlasVisualStorageChange);

    this.controller = new FlightController(this.camera, renderer.domElement, {
      onTouchStart: (x, y) => {
        this.heldTargets = this.touchTargetsAt(x, y, TOUCH_RADIUS);
      },
      onTouchLens: point => {
        if (!point || (!this.eventActor && !this.l11BonusActive && this.scenarioReplay?.kind !== "event")) {
          this.touchLens.setPoint(point);
        }
      },
      onCanvasClick: (x, y, pointerType) => this.pickObject(x, y, pointerType),
      onCanvasDoubleClick: (x, y) => this.centerOnCanvasObject(x, y),
      onCanvasDrag: (deltaX, deltaY) => {
        if (!this.l11BonusActive) return false;
        this.observableUniverseBonusLayer.rotateSphereByDrag(deltaX, deltaY);
        return true;
      },
      onCanvasHoldStart: (clientX, clientY) => this.startCanvasHold(clientX, clientY),
      onCanvasHoldProgress: (progress) => this.setCanvasHoldProgress(progress),
      onCanvasHoldComplete: () => this.completeCanvasHold(),
      onCanvasHoldCancel: () => this.cancelCanvasHold(),
      onResetRequest: () => this.reset(),
      constrainTravel: (start, end) => !this.eventActor && this.constrainSolarCamera(end, start),
      getDollyTarget: () => {
        if (this.eventActor) return this.eventFocus.clone();
        if (this.l11BonusActive) return null;
        const target = this.getTargetPosition(this.selectedId);
        return target ? this.absoluteToLocal(target.toArray()) : null;
      },
      // At cosmic scales the view ray can miss the local target by millions of light-years.
      shouldGuideInwardWheel: () =>
        !this.eventActor && !this.l11BonusActive && this.getObservableUniverseDistanceMpc() >= NEARBY_COSMIC_WEB_PRELOAD_MPC,
      getWheelTravelScale: () =>
        this.eventActor || this.l11BonusActive
          ? 1
          : getObservableUniverseWheelTravelScale(this.getObservableUniverseDistanceMpc()),
    });

    renderer.domElement.addEventListener("pointermove", this.handleCanvasPointerMove);
    renderer.domElement.addEventListener("pointerleave", this.handleCanvasPointerLeave);

    const initialStellarObjects = options.initialStellarObjects ?? [];
    for (const object of initialStellarObjects) this.addStellarObject(object, false);
    if (initialStellarObjects.length > 0) {
      this.updateKnownStellarSystems();
      this.updateStellarObjects();
      this.updateGalacticLandmarks();
      this.updateGalaxyObjects();
      if (this.residentGaiaRecords.length > 0) this.updateStreamedGaia(this.residentGaiaRecords);
    }
    for (const system of options.initialCataloguedSystems ?? []) {
      this.addCataloguedStellarSystem(system, false);
    }

    if (options.initialSnapshot) {
      this.restoreSnapshot(options.initialSnapshot);
    } else {
      this.reset();
    }

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  private startRendering() {
    this.previousFrameTime = performance.now();
    this.renderer.setAnimationLoop(this.animate);
    this.emitState();
  }

  private async waitForTransitionAssets() {
    await this.gaiaTileInitialization;
  }

  private async precompileAtlasTransitionMaterials() {
    const compileObject = async (object: Object3D) => {
      const visible = object.visible;
      const frustumCulled = object.frustumCulled;
      object.visible = true;
      object.frustumCulled = false;
      try {
        await this.renderer.compileAsync(object, this.camera, this.scene);
      } finally {
        object.visible = visible;
        object.frustumCulled = frustumCulled;
      }
    };

    const sunLightVisible = this.sunLight.visible;
    const canvasVisibility = this.renderer.domElement.style.visibility;
    this.renderer.domElement.style.visibility = "hidden";
    const stellarLightVisibility = new Map(
      [...this.stellarSystemLights].map(([id, light]) => [id, light.visible] as const),
    );
    const stellarPhotosphereMaterials = new Map(
      [...this.stellarRuntimes.values()].flatMap((runtime) =>
        runtime.photosphere
          ? ([[runtime.definition.id, runtime.photosphere.material]] as const)
          : [],
      ),
    );

    try {
      // These are the object families that first become renderable at the L2/L3
      // boundary. Compile them while the loading state is still on screen so a
      // level switch cannot synchronously build a WebGL/WebGPU pipeline.
      for (const layers of this.stellarSpriteLayers) {
        await compileObject(layers.core);
        await compileObject(layers.halo);
      }
      await compileObject(this.pulsarCatalogueLayer.mesh);
      for (const layer of [this.streamedGaia, this.overviewGaia]) {
        const streamedGaiaCount = layer.count;
        layer.count = 1;
        try {
          await compileObject(layer);
        } finally {
          layer.count = streamedGaiaCount;
        }
      }
      await compileObject(this.solarSystemAnchor);
      await compileObject(this.solarSystemAnchorHalo);
      await compileObject(this.deepSpaceSphere);
      await compileObject(this.l8WorldSphere);
      const farCount = this.galaxyFarLayer.root.count;
      this.galaxyFarLayer.root.count = Math.max(1, farCount);
      try {
        await compileObject(this.galaxyFarLayer.root);
      } finally {
        this.galaxyFarLayer.root.count = farCount;
      }

      const representativeStar = [...this.stellarRuntimes.values()].find(
        (runtime) => runtime.visual && runtime.photosphere,
      );
      if (representativeStar?.visual && representativeStar.photosphere) {
        representativeStar.photosphere.material =
          representativeStar.visual.photosphereMaterials.fade;
        await compileObject(representativeStar.photosphere);
        representativeStar.photosphere.material =
          representativeStar.visual.photosphereMaterials.opaque;
        await compileObject(representativeStar.photosphere);
      }

      for (const system of KNOWN_STELLAR_SYSTEMS) {
        for (const component of getCurrentSystemComponentModels(system.id)) {
          const runtime = this.stellarRuntimes.get(component.id);
          if (!runtime?.visual || !runtime.photosphere) continue;
          runtime.photosphere.material = runtime.visual.photosphereMaterials.fade;
          await compileObject(runtime.photosphere);
          runtime.photosphere.material = runtime.visual.photosphereMaterials.opaque;
          await compileObject(runtime.photosphere);
        }
      }

      const representativePlanet = this.exoplanetRuntimes.values().next().value as
        ExoplanetRuntime | undefined;
      if (representativePlanet) {
        representativePlanet.mesh.material = representativePlanet.fadeMaterial;
        await compileObject(representativePlanet.mesh);
        representativePlanet.mesh.material = representativePlanet.opaqueMaterial;
        await compileObject(representativePlanet.mesh);
      }
    } catch (error) {
      console.warn("Atlas transition shader precompile failed; using lazy compilation.", error);
    } finally {
      this.renderer.domElement.style.visibility = canvasVisibility;
      this.sunLight.visible = sunLightVisible;
      for (const [id, visible] of stellarLightVisibility) {
        const light = this.stellarSystemLights.get(id);
        if (light) light.visible = visible;
      }
      for (const runtime of this.exoplanetRuntimes.values()) {
        runtime.mesh.material = runtime.opaqueMaterial;
      }
      for (const runtime of this.stellarRuntimes.values()) {
        const material = stellarPhotosphereMaterials.get(runtime.definition.id);
        if (material && runtime.photosphere) runtime.photosphere.material = material;
      }
    }
  }

  getSnapshot(): FlightSnapshot {
    const absolute = this.getAbsoluteCameraPosition();
    const quaternion = this.camera.quaternion;
    const event = this.scenarioReplay?.kind === "event" ? this.scenarioReplay : undefined;
    const materialized = this.stellarRuntimes.get(this.selectedId)?.definition;
    const materializedSourceId = materialized?.id.startsWith("gaia-catalog-")
      ? materialized.sourceId
      : undefined;

    return {
      position: [absolute.x, absolute.y, absolute.z],
      quaternion: [quaternion.x, quaternion.y, quaternion.z, quaternion.w],
      speed: this.controller.speed,
      ...event?.returnView,
      selectedId: event?.arrival?.selectedId ?? this.selectedId,
      fieldOfView: this.fieldOfView,
      scaleMode: this.scaleMode,
      simulationTime: new Date(
        this.scenarioReplay?.kind === "formation" ? this.getSolarModelTimeMs() : this.simulationTimeMs,
      ).toISOString(),
      timePaused: this.timePaused,
      timeRate: this.timeRate,
      scenarioId: this.scenarioReplay?.kind === "crab" ? CRAB_NEBULA.id : event?.id,
      eventView: event?.eventView,
      variant: event?.variant,
      eventObserver: event?.eventObserver,
      eventPose: event && !event.cameraAssistEnabled ? [
        ...this.camera.position.toArray(), ...quaternion.toArray(), ...this.eventFocus.toArray(),
      ] : undefined,
      hostChain: { ...(event?.arrival?.host ?? this.hostChain) },
      observableUniverse: {
        revealProgress: this.observableUniverseReveal,
        radialMode: this.observableUniverseRadialMode,
        temperatureField: this.observableUniverseTemperatureField,
        pointScale: this.observableUniversePointScale,
      },
      materializedSourceId,
      materializedDr4SourceId:
        materializedSourceId && materialized?.catalogLabel === "Gaia DR4"
          ? /^Gaia DR4 (\d{10,19})$/.exec(materialized.designation)?.[1]
          : undefined,
      cataloguedSystemId: (() => {
        const system = this.getRuntimeSystemForObject(this.selectedId);
        return system && this.cataloguedStellarSystems.has(system.id) ? system.id : undefined;
      })(),
      materializedStarData:
        materializedSourceId && materialized
          ? [
              materialized.raDegrees,
              materialized.decDegrees,
              materialized.parallaxMas ?? 0,
              materialized.parallaxErrorMas ?? 0,
              getStellarDisplayMagnitude(materialized),
              materialized.bpRp ?? 0,
              materialized.temperatureKelvin ?? 0,
            ]
          : undefined,
    };
  }

  setSimulationTime(value: string) {
    if (this.smallBodyEncounter) return;
    const timestamp = Date.parse(value);
    if (!Number.isFinite(timestamp)) return;
    if (this.scenarioReplay) {
      this.seekReplay(timestamp);
      return;
    }
    this.simulationTimeMs = clampModelTime(timestamp);
    this.refreshScientificPositions();
    this.rebuildOrbits();
    this.emitState();
  }

  seekReplay(timeMs: number) {
    const replay = this.scenarioReplay;
    if (!replay || !Number.isFinite(timeMs)) return;
    this.simulationTimeMs = seekScenarioPlayback(
      replay,
      timeMs,
      replay.startTimeMs,
      replay.endTimeMs,
    );
    this.timePaused = true;
    if (this.controller.mode === "fly-to" && !replay.arrival) this.controller.enterFlightMode();
    const orbiting = this.controller.mode === "orbit";
    if (replay.kind === "event") {
      this.updateEventFrame();
    } else if (replay.kind === "mission") {
      if (!orbiting) {
        replay.cameraAssistEnabled = true;
        replay.cameraAssistInteractionRevision = this.controller.getUserInteractionRevision();
        this.followTargetId = replay.overviewCamera ? null : replay.id;
      }
      this.refreshScientificPositions();
      const event = activeReplayEvent(replay.events, replay.id, this.simulationTimeMs);
      this.updateMissionReplayCamera(event ?? null, 0, true);
      this.rebuildOrbits();
    } else if (replay.kind === "crab") {
      this.updateCrabReplayCamera(1, true);
    } else if (replay.kind === "formation") {
      if (!orbiting) {
        replay.cameraAssistEnabled = true;
        replay.cameraAssistInteractionRevision = this.controller.getUserInteractionRevision();
      }
      this.updateFormationActor();
      this.updateFormationReplayCamera(0, true);
    } else {
      this.refreshScientificPositions();
      if (replay.kind === "comet") this.updateCometReplayCamera(0, true);
      if (replay.kind === "impact") this.updateImpactReplayCamera();
      this.rebuildOrbits();
    }
    this.syncScaleIndicatorsVisibility();
    this.emitState();
  }

  toggleTime() {
    if (this.smallBodyEncounter) {
      this.timePaused = true;
      this.emitState();
      return;
    }
    if (this.scenarioReplay?.phase === "complete") {
      if (this.scenarioReplay.kind === "event") {
        this.seekReplay(this.scenarioReplay.startTimeMs);
        this.timePaused = false;
        this.setEventView(this.scenarioReplay.eventView ?? 0);
      } else this.replaySelectedScenario();
      return;
    }
    this.timePaused = !this.timePaused;
    this.syncScaleIndicatorsVisibility();
    this.emitState();
  }

  playTime() {
    if (this.timePaused) this.toggleTime();
  }

  setTimeRate(daysPerSecond: number) {
    if (!Number.isFinite(daysPerSecond) || daysPerSecond <= 0) return;
    if (this.scenarioReplay) this.scenarioReplay.manualRate = true;
    this.timeRate = daysPerSecond;
    this.emitState();
  }

  exitReplay() {
    const view = this.scenarioReplay?.returnView;
    this.cancelScenarioReplay(true);
    if (!view && this.selectedId === CRAB_NEBULA.id) this.flyToSelected();
    this.refreshScientificPositions();
    this.rebuildOrbits();
    this.emitState();
  }

  resetTimeToNow() {
    if (this.smallBodyEncounter) return;
    this.cancelScenarioReplay();
    this.simulationTimeMs = clampModelTime(Date.now());
    this.beamContactTimeMs = this.simulationTimeMs;
    this.pulsarPlaybackSeconds = 0;
    this.neutronExposureSeconds = 0;
    this.timePaused = true;
    this.refreshScientificPositions();
    this.rebuildOrbits();
    this.emitState();
  }

  selectObject(id: string, adjustSpeed = true, recordHistory = adjustSpeed) {
    const before = recordHistory ? this.getNavigationCheckpoint() : undefined;
    this.constellationHighlight?.clear();
    id = resolveGalaxyIdentity(id);
    const neutronSystemId = NEUTRON_STAR_SYSTEM_ID_BY_OBJECT_ID.get(id);
    if (neutronSystemId && !this.cataloguedStellarSystems.has(neutronSystemId)) {
      const system = materializeCataloguedStellarSystem(neutronSystemId);
      if (system) this.addCataloguedStellarSystem(system);
    }
    this.cataloguedSystemApproach.requestForObject(id);
    if (this.smallBodyEncounter && this.smallBodyEncounter.object.id !== id) {
      this.exitSmallBodyEncounter();
    }
    const target = this.getTargetPosition(id);
    if (!target) return;
    if (this.scenarioReplay?.kind === "event") this.cancelScenarioReplay();
    const previousSelectedId = this.selectedId;
    if (before && id !== previousSelectedId) {
      this.navigationHistory.record({ before, action: { targetId: id } });
    }

    const solarTarget = this.objectRuntimes.get(id);
    if (solarTarget?.definition.type === "spacecraft" && !this.humanMadeObjectsVisible) {
      this.setHumanMadeObjectsVisible(true);
    }
    if (solarTarget?.definition.type === "comet" && !this.cometsVisible) this.setCometsVisible(true);

    if (id !== this.selectedId) {
      this.cancelScenarioReplay();
      this.orbitTargetId = this.pendingOrbitId = this.followTargetId = null;
      if (this.controller.mode !== "flight") this.controller.enterFlightMode();
    }

    this.selectedId = id;
    if (
      !this.orbitTrailsVisible &&
      (isMinorSatellite(id) || isMinorSatellite(previousSelectedId))
    ) {
      this.rebuildOrbits();
    }
    this.updateSelectionRing();

    if (adjustSpeed) {
      const distance = this.getAbsoluteCameraPosition().distanceTo(target);
      this.controller.setSpeed(suggestedSpeedForDistance(distance));
    }

    this.emitState();
  }

  addStellarObject(definition: StellarObject, refresh = true) {
    if (this.stellarRuntimes.has(definition.id)) return;
    // A newly promoted source still needs one visibility pass in a dormant frame.
    this.stellarRuntimeDormant = false;
    this.promotedGaiaSourceIds.add(definition.sourceId);
    const position = getStellarPosition(definition);
    const color = getStellarColor(definition);
    const pickProxy = new Mesh(
      new SphereGeometry(1, 10, 8),
      new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    const pointOnlyAtCatalogueScale = CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID.has(definition.id);
    const visual = pointOnlyAtCatalogueScale
      ? undefined
      : this.createStellarRuntimeVisual(definition);
    const label = this.createLabel(definition.name);
    const marker = new Sprite(
      new SpriteMaterial({
        color,
        map: this.getSharedStellarMarkerTexture(),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    pickProxy.userData.objectId = definition.id;
    if (visual) this.worldRoot.add(visual.distantGlow, visual.corona, visual.photosphere);
    this.worldRoot.add(marker, pickProxy, label);
    this.registerPickProxy(pickProxy, label);
    this.stellarRuntimes.set(definition.id, {
      definition,
      position,
      brightnessBin: getStellarBrightnessBin(getStellarDisplayMagnitude(definition)),
      photosphere: visual?.photosphere,
      corona: visual?.corona,
      pickProxy,
      label,
      marker,
      lod: getStellarLod(0),
      visual,
    });
    if (refresh) {
      this.updateKnownStellarSystems();
      this.updateStellarObjects();
      this.updateGalacticLandmarks();
      this.updateGalaxyObjects();
      if (this.residentGaiaRecords.length > 0) this.updateStreamedGaia(this.residentGaiaRecords);
      this.options.onStellarObjectPromoted?.(definition);
      this.emitState();
    }
  }

  addCataloguedStellarSystem(materialized: MaterializedCataloguedStellarSystem, refresh = true) {
    const { descriptor, topology, stars, planets } = materialized;
    if (descriptor.capabilities?.spatialNavigation === false) return false;
    if (this.cataloguedStellarSystems.has(descriptor.id)) return true;
    if (getConflictingStellarSystemId(materialized, this.cataloguedStellarSystems.values()))
      return false;
    this.cataloguedStellarSystems.set(descriptor.id, materialized);
    for (const star of stars) this.addStellarObject(star, false);
    if (stars.some((star) => star.neutronStar?.catalogue)) {
      const previous = this.compactRemnantCatalogueLayer;
      previous?.mesh.removeFromParent();
      previous?.mesh.geometry.dispose();
      previous?.mesh.material.dispose();
      const remnants = [...this.stellarRuntimes.values()].flatMap((runtime) =>
        runtime.definition.neutronStar?.catalogue ? [runtime.definition] : [],
      );
      this.compactRemnantCatalogueLayer = new PulsarCatalogueLayer(remnants);
      this.compactRemnantCatalogueLayer.mesh.name = "Compact binary remnant markers";
      this.worldRoot.add(this.compactRemnantCatalogueLayer.mesh);
    }
    for (const binding of materialized.sourceBindings ?? []) {
      if (binding.objectId.startsWith("gaia-catalog-"))
        this.promotedGaiaSourceIds.add(binding.objectId.slice(13));
      const source =
        CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID.get(binding.objectId) ??
        STELLAR_OBJECTS_BY_ID.get(binding.objectId);
      if (source) this.addStellarObject(source, false);
    }

    if (stars.length > 1 && !this.stellarSystemLabels.has(descriptor.id)) {
      const label = this.createLabel(descriptor.name);
      label.visible = false;
      this.stellarSystemLabels.set(descriptor.id, label);
      this.worldRoot.add(label);
    }
    for (const star of stars) {
      const runtime = this.stellarRuntimes.get(star.id);
      if (!runtime) continue;
      if (this.stellarSystemLights.has(star.id)) continue;
      const light = new PointLight(getStellarColor(star), 0, 0, 0);
      light.visible = true;
      this.stellarSystemLights.set(star.id, light);
      this.worldRoot.add(light);
    }
    // Loading a planet catalogue can extend an already rendered stellar topology.
    // Reuse its guides and trails, including those of referenced child systems.
    const existingGuides = new Set(
      this.stellarOrbitRuntimes
        .filter((runtime) => runtime.systemId === descriptor.id)
        .map((runtime) => runtime.orbit.userData.objectId),
    );
    for (const orbitRelation of topology.orbits) {
      const node = topology.nodes.find(({ id }) => id === orbitRelation.orbiterId);
      if (
        !node ||
        node.kind === "system-reference" ||
        (node.kind === "body" && (node.objectId === null || node.bodyKind === "planet")) ||
        orbitRelation.geometry.kind === "unknown" ||
        orbitRelation.geometry.kind === "n-body"
      ) {
        continue;
      }
      const componentId = node.kind === "body" ? node.objectId : undefined;
      const targetId =
        node.kind === "barycentre" ? stellarTopologyTargetId(descriptor.id, node.id) : componentId;
      if (existingGuides.has(targetId)) continue;
      const componentStar = componentId
        ? this.stellarRuntimes.get(componentId)?.definition
        : undefined;
      const orbitColor = componentStar
        ? getStellarColor(componentStar)
        : new Color(
            (componentId
              ? this.galacticLandmarkRuntimes.get(componentId)?.definition.color
              : undefined) ?? "#9ebbd5",
          );
      const path = materialized.orbitPaths?.get(orbitRelation.id);
      const orbit = path
        ? new LineSegments(
            new BufferGeometry().setFromPoints(
              path.flatMap((p, i) =>
                i + 1 < path.length
                  ? [p, path[i + 1]].map((point) =>
                      new Vector3(point.xAu, point.yAu, point.zAu).multiplyScalar(AU_DISPLAY_UNITS),
                    )
                  : [],
              ),
            ),
            applyLocalObjectPrecision(
              new LineBasicNodeMaterial({
                color: orbitColor,
                transparent: true,
                opacity: 0.58,
              }),
            ),
          )
        : this.createCataloguedOrbitLine(orbitRelation, orbitColor);
      orbit.userData.objectId = targetId;
      this.stellarComponentOrbitsRoot.add(orbit);
      this.registerStellarOrbit({
        systemId: descriptor.id,
        centreNodeId: orbitRelation.centreId,
        projectedOrbiterNodeId:
          orbitRelation.geometry.kind === "projected-separation"
            ? orbitRelation.orbiterId
            : undefined,
        orbitId: orbitRelation.id,
        orbit,
      });
    }
    for (const planet of planets) {
      this.createExoplanetRuntime(
        planet,
        getCataloguedExoplanetOrbitGeometry(materialized, planet.id),
      );
    }
    this.updateKnownStellarSystems();
    this.updateStellarObjects();
    this.options.onCataloguedSystemMaterialized?.(materialized);
    if (refresh) {
      if (this.residentGaiaRecords.length > 0) this.updateStreamedGaia(this.residentGaiaRecords);
      if (stars[0]) this.options.onStellarObjectPromoted?.(stars[0]);
      this.emitState();
    }
    return true;
  }

  private createStellarRuntimeVisual(definition: StellarObject): AtlasStellarVisual {
    const radiusSolar = getEstimatedStellarRadiusSolar(definition);
    const displayRadius = getEstimatedStellarRadiusDisplayUnits(definition);
    const model = getStellarVisualModel(Boolean(definition.neutronStar), definition.bodyKind);
    if (model === "neutron-star-illustrative")
      return createLensedNeutronStarVisual(
        displayRadius,
        definition.neutronStar!,
        this.skySphere.material.map!,
        (this.pulsarBeamMap ??= createPulsarBeamTexture()),
      );
    const figure = resolveStellarFigure(definition.id, radiusSolar, displayRadius);
    const visual: AtlasStellarVisual =
      model === "brown-dwarf-banded-scarlet"
        ? createBrownDwarfVisual(
            displayRadius,
            this.getBrownDwarfSurfaceTexture(),
            definition.temperatureKelvin,
          )
        : createResolvedStarVisual({
          surface: definition.id === MEOWSA_STAR_ID
            ? this.getMeowsaSurfaceTexture()
            : getStellarSurfaceDetail(this.scaleMode),
          tint:
            definition.id === MEOWSA_STAR_ID
              ? getMeowsaStarColor()
              : this.provenanceMode
                ? PROVENANCE_COLORS.Derived
                : getStellarSurfaceColor(definition, this.scaleMode === "overview"),
          radius: displayRadius,
          surfaceRadiusFactor: definition.rocheFigure
            ? rocheSurface(definition.rocheFigure.massRatio)
            : undefined,
          axisRatios: figure.axisRatios,
          gravityDarkening: getStellarGravityDarkening(definition.id),
          irradiated: Boolean(definition.irradiation),
          seed: definition.sourceId,
          temperatureKelvin: getStellarDisplayTemperature(definition),
          appearance: { emissionScale: getStellarSurfaceEmissionScale(definition) },
          segments: 48,
          effects: this.starEffects,
        });
    const profile = getStellarFigureProfile(definition.id);
    if (profile?.orientation) {
      visual.photosphere.quaternion.setFromUnitVectors(
        SPHERE_NORTH, getVisibleStellarPole(definition.raDegrees, definition.decDegrees, profile.orientation),
      );
      visual.updateFigureMotion = bindStellarFigureMotion(
        visual.photosphere,
        this.createAxis(definition.id, 0),
        profile.rotationPeriodHours,
      );
    }
    visual.setOpacity(0);
    visual.photosphere.visible = false;
    visual.corona.visible = false;
    visual.distantGlow.visible = false;
    if (definition.id === MEOWSA_STAR_ID) addCatEars(visual.photosphere, "star");
    return visual;
  }

  private ensureStellarRuntimeVisual(runtime: StellarRuntime) {
    if (runtime.visual) return runtime.visual;
    const visual = this.createStellarRuntimeVisual(runtime.definition);
    runtime.visual = visual;
    runtime.photosphere = visual.photosphere;
    runtime.corona = visual.corona;
    this.worldRoot.add(visual.distantGlow, visual.corona, visual.photosphere);
    return visual;
  }

  flyToQuasarNucleus() {
    if (this.selectedId !== QUASAR_HOST.id) return;
    this.leaveL11BonusForNavigation();
    const view = quasarAtlasView(true);
    this.followTargetId = this.orbitTargetId = this.pendingOrbitId = null;
    const target = this.absoluteToLocal(getGalaxyPosition(QUASAR_HOST).toArray());
    const offset = this.absoluteToLocal(view.position).sub(target);
    this.controller.flyTo(target, offset.length(), "flight", offset.normalize());
    this.controller.setSpeed(view.speed);
    this.emitState();
  }

  flyToSelected(view?: "beam") {
    const before = this.getNavigationCheckpoint();
    if (before && this.getTargetPosition(this.selectedId)) {
      this.navigationHistory.record({ before, action: { targetId: this.selectedId, fly: true, view } });
    }
    this.startFlyToSelected(view);
  }

  flyToObject(id: string, view?: "beam") {
    const before = this.getNavigationCheckpoint();
    id = resolveGalaxyIdentity(id);
    this.selectObject(id, true, false);
    if (this.selectedId !== id || !this.getTargetPosition(id)) return false;
    if (before) this.navigationHistory.record({ before, action: { targetId: id, fly: true, view } });
    this.startFlyToSelected(view);
    return true;
  }

  get canGoBack() {
    return this.navigationHistory.canUndo && !this.scenarioReplay && !this.smallBodyEncounter && !this.l11BonusActive;
  }

  stepNavigationHistory(direction: "undo" | "redo" | "back") {
    if (this.scenarioReplay || this.smallBodyEncounter || this.l11BonusActive) return false;
    const entry = this.navigationHistory[direction]();
    if (!entry) return false;
    this.restoreNavigationCheckpoint(entry.before);
    if (direction === "redo") {
      const { targetId, fly, view } = entry.action;
      this.selectObject(targetId, true, false);
      if (fly) this.startFlyToSelected(view);
    }
    return true;
  }

  private getNavigationCheckpoint(): NavigationCheckpoint | undefined {
    if (this.scenarioReplay || this.smallBodyEncounter || this.l11BonusActive) return undefined;
    return {
      snapshot: this.getSnapshot(),
      level: this.atlasLevel,
      localSystemId: this.localSystemId,
      followId: this.followTargetId,
      orbitId: this.orbitTargetId,
    };
  }

  private restoreNavigationCheckpoint(checkpoint: NavigationCheckpoint) {
    const { snapshot, level, localSystemId, followId, orbitId } = checkpoint;
    this.atlasLevel = level;
    this.localSystemId = localSystemId;
    this.localAtlasTransition = null;
    this.stellarFrameTransition = null;
    if (snapshot.scaleMode && this.scaleMode !== snapshot.scaleMode) this.setScaleMode(snapshot.scaleMode);
    this.restoreSnapshot(snapshot);
    this.syncSolarRuntimeLifecycle();
    const orbitTarget = orbitId ? this.getTargetPosition(orbitId) : undefined;
    if (orbitTarget) {
      this.controller.enterOrbitMode(this.absoluteToLocal(orbitTarget.toArray()));
      this.camera.quaternion.fromArray(snapshot.quaternion);
      this.orbitTargetId = orbitId;
    }
    this.followTargetId = followId;
    this.updateAtlasScaleFrame();
    this.emitState();
  }

  inspectSelectedSmallBody() {
    const record = SATELLITE_CATALOG_BY_ID.get(this.selectedId);
    const object = SOLAR_OBJECTS_BY_ID.get(this.selectedId);
    const navigationHostId = object ? getSolarNavigationHostId(object.id) : undefined;
    const parent = navigationHostId ? SOLAR_OBJECTS_BY_ID.get(navigationHostId) : undefined;
    if (!record || !object || !parent || !isSmallBodyInspectionSatellite(object.id)) return;
    if (this.smallBodyEncounter?.object.id === object.id) return;
    if (this.smallBodyEncounter) this.exitSmallBodyEncounter();

    const absoluteCamera = this.getAbsoluteCameraPosition().clone();
    const snapshot: SmallBodyEncounterSnapshot = {
      position: [absoluteCamera.x, absoluteCamera.y, absoluteCamera.z],
      quaternion: this.camera.quaternion.toArray() as [number, number, number, number],
      fieldOfView: this.fieldOfView,
      timePaused: this.timePaused,
      speed: this.controller.speed,
      atlasLevel: this.atlasLevel,
      localSystemId: this.localSystemId,
    };
    const profile = getSmallBodyAppearanceProfile(record);
    const visual = createSmallBodyEncounterVisual(profile);
    const baseRadius = Math.max(getDisplayRadius(object, this.scaleMode), 1e-9);
    const renderRadius = baseRadius * (visual.mesh.geometry.boundingSphere?.radius ?? 1);
    visual.mesh.rotation.set(
      ((profile.shapeSeed & 255) / 255) * Math.PI,
      (((profile.shapeSeed >>> 8) & 255) / 255) * Math.PI * 2,
      (((profile.shapeSeed >>> 16) & 255) / 255) * Math.PI,
    );
    visual.mesh.scale.setScalar(baseRadius);
    this.solarDetailsRoot.add(visual.mesh);
    this.smallBodyEncounter = {
      object,
      parent,
      visual,
      renderRadius,
      snapshot,
      pendingOrbit: true,
    };

    this.cancelScenarioReplay();
    this.timePaused = true;
    this.localStellarSystemId = "sun";
    this.localSystemId = parent.id;
    this.atlasLevel = "body";
    this.localAtlasTransition = null;
    this.syncSolarRuntimeLifecycle();
    this.updateSmallBodyEncounterVisual();

    const targetPosition = this.getObjectDisplayPosition(object);
    const parentPosition = this.getObjectDisplayPosition(parent);
    const view = getSmallBodyEncounterView({
      targetPosition,
      parentPosition,
      targetRadius: renderRadius,
      parentRadius: getDisplayRadius(parent, this.scaleMode),
    });
    this.fieldOfView = view.fieldOfViewDegrees;
    this.camera.fov = this.fieldOfView;
    this.camera.updateProjectionMatrix();
    this.followTargetId = null;
    this.orbitTargetId = null;
    this.pendingOrbitId = null;
    this.controller.flyToPose(
      this.absoluteToLocal(view.cameraPosition.toArray()),
      this.absoluteToLocal(view.lookTarget.toArray()),
    );
    this.controller.setSpeed(suggestedSpeedForDistance(renderRadius * 8));
    this.updateSelectionRing();
    this.emitState();
  }

  exitSmallBodyEncounter(options: SmallBodyEncounterExitOptions = {}) {
    const encounter = this.smallBodyEncounter;
    if (!encounter) return;
    this.smallBodyEncounter = null;
    this.solarDetailsRoot.remove(encounter.visual.mesh);
    encounter.visual.dispose();

    const { snapshot } = encounter;
    if (!options.preserveCamera) {
      this.originOffset.fromArray(snapshot.position);
      this.camera.position.set(0, 0, 0);
      this.camera.quaternion.fromArray(snapshot.quaternion);
    }
    this.fieldOfView = options.fieldOfView ?? snapshot.fieldOfView;
    this.camera.fov = this.fieldOfView;
    this.camera.updateProjectionMatrix();
    this.timePaused = snapshot.timePaused;
    this.atlasLevel = options.atlasLevel ?? snapshot.atlasLevel;
    this.localSystemId = options.localSystemId ?? snapshot.localSystemId;
    this.controller.enterFlightMode();
    this.controller.setSpeed(snapshot.speed);
    this.orbitTargetId = null;
    this.pendingOrbitId = null;
    this.followTargetId = null;
    this.syncSolarRuntimeLifecycle();
    this.syncSceneToOrigin();
    this.updateSatelliteCatalogPoints();
    this.updateSelectionRing();
    this.emitState();
  }

  clearConstellationHighlight() {
    this.constellationHighlight?.clear();
    this.updateConstellationVisualSettings();
    this.updateConstellationLayers();
    this.emitState();
  }

  focusConstellation(targetId: string) {
    if (this.smallBodyEncounter) this.exitSmallBodyEncounter();
    const constellation = CONSTELLATION_NAVIGATION_TARGETS_BY_ID.get(targetId);
    const earth = this.objectRuntimes.get("earth")?.definition;
    if (!constellation || !earth) return;

    this.cancelScenarioReplay();
    // A constellation is a direction on Earth's sky, not a place to fly to.
    // Return to the Solar System, approach Earth from the sky-facing side and
    // animate the camera toward the selected line figure.
    if (!isLocalSolarLevel(this.atlasLevel)) this.atlasLevel = "stellar";
    this.localAtlasTransition = null;
    this.localStellarSystemId = "sun";
    this.galacticLocalGroupTransition = createAtlasTransition("galactic", "local-group", 0);
    this.localGroupLocalVolumeTransition = createAtlasTransition("local-group", "local-volume", 0);
    this.localVolumeClusterTransition = createAtlasTransition("local-volume", "galaxy-cluster", 0);
    this.clusterSuperclusterTransition = createAtlasTransition(
      "galaxy-cluster",
      "supercluster-basin",
      0,
    );
    this.superclusterCosmicWebTransition = createAtlasTransition(
      "supercluster-basin",
      "nearby-cosmic-web",
      0,
    );
    this.cosmicWebSurveyTransition = createAtlasTransition(
      "nearby-cosmic-web",
      "cosmological-survey",
      0,
    );
    this.resetObservableUniverseState();
    this.originOffset.set(0, 0, 0);
    this.selectedId = "earth";
    this.constellationStarsVisible = true;
    this.constellationFiguresVisible = true;
    this.constellationHighlight?.setFigure(targetId);
    this.updateConstellationVisualSettings();
    this.orbitTargetId = null;
    this.pendingOrbitId = null;
    this.followTargetId = null;
    this.syncSceneToOrigin();

    const earthPosition = this.getObjectDisplayPosition(earth);
    const skyDirection = new Vector3().fromArray(constellation.direction).normalize();
    this.controller.flyToView(
      this.absoluteToLocal(earthPosition.toArray()),
      this.getArrivalDistance(earth),
      skyDirection,
    );
    this.updateSelectionRing();
    this.emitState();
  }

  private startFlyToSelected(view?: "beam") {
    this.leaveL11BonusForNavigation();
    const target = this.getTargetPosition(this.selectedId);
    if (!target) return;
    const selectedSystem = this.getRuntimeSystemForObject(this.selectedId);
    const compactHost = selectedSystem
      ? this.cataloguedStellarSystems
          .get(selectedSystem.id)
          ?.landmarks?.find((body) => body.blackHole || body.catalogueContext)
      : undefined;
    if (compactHost) this.setLandmarkHost(compactHost.id, false);
    if (
      !compactHost &&
      this.hostChain.galaxyId !== "milky-way" &&
      !isMeowsaSystemObject(this.selectedId) &&
      !BLACK_HOLES_BY_ID.has(this.selectedId) &&
      (this.objectRuntimes.has(this.selectedId) ||
        this.stellarRuntimes.has(this.selectedId) ||
        this.getRuntimeSystemForObject(this.selectedId))
    )
      this.hostChain = createAtlasHostChain(DEFAULT_ATLAS_HOST_CHAIN);
    if (
      (BLACK_HOLES_BY_ID.has(this.selectedId) ||
        this.galacticLandmarkRuntimes.get(this.selectedId)?.definition.catalogueContext) &&
      this.selectedId !== "sagittarius-a-star"
    )
      this.setLandmarkHost(this.selectedId, false);
    if (this.selectedId === "small-magellanic-cloud") {
      this.hostChain = createAtlasHostChain({
        ...this.hostChain,
        galaxyId: "small-magellanic-cloud",
      });
    } else if (this.selectedId === "milky-way" || this.selectedId === CRAB_NEBULA.id) {
      this.hostChain = createAtlasHostChain(DEFAULT_ATLAS_HOST_CHAIN);
    }
    this.cancelScenarioReplay();
    this.orbitTargetId = null;
    this.pendingOrbitId = this.selectedId;
    this.followTargetId = null;
    const centre = this.absoluteToLocal(target.toArray());
    const distance = this.getTargetArrivalDistance(this.selectedId);
    const study = irradiationStudyFor(this.selectedId);
    if (
      view === "beam" &&
      this.scaleMode === "overview" &&
      study?.response.kind === "pulsed-beam" &&
      this.selectedId === irradiationOverviewId(study)
    ) {
      // The illustrative poles sweep in the XZ display orbit. Frame the pair
      // from that plane so both poles can actually cross the observer.
      const source = this.stellarRuntimes.get(study.pulsarId);
      const eye = centre.clone();
      eye.z += distance;
      if (source) eye.y = source.position.y - this.originOffset.y;
      this.controller.flyToPose(eye, centre, "orbit");
    } else if (this.selectedId === PDS70_ID) {
      this.controller.flyTo(centre, distance, "orbit", new Vector3(0.39, 0.69, 0.88).normalize());
    } else if (isPlanetarySystemRoot(this.selectedId)) {
      // Keep the compact satellite orbits separated even after a grazing approach.
      this.controller.flyTo(centre, distance, "orbit", new Vector3(0.44, 1, 0.3).normalize());
    } else {
      const moon = SOLAR_OBJECTS_BY_ID.get(this.selectedId);
      const hostId = moon?.type === "moon" ? getSolarNavigationHostId(moon.id) : undefined;
      const host = hostId ? SOLAR_OBJECTS_BY_ID.get(hostId) : undefined;
      // On a planet-side approach, finish on the exposed side of the moon.
      const outward = host ? target.clone().sub(this.getObjectDisplayPosition(host)) : undefined;
      const arrivalDirection =
        outward && this.camera.position.clone().sub(centre).dot(outward) < 0
          ? outward.normalize()
          : undefined;
      this.controller.flyTo(centre, distance, "orbit", arrivalDirection);
    }
    this.emitState();
  }

  orbitSelected() {
    if (this.eventActor && this.scenarioReplay) {
      this.scenarioReplay.cameraAssistEnabled = false;
      if (this.controller.mode === "orbit") this.controller.enterFlightMode();
      else this.controller.enterOrbitMode(this.eventFocus);
      this.emitState();
      return;
    }
    if (this.smallBodyEncounter?.pendingOrbit) return;
    this.leaveL11BonusForNavigation();
    const orbiting = this.controller.mode === "orbit" && this.orbitTargetId === this.selectedId;
    const target = orbiting ? null : this.getTargetPosition(this.selectedId);
    if (!orbiting && !target) return;
    if (this.scenarioReplay) this.scenarioReplay.cameraAssistEnabled = false;

    this.orbitTargetId = this.pendingOrbitId = this.followTargetId = null;
    if (target) {
      this.controller.enterOrbitMode(this.absoluteToLocal(target.toArray()));
      this.orbitTargetId = this.selectedId;
    } else {
      this.controller.enterFlightMode();
    }
    this.emitState();
  }

  setNeutronStarSurfaceBand(band: FlightLabState["neutronStarSurfaceBand"]) {
    this.neutronStarSurfaceBand = band;
    this.emitState();
  }

  setScaleMode(mode: SolarScaleMode) {
    if (this.smallBodyEncounter) return;
    if (mode === this.scaleMode) return;

    this.scaleMode = mode;
    this.syncSolarTexturesForCurrentScale();
    this.updateSolarObjects();
    const replay = this.scenarioReplay;
    if (replay?.overviewCameraPose && this.timePaused && this.controller.mode === "flight") {
      const event = activeReplayEvent(replay.events, replay.id, this.simulationTimeMs);
      this.updateMissionReplayCamera(event ?? null, 0, true);
    }
    this.rebuildOrbits();
    this.updateSkyAppearance();
    this.updateStellarAppearance();
    this.updateProvenanceAppearance();
    this.updateCosmologicalSurveyLayer();
    this.emitState();
  }

  setFieldOfView(degrees: number) {
    if (this.smallBodyEncounter) return;
    if (!Number.isFinite(degrees)) return;
    this.fieldOfView = Math.min(110, Math.max(40, degrees));
    this.camera.fov = this.fieldOfView;
    this.camera.updateProjectionMatrix();
    this.emitState();
  }

  setScaleIndicatorsVisible(visible: boolean) {
    if (visible === this.scaleIndicatorsVisible) return;
    this.scaleIndicatorsVisible = visible;
    this.syncScaleIndicatorsVisibility();
    this.emitState();
  }

  setSelectionCursorVisible(visible: boolean) {
    this.atlasVisualSettings = saveAtlasVisualSettings({
      ...this.atlasVisualSettings,
      selectionCursorVisible: visible,
    });
    this.updateSelectionRing();
    this.emitState();
  }

  setLabelsVisible(visible: boolean) {
    this.atlasVisualSettings = saveAtlasVisualSettings({
      ...this.atlasVisualSettings,
      labelsVisible: visible,
    });
    this.emitState();
  }

  private syncScaleIndicatorsVisibility() {
    this.scaleIndicatorsRoot.visible = shouldShowScaleIndicators(
      this.scaleIndicatorsVisible,
      Boolean(this.scenarioReplay),
      this.timePaused,
    );
  }

  private readonly handleAtlasVisualStorageChange = (event: StorageEvent) => {
    if (event.key !== ATLAS_VISUAL_SETTINGS_STORAGE_KEY) return;
    this.applyAtlasVisualSettings(getSavedAtlasVisualSettings());
  };

  private applyAtlasVisualSettings(settings: AtlasVisualSettings) {
    this.atlasVisualSettings = normalizeAtlasVisualSettings(settings);
    this.updateSelectionRing();
    this.orbitTrailsVisible = this.atlasVisualSettings.orbit.trailEnabled;
    this.superclusterBoundaryVisible = this.atlasVisualSettings.superclusterBasin.boundaryVisible;
    this.superclusterVelocityVisible = this.atlasVisualSettings.superclusterBasin.velocityVisible;
    this.updateConstellationVisualSettings();
    this.updateSkyAppearance();
    this.updateStellarAppearance();
    this.rebuildOrbits();
    this.updateSuperclusterBasinLayer();
  }

  setOrbitsVisible(visible: boolean) {
    this.orbitsVisible = visible;
    this.orbitsRoot.visible = shouldShowSolarOrbitLayers(
      this.atlasLevel,
      this.localStellarSystemId,
      visible,
    );
    this.exoplanetOrbitsRoot.visible =
      visible &&
      isLocalSolarLevel(this.atlasLevel) &&
      this.hasRuntimeStellarSystem(this.localStellarSystemId);
    this.stellarComponentOrbitsRoot.visible = this.exoplanetOrbitsRoot.visible;
    this.updateOrbitVisibility();
    this.emitState();
  }

  setOrbitTrailsVisible(visible: boolean) {
    const keepRootVisibleForMoonFade = !visible && this.hasActiveMoonTrailFade();
    this.orbitTrailsVisible = visible;
    this.stellarOrbitTrailsRoot.visible = visible;
    this.stellarTrailUpdateElapsed = Number.POSITIVE_INFINITY;
    if (visible) this.rebuildOrbits();
    this.orbitTrailsRoot.visible = shouldShowSolarOrbitLayers(
      this.atlasLevel,
      this.localStellarSystemId,
      visible || keepRootVisibleForMoonFade,
    );
    this.spacecraftTrailsRoot.visible = visible && spacecraftTrailsAllowed(this.scenarioReplay?.kind);
    this.updateOrbitVisibility();
    this.emitState();
  }

  setAxesVisible(visible: boolean) {
    this.axesVisible = visible;
    for (const runtime of this.objectRuntimes.values()) {
      runtime.axis.visible =
        visible &&
        isLocalSolarLevel(this.atlasLevel) &&
        this.isCategorizedSolarObjectVisible(runtime.definition) &&
        hasSolarRotationAxis(runtime.definition.id);
    }
    this.emitState();
  }

  setAtmospheresVisible(visible: boolean) {
    this.atmospheresVisible = visible;
    for (const runtime of this.objectRuntimes.values()) {
      if (runtime.atmosphere) {
        runtime.atmosphere.mesh.visible =
          visible &&
          isLocalSolarLevel(this.atlasLevel) &&
          this.isCategorizedSolarObjectVisible(runtime.definition);
      }
      if (runtime.cloudLayer) {
        runtime.cloudLayer.root.visible =
          visible &&
          !this.provenanceMode &&
          isLocalSolarLevel(this.atlasLevel) &&
          this.isCategorizedSolarObjectVisible(runtime.definition);
      }
    }
    this.emitState();
  }

  setShadowsVisible(visible: boolean) {
    if (visible === this.shadowsVisible) return;
    this.shadowsVisible = visible;
    this.updateSolarObjects();
    this.updateExoplanetSurfaceLighting();
    this.emitState();
  }

  setDwarfPlanetsVisible(visible: boolean) {
    this.dwarfPlanetsVisible = visible;
    const solarVisible = isLocalSolarLevel(this.atlasLevel) && this.localStellarSystemId === "sun";
    for (const runtime of this.objectRuntimes.values()) {
      if (!this.isDwarfPlanetLayerObject(runtime.definition)) continue;
      const objectVisible = solarVisible && visible;
      runtime.mesh.visible = objectVisible;
      runtime.pickProxy.visible = objectVisible;
      runtime.label.visible = objectVisible;
      runtime.axis.visible =
        objectVisible && this.axesVisible && hasSolarRotationAxis(runtime.definition.id);
      if (runtime.atmosphere) {
        runtime.atmosphere.mesh.visible = objectVisible && this.atmospheresVisible;
      }
      if (runtime.rings) runtime.rings.visible = objectVisible;
    }
    this.updateOrbitVisibility();
    this.updateSelectionRing();
    if (!visible) this.options.onHoverChange?.(null);
    this.emitState();
  }

  setTransNeptunianObjectsVisible(visible: boolean) {
    this.transNeptunianObjectsVisible = visible;
    const solarVisible = isLocalSolarLevel(this.atlasLevel) && this.localStellarSystemId === "sun";
    for (const runtime of this.objectRuntimes.values()) {
      if (runtime.definition.type !== "trans-neptunian") continue;
      const objectVisible = solarVisible && visible;
      runtime.mesh.visible = objectVisible;
      runtime.pickProxy.visible = objectVisible;
      runtime.label.visible = objectVisible;
      runtime.axis.visible =
        objectVisible && this.axesVisible && hasSolarRotationAxis(runtime.definition.id);
      if (runtime.atmosphere) {
        runtime.atmosphere.mesh.visible = objectVisible && this.atmospheresVisible;
      }
      if (runtime.rings) runtime.rings.visible = objectVisible;
    }
    this.updateOrbitVisibility();
    this.updateSelectionRing();
    if (!visible) this.options.onHoverChange?.(null);
    this.emitState();
  }

  setSmallBodiesVisible(visible: boolean) {
    this.smallBodiesVisible = visible;
    this.asteroidBelt.visible =
      visible && this.reconstructionVisible && isLocalSolarLevel(this.atlasLevel);
    this.emitState();
  }

  setCometsVisible(visible: boolean) {
    this.cometsVisible = visible;
    this.updateSolarObjects();
    this.updateOrbitVisibility();
    this.updateSelectionRing();
    if (!visible) this.options.onHoverChange?.(null);
    this.emitState();
  }

  setHumanMadeObjectsVisible(visible: boolean) {
    this.humanMadeObjectsVisible = visible;
    this.updateHumanMadeObjectVisibility();
    this.updateSelectionRing();
    this.emitState();
  }

  setKuiperBeltVisible(visible: boolean) {
    this.kuiperBeltVisible = visible;
    this.updateOuterSolarLayers();
    this.emitState();
  }

  setHeliosphereVisible(visible: boolean) {
    this.heliosphereVisible = visible;
    this.updateOuterSolarLayers();
    this.emitState();
  }

  setOortCloudVisible(visible: boolean) {
    this.oortCloudVisible = visible;
    this.updateOuterSolarLayers();
    this.emitState();
  }

  setReconstructionVisible(visible: boolean) {
    this.reconstructionVisible = visible;
    this.asteroidBelt.visible =
      visible && this.smallBodiesVisible && isLocalSolarLevel(this.atlasLevel);
    this.updateOuterSolarLayers();
    this.updateStellarAppearance();
    this.emitState();
  }

  setProvenanceMode(visible: boolean) {
    this.provenanceMode = visible;
    this.updateSolarObjects();
    this.updateStellarAppearance();
    this.updateProvenanceAppearance();
    this.emitState();
  }

  setConstellationStarsVisible(visible: boolean) {
    this.constellationStarsVisible = visible;
    this.updateStellarObjects();
    this.emitState();
  }

  setConstellationFiguresVisible(visible: boolean) {
    this.constellationFiguresVisible = visible;
    this.updateConstellationLayers();
    this.emitState();
  }

  setBlackHoleCatalogueVisible(visible: boolean) {
    this.blackHoleCatalogueVisible = visible;
    this.hoveredObjectId = null;
    this.options.onHoverChange?.(null);
    this.updateGalacticLandmarks();
    this.emitState();
  }

  setSuperclusterBoundaryVisible(visible: boolean) {
    this.superclusterBoundaryVisible = visible;
    this.atlasVisualSettings = saveAtlasVisualSettings({
      ...this.atlasVisualSettings,
      superclusterBasin: {
        ...this.atlasVisualSettings.superclusterBasin,
        boundaryVisible: visible,
      },
    });
    this.updateSuperclusterBasinLayer();
    this.emitState();
  }

  setSuperclusterVelocityVisible(visible: boolean) {
    this.superclusterVelocityVisible = visible;
    this.atlasVisualSettings = saveAtlasVisualSettings({
      ...this.atlasVisualSettings,
      superclusterBasin: {
        ...this.atlasVisualSettings.superclusterBasin,
        velocityVisible: visible,
      },
    });
    this.updateSuperclusterBasinLayer();
    this.emitState();
  }

  setCosmologicalSurveyDesiColors(enabled: boolean) {
    if (this.cosmologicalSurveyDesiColors === enabled) return;
    this.cosmologicalSurveyDesiColors = enabled;
    this.updateCosmologicalSurveyLayer();
    this.emitState();
  }

  setCosmologicalSurveyRealBeams(visible: boolean) {
    if (this.cosmologicalSurveyRealBeams === visible) return;
    this.cosmologicalSurveyRealBeams = visible;
    this.updateCosmologicalSurveyLayer();
    this.emitState();
  }

  setObservableUniverseRadialMode(mode: ObservableUniverseRadialMode) {
    if (this.observableUniverseRadialMode === mode) return;
    this.observableUniverseRadialMode = mode;
    this.emitState();
  }

  setObservableUniverseTemperatureField(field: CmbTemperatureField) {
    if (this.observableUniverseTemperatureField === field) return;
    this.observableUniverseTemperatureField = field;
    this.updateObservableUniverseLayer();
    this.emitState();
  }

  setObservableUniversePointScale(scale: number) {
    const normalized = Math.min(Math.max(Number.isFinite(scale) ? scale : 1, 0.65), 2.5);
    if (Math.abs(this.observableUniversePointScale - normalized) < 0.00001) return;
    this.observableUniversePointScale = normalized;
    this.updateObservableUniverseLayer();
    this.emitState();
  }

  enterL11Bonus() {
    this.activateL11Bonus(false);
  }

  returnToL11FromBonus() {
    const snapshot = this.l11BonusSnapshot;
    if (!this.l11BonusActive || !snapshot) return;
    const state = getL11RestoreState(snapshot);
    const entryRadiusDisplayUnits = getL11BonusEntryRadiusMpc() * 1_000_000 * PARSEC_DISPLAY_UNITS;
    const returnPosition = getL11BonusReturnPosition(
      state.camera.position,
      entryRadiusDisplayUnits,
    );
    const returnPositionVector = new Vector3().fromArray(returnPosition);
    const inward = returnPositionVector.clone().multiplyScalar(-1).normalize();
    const returnUp = SPHERE_NORTH.clone().applyQuaternion(
      new Quaternion().fromArray(state.camera.quaternion),
    );
    returnUp.addScaledVector(inward, -returnUp.dot(inward));
    if (returnUp.lengthSq() < 1e-8) {
      returnUp.copy(Math.abs(inward.y) < 0.99 ? SPHERE_NORTH : new Vector3(1, 0, 0));
      returnUp.addScaledVector(inward, -returnUp.dot(inward));
    }
    returnUp.normalize();
    const returnQuaternion = new Quaternion()
      .setFromRotationMatrix(new Matrix4().lookAt(returnPositionVector, new Vector3(), returnUp))
      .toArray();

    this.l11BonusActive = false;
    this.l11BonusEntryArmed = false;
    this.l11BonusSnapshot = null;
    this.l11BonusDistanceToSphere = Number.POSITIVE_INFINITY;
    this.observableUniverseBonusLayer.deactivate();
    this.worldRoot.visible = true;
    this.atlasLevel = "observable-universe";
    this.fieldOfView = state.camera.verticalFovDegrees;
    this.camera.fov = state.camera.verticalFovDegrees;
    this.camera.updateProjectionMatrix();
    this.restoreSnapshot({
      position: returnPosition,
      quaternion: returnQuaternion,
      speed: state.speed,
      selectedId: state.selectedObjectId ?? undefined,
      hostChain: { ...state.hostChain },
      observableUniverse: {
        revealProgress: state.revealProgress,
        radialMode: state.radialMode,
        temperatureField: state.cmbField === "observed" ? "observed" : "inpainted",
        pointScale: state.pointScale,
      },
    });
    this.updateObservableUniverseFlightProgress();
    this.surveyUniverseTransition = getObservableUniverseTransition(
      this.getObservableUniverseDistanceMpc(),
    );
    this.updateSkyAppearance();
    this.updateStellarAppearance();
    this.updateObservableUniverseLayer();
    this.emitState();
  }

  private activateL11Bonus(requirePhysicalBoundary: boolean) {
    if (this.l11BonusActive || this.atlasLevel !== "observable-universe") return;
    const loadState = this.observableUniverseLayer.getLoadState();
    if (loadState.status !== "ready") return;
    const absoluteCamera = this.getAbsoluteCameraPosition().clone();
    const distanceFromObserverMpc = absoluteCamera.length() / PARSEC_DISPLAY_UNITS / 1_000_000;
    if (
      requirePhysicalBoundary &&
      !shouldEnterL11Bonus({
        atlasLevel: this.atlasLevel,
        distanceFromObserverMpc,
        l11RuntimeReady: true,
      })
    ) {
      return;
    }
    const universeSurfaceTexture = this.observableUniverseLayer.createSurfaceTexture(
      this.observableUniverseTemperatureField,
    );
    if (!universeSurfaceTexture) return;

    const visibleLayerIds = [
      ...(this.observableUniverseTemperatureField === "observed"
        ? (["cmb-temperature", "cmb-confidence-mask"] as const)
        : (["cmb-inpainted-temperature"] as const)),
    ];
    this.l11BonusSnapshot = captureL11BonusEntrySnapshot({
      observerEventId: L11_OBSERVER_EVENT.id,
      cosmologyId: PLANCK_2018_L11_COSMOLOGY.id,
      radialMode: this.observableUniverseRadialMode,
      radialRedshift: getObservableUniverseFlightTelemetry(distanceFromObserverMpc).redshift,
      revealProgress: this.observableUniverseReveal,
      cmbField:
        this.observableUniverseTemperatureField === "observed" ? "observed" : "inpainted-display",
      visibleLayerIds,
      pointScale: this.observableUniversePointScale,
      speed: this.controller.speed,
      camera: {
        position: [absoluteCamera.x, absoluteCamera.y, absoluteCamera.z],
        quaternion: this.camera.quaternion.toArray(),
        verticalFovDegrees: this.camera.fov,
      },
      selectedObjectId: this.selectedId || null,
      hostChain: { ...this.hostChain },
    });

    const outward = absoluteCamera.clone();
    if (outward.lengthSq() < 1e-8) {
      outward.set(0, 0, 1).applyQuaternion(this.camera.quaternion).multiplyScalar(-1);
    }
    outward.normalize();
    const entryAnchor = absoluteCamera;
    const entryAnchorLocal = entryAnchor.clone().sub(this.originOffset);

    this.l11BonusActive = true;
    this.l11BonusEntryArmed = false;
    this.worldRoot.visible = false;
    this.camera.position
      .copy(entryAnchorLocal)
      .addScaledVector(outward, L11_BONUS_ENTRY_CAMERA_DISTANCE);
    this.camera.lookAt(entryAnchorLocal);
    const screenUp = new Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();
    const sphereCentre = entryAnchor
      .clone()
      .addScaledVector(screenUp, L11_BONUS_UNIVERSE_SPHERE_LIFT);
    this.observableUniverseBonusLayer.activate(sphereCentre, universeSurfaceTexture);
    this.controller.enterFlightMode();
    this.controller.setSpeed(1.5);
    this.orbitTargetId = null;
    this.pendingOrbitId = null;
    this.followTargetId = null;
    this.updateSkyAppearance();
    this.updateObservableUniverseLayer();
    this.emitState();
  }

  private updateL11BonusBoundary() {
    const absoluteCamera = this.getAbsoluteCameraPosition().clone();
    if (this.l11BonusActive) {
      if (
        this.observableUniverseBonusLayer.constrainCameraPosition(
          this.camera.position,
          this.originOffset,
        )
      ) {
        this.controller.velocity.set(0, 0, 0);
      }
      this.l11BonusDistanceToSphere = this.observableUniverseBonusLayer.getDistanceToSphere(
        this.camera.position,
        this.originOffset,
      );
      if (shouldReturnFromL11Bonus(this.l11BonusDistanceToSphere)) {
        this.returnToL11FromBonus();
      }
      return;
    }

    const distanceFromObserverMpc = absoluteCamera.length() / PARSEC_DISPLAY_UNITS / 1_000_000;
    if (!this.l11BonusEntryArmed) {
      if (distanceFromObserverMpc < getL11BonusEntryRadiusMpc() * 0.96) {
        this.l11BonusEntryArmed = true;
      }
      return;
    }
    this.activateL11Bonus(true);
  }

  private leaveL11BonusForNavigation() {
    if (!this.l11BonusActive) return;
    const requestedId = this.selectedId;
    this.returnToL11FromBonus();
    this.selectObject(requestedId, false);
  }

  private deactivateL11Bonus() {
    this.l11BonusActive = false;
    this.l11BonusEntryArmed = true;
    this.l11BonusSnapshot = null;
    this.l11BonusDistanceToSphere = Number.POSITIVE_INFINITY;
    this.observableUniverseBonusLayer.deactivate();
    this.worldRoot.visible = true;
  }

  private resetObservableUniverseState() {
    this.deactivateL11Bonus();
    this.observableUniverseReveal = 0;
    this.surveyUniverseTransition = createAtlasTransition(
      "cosmological-survey",
      "observable-universe",
      0,
    );
    this.updateObservableUniverseLayer();
  }

  private getObservableUniverseDistanceMpc() {
    return this.getAbsoluteCameraPosition().length() / PARSEC_DISPLAY_UNITS / 1_000_000;
  }

  private updateObservableUniverseFlightProgress() {
    this.observableUniverseReveal = getObservableUniverseJourneyProgress(
      this.getObservableUniverseDistanceMpc(),
    );
  }

  setEventObserver(enabled: boolean) {
    const replay = this.scenarioReplay;
    if (replay?.kind !== "event" || !findEventReplay(replay.id)?.setting?.legend) return;
    replay.eventObserver = enabled;
    this.updateEventFrame();
    this.emitState();
  }

  setEventComparison(variant: number) {
    const replay = this.scenarioReplay;
    if (replay?.kind !== "event" || !findEventReplay(replay.id)?.comparison?.options[variant]) return;
    replay.variant = variant;
    this.updateEventFrame();
    this.emitState();
  }

  setEventView(view: number) {
    const replay = this.scenarioReplay;
    if (replay?.kind !== "event" || !findEventReplay(replay.id)?.views[view]) return;
    replay.eventView = view;
    replay.cameraAssistEnabled = true;
    replay.cameraAssistInteractionRevision = this.controller.getUserInteractionRevision();
    this.updateEventFrame();
    this.emitState();
  }

  private updateEventFrame() {
    const replay = this.scenarioReplay;
    if (!this.eventActor || replay?.kind !== "event") return;
    if (this.controller.getUserInteractionRevision() !== replay.cameraAssistInteractionRevision)
      replay.cameraAssistEnabled = false;
    if (!replay.cameraAssistEnabled && !replay.eventView)
      replay.eventView = this.eventActor.currentView() ?? 0;
    const fit = eventCameraFit(this.camera);
    const shot = this.eventActor.frame(this.simulationTimeMs / 1000, replay.eventView ?? 0, fit, replay.variant, replay.eventObserver);
    if (replay.cameraAssistEnabled) {
      applyEventCamera(this.camera, shot, fit, this.eventFocus);
      this.controller.enterOrbitMode(this.eventFocus);
    }
    this.eventActor.updateLens(this.camera);
  }

  skipReplayFlight() {
    if (this.scenarioReplay?.arrival && this.controller.mode === "fly-to")
      this.controller.finishFlyTo();
  }

  replaySelectedScenario(eventId?: EventReplayId, saved?: FlightSnapshot) {
    if (eventId && this.smallBodyEncounter) this.exitSmallBodyEncounter();
    this.leaveL11BonusForNavigation();
    const definition = getAtlasReplayDefinition(
      eventId ?? this.selectedId,
      Math.min(Date.now(), Date.parse(MODEL_END_ISO)),
    );
    if (!definition) return;

    const setting = findEventReplay(eventId)?.setting;
    if (setting && !this.getTargetPosition(setting.anchor)) return;
    const historical = definition.kind === "crab" || definition.kind === "formation" || definition.kind === "event";
    const returnClock = historical
      ? this.scenarioReplay?.returnClock ?? {
          timeMs: this.simulationTimeMs,
          paused: this.timePaused,
          rate: this.timeRate,
        }
      : undefined;
    const returnView = historical
      ? this.scenarioReplay?.returnView ?? {
          position: this.getAbsoluteCameraPosition().toArray() as [number, number, number],
          quaternion: this.camera.quaternion.toArray() as [number, number, number, number],
          speed: this.controller.speed,
        }
      : undefined;

    this.cancelScenarioReplay();
    const arrival: ScenarioReplayRuntime["arrival"] = setting ? {
      load: new AbortController(), selectedId: this.selectedId, host: { ...this.hostChain },
      level: this.atlasLevel, pose: saved?.eventPose, travelling: !saved,
    } : undefined;
    if (definition.kind !== "mission" && definition.kind !== "event")
      this.startFlyToSelected();
    this.controller.enterFlightMode();
    this.orbitTargetId = this.pendingOrbitId = this.followTargetId = null;
    if (setting && !saved) {
      this.selectObject(setting.anchor, false);
      this.startFlyToSelected();
    }
    this.simulationTimeMs = definition.startTimeMs;
    if (this.solarRuntimeDormant && (definition.kind === "comet" || definition.kind === "impact"))
      this.physicalPositions = this.calculatePhysicalPositions();
    this.timePaused = false;
    this.timeRate = definition.rateDaysPerSecond(definition.startTimeMs, 0);
    const replay: ScenarioReplayRuntime = {
      ...createScenarioPlayback(),
      ...definition,
      arrival,
      cameraAssistEnabled: true,
      cameraAssistEventId: null,
      cameraAssistInteractionRevision: this.controller.getUserInteractionRevision(),
      returnClock,
      returnView,
      formationLoad: definition.kind === "formation" ? new AbortController() : undefined,
      formationFollow: definition.kind === "formation" ? definition.id : undefined,
    };
    this.scenarioReplay = replay;

    if (replay.kind === "event") {
      if (setting && arrival) {
        void loadEventFiles(replay.id, arrival.load.signal).then(files => {
          arrival.files = files;
        }).catch(error => {
          if (this.scenarioReplay !== replay || this.disposed) return;
          console.warn("Could not load event data.", error);
          this.exitReplay();
        });
      } else this.enterEventScene(replay);
    } else if (replay.kind === "formation") {
      this.refreshScientificPositions();
      const venus = SOLAR_OBJECTS_BY_ID.get("venus")!;
      const centre = this.getObjectDisplayPosition(venus).sub(this.originOffset);
      const distance = this.formationCameraDistance(getDisplayRadius(venus, this.scaleMode) * 9.5);
      this.controller.flyTo(centre, distance, "flight", FORMATION_CAMERA_DIRECTION);
      this.controller.setSpeed(suggestedSpeedForDistance(distance));
      void this.prepareFormationReplay(replay);
    } else if (replay.kind === "crab") {
      const centre = this.getCrabEvolutionCentre();
      const view = getReplayStartView({
        actorPosition: centre,
        actorForward: centre.clone().normalize(),
        celestialNorth: SPHERE_NORTH,
        distance: CRAB_FIELD_PARSECS * PARSEC_DISPLAY_UNITS * CRAB_REPLAY_VIEW_DISTANCE_FIELDS,
      });
      replay.cameraDirection = view.position.clone().sub(centre).normalize();
      this.controller.flyToPose(
        view.position.sub(this.originOffset),
        centre.clone().sub(this.originOffset),
      );
    } else if (replay.kind === "comet") {
      this.refreshScientificPositions();
      const { perihelion } = cometReplayWindow(replay.id);
      const perihelionState = getCometState(replay.id, perihelion)!;
      const normal = rendererDirection(perihelionState.positionKm)
        .cross(rendererDirection(perihelionState.velocityKmPerSecond)).normalize()
        .addScaledVector(rendererDirection(perihelionState.positionKm), 0.4).normalize();
      replay.cameraDirection = normal;
      const sun = this.getObjectDisplayPosition(SOLAR_OBJECTS_BY_ID.get("sun")!);
      const comet = this.getObjectDisplayPosition(SOLAR_OBJECTS_BY_ID.get(replay.id)!);
      const centre = sun.clone().lerp(comet, 0.5);
      const distance = Math.max(sun.distanceTo(comet) * 2.2, AU_DISPLAY_UNITS);
      this.controller.flyTo(centre.clone().sub(this.originOffset), distance, "flight", normal);
      this.pendingOrbitId = replay.id;
      this.controller.setSpeed(suggestedSpeedForDistance(distance));
      this.rebuildOrbits();
    } else if (replay.kind === "impact") {
      this.refreshScientificPositions();
      const runtime = this.objectRuntimes.get("jupiter")!;
      const centre = this.getObjectDisplayPosition(runtime.definition);
      const distance = Math.max(runtime.mesh.scale.x * 6, 0.5);
      const direction = new Vector3(3.3, -8, 7.2).normalize();
      this.controller.flyTo(centre.clone().sub(this.originOffset), distance, "flight", direction);
      this.pendingOrbitId = replay.id;
      this.controller.setSpeed(suggestedSpeedForDistance(distance));
      this.followTargetId = "jupiter";
      this.rebuildOrbits();
    } else {
      this.refreshScientificPositions();
      if (replay.overviewCamera) {
        const direction = new Vector3(...replay.overviewCamera.direction).normalize();
        replay.overviewCameraPose = {
          direction,
          orientation: new Quaternion().setFromRotationMatrix(
            new Matrix4().lookAt(direction, new Vector3(), SPHERE_NORTH),
          ),
        };
      }
      const runtime = this.objectRuntimes.get(replay.id);
      const state = getSpacecraftState(replay.id, this.getSolarModelTimeMs());
      if (runtime && state) {
        const cameraDistance = Math.max(this.getArrivalDistance(runtime.definition), 0.32);
        const actorPosition = this.getObjectDisplayPosition(runtime.definition);
        const view = replay.overviewCameraPose
          ? {
              position: actorPosition
                .clone()
                .addScaledVector(replay.overviewCameraPose.direction, cameraDistance),
              lookAt: actorPosition,
            }
          : getReplayStartView({
              actorPosition,
              actorForward: rendererDirection(state.velocityKmPerSecond),
              celestialNorth: SPHERE_NORTH,
              distance: cameraDistance,
            });
        this.controller.flyToPose(
          view.position.sub(this.originOffset),
          view.lookAt.sub(this.originOffset),
        );
        this.controller.setSpeed(suggestedSpeedForDistance(cameraDistance));
      }
      this.followTargetId = replay.overviewCamera ? null : replay.id;
      this.rebuildOrbits();
    }
    this.syncScaleIndicatorsVisibility();
    this.emitState();
  }

  private prepareEventArrival(replay: ScenarioReplayRuntime) {
    const arrival = replay.arrival;
    if (!arrival) return true;
    if (arrival.travelling) {
      if (this.controller.mode === "fly-to") return true;
      if (this.controller.mode !== "orbit") {
        this.exitReplay();
        return false;
      }
      arrival.travelling = false;
    }
    if (!arrival.files) return true;
    try {
      this.enterEventScene(replay);
      return true;
    } catch (error) {
      console.warn("Invalid event data.", error);
      this.exitReplay();
      return false;
    }
  }

  private enterEventScene(replay: ScenarioReplayRuntime) {
    if (replay.kind !== "event") return;
    this.orbitTargetId = this.pendingOrbitId = null;
    this.eventActor = createEventReplayVisual(replay.id, {
      files: replay.arrival?.files,
      halo: this.getSharedStellarHaloTexture(),
      core: this.getSharedStellarMarkerTexture(),
      sky: this.skySphere.material instanceof MeshBasicMaterial && this.skySphere.material.map
        ? this.skySphere.material.map : this.getSharedStellarMarkerTexture(),
      load: (url) => this.loadSolarTexture(url),
    });
    this.scene.add(this.eventActor.root);
    this.controller.setSpeed(1);
    this.camera.near = .005;
    this.camera.far = 500;
    this.camera.updateProjectionMatrix();
    this.setEventView(replay.eventView ?? 0);
    const pose = replay.arrival?.pose;
    if (pose) {
      replay.cameraAssistEnabled = false;
      this.camera.position.fromArray(pose);
      this.eventFocus.fromArray(pose, 7);
      this.controller.enterOrbitMode(this.eventFocus);
      this.camera.quaternion.fromArray(pose, 3).normalize();
    }
  }

  setSpeed(speed: number) {
    this.controller.setSpeed(speed);
    this.emitState();
  }

  rollView(radians: number) {
    this.controller.rollView(radians);
    this.emitState();
  }

  cancelTravel() {
    if (this.controller.mode !== "fly-to") return;
    if (this.smallBodyEncounter) {
      this.exitSmallBodyEncounter();
      return;
    }
    if (this.scenarioReplay) this.cancelScenarioReplay();
    else this.controller.stop();
    this.orbitTargetId = this.pendingOrbitId = this.followTargetId = null;
    this.emitState();
  }

  async requestPointerLock() {
    await this.controller.requestPointerLock();
    this.emitState();
  }

  reset() {
    this.navigationHistory.clear();
    if (this.smallBodyEncounter) this.exitSmallBodyEncounter();
    this.cancelScenarioReplay();
    this.selectedId = DEFAULT_SELECTED_ID;
    // Home is an explicit local navigation command. Enter through the stellar
    // boundary so the next atlas update materialises L2 directly instead of
    // letting a stale L4/L5 state collapse Earth to its parent star.
    if (!isLocalSolarLevel(this.atlasLevel)) this.atlasLevel = "stellar";
    this.localAtlasTransition = null;
    this.localStellarSystemId = "sun";
    this.galacticLocalGroupTransition = createAtlasTransition("galactic", "local-group", 0);
    this.localGroupLocalVolumeTransition = createAtlasTransition("local-group", "local-volume", 0);
    this.localVolumeClusterTransition = createAtlasTransition("local-volume", "galaxy-cluster", 0);
    this.clusterSuperclusterTransition = createAtlasTransition(
      "galaxy-cluster",
      "supercluster-basin",
      0,
    );
    this.superclusterCosmicWebTransition = createAtlasTransition(
      "supercluster-basin",
      "nearby-cosmic-web",
      0,
    );
    this.cosmicWebSurveyTransition = createAtlasTransition(
      "nearby-cosmic-web",
      "cosmological-survey",
      0,
    );
    this.resetObservableUniverseState();
    this.originOffset.set(0, 0, 0);
    this.syncSceneToOrigin();
    this.followTargetId = null;
    this.controller.setSpeed(this.scaleMode === "true" ? 1 : 24);
    this.focusSelectedImmediately();
    this.emitState();
  }

  private cancelScenarioReplay(restoreView = false) {
    const replay = this.scenarioReplay;
    if (!replay) return;
    this.scenarioReplay = null;
    replay.formationLoad?.abort();
    if (replay.arrival) {
      replay.arrival.load.abort();
      this.selectedId = replay.arrival.selectedId;
      this.hostChain = replay.arrival.host;
      this.atlasLevel = replay.arrival.level;
      restoreView = true;
    }
    if (this.eventActor) {
      this.eventActor.dispose();
      this.eventActor = undefined;
      restoreView = true;
    }
    if (restoreView && replay.returnView) {
      this.controller.enterFlightMode();
      this.orbitTargetId = this.pendingOrbitId = this.followTargetId = null;
      const view = replay.returnView;
      this.originOffset.fromArray(view.position);
      this.camera.position.set(0, 0, 0);
      this.camera.quaternion.fromArray(view.quaternion);
      this.controller.setSpeed(view.speed);
      this.syncSceneToOrigin();
    }
    if (replay.kind === "formation") {
      this.formationActor?.dispose();
      this.formationActor = undefined;
      this.formationFollowDistance = undefined;
    }
    this.followTargetId = null;
    if (this.controller.mode === "fly-to") this.controller.stop();
    this.timePaused = true;
    if (replay.returnClock) {
      this.simulationTimeMs = replay.returnClock.timeMs;
      this.timePaused = replay.returnClock.paused;
      this.timeRate = replay.returnClock.rate;
    }
    this.syncScaleIndicatorsVisibility();
  }

  private async prepareFormationReplay(replay: ScenarioReplayRuntime) {
    try {
      const [{ AtlasMercuryImpactScene }, { loadMercurySizeTrial }] = await Promise.all([
        import("./atlasMercuryImpactScene"),
        import("../../features/solar/mercuryImpactPhysics"),
      ]);
      if (this.scenarioReplay !== replay || this.disposed) return;
      const run = await loadMercurySizeTrial(replay.formationLoad?.signal);
      if (this.scenarioReplay !== replay || this.disposed) return;
      this.formationActor = new AtlasMercuryImpactScene(run);
      this.solarDetailsRoot.add(this.formationActor.root);
      this.updateFormationActor();
    } catch (error) {
      if (this.scenarioReplay !== replay || this.disposed) return;
      console.warn("Could not load the planetary formation replay.", error);
      this.exitReplay();
    }
  }

  private updateFormationActor() {
    const actor = this.formationActor;
    const replay = this.scenarioReplay;
    if (!actor || replay?.kind !== "formation") return;
    const venus = this.getObjectDisplayPosition(SOLAR_OBJECTS_BY_ID.get("venus")!);
    const mercury = this.getObjectDisplayPosition(SOLAR_OBJECTS_BY_ID.get("mercury")!);
    const sun = this.getObjectDisplayPosition(SOLAR_OBJECTS_BY_ID.get("sun")!);
    actor.root.position.copy(venus).sub(this.originOffset);
    actor.update(
      this.simulationTimeMs,
      getDisplayRadius(SOLAR_OBJECTS_BY_ID.get("venus")!, this.scaleMode),
      mercury.sub(venus),
      sun.sub(venus),
      {
        follow: replay.formationFollow ?? replay.id,
        playing: !this.timePaused,
        shadows: this.shadowsVisible,
        mercuryRadius: getDisplayRadius(SOLAR_OBJECTS_BY_ID.get("mercury")!, this.scaleMode),
      },
    );
  }

  setFormationFollow(body: FormationBody) {
    const replay = this.scenarioReplay;
    if (replay?.kind !== "formation") return;
    replay.formationFollow = body;
    this.formationFollowDistance = undefined;
    if (this.controller.mode === "orbit") {
      this.controller.enterFlightMode();
      this.orbitTargetId = null;
    }
    replay.cameraAssistEnabled = true;
    replay.cameraAssistInteractionRevision = this.controller.getUserInteractionRevision();
    this.updateFormationActor();
    // Paused jumps still land on the newly chosen remnant.
    if (this.timePaused && isLocalSolarLevel(this.atlasLevel)) this.updateFormationReplayCamera(0, true);
    this.emitState();
  }

  private formationCameraDistance(extent: number) {
    const angularExtent = Math.tan(MathUtils.degToRad(this.camera.fov) * 0.5);
    return extent * 1.18 / (angularExtent * Math.min(1, this.camera.aspect));
  }

  private updateFormationReplayCamera(seconds: number, immediate = false) {
    const actor = this.formationActor;
    const target = this.getFormationTrackingTarget();
    if (!actor || !target) return;
    const progress = formationFilmProgress(this.simulationTimeMs);
    const { focus, extent } = getFormationFinaleFraming(
      actor.focus.clone().add(actor.root.position),
      actor.extent,
      this.getObjectDisplayPosition(SOLAR_OBJECTS_BY_ID.get("sun")!).sub(this.originOffset),
      actor.root.position,
      this.getObjectDisplayPosition(SOLAR_OBJECTS_BY_ID.get("mercury")!).sub(this.originOffset),
      progress,
    );
    const framingDistance = this.formationCameraDistance(extent);
    const radius = getSolarCameraClearanceDistance(target.definition, this.scaleMode);
    const orbitalHandoff = target.definition.id === "mercury"
      ? MathUtils.smoothstep(progress, 0.832, 0.994)
      : 0;
    const clearance = radius * MathUtils.lerp(1.16, 2.45, orbitalHandoff);
    const previousDistance = immediate
      ? framingDistance
      : this.formationFollowDistance ?? Math.max(framingDistance, this.camera.position.distanceTo(focus));
    const view = getFormationFollowView(
      focus, FORMATION_CAMERA_DIRECTION, framingDistance, previousDistance, clearance, seconds,
    );
    this.formationFollowDistance = view.distance;
    const orientation = new Quaternion().setFromRotationMatrix(
      new Matrix4().lookAt(view.position, focus, SPHERE_NORTH),
    );
    this.camera.position.copy(view.position);
    this.camera.quaternion.copy(orientation);
  }

  private getFormationTrackingTarget() {
    const replay = this.scenarioReplay;
    const actor = this.formationActor;
    if (!actor || replay?.kind !== "formation" || this.controller.mode !== "flight" ||
      !replay.cameraAssistEnabled ||
      replay.cameraAssistInteractionRevision !== this.controller.getUserInteractionRevision()) return;
    const id = replay.formationFollow ?? replay.id;
    const definition = SOLAR_OBJECTS_BY_ID.get(id)!;
    const position = this.getObjectDisplayPosition(SOLAR_OBJECTS_BY_ID.get("venus")!);
    if (id === "mercury") position.add(actor.mercury);
    return { definition, position };
  }

  private formationHidesSolarObject(id: string) {
    if (this.scenarioReplay?.kind !== "formation" || !isLocalSolarLevel(this.atlasLevel))
      return false;
    if (id === "mercury" || id === "venus") {
      const replacesPlanet = id === "mercury" || Boolean(this.formationActor?.replacesVenus);
      return replacesPlanet && this.simulationTimeMs < FORMATION_END_MS &&
        !this.formationActor?.getPlanet(id);
    }
    return !FORMATION_CONTEXT_BODIES.has(id);
  }

  private prepareFormationRender() {
    if (this.scenarioReplay?.kind !== "formation" || !isLocalSolarLevel(this.atlasLevel)) return;
    const restore: Array<() => void> = [];
    const hide = (object?: Object3D) => {
      if (!object?.visible) return;
      object.visible = false;
      restore.push(() => { object.visible = true; });
    };
    for (const runtime of this.objectRuntimes.values()) {
      const { id } = runtime.definition;
      if (this.formationHidesSolarObject(id)) {
        hide(runtime.mesh);
        hide(runtime.label);
        hide(runtime.axis);
        hide(runtime.atmosphere?.mesh);
      } else if ((id === "mercury" || id === "venus") && this.simulationTimeMs < FORMATION_END_MS) {
        const actor = this.formationActor;
        const planet = actor?.getPlanet(id);
        if (!actor) continue;
        if (!planet) {
          const atmosphere = runtime.atmosphere;
          if (atmosphere?.mesh.visible && actor.approachSurfaceOpacity > 0) {
            atmosphere.setOpacityScale(1 - actor.approachSurfaceOpacity);
            restore.push(() => atmosphere.setOpacityScale(1));
          }
          continue;
        }
        const centre = actor.root.position.clone();
        if (planet.offset) centre.add(planet.offset);
        const radius = MathUtils.lerp(planet.radius, runtime.mesh.scale.x, planet.orbitBlend);
        const scaleRatio = radius / runtime.mesh.scale.x;
        const pose = (object: Object3D, position: Vector3, scale: number) => {
          const previousPosition = object.position.clone();
          const previousScale = object.scale.clone();
          object.position.copy(position);
          object.scale.multiplyScalar(scale);
          restore.push(() => {
            object.position.copy(previousPosition);
            object.scale.copy(previousScale);
          });
        };
        pose(runtime.mesh, centre, scaleRatio);
        pose(runtime.axis, centre, scaleRatio);
        if (runtime.label.visible) {
          const height = Math.max(this.camera.position.distanceTo(centre) * LABEL_HEIGHT_TO_DISTANCE, 0.0002);
          const up = SPHERE_NORTH.clone().applyQuaternion(this.camera.quaternion);
          const labelPosition = centre.clone().addScaledVector(up, Math.max(radius * 1.35, height * 0.8));
          pose(runtime.label, labelPosition, height / runtime.label.scale.y);
        }
        if (runtime.atmosphere?.mesh.visible) {
          const { mesh, setOpacityScale } = runtime.atmosphere;
          pose(mesh, centre, scaleRatio);
          setOpacityScale(planet.blend);
          restore.push(() => setOpacityScale(1));
        }
      }
    }
    hide(this.asteroidBelt);
    hide(this.kuiperBelt);
    hide(this.satelliteCatalogPoints);
    hide(this.selectedCatalogSatelliteMarker);
    hide(this.cometDustVisual.root);
    hide(this.spacecraftTrailsRoot);
    for (const orbit of this.orbitsRoot.children) {
      if (!FORMATION_CONTEXT_BODIES.has(orbit.userData.objectId)) hide(orbit);
    }
    if (this.simulationTimeMs < FORMATION_END_MS) hide(this.orbitTrailsRoot);
    else {
      for (const trail of this.orbitTrailsRoot.children) {
        if (!FORMATION_CONTEXT_BODIES.has(trail.userData.objectId)) hide(trail);
      }
    }
    hide(this.constellationFiguresRoot);
    return () => { for (const reset of restore) reset(); };
  }

  dispose() {
    if (this.disposed) return;

    this.scenarioReplay?.arrival?.load.abort();
    this.eventActor?.dispose();
    this.formationActor?.dispose();
    this.scenarioReplay?.formationLoad?.abort();
    this.disposed = true;
    for (const runtime of this.exoplanetRuntimes.values()) {
      if (runtime.definition.fictional) continue;
      for (const material of [runtime.opaqueMaterial, runtime.fadeMaterial]) {
        material.map = null;
        material.emissiveMap = null;
      }
    }
    this.pdsDisk?.dispose();
    this.exoplanetSurfaceTextures.dispose();
    this.cataloguedSystemApproach.dispose();
    this.massTransferLayer.dispose();
    this.xrayBeam?.dispose();
    const detachedExoplanetMaterials = [...this.exoplanetRuntimes.values()].map((runtime) =>
      runtime.mesh.material === runtime.fadeMaterial
        ? runtime.opaqueMaterial
        : runtime.fadeMaterial,
    );
    this.container.style.removeProperty("--receiver-flash");
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.controller.dispose();
    this.gaiaTileStream.dispose();
    this.constellationHighlight?.dispose();
    this.nearbyCosmicWebLayer.dispose();
    this.cosmologicalSurveyLayer.dispose();
    this.observableUniverseLayer.dispose();
    this.observableUniverseBonusLayer.dispose();
    this.spacecraftDracoLoader?.dispose();
    this.renderer.domElement.removeEventListener("pointermove", this.handleCanvasPointerMove);
    this.renderer.domElement.removeEventListener("pointerleave", this.handleCanvasPointerLeave);
    window.removeEventListener("storage", this.handleAtlasVisualStorageChange);

    this.blackHoleVisual?.mesh.removeFromParent();
    for (const runtime of this.galacticLandmarkRuntimes.values()) runtime.nebulaVisual?.dispose();
    this.quasarCore?.root.removeFromParent();
    this.quasarCore?.dispose();
    this.quasarEngine?.root.removeFromParent();
    this.quasarEngine?.dispose();
    this.galaxyDetailCache.dispose();
    this.galaxyFarLayer.dispose();
    this.superclusterBasinLayer.dispose();
    for (const runtime of this.galaxyRuntimes.values()) {
      runtime.reconstruction = null;
      runtime.label.material.map?.dispose();
      runtime.label.material.dispose();
    }
    this.cometDustVisual.dispose();
    this.shoemakerImpactVisual.dispose();
    const disposeObject = (object: Object3D) => {
      if (object instanceof Mesh || object instanceof LineSegments || object instanceof Points) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => {
          if ("map" in material && material.map) material.map.dispose();
          material.dispose();
        });
      }
      if (object instanceof Sprite) {
        object.material.map?.dispose();
        object.material.dispose();
      }
    };
    this.scene.traverse(disposeObject);
    if (!this.galaxyPlates.parent) this.galaxyPlates.traverse(disposeObject);
    for (const { spacecraftModel } of this.objectRuntimes.values()) {
      if (spacecraftModel && !spacecraftModel.parent) spacecraftModel.traverse(disposeObject);
    }
    detachedExoplanetMaterials.forEach((material) => material.dispose());
    this.milkyWayVisual?.textures.forEach((texture) => texture.dispose());
    for (const runtime of this.stellarRuntimes.values()) {
      runtime.visual?.disposeDetachedPhotosphereMaterial();
    }
    for (const runtime of this.objectRuntimes.values()) {
      runtime.stellarVisual?.disposeDetachedPhotosphereMaterial();
    }

    this.blackHoleVisual?.dispose();
    this.pulsarBeamMap?.dispose();
    this.brownDwarfSurfaceTexture?.dispose();
    this.meowsaSurfaceTexture?.dispose();
    this.touchLens.setPoint(null);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private readonly animate = (time: number) => {
    if (this.disposed) return;
    const previousSimulationTimeMs = this.simulationTimeMs;
    this.neutronRendererSeconds = time / 1000;

    const elapsedSeconds = Math.max((time - this.previousFrameTime) / 1_000, 0);
    const sampledFrameSeconds = Math.min(elapsedSeconds, 0.25);
    this.previousFrameTime = time;
    this.smoothedFrameTime += (sampledFrameSeconds * 1_000 - this.smoothedFrameTime) * 0.08;
    if (this.pixelRatio.sample(elapsedSeconds * 1_000, document.hidden)) {
      this.renderer.setPixelRatio(this.pixelRatio.current);
    }

    this.controller.update(elapsedSeconds);
    if (this.pendingOrbitId && this.controller.mode === "orbit") {
      const id = this.pendingOrbitId;
      this.orbitTargetId = id;
      this.pendingOrbitId = null;
      this.options.onSceneTarget?.(id);
      const target = this.getTargetPosition(id);
      if (target) this.controller.updateOrbitTarget(this.absoluteToLocal(target.toArray()));
      this.controller.setSpeed(suggestedSpeedForDistance(this.getTargetArrivalDistance(id)));
    } else if (this.controller.mode === "flight") {
      this.orbitTargetId = this.pendingOrbitId = null;
    }
    if (this.smallBodyEncounter?.pendingOrbit && this.controller.mode !== "fly-to") {
      const target = this.getObjectDisplayPosition(this.smallBodyEncounter.object);
      this.controller.enterOrbitMode(this.absoluteToLocal(target.toArray()));
      this.orbitTargetId = this.smallBodyEncounter.object.id;
      this.smallBodyEncounter.pendingOrbit = false;
      this.options.onSceneTarget?.(this.orbitTargetId);
      this.emitState();
    }
    if (this.scenarioReplay) {
      const replay = this.scenarioReplay;
      if (replay.arrival && !this.eventActor && !this.prepareEventArrival(replay)) return;
      const assetReady = replay.kind === "event" ? Boolean(this.eventActor?.ready()) : replay.kind === "formation"
        ? Boolean(isLocalSolarLevel(this.atlasLevel) && this.localStellarSystemId === "sun" && this.formationActor && (
            this.formationActor.ready || this.simulationTimeMs >= FORMATION_APPROACH_MS
          ))
        : replay.kind !== "crab" ||
          this.galacticLandmarkRuntimes.get(CRAB_NEBULA.id)?.nebulaVisual?.root.userData.loadState ===
            "ready";
      prepareScenarioPlayback(
        replay,
        sampledFrameSeconds,
        this.controller.mode !== "fly-to" && assetReady,
        MISSION_REPLAY_CAMERA_SETTLE_SECONDS,
      );
      if (replay.phase === "playing" && (!replay.arrival || assetReady) && this.controller.mode !== "fly-to" &&
        (replay.kind !== "formation" || assetReady)) {
        const step = stepScenarioPlayback(replay, {
          actorId: replay.id,
          timeMs: this.simulationTimeMs,
          seconds: replay.kind === "formation" || replay.kind === "event" ? Math.min(elapsedSeconds, 0.05) : elapsedSeconds,
          paused: this.timePaused,
          rate: this.timeRate,
          baselineRate: (elapsed) => replay.rateDaysPerSecond(this.simulationTimeMs, elapsed, replay.variant),
          endTimeMs: replay.endTimeMs,
          events: replay.events,
        });
        this.simulationTimeMs = step.timeMs;
        this.timeRate = step.rate;
        if (!this.timePaused) {
          if (replay.kind === "mission") {
            if (!this.solarRuntimeDormant) this.refreshScientificPositions();
            this.updateMissionReplayCamera(step.event, sampledFrameSeconds);
          } else if (replay.kind === "crab") this.updateCrabReplayCamera(sampledFrameSeconds);
          else if (replay.kind !== "event" && replay.kind !== "formation" && !this.solarRuntimeDormant) {
            this.refreshScientificPositions();
            if (replay.kind === "comet") this.updateCometReplayCamera(sampledFrameSeconds);
          }
        }
        if (step.finished) {
          this.timePaused = true;
          this.syncScaleIndicatorsVisibility();
        }
        if (replay.kind === "mission" && !this.timePaused) {
          this.advanceOrbitGuides(sampledFrameSeconds);
        }
      }
    } else if (!this.timePaused && this.controller.mode !== "fly-to") {
      this.simulationTimeMs = clampModelTime(
        this.simulationTimeMs + elapsedSeconds * this.timeRate * DAY_MS,
      );
      if (
        this.simulationTimeMs === Date.parse(MODEL_START_ISO) ||
        this.simulationTimeMs === Date.parse(MODEL_END_ISO)
      ) {
        this.timePaused = true;
      }
      if (!this.solarRuntimeDormant || this.followTargetId || this.controller.mode === "orbit") {
        this.refreshScientificPositions();
      }
      this.advanceOrbitGuides(sampledFrameSeconds);
    }
    if (this.eventActor) {
      this.updateEventFrame();
      // Event coordinates are local to the demonstration, never Atlas positions.
      const hidden = this.scene.children.filter(child => child.visible && child !== this.eventActor?.root);
      for (const child of hidden) child.visible = false;
      try {
        this.renderFrame(sampledFrameSeconds, Boolean(this.eventActor.lens));
      } finally {
        for (const child of hidden) child.visible = true;
      }
      return;
    }
    this.updateFormationActor();
    if (this.scenarioReplay?.phase !== "positioning" && isLocalSolarLevel(this.atlasLevel))
      this.updateFormationReplayCamera(sampledFrameSeconds);
    const selectedComet = isCometId(this.selectedId) ? this.objectRuntimes.get(this.selectedId) : undefined;
    this.cometDustVisual.update(
      this.selectedId,
      this.getSolarModelTimeMs(),
      selectedComet?.mesh.position ?? null,
      this.camera,
      this.scaleMode === "overview",
      !this.solarRuntimeDormant && Boolean(selectedComet?.mesh.visible),
      this.scenarioReplay?.kind === "comet",
    );
    const impactJupiter = this.objectRuntimes.get("jupiter");
    this.shoemakerImpactVisual.update(
      this.getSolarModelTimeMs(),
      impactJupiter?.mesh.position ?? null,
      impactJupiter?.mesh.scale.x ?? 1,
      !this.solarRuntimeDormant && this.scenarioReplay?.kind === "impact",
    );
    this.preventCameraInsideObjects();
    this.rebaseIfNeeded();
    this.updateObservableUniverseFlightProgress();
    this.updateL11BonusBoundary();
    this.updateAtlasLevel();
    if (!this.solarRuntimeDormant) {
      this.updateSolarInteractivity();
      this.updateSatelliteCatalogPoints();
      this.updateSmallBodyEncounterVisual();
    }
    this.updateAtlasTransition(sampledFrameSeconds);
    this.skySphere.position.copy(this.camera.position);
    this.deepSpaceSphere.position.copy(this.camera.position);
    this.l8WorldSphere.position.copy(this.camera.position);
    if (!this.solarRuntimeDormant) {
      this.updateBodyRotations();
      this.updateLabels();
      this.updateSpacecraftVisuals();
    }
    if (!this.shouldSuspendStellarRuntime()) this.updateKnownStellarSystems();
    this.neutronExposureSeconds = (this.simulationTimeMs - previousSimulationTimeMs) / 1000;
    // Advance illustrative spin only for elapsed playback, including while its mesh is offscreen.
    this.pulsarPlaybackSeconds += Math.min(
      elapsedSeconds,
      Math.max(0, this.neutronExposureSeconds),
    );
    const flash = Math.max(this.updateStellarObjects(), this.getCrabFieldGlare());
    if (flash !== this.receiverFlashOpacity) {
      this.container.style.setProperty("--receiver-flash", String(flash));
      this.receiverFlashOpacity = flash;
    }
    this.massTransferLayer.update(
      this.worldRoot,
      isLocalSolarLevel(this.atlasLevel)
        ? this.cataloguedStellarSystems.get(this.localStellarSystemId)
        : undefined,
      this.cataloguedNodePositions.get(this.localStellarSystemId),
      this.originOffset,
      this.camera,
      this.container.clientHeight,
      this.simulationTimeMs,
      (id) => {
        const runtime = this.stellarRuntimes.get(id);
        return runtime && this.ensureStellarRuntimeVisual(runtime);
      },
    );
    this.updateStellarOrbitTrails(sampledFrameSeconds);
    this.updateConstellationLayers();
    this.updateGalacticLandmarks();
    this.updateGalaxyObjects();
    this.updateClusterScaleStructures();
    this.updateSuperclusterBasinLayer();
    this.updateNearbyCosmicWebLayer();
    this.updateCosmologicalSurveyLayer();
    this.updateObservableUniverseLayer();
    this.observableUniverseBonusLayer.update({
      active: this.l11BonusActive,
      originOffset: this.originOffset,
      camera: this.camera,
      elapsedSeconds: sampledFrameSeconds,
    });
    this.gaiaStreamUpdateElapsed += sampledFrameSeconds;
    if (this.gaiaStreamUpdateElapsed >= 0.5) {
      this.gaiaStreamUpdateElapsed = 0;
      if (
        this.hostChain.galaxyId === "milky-way" &&
        (this.atlasLevel === "stellar" || this.atlasLevel === "galactic") &&
        this.stellarGalacticTransition.fromWeight > 0.002
      ) {
        const absolute = this.getAbsoluteCameraPosition();
        const forward = new Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
        this.gaiaTileStream.updateView({
          position: [absolute.x, absolute.y, absolute.z],
          forward: [forward.x, forward.y, forward.z],
          verticalFovDegrees: this.camera.fov,
          aspect: this.camera.aspect,
        });
      } else {
        this.gaiaTileStream.suspendDetail();
      }
    }
    if (!this.solarRuntimeDormant) {
      this.updateOrbitVisibility();
      this.updateMoonTrailFades(sampledFrameSeconds);
      this.ensureMoonTrailBuildContext();
      const refreshedGuide = this.refreshOrbitGuides();
      this.trailUpdateElapsed += sampledFrameSeconds;
      this.updateOrbitTrails(refreshedGuide ? 2 : 4);
      this.updateOuterSolarLayers();
      this.updatePlutoBarycentreMarker();
    }
    this.applySmallBodyEncounterLayerOverrides();
    this.updateSolarSystemAnchorScale();
    this.updateCameraClipping();
    this.updateHoldProgressIndicator();
    this.updateAtlasScaleFrame();

    const selectedSolar = this.objectRuntimes.get(this.selectedId);
    const selectedSolarDefinition =
      selectedSolar?.definition ?? SOLAR_OBJECTS_BY_ID.get(this.selectedId);
    const selectedExoplanet = this.exoplanetRuntimes.get(this.selectedId);
    const selectedStellar = this.stellarRuntimes.get(this.selectedId);
    const selectedGalaxy = this.galaxyRuntimes.get(this.selectedId);
    const selectedLandmark = this.galacticLandmarkRuntimes.get(this.selectedId);
    const selectedCluster = this.clusterScaleRuntimes.get(this.selectedId);
    if (
      selectedSolarDefinition ||
      selectedExoplanet ||
      selectedStellar ||
      selectedGalaxy ||
      selectedLandmark ||
      selectedCluster
    ) {
      const cursorVisual = getSelectionCursorVisualState(time);
      const constellationCursorPosition =
        selectedStellar && this.shouldProjectConstellationStar(selectedStellar.definition.id)
          ? this.getConstellationDisplayPosition(selectedStellar.position)
          : undefined;
      const radius = selectedExoplanet
        ? Math.max(selectedExoplanet.mesh.scale.x * 1.8, selectedExoplanet.pickProxy.scale.x)
        : selectedStellar && constellationCursorPosition
          ? this.getStellarMarkerRadiusFromPosition(
              constellationCursorPosition,
              getStellarFigureBoundingDisplayRadius(selectedStellar.definition),
            )
          : this.getTargetMarkerRadius(
              selectedSolarDefinition,
              selectedStellar?.position,
              selectedGalaxy,
              selectedLandmark,
              selectedCluster,
            );
      this.selectionRing.scale.setScalar(radius * cursorVisual.scale);
      const cursorDepth = this.selectionRing.position
        .clone()
        .sub(this.camera.position)
        .dot(this.camera.getWorldDirection(new Vector3()));
      const pixel = worldSizeForScreenPixels(
        Math.max(cursorDepth, this.camera.near),
        this.camera.fov,
        Math.max(this.container.clientHeight, 1),
        1,
      );
      const innerRadius = getSelectionCursorInnerRadius((radius * cursorVisual.scale) / pixel);
      if (Math.abs(innerRadius - this.selectionRingInnerRadius) > 0.0001) {
        const positions = this.selectionRing.geometry.getAttribute("position");
        // RingGeometry's first row is the inner edge; preserve the outer boundary.
        for (let i = 0; i <= 64; i++) {
          const angle = (i / 64) * Math.PI * 2;
          positions.setXY(i, Math.cos(angle) * innerRadius, Math.sin(angle) * innerRadius);
        }
        positions.needsUpdate = true;
        this.selectionRingInnerRadius = innerRadius;
      }
      this.selectionRing.material.opacity = cursorVisual.opacity;
      this.selectionRing.lookAt(this.camera.position);
    }

    if (this.milkyWayVisual?.root.visible) {
      this.milkyWayVisual.updateFacing?.(this.camera.quaternion);
    }
    this.updateResolvedBlackHole();
    if (this.formationActor) {
      this.updateFormationActor();
      if (this.selectedId === "mercury" && this.simulationTimeMs < FORMATION_END_MS) {
        this.selectionRing.position.copy(this.formationActor.root.position).add(this.formationActor.mercury);
      }
    }
    const restoreFormationRender = this.prepareFormationRender();
    try {
      this.renderFrame(sampledFrameSeconds, this.neutronStarLensVisible || Boolean(this.blackHoleVisual?.mesh.visible));
    } finally {
      restoreFormationRender?.();
    }
  };

  private renderFrame(sampledFrameSeconds: number, unlensedOverlays: boolean) {
    renderAtlasScene(this.renderer, this.scene, this.camera, {
      labelsVisible: this.atlasVisualSettings.labelsVisible, unlensedOverlays,
    });
    this.touchLens.draw(this.renderer.domElement);
    this.stateUpdateElapsed += sampledFrameSeconds;
    if (this.stateUpdateElapsed >= STATE_UPDATE_INTERVAL) {
      this.stateUpdateElapsed = 0;
      this.emitState();
    }
  }

  private resize() {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  private rebaseIfNeeded() {
    const formation = this.getFormationTrackingTarget();
    // Both remnant tracks are rendered relative to Venus. Let Mercury move
    // within that frame without rebuilding the Atlas origin as it flies away.
    const formationAnchor = formation ? SOLAR_OBJECTS_BY_ID.get("venus")! : undefined;
    const stellar = this.stellarRuntimes.get(this.selectedId);
    const solar = this.objectRuntimes.get(this.selectedId);
    const exoplanet = this.exoplanetRuntimes.get(this.selectedId);
    const landmark = this.galacticLandmarkRuntimes.get(this.selectedId);
    const position =
      (formationAnchor ? this.getObjectDisplayPosition(formationAnchor) : undefined) ??
      stellar?.position ??
      exoplanet?.position ??
      landmark?.position ??
      (solar && !isAtlasMarker(solar.definition)
        ? this.getObjectDisplayPosition(solar.definition)
        : undefined);
    const radius = formationAnchor
      ? getSolarFigureBoundingRadius(formationAnchor, getDisplayRadius(formationAnchor, this.scaleMode))
      : stellar
      ? getStellarFigureBoundingDisplayRadius(stellar.definition)
      : exoplanet
        ? getExoplanetRadiusDisplayUnits(exoplanet.definition)
        : solar
          ? (this.smallBodyEncounter?.renderRadius ??
            getSolarFigureBoundingRadius(
              solar.definition,
              getDisplayRadius(solar.definition, this.scaleMode),
            ))
          : landmark?.definition.blackHole
            ? getGalacticLandmarkPhysicalRadius(landmark.definition)
            : 0;
    const objectOrigin = position
      ? getLocalObjectOrigin(position, radius, this.originOffset, this.camera.position)
      : undefined;
    if (!objectOrigin && this.camera.position.length() < REBASE_DISTANCE) return;

    const shift = objectOrigin
      ? objectOrigin.clone().sub(this.originOffset)
      : this.camera.position.clone();
    if (objectOrigin) this.originOffset.copy(objectOrigin);
    else this.originOffset.add(shift);
    const destinationId = this.pendingOrbitId;
    const destination = this.controller.mode === "fly-to" && destinationId
      ? this.getTargetPosition(destinationId)
      : undefined;
    this.controller.rebase(shift, destination?.clone().sub(this.originOffset));
    this.syncSceneToOrigin(true);
    this.updateSelectionRing();
  }

  private getAbsoluteCameraPosition() {
    if (this.eventActor && this.scenarioReplay?.returnView)
      return this.absoluteCameraPosition.fromArray(this.scenarioReplay.returnView.position);
    return this.absoluteCameraPosition.copy(this.camera.position).add(this.originOffset);
  }

  private absoluteToLocal(position: readonly number[]) {
    return new Vector3().fromArray(position).sub(this.originOffset);
  }

  private restoreSnapshot(snapshot: FlightSnapshot) {
    const requestedStellarSystemId = snapshot.hostChain?.stellarSystemId ?? snapshot.hostId;
    const selectedSystem = snapshot.selectedId
      ? this.getRuntimeSystemForObject(snapshot.selectedId)
      : undefined;
    const inferredStellarSystemId =
      requestedStellarSystemId === "sun" ||
      (requestedStellarSystemId &&
        (getBlackHoleForSystem(requestedStellarSystemId) ||
          this.stellarRuntimes.has(requestedStellarSystemId) ||
          this.hasRuntimeStellarSystem(requestedStellarSystemId)))
        ? requestedStellarSystemId
        : selectedSystem
          ? selectedSystem.id
          : "sun";
    this.hostChain = createAtlasHostChain({
      ...snapshot.hostChain,
      stellarSystemId: inferredStellarSystemId,
    });
    const blackHoleHost = getBlackHoleForSystem(inferredStellarSystemId);
    if (blackHoleHost && blackHoleHost.id !== "sagittarius-a-star")
      this.setLandmarkHost(blackHoleHost.id);
    if (snapshot.observableUniverse) {
      this.observableUniverseRadialMode = snapshot.observableUniverse.radialMode;
      this.observableUniverseTemperatureField = snapshot.observableUniverse.temperatureField;
      this.observableUniversePointScale = snapshot.observableUniverse.pointScale;
    }
    this.originOffset.fromArray(snapshot.position);
    this.camera.position.set(0, 0, 0);
    this.camera.quaternion.copy(new Quaternion().fromArray(snapshot.quaternion));
    if (snapshot.fieldOfView !== undefined) {
      this.fieldOfView = snapshot.fieldOfView;
      this.camera.fov = snapshot.fieldOfView;
      this.camera.updateProjectionMatrix();
    }
    this.updateObservableUniverseFlightProgress();
    if (shouldPreloadObservableUniverse(this.getObservableUniverseDistanceMpc())) {
      void this.observableUniverseLayer.preload();
    }
    this.controller.enterFlightMode();
    this.orbitTargetId = null;
    this.pendingOrbitId = null;
    this.followTargetId = null;
    this.controller.setSpeed(snapshot.speed);
    this.syncSceneToOrigin();
    const requestedSelectedId = snapshot.selectedId ?? DEFAULT_SELECTED_ID;
    this.selectObject(
      this.getTargetPosition(requestedSelectedId) ? requestedSelectedId : DEFAULT_SELECTED_ID,
      false,
    );
    const event = findEventReplay(snapshot.scenarioId);
    if (event) {
      this.replaySelectedScenario(event.id, snapshot);
      if (snapshot.eventView) this.setEventView(snapshot.eventView);
      if (snapshot.eventObserver) this.setEventObserver(true);
      if (snapshot.variant) this.setEventComparison(snapshot.variant);
      this.seekReplay(Date.parse(snapshot.simulationTime ?? "") || 0);
      if (snapshot.eventPose && this.scenarioReplay && !event.setting) {
        this.scenarioReplay.cameraAssistEnabled = false;
        this.camera.position.fromArray(snapshot.eventPose);
        this.eventFocus.fromArray(snapshot.eventPose, 7);
        this.controller.enterOrbitMode(this.eventFocus);
        this.camera.quaternion.fromArray(snapshot.eventPose, 3).normalize();
      }
      return;
    }
    const restoredReplay =
      snapshot.scenarioId === this.selectedId
        ? getAtlasReplayDefinition(this.selectedId, Date.now())
        : null;
    if (restoredReplay?.kind === "crab") {
      this.scenarioReplay = {
        ...createScenarioPlayback("playing"),
        ...restoredReplay,
        cameraAssistEnabled: true,
        cameraAssistEventId: null,
        cameraAssistInteractionRevision: -1,
        returnClock: { timeMs: clampModelTime(Date.now()), paused: true, rate: 30 },
      };
      this.simulationTimeMs = clampCrabTime(Date.parse(snapshot.simulationTime ?? CRAB_END_ISO));
      this.timePaused = true;
    }
  }

  private focusSelectedImmediately() {
    const target = this.getTargetPosition(this.selectedId);
    if (!target) return;

    const distance = this.getTargetArrivalDistance(this.selectedId);
    const sunwardView = target.clone().multiplyScalar(-1);
    if (sunwardView.lengthSq() < 1e-8) sunwardView.set(0, 0.38, 1);
    sunwardView.normalize().addScaledVector(SPHERE_NORTH, 0.28).normalize();
    this.camera.position.copy(target).addScaledVector(sunwardView, distance);
    this.camera.lookAt(target);
    this.controller.enterFlightMode();
    this.orbitTargetId = null;
    this.pendingOrbitId = null;
    this.followTargetId = null;
    this.updateSelectionRing();
  }

  private touchTargetsAt(clientX: number, clientY: number, radius: number) {
    if (this.eventActor || this.l11BonusActive || this.scenarioReplay?.kind === "event") return [];
    const rect = this.renderer.domElement.getBoundingClientRect();
    const x = clientX - rect.left, y = clientY - rect.top;
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return [];
    this.camera.updateMatrixWorld();
    const surfaces = new Map<Mesh, string>();
    if (!this.solarRuntimeDormant) {
      for (const [id, { mesh }] of this.objectRuntimes) if (mesh.visible) surfaces.set(mesh, id);
    }
    for (const [id, { mesh, pickProxy }] of this.exoplanetRuntimes) {
      if (mesh.visible && pickProxy.visible) surfaces.set(mesh, id);
    }
    for (const { photosphere, pickProxy } of this.stellarRuntimes.values()) {
      if (photosphere?.visible && pickProxy.visible) surfaces.set(photosphere, pickProxy.userData.objectId);
    }
    const picker = new TouchPicker(this.camera, rect, x, y, radius, surfaces);
    if (this.satelliteCatalogPoints.visible) {
      const local = new Vector3();
      for (const id of this.satellitePointIds) {
        const object = SOLAR_OBJECTS_BY_ID.get(id);
        if (object) picker.add({id}, local.copy(this.getObjectDisplayPosition(object)).sub(this.originOffset));
      }
    }
    this.pulsarCatalogueLayer.forEachNear(x, y, radius, (star, distance, position) => {
      picker.add({id: star.id, stellarPreview: star}, position, distance);
    });
    this.getGaiaScreenIndex(rect)?.forEachNear(x, y, radius, ({record}, distance) => {
      const star = gaiaTileRecordToStellarObject(record);
      picker.add({id: star.id, stellarPreview: star},
        new Vector3(record[1], record[2], record[3]).sub(this.originOffset), distance);
    });
    return picker.resolve(this.selectableMeshes, this.atlasVisualSettings.labelsVisible ? this.touchLabels : new WeakMap());
  }

  selectTouchTarget(hit: TouchTarget, candidates: TouchTarget[] = []) {
    if (this.eventActor || this.l11BonusActive || this.scenarioReplay?.kind === "event") return;
    if (hit.stellarPreview && !this.stellarRuntimes.has(hit.id)) this.addStellarObject(hit.stellarPreview);
    if (this.smallBodyEncounter && hit.id !== this.smallBodyEncounter.object.id) {
      this.exitSmallBodyEncounter({ preserveCamera: true, fieldOfView: this.fieldOfView });
    }
    if (!this.getTargetPosition(hit.id)) return;
    this.selectObject(hit.id, false, true);
    this.options.onSceneTarget?.(this.selectedId, candidates);
  }

  private pickObject(clientX: number, clientY: number, pointerType: string) {
    if (pointerType === "touch" || pointerType === "lens") {
      const lens = pointerType === "lens";
      const targets = lens ? this.touchTargetsAt(clientX, clientY, 8) : this.heldTargets;
      this.heldTargets = [];
      const time = performance.now();
      const last = this.previousTouch;
      const cycle = !lens && last?.id === this.selectedId && time - last.time < 1800;
      const hit = cycleTouchTarget(targets, cycle ? last : undefined, clientX, clientY);
      this.previousTouch = hit ? {x: clientX, y: clientY, id: hit.id, time} : undefined;
      if (hit) this.selectTouchTarget(hit, targets);
      else this.options.onSceneTarget?.(null, []);
      return;
    }
    const id = this.getObjectAt(clientX, clientY, "activate")?.id;
    if (id) this.selectObject(id);
    this.options.onSceneTarget?.(id ? this.selectedId : null);
  }

  private startCanvasHold(clientX: number, clientY: number) {
    const hit = this.getObjectAt(clientX, clientY, "hover");
    if (!hit || !this.getHoldTargetVisual(hit.id, hit.stellarPreview)) return false;

    this.holdTargetId = hit.id;
    this.holdStellarPreview = hit.stellarPreview ?? null;
    this.holdProgress = 0;
    this.holdProgressIndicator.root.visible = false;
    this.holdProgressIndicator.arc.geometry.setDrawRange(0, 0);
    return true;
  }

  private setCanvasHoldProgress(progress: number) {
    this.holdProgress = Math.min(1, Math.max(0, progress));
    const segmentCount = Math.ceil(this.holdProgress * HOLD_PROGRESS_SEGMENTS);
    this.holdProgressIndicator.arc.geometry.setDrawRange(0, segmentCount * 6);
    this.updateHoldProgressIndicator();
  }

  private completeCanvasHold() {
    const id = this.holdTargetId;
    const stellarPreview = this.holdStellarPreview;
    this.cancelCanvasHold();
    if (stellarPreview && !this.stellarRuntimes.has(id ?? ""))
      this.addStellarObject(stellarPreview);
    if (!id || !this.getTargetPosition(id)) return;

    this.flyToObject(id);
  }

  private cancelCanvasHold() {
    this.holdTargetId = null;
    this.holdStellarPreview = null;
    this.holdProgress = 0;
    this.holdProgressIndicator.root.visible = false;
    this.holdProgressIndicator.arc.geometry.setDrawRange(0, 0);
  }

  private getHoldTargetVisual(id: string, stellarPreview?: StellarObject) {
    const position =
      this.getTargetPosition(id) ??
      (stellarPreview ? getStellarPosition(stellarPreview) : undefined);
    if (!position) return null;

    const solar = this.objectRuntimes.get(id);
    const solarDefinition = solar?.definition ?? SOLAR_OBJECTS_BY_ID.get(id);
    const exoplanet = this.exoplanetRuntimes.get(id);
    const stellar = this.stellarRuntimes.get(id);
    const galaxy = this.galaxyRuntimes.get(id);
    const landmark = this.galacticLandmarkRuntimes.get(id);
    const cluster = this.clusterScaleRuntimes.get(id);
    if (
      !solarDefinition &&
      !exoplanet &&
      !stellar &&
      !stellarPreview &&
      !galaxy &&
      !landmark &&
      !cluster
    ) {
      return null;
    }
    if (solarDefinition && !this.isCategorizedSolarObjectVisible(solarDefinition)) return null;
    if (solarDefinition?.type === "spacecraft" && !this.humanMadeObjectsVisible) return null;
    if (solarDefinition && usesOuterSolarRegionRenderer(solarDefinition.id)) return null;

    const constellationPosition =
      stellar && this.shouldProjectConstellationStar(stellar.definition.id)
        ? this.getConstellationDisplayPosition(stellar.position)
        : undefined;
    const cursorPosition = constellationPosition ?? position;
    const radius = exoplanet
      ? Math.max(exoplanet.mesh.scale.x * 1.8, exoplanet.pickProxy.scale.x)
      : stellar && constellationPosition
        ? this.getStellarMarkerRadiusFromPosition(
            constellationPosition,
            getStellarFigureBoundingDisplayRadius(stellar.definition),
          )
        : stellarPreview
          ? this.getStellarMarkerRadiusFromPosition(
              position,
              getStellarFigureBoundingDisplayRadius(stellarPreview),
            )
          : this.getTargetMarkerRadius(
              solarDefinition,
              stellar?.position,
              galaxy,
              landmark,
              cluster,
            );

    return { position: cursorPosition, radius };
  }

  private updateHoldProgressIndicator() {
    if (!this.holdTargetId || this.holdProgress <= 0) {
      this.holdProgressIndicator.root.visible = false;
      return;
    }

    const visual = this.getHoldTargetVisual(
      this.holdTargetId,
      this.holdStellarPreview ?? undefined,
    );
    if (!visual) {
      this.holdProgressIndicator.root.visible = false;
      return;
    }

    this.holdProgressIndicator.root.visible = true;
    this.holdProgressIndicator.root.position.copy(visual.position).sub(this.originOffset);
    const distance = this.getAbsoluteCameraPosition().distanceTo(visual.position);
    const minimumRadius = worldSizeForScreenPixels(
      distance,
      this.camera.fov,
      Math.max(this.container.clientHeight, 1),
      HOLD_PROGRESS_MIN_RADIUS_PIXELS,
    );
    this.holdProgressIndicator.root.scale.setScalar(
      resolveHoldProgressScale(visual.radius, minimumRadius),
    );
    // This is screen-space UI chrome, not physical geometry. Matching the camera
    // quaternion keeps the loader circular and its 12 o'clock origin fixed on screen.
    this.holdProgressIndicator.root.quaternion.copy(this.camera.quaternion);
  }

  private registerPickProxy(proxy: Mesh, label?: Sprite) {
    if (label) this.touchLabels.set(proxy, label);
    excludePickProxyFromColorPass(proxy);
    this.selectableMeshes.push(proxy);
  }

  private getObjectAt(
    clientX: number,
    clientY: number,
    intent: GaiaInteractionIntent,
  ): TouchTarget | undefined {
    if (this.eventActor || this.l11BonusActive) return undefined;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const exact = this.raycaster.intersectObjects(
      [...this.objectRuntimes.values()]
        .filter((runtime) => !this.solarRuntimeDormant && runtime.mesh.visible)
        .map((runtime) => runtime.mesh),
      false,
    )[0];
    const cameraPosition = this.camera.getWorldPosition(new Vector3());
    const proxyHits = this.raycaster
      .intersectObjects(
        this.selectableMeshes.filter((mesh) => mesh.visible),
        false,
      )
      .map((hit) => ({
        value: hit.object,
        centreDistance: hit.object.getWorldPosition(new Vector3()).distanceTo(cameraPosition),
      }));
    const existing = choosePickCandidate(
      exact ? { value: exact.object, distance: exact.distance } : undefined,
      proxyHits,
    );
    const existingId = existing?.userData.objectId as string | undefined;
    if (existingId) return { id: existingId };

    const satelliteId = this.getSatelliteCatalogPointAt(clientX, clientY, rect);
    if (satelliteId) return { id: satelliteId };

    const neutron = this.getNeutronStarCataloguePointAt(clientX, clientY, rect);
    if (neutron) {
      if (shouldMaterializeGaiaSource(intent)) this.addStellarObject(neutron);
      return { id: neutron.id, stellarPreview: neutron };
    }

    const streamed = this.getStreamedGaiaRecordAt(clientX, clientY, rect);
    if (!streamed) return undefined;
    const object = gaiaTileRecordToStellarObject(streamed);
    if (shouldMaterializeGaiaSource(intent)) this.addStellarObject(object);
    return { id: object.id, stellarPreview: object };
  }

  private getSatelliteCatalogPointAt(clientX: number, clientY: number, rect: DOMRect) {
    if (!this.satelliteCatalogPoints.visible || this.satellitePointIds.length === 0) {
      return undefined;
    }
    this.camera.updateMatrixWorld();
    const projected = new Vector3();
    let nearestId: string | undefined;
    let nearestDistanceSquared = 8 * 8;
    let nearestDepth = Number.POSITIVE_INFINITY;
    for (const id of this.satellitePointIds) {
      const object = SOLAR_OBJECTS_BY_ID.get(id);
      if (!object) continue;
      projected
        .copy(this.getObjectDisplayPosition(object))
        .sub(this.originOffset)
        .project(this.camera);
      if (projected.z < -1 || projected.z > 1) continue;
      const screenX = rect.left + ((projected.x + 1) * rect.width) / 2;
      const screenY = rect.top + ((1 - projected.y) * rect.height) / 2;
      const distanceSquared = (screenX - clientX) ** 2 + (screenY - clientY) ** 2;
      if (
        distanceSquared < nearestDistanceSquared ||
        (distanceSquared === nearestDistanceSquared && projected.z < nearestDepth)
      ) {
        nearestId = id;
        nearestDistanceSquared = distanceSquared;
        nearestDepth = projected.z;
      }
    }
    return nearestId;
  }

  private getNeutronStarCataloguePointAt(clientX: number, clientY: number, rect: DOMRect) {
    return this.pulsarCatalogueLayer.pick(clientX - rect.left, clientY - rect.top);
  }

  private getStreamedGaiaRecordAt(
    clientX: number,
    clientY: number,
    rect: DOMRect,
  ): GaiaTileRecord | undefined {
    return this.getGaiaScreenIndex(rect)?.pick(clientX - rect.left, clientY - rect.top, 8);
  }

  private getGaiaScreenIndex(rect: DOMRect) {
    if (
      (!this.streamedGaia.visible && !this.overviewGaia.visible) ||
      this.streamedGaiaRecords.length === 0
    ) {
      return undefined;
    }
    const key = this.getGaiaScreenIndexKey(rect);
    if (key !== this.gaiaScreenIndexKey) {
      this.camera.updateMatrixWorld();
      const projected = new Vector3();
      const screenRecords = [];
      for (const record of this.streamedGaiaRecords) {
        projected.set(record[1], record[2], record[3]).sub(this.originOffset).project(this.camera);
        if (projected.z < -1 || projected.z > 1) continue;
        screenRecords.push({
          record,
          x: (projected.x * 0.5 + 0.5) * rect.width,
          y: (-projected.y * 0.5 + 0.5) * rect.height,
        });
      }
      this.gaiaScreenIndex.rebuild(screenRecords);
      this.gaiaScreenIndexKey = key;
    }
    return this.gaiaScreenIndex;
  }

  private getGaiaScreenIndexKey(rect: DOMRect) {
    const { position, quaternion } = this.camera;
    return [
      this.gaiaRecordVersion,
      rect.width,
      rect.height,
      position.x + this.originOffset.x,
      position.y + this.originOffset.y,
      position.z + this.originOffset.z,
      quaternion.x,
      quaternion.y,
      quaternion.z,
      quaternion.w,
      this.camera.fov,
      this.camera.near,
      this.camera.far,
    ].join(":");
  }

  private readonly handleCanvasPointerMove = (event: PointerEvent) => {
    if (event.buttons !== 0 || this.controller.isPointerLocked()) {
      this.hoveredObjectId = null;
      this.options.onHoverChange?.(null);
      return;
    }

    const hit = this.getObjectAt(event.clientX, event.clientY, "hover");
    const id = hit?.id;
    this.hoveredObjectId = id ?? null;
    this.renderer.domElement.style.cursor = id ? "pointer" : "crosshair";
    this.options.onHoverChange?.(
      id
        ? {
            id,
            clientX: event.clientX,
            clientY: event.clientY,
            stellarPreview: hit.stellarPreview,
          }
        : null,
    );
  };

  private readonly handleCanvasPointerLeave = () => {
    this.hoveredObjectId = null;
    this.options.onHoverChange?.(null);
  };

  private centerOnCanvasObject(clientX: number, clientY: number) {
    const id = this.getObjectAt(clientX, clientY, "activate")?.id;
    if (!id) return;

    this.selectObject(id);
    this.centerSelected();
  }

  centerSelected() {
    const target = this.getTargetPosition(this.selectedId);
    if (!target) return;
    this.controller.centerOn(this.absoluteToLocal(target.toArray()));
    this.emitState();
  }

  private emitState() {
    const galaxyDetailStats = this.galaxyDetailCache.stats;
    const selected = this.getTargetPosition(this.selectedId);
    const absolutePosition = this.getAbsoluteCameraPosition();
    const relative = selected &&
      cameraRelativePosition(selected, this.originOffset, this.camera.position);
    const selectedDistance = relative?.length() ?? 0;
    // The selection survives free flight. Test its direction independently of cursor visibility.
    const view = relative?.applyQuaternion(this.camera.quaternion.clone().invert());
    const halfHeight = view ? -view.z * Math.tan((this.camera.fov * Math.PI) / 360) : 0;
    const selectedInFrame =
      !!view && halfHeight > 0 &&
      Math.abs(view.x) <= halfHeight * this.camera.aspect &&
      Math.abs(view.y) <= halfHeight;
    const activeAtlasTransition = this.getActiveAtlasTransition("camera");
    const observableUniverseLoadState = this.observableUniverseLayer.getLoadState();
    const observableUniverseTelemetry = getObservableUniverseFlightTelemetry(
      absolutePosition.length() / PARSEC_DISPLAY_UNITS / 1_000_000,
    );
    const telemetry = summarizeSceneTelemetry({
      visibleSelectableRecords: this.l11BonusActive
        ? 0
        : this.selectableMeshes.filter((object) => object.visible).length +
          (this.satelliteCatalogPoints.visible ? this.satellitePointIds.length : 0),
      visibleResolvedCatalogRecords:
        !this.l11BonusActive && this.smcResolvedPopulation.visible
          ? SMC_RESOLVED_CEPHEIDS.length
          : 0,
      streamedCatalogRecords: this.streamedGaiaCount,
      streamedCatalogVisible:
        !this.l11BonusActive && (this.streamedGaia.visible || this.overviewGaia.visible),
      unresolvedCatalogFluxFraction: this.unresolvedGaiaFluxFraction,
      visibleAggregateLayerCount:
        !this.l11BonusActive && this.superclusterBasinLayer.root.visible ? 1 : 0,
      visibleModelSampleCounts: this.l11BonusActive ? [] : this.getVisibleModelSampleCounts(),
    });

    this.options.onStateChange?.({
      backend: this.backend,
      galaxyModelSamples: this.l11BonusActive
        ? 0
        : [...this.galaxyRuntimes.values()].reduce(
            (count, runtime) => count + (runtime.reconstruction?.sampleCount ?? 0),
            0,
          ),
      galaxyFarModels: this.l11BonusActive ? 0 : this.galaxyFarLayer.hostCount,
      galaxyDetailResident: galaxyDetailStats.resident,
      galaxyDetailQueued: galaxyDetailStats.queued,
      galaxyDetailJobs: galaxyDetailStats.jobs,
      mode: this.controller.mode,
      fps: this.smoothedFrameTime > 0 ? 1_000 / this.smoothedFrameTime : 0,
      frameTime: this.smoothedFrameTime,
      drawCalls: this.renderer.info.render.drawCalls,
      gpuStatus: this.gpuStatus,
      gpuMessage: this.gpuMessage,
      trailBufferUpdates: this.trailBufferUpdates,
      trailBufferReallocations: this.trailBufferReallocations,
      trailBufferUploadedBytes: this.trailBufferUploadedBytes,
      lastGpuFaultAt: this.lastGpuFault?.timestamp ?? null,
      lastGpuFaultMessage: this.lastGpuFault?.message ?? null,
      ...telemetry,
      speed: this.controller.speed,
      position: [absolutePosition.x, absolutePosition.y, absolutePosition.z],
      localPosition: [this.camera.position.x, this.camera.position.y, this.camera.position.z],
      origin: [this.originOffset.x, this.originOffset.y, this.originOffset.z],
      selectedId: this.selectedId,
      selectedDistance,
      selectedInFrame,
      atlasLevel: this.atlasLevel,
      hostChain: { ...this.hostChain },
      atlasBlend: this.solarStellarTransition.toWeight,
      localGroupBlend: this.galacticLocalGroupTransition.toWeight,
      atlasTransitionFrom: activeAtlasTransition?.from ?? null,
      atlasTransitionTo: activeAtlasTransition?.to ?? null,
      atlasTransitionProgress: activeAtlasTransition?.progress ?? 0,
      neutronStarSurfaceBand: this.neutronStarSurfaceBand,
      scaleMode: this.scaleMode,
      fieldOfView: this.fieldOfView,
      scaleIndicatorsVisible: this.scaleIndicatorsVisible,
      selectionCursorVisible: this.atlasVisualSettings.selectionCursorVisible,
      labelsVisible: this.atlasVisualSettings.labelsVisible,
      orbitsVisible: this.orbitsVisible,
      orbitTrailsVisible: this.orbitTrailsVisible,
      axesVisible: this.axesVisible,
      atmospheresVisible: this.atmospheresVisible,
      shadowsVisible: this.shadowsVisible,
      dwarfPlanetsVisible: this.dwarfPlanetsVisible,
      transNeptunianObjectsVisible: this.transNeptunianObjectsVisible,
      smallBodiesVisible: this.smallBodiesVisible,
      cometsVisible: this.cometsVisible,
      humanMadeObjectsVisible: this.humanMadeObjectsVisible,
      kuiperBeltVisible: this.kuiperBeltVisible,
      heliosphereVisible: this.heliosphereVisible,
      oortCloudVisible: this.oortCloudVisible,
      reconstructionVisible: this.reconstructionVisible,
      provenanceMode: this.provenanceMode,
      constellationStarsVisible: this.constellationStarsVisible,
      constellationFiguresVisible: this.constellationFiguresVisible,
      highlightedConstellationId: this.constellationHighlight?.activeId ?? null,
      blackHoleCatalogueVisible: this.blackHoleCatalogueVisible,
      superclusterBoundaryVisible: this.superclusterBoundaryVisible,
      superclusterVelocityVisible: this.superclusterVelocityVisible,
      cosmologicalSurveyDesiColors: this.cosmologicalSurveyDesiColors,
      cosmologicalSurveyRealBeams: this.cosmologicalSurveyRealBeams,
      desiObservedDetail: this.cosmologicalSurveyLayer.getObservedDetail(),
      observableUniverseReveal: this.observableUniverseReveal,
      observableUniverseDistanceMpc: observableUniverseTelemetry.distanceFromObserverMpc,
      observableUniverseLookbackTimeGyr: observableUniverseTelemetry.lookbackTimeGyr,
      observableUniverseRedshift: observableUniverseTelemetry.redshift,
      observableUniverseFlightPhase: observableUniverseTelemetry.phase,
      observableUniverseRadialMode: this.observableUniverseRadialMode,
      observableUniverseTemperatureField: this.observableUniverseTemperatureField,
      observableUniversePointScale: this.observableUniversePointScale,
      observableUniverseLoadStatus: observableUniverseLoadState.status,
      observableUniverseLoadMessage:
        observableUniverseLoadState.status === "failed"
          ? observableUniverseLoadState.message
          : null,
      l11BonusActive: this.l11BonusActive,
      l11BonusDistanceToSphere: Number.isFinite(this.l11BonusDistanceToSphere)
        ? this.l11BonusDistanceToSphere
        : null,
      isOrbitingSelected:
        this.controller.mode === "orbit" && (Boolean(this.eventActor) || this.orbitTargetId === this.selectedId),
      isReplayingMission:
        this.scenarioReplay?.kind === "mission" && this.scenarioReplay.id === this.selectedId,
      smallBodyEncounterActive: Boolean(this.smallBodyEncounter),
      simulationTime: new Date(this.simulationTimeMs).toISOString(),
      timePaused: this.timePaused,
      timeRate: this.timeRate,
      replayScenario: this.scenarioReplay
        ? {
            id: this.scenarioReplay.id,
            phase: this.scenarioReplay.phase,
            startTime: new Date(this.scenarioReplay.startTimeMs).toISOString(),
            endTime: new Date(this.scenarioReplay.endTimeMs).toISOString(),
            formationFollow: this.scenarioReplay.formationFollow,
            eventView: this.scenarioReplay.eventView,
            variant: this.scenarioReplay.variant,
            eventObserver: this.scenarioReplay.eventObserver,
            ruler: this.scenarioReplay.cameraAssistEnabled
              ? this.eventActor?.ruler(this.camera, this.container.clientHeight)
              : undefined,
            manualCamera: this.scenarioReplay.kind === "event" && !this.scenarioReplay.cameraAssistEnabled,
          }
        : null,
      pointerLocked: this.controller.isPointerLocked(),
    });
  }

  private updateAtlasScaleFrame() {
    this.syncScaleIndicatorsVisibility();
    if (!this.scaleIndicatorsRoot.visible) return;
    const transition = this.getActiveAtlasTransition("render");
    const specs: AtlasScaleFrameRenderSpec[] = [];
    const fromHost = transition && this.getAtlasScaleFrameHost(transition.from);
    const toHost = transition && this.getAtlasScaleFrameHost(transition.to);
    const commonCentre = fromHost && toHost && fromHost.position.equals(toHost.position);
    if (transition && !commonCentre) {
      if (fromHost && transition.fromWeight > 0.01) {
        const step = this.getDominantAtlasScaleStep(transition.from, fromHost.position);
        if (step) {
          specs.push({
            anchor: fromHost.position,
            label: `${step.label} · ${fromHost.label}`,
            opacity: transition.fromWeight,
            size: step.sizeDisplayUnits,
            tone: "primary",
          });
        }
      }
      if (toHost && transition.toWeight > 0.01) {
        const step = this.getDominantAtlasScaleStep(transition.to, toHost.position);
        if (step) {
          specs.push({
            anchor: toHost.position,
            label: `${step.label} · ${toHost.label}`,
            opacity: transition.toWeight,
            size: step.sizeDisplayUnits,
            tone: "secondary",
          });
        }
      }
    } else {
      const level = transition
        ? transition.fromWeight >= transition.toWeight
          ? transition.from
          : transition.to
        : this.atlasLevel;
      const host = this.getAtlasScaleFrameHost(level);
      if (host) {
        const ladder = getAtlasScaleFrameLadder(
          this.hostChain.localStructureId ? "stellar" : level,
          cameraRelativePosition(host.position, this.originOffset, this.camera.position).length(),
          this.camera.fov,
          Math.max(this.container.clientHeight, 1),
          this.scaleMode,
        );
        const radius = this.getAtlasScaleFrameObjectRadius(host.position);
        for (const tone of ["primary", "secondary"] as const) {
          const step = ladder[tone];
          if (step.opacity <= 0.01 || isAtlasScaleFrameInsideObject(step.sizeDisplayUnits, radius))
            continue;
          const other = ladder[tone === "primary" ? "secondary" : "primary"];
          const showBoth =
            other.opacity > 0.01 && !isAtlasScaleFrameInsideObject(other.sizeDisplayUnits, radius);
          const labelHost =
            transition && showBoth ? (tone === "primary" ? fromHost : toHost) : host;
          const labelLevel =
            transition && showBoth ? (tone === "primary" ? transition.from : transition.to) : level;
          const label =
            transition && !this.hostChain.localStructureId
              ? formatAtlasScaleFrameSize(step.sizeDisplayUnits, labelLevel, this.scaleMode)
              : step.label;
          specs.push({
            anchor: host.position,
            label: `${label} · ${labelHost?.label ?? host.label}`,
            opacity: step.opacity,
            size: step.sizeDisplayUnits,
            tone,
          });
        }
      }
    }

    this.atlasScaleFrameLayer.update(
      specs,
      this.camera,
      this.originOffset,
      Math.max(this.container.clientHeight, 1),
    );
  }

  private getDominantAtlasScaleStep(level: FlightLabState["atlasLevel"], anchor: Vector3) {
    const ladder = getAtlasScaleFrameLadder(
      this.hostChain.localStructureId ? "stellar" : level,
      cameraRelativePosition(anchor, this.originOffset, this.camera.position).length(),
      this.camera.fov,
      Math.max(this.container.clientHeight, 1),
      this.scaleMode,
    );
    const objectRadius = this.getAtlasScaleFrameObjectRadius(anchor);
    const primaryVisible = !isAtlasScaleFrameInsideObject(
      ladder.primary.sizeDisplayUnits,
      objectRadius,
    );
    const secondaryVisible = !isAtlasScaleFrameInsideObject(
      ladder.secondary.sizeDisplayUnits,
      objectRadius,
    );
    if (!primaryVisible && !secondaryVisible) return undefined;
    if (!primaryVisible) return ladder.secondary;
    if (!secondaryVisible) return ladder.primary;
    return getDominantAtlasScaleFrameStep(ladder);
  }

  private getAtlasScaleFrameHost(level: FlightLabState["atlasLevel"]) {
    if (this.hostChain.localStructureId && (level === "solar" || level === "stellar")) {
      return {
        position: this.getCrabEvolutionCentre(),
        label: getAtlasHostName(this.hostChain.localStructureId),
      };
    }
    if (level === "body") {
      const position = this.getTargetPosition(this.selectedId);
      if (!position) return null;
      return { position: position.clone(), label: this.getScaleFrameHostName(this.selectedId) };
    }

    if (level === "planetary") {
      const selected =
        this.objectRuntimes.get(this.selectedId)?.definition ??
        SOLAR_OBJECTS_BY_ID.get(this.selectedId);
      const hostId = this.localSystemId ?? getSelectedL1SystemId(selected) ?? this.selectedId;
      const position = this.getTargetPosition(hostId) ?? this.getTargetPosition(this.selectedId);
      if (!position) return null;
      return {
        position: this.getScaleFrameAnchor(position),
        label: this.getScaleFrameHostName(hostId),
      };
    }

    if (level === "solar") {
      const position = this.getCurrentStellarHostPosition();
      if (!position) return null;
      return {
        position: this.getScaleFrameAnchor(position),
        label: this.getScaleFrameHostName(this.localStellarSystemId),
      };
    }

    if (level === "stellar") {
      return {
        position: this.getScaleFrameAnchor(this.getCurrentStellarHostPosition() ?? new Vector3()),
        label: getAtlasHostName(this.hostChain.stellarNeighbourhoodId),
      };
    }

    if (level === "galactic") {
      const hostId = this.hostChain.galaxyId;
      return {
        position: this.getScaleFrameAnchor(this.getTargetPosition(hostId) ?? new Vector3()),
        label: getAtlasHostName(hostId),
      };
    }

    if (level === "local-group") {
      return {
        position: this.getScaleFrameAnchor(this.localGroupLabelAnchor),
        label: getAtlasHostName(this.hostChain.galaxyGroupId),
      };
    }

    if (level === "local-volume") {
      return { position: this.getScaleFrameAnchor(new Vector3()), label: "Local Volume" };
    }

    if (level === "nearby-cosmic-web") {
      return { position: this.getScaleFrameAnchor(new Vector3()), label: "2MRS Nearby Web" };
    }

    if (level === "cosmological-survey") {
      return {
        position: this.getScaleFrameAnchor(new Vector3()),
        label: this.scaleMode === "overview" ? "Evolving Cosmic Field" : "DESI EDR Light Cone",
      };
    }

    if (level === "observable-universe") {
      return {
        position: this.getScaleFrameAnchor(new Vector3()),
        label: "Observer-centred past light cone",
      };
    }

    const hostId = getAtlasHostId(this.hostChain, level);
    if (level === "galaxy-cluster") {
      return {
        position: this.getScaleFrameAnchor(new Vector3()),
        label: getAtlasHostName(hostId),
      };
    }
    const position = this.getTargetPosition(hostId);
    if (!position) return null;
    return {
      position: this.getScaleFrameAnchor(position),
      label: getAtlasHostName(hostId),
    };
  }

  private getScaleFrameAnchor(fallback: Vector3) {
    return (this.getTargetPosition(this.selectedId) ?? fallback).clone();
  }

  private getScaleFrameHostName(id: string) {
    return (
      this.objectRuntimes.get(id)?.definition.name ??
      SOLAR_OBJECTS_BY_ID.get(id)?.name ??
      this.stellarRuntimes.get(id)?.definition.name ??
      this.galacticLandmarkRuntimes.get(id)?.definition.name ??
      this.getRuntimeStellarSystem(id)?.name ??
      getAtlasHostName(id)
    );
  }

  private getAtlasScaleFrameObjectRadius(anchor: Vector3) {
    const selectedPosition = this.getTargetPosition(this.selectedId);
    if (!selectedPosition || selectedPosition.distanceToSquared(anchor) > 1e-12) return 0;

    if (this.smallBodyEncounter?.object.id === this.selectedId) {
      return this.smallBodyEncounter.renderRadius;
    }

    if (this.selectedId === QUASAR_HOST.id && this.quasarEngine?.root.visible) {
      return QUASAR_DISK_UNIT * 1.28;
    }

    const solarMesh = this.objectRuntimes.get(this.selectedId)?.mesh;
    if (solarMesh?.visible) return getMinimumObjectScale(solarMesh);

    const exoplanetMesh = this.exoplanetRuntimes.get(this.selectedId)?.mesh;
    if (exoplanetMesh?.visible) return getMinimumObjectScale(exoplanetMesh);

    const stellarMesh = this.stellarRuntimes.get(this.selectedId)?.photosphere;
    if (stellarMesh?.visible) return getMinimumObjectScale(stellarMesh);

    return 0;
  }

  private getActiveAtlasTransition(source: "camera" | "render") {
    if (this.hostChain.localStructureId)
      return this.localStructureTransition &&
        isAtlasTransitionInOverlap(this.localStructureTransition)
        ? this.localStructureTransition
        : null;
    if (
      this.stellarFrameTransition &&
      isAtlasTransitionInOverlap(this.stellarFrameTransition.transition)
    ) {
      return this.stellarFrameTransition.transition;
    }
    if (
      this.localAtlasTransition &&
      isLocalSolarLevel(this.atlasLevel) &&
      isAtlasTransitionInOverlap(this.localAtlasTransition)
    ) {
      return this.localAtlasTransition;
    }
    const candidates =
      this.atlasLevel === "solar"
        ? [this.solarStellarTransition]
        : this.atlasLevel === "stellar"
          ? [this.stellarGalacticTransition, this.solarStellarTransition]
          : this.atlasLevel === "galactic"
            ? [this.galacticLocalGroupTransition, this.stellarGalacticTransition]
            : this.atlasLevel === "local-group"
              ? [this.localGroupLocalVolumeTransition, this.galacticLocalGroupTransition]
              : this.atlasLevel === "local-volume"
                ? [this.localVolumeClusterTransition, this.localGroupLocalVolumeTransition]
                : this.atlasLevel === "galaxy-cluster"
                  ? [this.clusterSuperclusterTransition, this.localVolumeClusterTransition]
                  : this.atlasLevel === "supercluster-basin"
                    ? [this.superclusterCosmicWebTransition, this.clusterSuperclusterTransition]
                    : this.atlasLevel === "nearby-cosmic-web"
                      ? [this.cosmicWebSurveyTransition, this.superclusterCosmicWebTransition]
                      : this.atlasLevel === "cosmological-survey"
                        ? [this.surveyUniverseTransition, this.cosmicWebSurveyTransition]
                        : this.atlasLevel === "observable-universe"
                          ? [this.surveyUniverseTransition]
                          : [];
    for (const transition of candidates) {
      const sample =
        source === "camera"
          ? createAtlasTransition(
              transition.from,
              transition.to,
              this.cameraTransitionProgress[transition.from] ?? 0,
            )
          : transition;
      if (isAtlasTransitionInOverlap(sample)) return sample;
    }
    return null;
  }

  private getVisibleModelSampleCounts() {
    if (this.atlasLevel === "galactic" && this.hostChain.galaxyId !== "milky-way") {
      return [this.smcCepheidDensity.visible ? SMC_CEPHEID_DENSITY_SAMPLE_COUNT : 0];
    }
    const counts = [
      this.superclusterBasinLayer.getVisibleSampleCount(),
      this.nearbyCosmicWebLayer.getVisibleSampleCount(),
      this.cosmologicalSurveyLayer.getVisibleModelSampleCount(),
      this.observableUniverseLayer.getVisibleDeepTimeSampleCount(),
      this.asteroidBelt.visible && this.localStellarSystemId === "sun"
        ? this.asteroidBelt.geometry.attributes.position.count
        : 0,
      this.kuiperBelt.visible ? this.kuiperBelt.geometry.attributes.position.count : 0,
      this.galacticDensity.visible && this.hostChain.galaxyId === "milky-way"
        ? this.galacticDensity.geometry.attributes.position.count
        : 0,
      this.satelliteCatalogPoints.visible ? this.satellitePointIds.length : 0,
    ];
    for (const runtime of this.galaxyRuntimes.values()) {
      if (runtime.reconstruction) counts.push(runtime.reconstruction.sampleCount);
    }
    if (this.oortCloudRoot.visible) {
      this.oortCloudRoot.traverse((object) => {
        if (object instanceof Points && object.visible) {
          counts.push(object.geometry.attributes.position.count);
        }
      });
    }
    return counts;
  }

  private createSolarObjects() {
    const sharedGeometry = new SphereGeometry(1, 96, 64);
    const pickGeometry = new SphereGeometry(1, 12, 8);

    for (const definition of SOLAR_OBJECTS) {
      // The long tail of irregular satellites is rendered by one shared point
      // layer. Keeping those records out of the object runtime is what lets the
      // same catalog/render split scale to systems with thousands of bodies.
      if (isCatalogPointSatellite(definition.id)) continue;
      const visual = SOLAR_VISUALS[definition.id];
      const trueSurface = getSurfaceProfile(visual, "true");
      const overviewSurface = getSurfaceProfile(visual, "overview");
      const surfaceTextureUrls =
        trueSurface || overviewSurface
          ? {
              true: trueSurface?.textureUrl,
              overview: overviewSurface?.textureUrl,
            }
          : undefined;
      const stellarVisual =
        definition.id === "sun"
          ? createResolvedStarVisual({
              surface: getStellarSurfaceDetail(this.scaleMode),
              tint: SUN_SURFACE_COLORS[this.scaleMode],
              radius: 1,
              seed: "sun",
              temperatureKelvin: 5_772,
              segments: 96,
              effects: this.starEffects,
              appearance: SUN_RESOLVED_STAR_APPEARANCE,
            })
          : undefined;
      const mesh =
        stellarVisual?.photosphere ??
        (isMissionReplaySpacecraftId(definition.id)
          ? createSpacecraftSilhouette(definition.id)
          : undefined) ??
        new Mesh(
          definition.type === "spacecraft"
            ? new BoxGeometry(1.65, 0.72, 0.55)
            : definition.type === "comet" && definition.id !== "67p"
              ? createGenericCometNucleusGeometry()
              : sharedGeometry.clone(),
          new MeshStandardMaterial({
            color: new Color(getSolarBodyNaturalMaterialColor(definition.color, false)),
            map: null,
            roughness: 0.86,
            metalness: 0.02,
          }),
        );
      if (stellarVisual) {
        stellarVisual.setOpacity(1);
        mesh.add(stellarVisual.corona);
      }
      const stellarGlow = stellarVisual?.distantGlow;
      const pickProxy = new Mesh(
        pickGeometry.clone(),
        new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      );
      const label = this.createLabel(definition.name);
      const axis = this.createAxis(definition.id, visual?.axialTiltDegrees ?? 0);
      axis.visible = this.axesVisible && hasSolarRotationAxis(definition.id);
      const atmosphere = visual?.atmosphere
        ? createAtmosphereVisual({
            color: visual.atmosphere.color,
            opacity: visual.atmosphere.opacity,
            lightPosition: this.sunLight.position,
            widthSegments: 96,
            heightSegments: 64,
          })
        : undefined;
      const nightTextureUrl = visual?.nightSurface?.textureUrl;
      const nightSurface = nightTextureUrl
        ? createNightSurfaceVisual({
            texture: this.loadSolarTexture(nightTextureUrl),
            lightPosition: this.sunLight.position,
          })
        : undefined;
      const cloudProfile = visual?.cloudLayer;
      const cloudTextureUrl = cloudProfile?.textureUrl;
      const cloudLayer = cloudProfile
        ? createCloudLayerVisual({
            texture: this.loadSolarTexture(cloudProfile.textureUrl),
            lightPosition: this.sunLight.position,
            scale: this.scaleMode === "true" ? cloudProfile.trueScale : cloudProfile.readableScale,
          })
        : undefined;
      let rings: Mesh | undefined;

      const tiltQuaternion = new Quaternion().setFromAxisAngle(
        TILT_AXIS,
        ((visual?.axialTiltDegrees ?? 0) * Math.PI) / 180,
      );
      const observedPole = solarRotationPole(definition.id);
      if (observedPole) tiltQuaternion.setFromUnitVectors(SPHERE_NORTH, observedPole);
      axis.quaternion.copy(tiltQuaternion);
      mesh.quaternion.copy(tiltQuaternion);
      if (definition.type === "spacecraft" && !isMissionReplaySpacecraftId(definition.id)) {
        mesh.rotateY(0.42);
        mesh.rotateZ(-0.24);
        mesh.userData.representation = "Simplified human-made object silhouette";
      }
      atmosphere?.mesh.quaternion.copy(tiltQuaternion);
      if (nightSurface) mesh.add(nightSurface.mesh);
      if (cloudLayer) mesh.add(cloudLayer.root);

      mesh.userData.objectId = definition.id;
      if (definition.id === "67p") this.loadCometNucleus(mesh);
      pickProxy.userData.objectId = definition.id;
      this.solarDetailsRoot.add(mesh, axis);
      this.worldRoot.add(pickProxy, label);
      if (stellarGlow) this.solarDetailsRoot.add(stellarGlow);
      if (atmosphere) this.solarDetailsRoot.add(atmosphere.mesh);

      let ringTextureUrl: string | undefined;
      if (visual?.rings) {
        const ringGeometry = new RingGeometry(
          visual.rings.innerRadius,
          visual.rings.outerRadius,
          256,
        );
        this.mapRingTextureRadially(
          ringGeometry,
          visual.rings.innerRadius,
          visual.rings.outerRadius,
        );
        rings = new Mesh(
          ringGeometry,
          new MeshBasicMaterial({
            color: new Color("#ffffff"),
            map:
              visual.rings.kind === "reconstructed radial map"
                ? null
                : this.createProceduralRingTexture(visual.rings),
            transparent: true,
            opacity: 1,
            alphaTest: 0.01,
            side: DoubleSide,
            depthWrite: false,
          }),
        );
        const axisDirection = SPHERE_NORTH.clone().applyQuaternion(tiltQuaternion).normalize();
        rings.quaternion.setFromUnitVectors(RING_NORMAL, axisDirection);
        if (visual.rings.kind === "reconstructed radial map") {
          ringTextureUrl = visual.rings.textureUrl;
        }
        this.solarDetailsRoot.add(rings);
      }

      this.registerPickProxy(pickProxy, label);
      this.objectRuntimes.set(definition.id, {
        definition,
        cameraClearance: {
          overview: getSolarCameraClearanceDistance(definition, "overview"),
          true: getSolarCameraClearanceDistance(definition, "true"),
        },
        mesh,
        pickProxy,
        label,
        axis,
        baseOrientation: tiltQuaternion,
        surfaceTextureUrls,
        surfaceTextures: surfaceTextureUrls ? {} : undefined,
        atmosphere,
        nightSurface,
        nightTextureUrl,
        cloudLayer,
        cloudTextureUrl,
        rings,
        ringTextureUrl,
        stellarGlow,
        stellarVisual,
        stellarTint:
          definition.id === "sun"
            ? new Color(SUN_SURFACE_COLORS[this.scaleMode]).getHexString()
            : undefined,
      });
    }

    sharedGeometry.dispose();
    pickGeometry.dispose();
    this.syncSolarTexturesForCurrentScale();
    this.updateSolarObjects();
  }

  private loadCometNucleus(mesh: Mesh) {
    new GLTFLoader().load("/assets/comet-67p/67p-navcam.glb", (gltf) => {
      if (this.disposed) {
        gltf.scene.traverse((child) => {
          if (child instanceof Mesh) {
            child.geometry.dispose();
            const materials = Array.isArray(child.material) ? child.material : [child.material];
            materials.forEach((material) => material.dispose());
          }
        });
        return;
      }
      const bounds = new Box3().setFromObject(gltf.scene);
      const center = bounds.getCenter(new Vector3());
      const size = bounds.getSize(new Vector3());
      const maxExtent = Math.max(size.x, size.y, size.z);
      if (!(maxExtent > 0)) return;
      gltf.scene.position.sub(center);
      gltf.scene.traverse((child) => {
        if (child instanceof Mesh) {
          const oldMaterials = Array.isArray(child.material) ? child.material : [child.material];
          oldMaterials.forEach((material) => material.dispose());
          child.material = new MeshStandardMaterial({ color: "#403b37", roughness: 1 });
        }
      });
      const scaled = new Group();
      scaled.scale.setScalar(2 / maxExtent);
      scaled.add(gltf.scene);
      mesh.add(scaled);
      if (mesh.material instanceof MeshStandardMaterial) mesh.material.visible = false;
    });
  }

  private loadSolarTexture(url: string) {
    const cached = this.solarTexturesByUrl.get(url);
    if (cached) return cached;

    const texture = this.solarTextureLoader.load(url, (loaded) => {
      loaded.colorSpace = SRGBColorSpace;
    });
    texture.colorSpace = SRGBColorSpace;
    this.solarTexturesByUrl.set(url, texture);
    return texture;
  }

  private syncSolarTexturesForCurrentScale() {
    if (this.solarRuntimeDormant) return;

    const requiredUrls = new Set<string>();
    for (const runtime of this.objectRuntimes.values()) {
      const surfaceUrl = runtime.surfaceTextureUrls?.[this.scaleMode];
      const moonAsset = getIllustrativeMoonSurfaceAsset(runtime.definition, this.scaleMode);
      const surfaceTexture = surfaceUrl
        ? this.loadSolarTexture(surfaceUrl)
        : moonAsset ? this.exoplanetSurfaceTextures.get(moonAsset) ?? undefined : undefined;
      if (surfaceUrl) requiredUrls.add(surfaceUrl);
      runtime.surfaceTextures = runtime.surfaceTextureUrls || runtime.definition.type === "moon"
        ? { [this.scaleMode]: surfaceTexture }
        : undefined;
      if (runtime.mesh.material instanceof MeshStandardMaterial && runtime.surfaceTextures) {
        runtime.mesh.material.map = surfaceTexture ?? null;
        runtime.mesh.material.needsUpdate = true;
      }

      if (runtime.ringTextureUrl) {
        requiredUrls.add(runtime.ringTextureUrl);
        if (runtime.rings?.material instanceof MeshBasicMaterial) {
          runtime.rings.material.map = this.loadSolarTexture(runtime.ringTextureUrl);
          runtime.rings.material.needsUpdate = true;
        }
      }
      if (runtime.nightTextureUrl && runtime.nightSurface) {
        const nightTexture = this.loadSolarTexture(runtime.nightTextureUrl);
        requiredUrls.add(runtime.nightTextureUrl);
        runtime.nightSurface.setTexture(nightTexture);
      }
      if (runtime.cloudTextureUrl && runtime.cloudLayer) {
        const cloudTexture = this.loadSolarTexture(runtime.cloudTextureUrl);
        requiredUrls.add(runtime.cloudTextureUrl);
        runtime.cloudLayer.setTexture(cloudTexture);
      }
    }

    for (const [url, texture] of this.solarTexturesByUrl) {
      if (requiredUrls.has(url)) continue;
      texture.dispose();
      this.solarTexturesByUrl.delete(url);
    }
  }

  private releaseSolarTextures() {
    for (const runtime of this.objectRuntimes.values()) {
      if (runtime.mesh.material instanceof MeshStandardMaterial && runtime.surfaceTextureUrls) {
        runtime.mesh.material.map = null;
        runtime.mesh.material.needsUpdate = true;
        runtime.surfaceTextures = {};
      }
      if (runtime.ringTextureUrl && runtime.rings?.material instanceof MeshBasicMaterial) {
        runtime.rings.material.map = null;
        runtime.rings.material.needsUpdate = true;
      }
    }
    for (const texture of this.solarTexturesByUrl.values()) texture.dispose();
    this.solarTexturesByUrl.clear();
  }

  private syncSolarRuntimeLifecycle() {
    if (this.hostChain.localStructureId) {
      this.setSolarRuntimeDormant(true);
      return;
    }
    const action = getSolarRuntimeLifecycleAction(
      this.solarRuntimeDormant,
      this.atlasLevel,
      this.localStellarSystemId,
    );
    if (action === "none") return;
    this.setSolarRuntimeDormant(action === "suspend");
  }

  private setSolarRuntimeDormant(dormant: boolean) {
    if (dormant === this.solarRuntimeDormant) return;

    this.solarRuntimeDormant = dormant;
    this.solarDetailsRoot.visible = !dormant;
    this.orbitGuideUpdateElapsed = 0;
    this.trailUpdateElapsed = 0;
    if (dormant) {
      for (const runtime of this.objectRuntimes.values()) {
        if (runtime.spacecraftModel) {
          runtime.spacecraftModel.visible = false;
          runtime.spacecraftModel.removeFromParent();
        }
        runtime.pickProxy.visible = false;
        runtime.label.visible = false;
      }
      this.rebuildOrbits();
      this.releaseSolarTextures();
      this.satelliteCatalogPoints.visible = false;
      this.selectedCatalogSatelliteMarker.visible = false;
      this.satellitePointIds = [];
      this.satelliteCatalogPoints.geometry.setDrawRange(0, 0);
      return;
    }

    this.physicalPositions = this.calculatePhysicalPositions();
    this.syncSolarTexturesForCurrentScale();
    this.updateSolarObjects();
    this.rebuildOrbits();
    this.updateOrbitVisibility();
    this.updateOuterSolarLayers();
  }

  private createSatelliteCatalogPoints() {
    const capacity = SATELLITE_CATALOG_RECORDS.filter((record) =>
      isCatalogPointSatellite(record.id),
    ).length;
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(capacity * 3, 3));
    geometry.setDrawRange(0, 0);
    const points = new Points(
      geometry,
      new PointsMaterial({
        color: new Color("#8fdff5"),
        size: 3,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      }),
    );
    points.visible = false;
    points.frustumCulled = false;
    points.userData.catalogLayer = "satellites";
    return points;
  }

  private createSelectedCatalogSatelliteMarker() {
    const marker = new Mesh(
      new SphereGeometry(1, 16, 12),
      new MeshBasicMaterial({
        color: new Color("#d9fbff"),
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    marker.visible = false;
    marker.renderOrder = 6;
    marker.userData.representation = "Selected catalog satellite navigation marker";
    return marker;
  }

  private updateSatelliteCatalogPoints() {
    this.updateSelectedCatalogSatelliteMarker();
    const visible =
      !this.smallBodyEncounter && this.atlasLevel === "planetary" && Boolean(this.localSystemId);
    if (!visible) {
      this.satelliteCatalogPoints.visible = false;
      this.satellitePointIds = [];
      this.satelliteCatalogPoints.geometry.setDrawRange(0, 0);
      return;
    }

    const positionAttribute = this.satelliteCatalogPoints.geometry.attributes
      .position as Float32BufferAttribute;
    const pointIds: string[] = [];
    for (const record of SATELLITE_CATALOG_RECORDS) {
      const object = SOLAR_OBJECTS_BY_ID.get(record.id);
      if (
        !isCatalogPointSatellite(record.id) ||
        record.systemId !== this.localStellarSystemId ||
        !object ||
        !isSolarObjectInTopologySystem(object.id, this.localSystemId ?? "") ||
        !this.isCategorizedSolarObjectVisible(object)
      ) {
        continue;
      }
      const position = this.getObjectDisplayPosition(object).sub(this.originOffset);
      const index = pointIds.length;
      positionAttribute.setXYZ(index, position.x, position.y, position.z);
      pointIds.push(record.id);
    }
    positionAttribute.needsUpdate = true;
    this.satellitePointIds = pointIds;
    this.satelliteCatalogPoints.geometry.setDrawRange(0, pointIds.length);
    this.satelliteCatalogPoints.visible = pointIds.length > 0;
  }

  private updateSelectedCatalogSatelliteMarker() {
    const object = isCatalogPointSatellite(this.selectedId)
      ? SOLAR_OBJECTS_BY_ID.get(this.selectedId)
      : undefined;
    const visible =
      Boolean(object) &&
      !this.smallBodyEncounter &&
      this.localStellarSystemId === "sun" &&
      (this.atlasLevel === "planetary" || this.atlasLevel === "body");
    this.selectedCatalogSatelliteMarker.visible = visible;
    if (!visible || !object) return;

    const position = this.getObjectDisplayPosition(object);
    const distance = this.getAbsoluteCameraPosition().distanceTo(position);
    const screenRadius =
      worldSizeForScreenPixels(
        distance,
        this.camera.fov,
        Math.max(this.container.clientHeight, 1),
        SELECTED_CATALOG_SATELLITE_DIAMETER_PX,
      ) * 0.5;
    if (this.selectedCatalogSatelliteMarker.material instanceof MeshBasicMaterial) {
      this.selectedCatalogSatelliteMarker.material.color.set(
        getSolarBodyNaturalMaterialColor(object.color, false),
      );
    }
    this.selectedCatalogSatelliteMarker.position.copy(position).sub(this.originOffset);
    this.selectedCatalogSatelliteMarker.scale.setScalar(
      Math.max(getDisplayRadius(object, this.scaleMode), screenRadius),
    );
  }

  private updateSmallBodyEncounterVisual() {
    const encounter = this.smallBodyEncounter;
    if (!encounter) return;
    encounter.visual.mesh.position
      .copy(this.getObjectDisplayPosition(encounter.object))
      .sub(this.originOffset);
    encounter.visual.mesh.visible = true;
    const asset = getIllustrativeMoonSurfaceAsset(encounter.object, this.scaleMode);
    const texture = asset ? this.exoplanetSurfaceTextures.get(asset) : null;
    const material = encounter.visual.mesh.material;
    const map = texture ?? encounter.visual.originalTexture;
    if (material.map !== map) {
      material.map = map;
      material.needsUpdate = true;
    }
    material.color.set(texture ? encounter.object.color : "#ffffff");

    const parentRuntime = this.objectRuntimes.get(encounter.parent.id);
    if (parentRuntime) {
      parentRuntime.mesh.visible = true;
      if (parentRuntime.rings) parentRuntime.rings.visible = true;
    }
  }

  private applySmallBodyEncounterLayerOverrides() {
    const encounter = this.smallBodyEncounter;
    if (!encounter) return;
    this.orbitsRoot.visible = false;
    this.orbitTrailsRoot.visible = false;
    this.spacecraftTrailsRoot.visible = false;
    this.constellationFiguresRoot.visible = false;
    this.satelliteCatalogPoints.visible = false;
    this.selectedCatalogSatelliteMarker.visible = false;
    for (const runtime of this.objectRuntimes.values()) runtime.label.visible = false;
    const selectedRuntime = this.objectRuntimes.get(encounter.object.id);
    if (selectedRuntime) {
      selectedRuntime.mesh.visible = false;
      selectedRuntime.axis.visible = false;
      if (selectedRuntime.atmosphere) selectedRuntime.atmosphere.mesh.visible = false;
      if (selectedRuntime.rings) selectedRuntime.rings.visible = false;
    }
  }

  private getSpacecraftModelLoader() {
    if (this.spacecraftModelLoader) return this.spacecraftModelLoader;

    this.spacecraftDracoLoader = new DRACOLoader();
    this.spacecraftDracoLoader.setDecoderPath("/assets/draco/");
    this.spacecraftModelLoader = new GLTFLoader();
    this.spacecraftModelLoader.setDRACOLoader(this.spacecraftDracoLoader);
    return this.spacecraftModelLoader;
  }

  private ensureSpacecraftModelLoaded(id: SpacecraftId) {
    const runtime = this.objectRuntimes.get(id);
    if (
      !runtime ||
      runtime.spacecraftModel ||
      this.spacecraftModelLoads.has(id) ||
      this.failedSpacecraftModelLoads.has(id)
    ) {
      return;
    }

    const pending = this.loadSpacecraftModel(id)
      .catch((error: unknown) => {
        this.failedSpacecraftModelLoads.add(id);
        console.warn(`Failed to load spacecraft model for ${id}; keeping marker fallback.`, error);
      })
      .finally(() => this.spacecraftModelLoads.delete(id));
    this.spacecraftModelLoads.set(id, pending);
  }

  private async loadSpacecraftModel(id: SpacecraftId) {
    const runtime = this.objectRuntimes.get(id);
    if (!runtime) return;

    const profile = SPACECRAFT_MODEL_PROFILES[id];
    let source = this.spacecraftModelSources.get(profile.localUrl);
    if (!source) {
      source = this.getSpacecraftModelLoader()
        .loadAsync(profile.localUrl)
        .then((gltf) => gltf.scene);
      this.spacecraftModelSources.set(profile.localUrl, source);
    }

    const content = (await source).clone(true);
    if (this.disposed) return;

    const bounds = new Box3().setFromObject(content);
    const size = bounds.getSize(new Vector3());
    const centre = bounds.getCenter(new Vector3());
    const normalization = new Group();
    content.position.copy(centre).multiplyScalar(-1);
    normalization.add(content);
    normalization.scale.setScalar(2 / Math.max(size.x, size.y, size.z, 1e-9));

    const model = new Group();
    model.add(normalization);
    model.visible = false;
    model.userData.objectId = id;
    model.userData.representation = `${profile.author} 3D spacecraft model`;
    runtime.spacecraftModel = model;
    const part = profile.separablePart;
    const node = part && content.getObjectByName(part.nodeName);
    if (part && node) {
      runtime.spacecraftSeparablePart = {
        node,
        attachedPosition: node.position.clone(),
        travelOffset: new Vector3(...part.travelOffset),
      };
    }
    this.updateSpacecraftVisuals();
  }

  private createSpacecraftTrails() {
    for (const runtime of this.objectRuntimes.values()) {
      const { id, color } = runtime.definition;
      if (!isSpacecraftId(id)) continue;
      const trails = getSpacecraftMotionPaths(id).map((path) => {
        const { startTimeMs, samples } = buildSpacecraftMotionPathSamples(id, path);
        const trail = createSpacecraftTrajectoryTrail(
          id,
          new Color(getSolarOrbitTrailColor(color)),
          this.atlasVisualSettings.orbit,
          Math.max(runtime.mesh.scale.x * 0.2, 0.00002),
          samples,
        );
        this.spacecraftTrailsRoot.add(trail.mesh);
        this.trailBufferUpdates += 1;
        this.trailBufferReallocations += 1;
        this.trailBufferUploadedBytes += trail.uploadedBytes;
        return { path, startTimeMs, trail };
      });
      if (trails.length > 0) this.spacecraftMotionTrails.set(id, trails);
    }

    for (const id of ORBITAL_OBSERVATORY_IDS) {
      this.spacecraftOrbitGuideSamples.set(
        id,
        this.spacecraftMotionTrails.get(id)?.[0]?.trail.samples ??
          buildSpacecraftTrajectorySamples(id),
      );
    }
  }

  private createStellarObjects() {
    const pickGeometry = new SphereGeometry(1, 10, 8);
    const coreTexture = this.getSharedStellarMarkerTexture();
    const haloTexture = this.getSharedStellarHaloTexture();

    for (const definition of STELLAR_OBJECTS) {
      const position = getStellarPosition(definition);
      const brightnessBin = getStellarBrightnessBin(getStellarDisplayMagnitude(definition));
      const pickProxy = new Mesh(
        pickGeometry.clone(),
        new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      );
      const visual = this.createStellarRuntimeVisual(definition);
      const { photosphere, corona, distantGlow } = visual;
      const marker = definition.fictional
        ? new Sprite(
            new SpriteMaterial({
              color: getMeowsaStarColor(),
              map: this.getSharedStellarMarkerTexture(),
              transparent: true,
              depthWrite: false,
              toneMapped: false,
            }),
          )
        : undefined;
      const label = this.createLabel(definition.name);
      pickProxy.userData.objectId = definition.id;
      this.worldRoot.add(distantGlow, corona, photosphere, pickProxy, label);
      if (marker) this.worldRoot.add(marker);
      this.registerPickProxy(pickProxy, label);
      this.stellarRuntimes.set(definition.id, {
        definition,
        position,
        brightnessBin,
        photosphere,
        corona,
        pickProxy,
        label,
        marker,
        lod: getStellarLod(0),
        visual,
      });
    }

    pickGeometry.dispose();
    const positionsByBin: Vector3[][] = [[], [], []];
    const colorsByBin: Color[][] = [[], [], []];
    const objectIdsByBin: string[][] = [[], [], []];
    const magnitudesByBin: number[][] = [[], [], []];
    // Keep the curated stars first in every bin. The remaining instances only
    // contribute light once the constellation handoff to L3 begins.
    const richCatalogueStars = [...STELLAR_OBJECTS, ...CONSTELLATION_FIGURE_STELLAR_OBJECTS];
    const curatedCounts = positionsByBin.map(() => 0);
    for (const [index, definition] of richCatalogueStars.entries()) {
      const family = index < STELLAR_OBJECTS.length ? "curated" : "constellation";
      const brightnessBin = getRichCatalogueBrightnessBin(
        family,
        getStellarDisplayMagnitude(definition),
      );
      if (family === "curated") curatedCounts[brightnessBin]++;
      positionsByBin[brightnessBin].push(getStellarPosition(definition));
      colorsByBin[brightnessBin].push(getStellarColor(definition));
      objectIdsByBin[brightnessBin].push(definition.id);
      magnitudesByBin[brightnessBin].push(getStellarDisplayMagnitude(definition));
    }

    return positionsByBin.map((positions, index) => {
      const halo = new InstancedMesh(
        new PlaneGeometry(1, 1),
        new MeshBasicMaterial({
          color: "#ffffff",
          map: haloTexture,
          transparent: true,
          opacity: 0,
          alphaTest: 0.004,
          depthWrite: false,
          blending: AdditiveBlending,
          side: DoubleSide,
          toneMapped: false,
          vertexColors: true,
        }),
        positions.length,
      );
      const core = new InstancedMesh(
        new PlaneGeometry(1, 1),
        new MeshBasicMaterial({
          color: "#ffffff",
          map: coreTexture,
          transparent: true,
          opacity: 0.94,
          alphaTest: 0.02,
          depthWrite: false,
          blending: AdditiveBlending,
          side: DoubleSide,
          toneMapped: false,
          vertexColors: true,
        }),
        positions.length,
      );
      colorsByBin[index].forEach((color, instanceIndex) => {
        halo.setColorAt(instanceIndex, color);
        core.setColorAt(instanceIndex, color);
      });
      if (halo.instanceColor) halo.instanceColor.needsUpdate = true;
      if (core.instanceColor) core.instanceColor.needsUpdate = true;
      halo.frustumCulled = false;
      halo.renderOrder = 2;
      core.frustumCulled = false;
      core.renderOrder = 3;
      return {
        core,
        halo,
        curatedCount: curatedCounts[index],
        positions,
        objectIds: objectIdsByBin[index],
        baseColors: colorsByBin[index],
        apparentMagnitudes: Float32Array.from(magnitudesByBin[index]),
        displayPositions: positions.map((position) => position.clone()),
        pointWeights: new Float32Array(positions.length),
        screenX: new Float32Array(positions.length),
        screenY: new Float32Array(positions.length),
        densityEnergy: new Float32Array(positions.length),
      };
    });
  }

  private createKnownStellarSystems() {
    for (const system of KNOWN_STELLAR_SYSTEMS) {
      const components = getCurrentSystemComponentModels(system.id);
      const stars = getCurrentSystemStars(system.id);
      const topology = this.getTopologyDrivenKnownSystem(system.id);
      if (stars.length > 1) {
        const systemLabel = this.createLabel(system.name);
        systemLabel.visible = false;
        this.stellarSystemLabels.set(system.id, systemLabel);
        this.worldRoot.add(systemLabel);
      }
      for (const star of stars) {
        const runtime = this.stellarRuntimes.get(star.id);
        if (!runtime) continue;
        if (!this.stellarSystemLights.has(star.id)) {
          const light = new PointLight(getStellarColor(runtime.definition), 0, 0, 0);
          light.visible = true;
          this.stellarSystemLights.set(star.id, light);
          this.worldRoot.add(light);
        }
      }
      if (topology) {
        for (const relation of topology.orbits) {
          const node = topology.nodes.find(({ id }) => id === relation.orbiterId);
          if (
            !node ||
            node.kind === "system-reference" ||
            (node.kind === "body" && (node.objectId === null || node.bodyKind === "planet")) ||
            relation.geometry.kind === "unknown" ||
            relation.geometry.kind === "n-body"
          )
            continue;
          const star =
            node.kind === "body" && node.objectId
              ? this.stellarRuntimes.get(node.objectId)
              : undefined;
          if (node.kind === "body" && !star) continue;
          const orbit = this.createCataloguedOrbitLine(
            relation,
            star ? getStellarColor(star.definition) : new Color("#9ebbd5"),
          );
          orbit.userData.objectId =
            node.kind === "body" ? node.objectId : stellarTopologyTargetId(system.id, node.id);
          this.stellarComponentOrbitsRoot.add(orbit);
          this.registerStellarOrbit({
            systemId: system.id,
            centreNodeId: relation.centreId,
            projectedOrbiterNodeId:
              relation.geometry.kind === "projected-separation" ? relation.orbiterId : undefined,
            orbitId: relation.id,
            orbit,
          });
        }
        continue;
      }
      for (const component of components) {
        const runtime = this.stellarRuntimes.get(component.id);
        if (!runtime) continue;
        const relation = getCurrentComponentOrbit(component.id);
        if (relation?.geometry.kind !== "keplerian") continue;
        const orbit = this.createCataloguedOrbitLine(relation, getStellarColor(runtime.definition));
        orbit.userData.objectId = component.id;
        this.stellarComponentOrbitsRoot.add(orbit);
        this.registerStellarOrbit({ systemId: system.id, orbitId: relation.id, orbit });
      }
    }
    for (const definition of getAllCurrentExoplanets()) this.createExoplanetRuntime(definition);
    for (const { host } of EXOMOON_SYSTEMS) {
      this.createExoplanetRuntime(host);
      for (const moon of getCurrentSystemExomoons(host.id)) this.createExoplanetRuntime(moon);
      const hostLight = new PointLight(host.color, 0, 0, 0);
      this.stellarSystemLights.set(host.id, hostLight);
      this.worldRoot.add(hostLight);
    }
    this.updateKnownStellarSystems();
  }

  private registerStellarOrbit(runtime: StellarOrbitRuntime) {
    this.stellarOrbitRuntimes.push(runtime);
    const star = this.stellarRuntimes.get(runtime.orbit.userData.objectId);
    if (!star || runtime.projectedOrbiterNodeId) return;
    // Reuse the guide's ordered samples, including custom observer-sky paths.
    // Reconstructing a generic ellipse here would rotate S-star trails incorrectly.
    const positions = runtime.orbit.geometry.getAttribute("position");
    if (!positions || positions.count < 6) return;
    const path: Vector3[] = [];
    for (let index = 0; index < positions.count; index += 2) {
      path.push(new Vector3().fromBufferAttribute(positions, index));
    }
    path.push(new Vector3().fromBufferAttribute(positions, positions.count - 1));
    const mesh = new Mesh(
      new BufferGeometry(),
      createOrbitTrailMaterial(this.atlasVisualSettings.orbit.trailOpacity),
    );
    mesh.visible = false;
    mesh.renderOrder = 4;
    mesh.userData.objectId = star.definition.id;
    mesh.userData.orbitTrail = true;
    runtime.trail = {
      mesh,
      path,
      color: getStellarColor(star.definition),
      lastHeadOffset: new Vector3(),
    };
    this.stellarOrbitTrailsRoot.add(mesh);
    // A newly materialized system must upload even if the clock is paused.
    this.lastStellarTrailUpdateKey = null;
    this.stellarTrailUpdateElapsed = Number.POSITIVE_INFINITY;
  }

  private createExoplanetRuntime(
    definition: ExtrasolarBody,
    orbitGeometry?: KeplerianOrbitGeometry,
  ) {
    if (this.exoplanetRuntimes.has(definition.id)) return;
    const physicalRadius = getExoplanetRadiusDisplayUnits(definition);
    const surface = definition.id === KOTIKA_PLANET_ID ? createKotikaSurfaceTexture() : undefined;
    const Surface = "cloudTreatment" in definition && definition.cloudTreatment
      ? MeshStandardNodeMaterial
      : MeshStandardMaterial;
    const opaqueMaterial = new Surface({
      color: new Color(surface ? "#ffffff" : definition.color),
      emissive: EXOMOON_SYSTEMS_BY_ID.has(definition.id) ? definition.color : 0,
      ...(surface ? { map: surface } : {}),
      roughness: 0.82,
      metalness: 0,
    });
    const fadeMaterial = opaqueMaterial.clone();
    fadeMaterial.transparent = true;
    fadeMaterial.opacity = 0;
    fadeMaterial.depthWrite = false;
    const mesh = new Mesh(new SphereGeometry(1, 32, 20), opaqueMaterial);
    mesh.scale.setScalar(physicalRadius);
    if (definition.id === KOTIKA_PLANET_ID) {
      addCatEars(mesh, "planet");
      setCatEarShadowsVisible(mesh, this.shadowsVisible);
    }
    const pickProxy = new Mesh(
      new SphereGeometry(1, 10, 8),
      new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    pickProxy.userData.objectId = definition.id;
    const label = this.createLabel(definition.name);
    let orbit: LineSegments | undefined;
    if ("semimajorAxisAu" in definition) {
      orbit = this.createKeplerianOrbitLine(
        definition.semimajorAxisAu,
        definition.eccentricity,
        new Color("#31576b"),
        0.55,
        orbitGeometry,
      );
      orbit.userData.objectId = definition.id;
      this.exoplanetOrbitsRoot.add(orbit);
    }
    this.worldRoot.add(mesh, pickProxy, label);
    this.registerPickProxy(pickProxy, label);
    this.exoplanetRuntimes.set(definition.id, {
      definition,
      canonicalSurface: surface,
      illustrativeSurface: null,
      position: new Vector3(),
      mesh,
      opaqueMaterial,
      fadeMaterial,
      pickProxy,
      label,
      orbit,
    });
  }

  private createCataloguedOrbitLine(relation: SystemOrbitRelation, color: Color) {
    if (relation.geometry.kind === "projected-separation") {
      const guide = createProjectedSeparationGuide(color);
      const separation = relation.geometry.separationAu.value;
      const label = this.createLabel(
        `≈${separation.toLocaleString("en-US", { maximumFractionDigits: 1 })} AU · projected separation`,
      );
      label.userData.projectedSeparationLabel = true;
      guide.add(label);
      return guide;
    }
    return this.createKeplerianOrbitLine(
      relation.geometry.kind === "keplerian" ? (relation.geometry.semimajorAxisAu?.value ?? 0) : 0,
      relation.geometry.kind === "keplerian" ? (relation.geometry.eccentricity?.value ?? 0) : 0,
      color,
      0.58,
      relation.geometry.kind === "keplerian" ? relation.geometry : undefined,
    );
  }

  private createKeplerianOrbitLine(
    semimajorAxisAu: number,
    eccentricity: number,
    color: Color,
    opacity: number,
    orientation?: KeplerianOrbitGeometry,
  ) {
    const orbitPositions: number[] = [];
    const orbitRadius = semimajorAxisAu * AU_DISPLAY_UNITS;
    const clampedEccentricity = Math.min(0.99, Math.max(0, eccentricity));
    const orbitMinorRadius = orbitRadius * Math.sqrt(1 - clampedEccentricity ** 2);
    const focusOffset = orbitRadius * clampedEccentricity;
    const segments = 256;
    for (let index = 0; index < segments; index += 1) {
      const from = (index / segments) * Math.PI * 2;
      const to = ((index + 1) / segments) * Math.PI * 2;
      const fromPoint = orientation
        ? orientCataloguedOrbitPoint(
            orientation,
            Math.cos(from) * orbitRadius - focusOffset,
            Math.sin(from) * orbitMinorRadius,
          )
        : {
            xAu: Math.cos(from) * orbitRadius - focusOffset,
            yAu: 0,
            zAu: Math.sin(from) * orbitMinorRadius,
          };
      const toPoint = orientation
        ? orientCataloguedOrbitPoint(
            orientation,
            Math.cos(to) * orbitRadius - focusOffset,
            Math.sin(to) * orbitMinorRadius,
          )
        : {
            xAu: Math.cos(to) * orbitRadius - focusOffset,
            yAu: 0,
            zAu: Math.sin(to) * orbitMinorRadius,
          };
      orbitPositions.push(
        fromPoint.xAu,
        fromPoint.yAu,
        fromPoint.zAu,
        toPoint.xAu,
        toPoint.yAu,
        toPoint.zAu,
      );
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(orbitPositions, 3));
    return new LineSegments(
      geometry,
      applyLocalObjectPrecision(new LineBasicNodeMaterial({ color, transparent: true, opacity })),
    );
  }

  private createStreamedGaiaPoints() {
    const position = createDynamicInstancedVec3Attribute(
      new Float32Array(GAIA_MAX_VISIBLE_SOURCES * 3),
    );
    const color = createDynamicInstancedVec3Attribute(
      new Float32Array(GAIA_MAX_VISIBLE_SOURCES * 3),
    );
    const positionAttribute = position.attribute;
    const colorAttribute = color.attribute;
    const pointSize = getGaiaPointSizePixels(this.scaleMode === "overview");
    const positionNode = position.node;
    const spectralColorNode = color.node;
    const material = new PointsNodeMaterial({
      color: "#ffffff",
      map: this.getSharedStellarMarkerTexture(),
      size: pointSize,
      sizeAttenuation: false,
      transparent: true,
      opacity: STREAMED_GAIA_POINT_STYLE.visualOpacity,
      alphaTest: 0.015,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    });
    material.positionNode = positionNode;
    material.colorNode = mul(materialColor, spectralColorNode);
    material.userData.spectralColorNode = material.colorNode;
    const core = new Sprite(material as unknown as Sprite["material"]);
    core.count = 0;
    core.frustumCulled = false;
    core.renderOrder = 3;
    core.visible = false;
    return { core, positionAttribute, colorAttribute };
  }

  private createGalacticDensityPoints() {
    const model = createGalacticDensityModel();
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(model.positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(model.colors, 3));
    const points = new Points(
      geometry,
      new PointsMaterial({
        size: this.scaleMode === "overview" ? 1.8 : 1.05,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        opacity: this.scaleMode === "overview" ? 0.34 : 0.2,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    points.frustumCulled = false;
    points.visible = false;
    points.userData.status = model.description;
    points.userData.sampleCount = model.sampleCount;
    return points;
  }

  private ensureMilkyWayVisualLoaded() {
    if (
      this.milkyWayVisual ||
      this.milkyWayVisualLoad ||
      this.milkyWayVisualLoadFailed ||
      this.disposed
    ) {
      return;
    }

    this.milkyWayVisualLoad = import("./milkyWayComparison")
      .then(({ createGaiaSkyBulgeMilkyWayVisual }) => createGaiaSkyBulgeMilkyWayVisual())
      .then(async (visual) => {
        if (this.disposed) {
          disposeDetachedMilkyWayVisual(visual);
          return;
        }

        const definition = LOCAL_GROUP_OBJECTS.find((object) => object.id === "milky-way");
        if (!definition) throw new Error("Milky Way catalog definition is unavailable");

        const placement = getGaiaSkyMilkyWayPlacement();
        visual.root.quaternion.copy(placement.orientation);
        visual.spinTarget.scale.copy(placement.sourceScale);
        visual.root.position.copy(getGalaxyPosition(definition)).sub(this.originOffset);
        visual.root.userData.status =
          "Gaia Sky 3.9 medium volume and billboards with a derived triaxial bulge.";
        visual.setOpacity?.(0);
        visual.root.visible = true;
        this.worldRoot.add(visual.root);
        visual.updateFacing?.(this.camera.quaternion);
        this.milkyWayVisual = visual;

        try {
          await this.renderer.compileAsync(visual.root, this.camera, this.scene);
        } catch (error) {
          console.warn("Milky Way shader precompile failed; using lazy compilation.", error);
        }
        if (this.disposed) return;

        visual.root.visible = false;
        this.updateStellarAppearance();
      })
      .catch((error) => {
        this.milkyWayVisualLoadFailed = true;
        console.warn("Gaia Sky Milky Way visual failed to load; keeping density fallback.", error);
      });
  }

  private createConstellationLayers() {
    this.constellationFigureSegments = [];
    const skyFigures = CONSTELLATION_SKY_FIGURES;
    const skyStarIds = new Set(skyFigures.flatMap((figure) => figure.segments.flat()));
    this.constellationSkyStarPositions = new Map(
      [...skyStarIds].flatMap((id) => {
        const star = CONSTELLATION_SKY_STARS_BY_ID.get(id);
        return star ? [[id, getConstellationSkyStarPosition(star)] as const] : [];
      }),
    );
    this.constellationSkyFigureSegments = skyFigures.flatMap((figure) =>
      figure.segments.flatMap(([from, to]) => {
        const fromPosition = this.constellationSkyStarPositions.get(from);
        const toPosition = this.constellationSkyStarPositions.get(to);
        return fromPosition && toPosition ? [{ from, to, fromPosition, toPosition }] : [];
      }),
    );
    const figurePositions = new Float32Array(this.constellationFigureSegments.length * 6);
    const skyFigurePositions = new Float32Array(this.constellationSkyFigureSegments.length * 6);
    const figureGeometry = new BufferGeometry();
    this.constellationFigurePositionAttribute = new Float32BufferAttribute(figurePositions, 3);
    figureGeometry.setAttribute("position", this.constellationFigurePositionAttribute);
    this.constellationFigureMaterial = new LineBasicMaterial({
      color: new Color("#6fe9ff"),
      transparent: true,
      opacity: 0.46,
      ...CONSTELLATION_DEPTH_POLICY,
      toneMapped: false,
    });
    const figures = new LineSegments(figureGeometry, this.constellationFigureMaterial);
    figures.frustumCulled = false;
    figures.renderOrder = -8;
    figures.userData.status = "Cultural line figures; connections are not physical bonds.";
    this.constellationFiguresRoot.add(figures);

    const skyFigureGeometry = new BufferGeometry();
    this.constellationSkyFigurePositionAttribute = new Float32BufferAttribute(
      skyFigurePositions,
      3,
    );
    skyFigureGeometry.setAttribute("position", this.constellationSkyFigurePositionAttribute);
    this.constellationSkyFigureMaterial = new LineBasicMaterial({
      color: new Color("#6fe9ff"),
      transparent: true,
      opacity: 0.36,
      ...CONSTELLATION_DEPTH_POLICY,
      toneMapped: false,
    });
    const skyFiguresLines = new LineSegments(
      skyFigureGeometry,
      this.constellationSkyFigureMaterial,
    );
    skyFiguresLines.frustumCulled = false;
    skyFiguresLines.renderOrder = -8;
    this.constellationFiguresRoot.add(skyFiguresLines);

    for (const figure of CONSTELLATION_SKY_FIGURES) {
      const label = this.createLabel(figure.name);
      label.material.depthTest = CONSTELLATION_DEPTH_POLICY.depthTest;
      label.material.depthWrite = CONSTELLATION_DEPTH_POLICY.depthWrite;
      label.renderOrder = -7;
      label.visible = false;
      this.constellationFiguresRoot.add(label);
      this.constellationSkyFigureLabels.push({
        figureId: figure.id,
        label,
        labelDirection: getConstellationSkyLabelDirection(
          figure.labelRaDegrees,
          figure.labelDecDegrees,
        ),
      });
    }

    this.constellationHighlight = new ConstellationHighlightLayer(
      this.getSharedStellarHaloTexture(),
      (name) => this.createLabel(name),
    );
    this.constellationFiguresRoot.add(this.constellationHighlight.root);
    this.updateConstellationVisualSettings();
    this.updateConstellationLayers();
  }

  private updateConstellationVisualSettings() {
    const settings = this.atlasVisualSettings.constellation;
    const emphasis = this.constellationHighlight?.activeId ? 0.25 : 1;
    if (this.constellationFigureMaterial) {
      this.constellationFigureMaterial.opacity = Math.min(
        1,
        0.46 * settings.lineBrightness * emphasis,
      );
    }
    if (this.constellationSkyFigureMaterial) {
      this.constellationSkyFigureMaterial.opacity = Math.min(
        1,
        0.36 * settings.lineBrightness * emphasis,
      );
    }
  }

  private updateConstellationLayers() {
    const figuresVisible = getConstellationFiguresVisible(
      this.atlasLevel,
      this.hostChain,
      this.constellationFiguresVisible,
    );
    this.constellationFiguresRoot.visible = figuresVisible;
    // Recompute the temporary emphasis after selection/clear without mutating source geometry.
    this.updateConstellationVisualSettings();
    const attribute = this.constellationFigurePositionAttribute;
    if (attribute && figuresVisible) {
      const from = new Vector3();
      const to = new Vector3();
      this.constellationFigureSegments.forEach((segment, index) => {
        const fromPosition =
          this.stellarRuntimes.get(segment.from)?.position ?? segment.fromPosition;
        const toPosition = this.stellarRuntimes.get(segment.to)?.position ?? segment.toPosition;
        this.getConstellationDisplayPosition(fromPosition, from);
        this.getConstellationDisplayPosition(toPosition, to);
        attribute.setXYZ(index * 2, from.x, from.y, from.z);
        attribute.setXYZ(index * 2 + 1, to.x, to.y, to.z);
      });
      attribute.needsUpdate = true;
    }
    const skyFigureAttribute = this.constellationSkyFigurePositionAttribute;
    if (skyFigureAttribute && figuresVisible) {
      const from = new Vector3();
      const to = new Vector3();
      this.constellationSkyFigureSegments.forEach((segment, index) => {
        this.getConstellationDisplayPosition(
          segment.fromPosition,
          from,
          !CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID.has(segment.from),
        );
        this.getConstellationDisplayPosition(
          segment.toPosition,
          to,
          !CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID.has(segment.to),
        );
        skyFigureAttribute.setXYZ(index * 2, from.x, from.y, from.z);
        skyFigureAttribute.setXYZ(index * 2 + 1, to.x, to.y, to.z);
      });
      skyFigureAttribute.needsUpdate = true;
    }
    const showConstellationLabels = figuresVisible && isLocalSolarLevel(this.atlasLevel);
    const cameraPosition = this.getAbsoluteCameraPosition();
    const cameraUp = SPHERE_NORTH.clone().applyQuaternion(this.camera.quaternion).normalize();
    for (const runtime of this.constellationSkyFigureLabels) {
      const labelPosition = this.getConstellationDisplayPosition(runtime.labelDirection);
      const distance = cameraPosition.distanceTo(labelPosition);
      const labelHeight = Math.max(distance * LABEL_HEIGHT_TO_DISTANCE * 0.68, 0.0002);
      const labelAspect = Number(runtime.label.userData.labelAspect ?? 0.25);
      runtime.label.position.copy(labelPosition);
      runtime.label.position.addScaledVector(cameraUp, labelHeight * 0.65);
      runtime.label.scale.set(labelHeight / labelAspect, labelHeight, 1);
      runtime.label.visible = showConstellationLabels;
      runtime.label.material.opacity =
        this.constellationHighlight?.activeId &&
        this.constellationHighlight.activeId !== `constellation-${runtime.figureId.toLowerCase()}`
          ? 0.2
          : 1;
    }
    if (this.constellationHighlight) {
      this.constellationHighlight.root.visible =
        Boolean(this.constellationHighlight.activeId) &&
        figuresVisible &&
        (isLocalSolarLevel(this.atlasLevel) || this.atlasLevel === "stellar");
      this.constellationHighlight.update(
        this.camera,
        this.originOffset,
        this.container.clientWidth,
        this.container.clientHeight,
        (id) => this.getConstellationDisplayPosition(this.constellationSkyStarPositions.get(id)!),
        undefined,
        this.isConstellationFigureStar(this.selectedId) ? this.selectedId : this.hoveredObjectId,
      );
    }
    this.constellationFiguresRoot.position.copy(this.originOffset).multiplyScalar(-1);
  }

  private getConstellationDisplayPosition(
    position: Vector3,
    output = new Vector3(),
    skyOnly = false,
  ) {
    const spatialBlend = skyOnly
      ? 0
      : this.atlasLevel === "galactic" ||
          this.atlasLevel === "local-group" ||
          this.atlasLevel === "local-volume" ||
          this.atlasLevel === "galaxy-cluster"
        ? 1
        : this.atlasLevel === "stellar"
          ? atlasBlendForDistance(
              this.getAbsoluteCameraPosition().length(),
              STELLAR_LEVEL_ENTER_DISTANCE,
              GALACTIC_LEVEL_ENTER_DISTANCE,
            )
          : 0;
    if (spatialBlend >= 1) return output.copy(position);

    const cameraPosition = this.getAbsoluteCameraPosition();
    return output
      .copy(position)
      .sub(cameraPosition)
      .normalize()
      .multiplyScalar(CONSTELLATION_SKY_RADIUS)
      .add(cameraPosition)
      .lerp(position, spatialBlend);
  }

  private isConstellationFigureStar(id: string) {
    return CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID.has(id);
  }

  private shouldProjectConstellationStar(id: string) {
    const system = this.getRuntimeSystemForObject(id);
    const isApproachedHost =
      this.stellarFrameTransition !== null &&
      (this.stellarFrameTransition.hostId === id ||
        this.stellarFrameTransition.hostId === system?.id);
    return (
      this.localStellarSystemId === "sun" && !isApproachedHost && this.isConstellationFigureStar(id)
    );
  }

  private createGalacticLandmarks() {
    const pickGeometry = new SphereGeometry(1, 12, 8);
    for (const definition of ATLAS_LANDMARKS) {
      const position = getGalacticLandmarkPosition(definition);
      const marker = new Sprite(
        new SpriteMaterial({
          map: this.createGalacticLandmarkTexture(definition),
          color: new Color(definition.landmarkType === "black-hole" ? "#ffffff" : definition.color),
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      marker.visible = false;
      markAtlasOverlay(marker);
      marker.renderOrder = definition.landmarkType === "black-hole" ? 9.5 : 3;

      const pickProxy = new Mesh(
        pickGeometry,
        new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      );
      pickProxy.userData.objectId = definition.id;
      pickProxy.visible = false;

      const label = this.createLabel(definition.name);
      label.visible = false;
      label.renderOrder = 10;
      this.worldRoot.add(marker, pickProxy, label);
      // The extended Sgr A region shares a centre with Sgr A*. It remains
      // selectable through the catalogue so its large proxy cannot mask Sgr A*.
      if (definition.landmarkType !== "radio-complex") this.registerPickProxy(pickProxy, label);
      this.galacticLandmarkRuntimes.set(definition.id, {
        definition,
        position,
        marker,
        pickProxy,
        label,
        markerRadius: 1,
      });
    }
  }

  private createGalacticLandmarkTexture(definition: GalacticLandmark) {
    if (definition.landmarkType === "black-hole") {
      return createBlackHoleMarkerTexture(definition.blackHole?.activity);
    }
    const size = 192;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    if (!context) return texture;

    const centre = size / 2;
    context.translate(centre, centre);
    if (definition.landmarkType === "radio-core") {
      context.fillStyle = "rgba(160,225,255,0.95)";
      context.beginPath();
      context.moveTo(0, -42);
      context.lineTo(42, 0);
      context.lineTo(0, 42);
      context.lineTo(-42, 0);
      context.closePath();
      context.fill();
    } else if (definition.landmarkType === "supernova-remnant") {
      const glow = context.createRadialGradient(0, 0, 6, 0, 0, 84);
      glow.addColorStop(0, "rgba(180,230,255,0.9)");
      glow.addColorStop(0.45, "rgba(130,215,225,0.6)");
      glow.addColorStop(0.72, "rgba(240,160,95,0.4)");
      glow.addColorStop(1, "rgba(240,160,95,0)");
      context.fillStyle = glow;
      context.fillRect(-centre, -centre, size, size);
    } else {
      context.strokeStyle = "rgba(115,223,255,0.78)";
      context.lineWidth = 7;
      context.setLineDash([14, 10]);
      context.beginPath();
      context.arc(0, 0, 67, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      context.strokeStyle = "rgba(115,223,255,0.3)";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(0, 0, 42, 0, Math.PI * 2);
      context.stroke();
    }
    texture.needsUpdate = true;
    return texture;
  }

  private ensureGalaxyPlate(runtime: GalaxyRuntime) {
    const material = runtime.mesh.material;
    if (!(material instanceof MeshBasicMaterial) || material.map) return;
    const definition = runtime.definition;
    material.map = definition.id === QUASAR_HOST.id
      ? this.createGalaxyCatalogueMarkerTexture(definition)
      : isLocalVolumeGalaxy(definition)
      ? createLocalVolumeGalaxyTexture(definition)
      : isClusterScaleGalaxy(definition)
        ? this.createClusterMemberTexture()
        : isLocalGroupRuntimeGalaxyObject(definition) &&
            definition.scientificRepresentation === "catalogue-marker"
          ? this.createGalaxyCatalogueMarkerTexture(definition)
          : this.createGalaxyTexture(definition);
    material.needsUpdate = true;
  }

  private ensureGalaxyLabel(runtime: GalaxyRuntime) {
    if (runtime.label.material.map) return;
    const label = this.createLabel(runtime.definition.name);
    runtime.label.material.dispose();
    runtime.label.material = label.material;
    Object.assign(runtime.label.userData, label.userData);
  }

  private createGalaxyObjects() {
    this.worldRoot.add(this.galaxyPlates);
    const planeGeometry = new PlaneGeometry(1, 1, 1, 1);
    const pickGeometry = new SphereGeometry(1, 16, 10);
    const planeNormal = new Vector3(0, 0, 1);
    const galacticNorth = galacticCartesianParsecsToDisplay(0, 0, 1).normalize();

    for (const definition of [
      ...LOCAL_GROUP_OBJECTS,
      ...LOCAL_GROUP_RUNTIME_OBJECTS,
      ...LOCAL_VOLUME_GALAXIES,
      ...CLUSTER_SCALE_GALAXIES,
      QUASAR_HOST,
    ]) {
      const position = getGalaxyPosition(definition);
      const isLocalVolume = isLocalVolumeGalaxy(definition);
      const isClusterScale = isClusterScaleGalaxy(definition);
      const isCatalogueMarker =
        (isLocalGroupRuntimeGalaxyObject(definition) &&
          definition.scientificRepresentation === "catalogue-marker") ||
        isClusterScale;
      const material = new MeshBasicMaterial({
        color: new Color(isLocalVolume ? "#ffffff" : definition.color),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: DoubleSide,
        toneMapped: false,
      });
      const mesh = new Mesh(planeGeometry, material);
      const diameter = getGalaxyDiameterDisplayUnits(definition);
      const isMilkyWay = definition.id === "milky-way";
      // External galaxies use their observed projected major/minor extents.
      // Our own Galaxy instead needs a circular disk in its physical plane;
      // its minor extent is thickness, not a permanently foreshortened width.
      if (isLocalVolume) {
        const observedFieldDiameter = diameter * LOCAL_VOLUME_OBSERVED_FIELD_SCALE;
        mesh.scale.set(observedFieldDiameter, observedFieldDiameter, 1);
        orientObservedGalaxyPlate(mesh, definition, position);
      } else if (isCatalogueMarker) {
        mesh.scale.setScalar(1);
      } else {
        mesh.scale.set(
          diameter,
          isMilkyWay ? diameter : definition.minorDiameterParsecs * PARSEC_DISPLAY_UNITS,
          1,
        );
        const normal = isMilkyWay ? galacticNorth : position.clone().normalize();
        mesh.quaternion
          .setFromUnitVectors(planeNormal, normal)
          .multiply(
            new Quaternion().setFromAxisAngle(
              planeNormal,
              (definition.positionAngleDegrees * Math.PI) / 180,
            ),
          );
      }
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;

      const pickProxy = new Mesh(
        pickGeometry,
        new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      );
      pickProxy.scale.setScalar(diameter * 0.32);
      pickProxy.userData.objectId = definition.id;
      pickProxy.visible = false;

      // Graphics are populated only when the plate or name is actually needed.
      const label = new Sprite(new SpriteMaterial({ transparent: true, depthWrite: false }));
      label.renderOrder = 8;
      label.visible = false;
      this.galaxyPlates.add(mesh, pickProxy, label);
      this.registerPickProxy(pickProxy, label);
      const reconstructionProfile = getGalaxyReconstructionProfile(definition);
      this.galaxyRuntimes.set(definition.id, {
        reconstructionProfile,
        reconstructionOrientation: reconstructionProfile
          ? getGalaxyReconstructionOrientation(definition, reconstructionProfile)
          : new Quaternion(),
        reconstruction: null,
        definition,
        position,
        mesh,
        pickProxy,
        label,
        displayDiameter: diameter,
      });
    }
  }

  private createClusterScaleStructures() {
    const pickGeometry = new SphereGeometry(1, 16, 10);
    for (const definition of CLUSTER_SCALE_STRUCTURES) {
      const position = icrsDistanceToDisplayPosition(
        definition.centreRaDegrees,
        definition.centreDecDegrees,
        definition.meanDistanceParsecs,
      );
      const footprintRadius = definition.memberFootprintRadiusParsecs * PARSEC_DISPLAY_UNITS;
      const pickProxy = new Mesh(
        pickGeometry,
        new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      );
      pickProxy.userData.objectId = definition.id;
      pickProxy.visible = false;

      const label = this.createLabel(definition.name);
      label.visible = false;
      this.worldRoot.add(pickProxy, label);
      this.registerPickProxy(pickProxy, label);
      this.clusterScaleRuntimes.set(definition.id, {
        definition,
        position,
        footprintRadius,
        markerRadius: footprintRadius * 0.06,
        pickProxy,
        label,
      });
    }
  }

  private createSmcResolvedPopulation() {
    const centre = getSmcResolvedCepheidCentrePosition();
    const positions: number[] = [];
    const colors: number[] = [];
    const fundamentalColor = new Color("#7fd8ff");
    const firstOvertoneColor = new Color("#ffd29a");
    for (const record of SMC_RESOLVED_CEPHEIDS) {
      const offset = getSmcResolvedCepheidPosition(record).sub(centre);
      const color = record.mode === "F" ? fundamentalColor : firstOvertoneColor;
      positions.push(offset.x, offset.y, offset.z);
      colors.push(color.r, color.g, color.b);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
    geometry.computeBoundingSphere();
    const material = new PointsMaterial({
      color: "#ffffff",
      size: 4 * PARSEC_DISPLAY_UNITS,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    });
    const points = new Points(geometry, material);
    points.name = "SMC resolved Classical Cepheids · VMC/OGLE";
    points.visible = false;
    points.frustumCulled = false;
    points.renderOrder = 3;
    return points;
  }

  private createSmcCepheidDensity() {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(buildSmcCepheidDensityOffsets(), 3),
    );
    geometry.computeBoundingSphere();
    const material = new PointsMaterial({
      color: "#92b8ff",
      size: 10 * PARSEC_DISPLAY_UNITS,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    });
    const points = new Points(geometry, material);
    points.name = "SMC Cepheid young-population KDE · derived display model";
    points.visible = false;
    points.frustumCulled = false;
    points.renderOrder = 2;
    return points;
  }

  private createGalaxyTexture(definition: GalaxyObject) {
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    if (!context) return texture;

    const centre = size / 2;
    const random = seededRandom(`${definition.id}:light-profile`);
    const core = context.createRadialGradient(centre, centre, 0, centre, centre, centre);
    core.addColorStop(0, "rgba(255,248,224,0.98)");
    core.addColorStop(0.08, "rgba(255,229,192,0.88)");
    core.addColorStop(0.34, "rgba(188,210,255,0.34)");
    core.addColorStop(1, "rgba(80,120,190,0)");
    context.fillStyle = core;
    context.fillRect(0, 0, size, size);

    const particleCount = definition.morphology === "irregular" ? 1_800 : 3_400;
    context.globalCompositeOperation = "lighter";
    for (let index = 0; index < particleCount; index += 1) {
      const radius = Math.pow(random(), 1.85) * centre * 0.96;
      const arm = index % 3;
      const irregularJitter = definition.morphology === "irregular" ? 2.4 : 0.55;
      const angle =
        random() * Math.PI * 2 +
        (definition.morphology === "irregular" ? 0 : arm * ((Math.PI * 2) / 3) + radius * 0.035);
      const x = centre + Math.cos(angle) * radius + (random() - 0.5) * 24 * irregularJitter;
      const y = centre + Math.sin(angle) * radius + (random() - 0.5) * 15 * irregularJitter;
      const alpha = Math.max(0.025, 0.18 * (1 - radius / centre));
      const warm = random() > 0.82;
      context.fillStyle = warm ? `rgba(255,211,154,${alpha})` : `rgba(178,211,255,${alpha})`;
      const pointSize = 0.5 + random() * 2.1;
      context.fillRect(x, y, pointSize, pointSize);
    }
    context.globalCompositeOperation = "source-over";
    texture.needsUpdate = true;
    return texture;
  }

  private createGalaxyCatalogueMarkerTexture(definition: GalaxyObject) {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    if (!context) return texture;

    const centre = size / 2;
    context.strokeStyle = definition.color;
    context.fillStyle = definition.color;
    context.globalAlpha = 0.92;
    context.lineWidth = 5;
    context.beginPath();
    context.arc(centre, centre, 34, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(centre, centre, 7, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 0.42;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(centre - 48, centre);
    context.lineTo(centre + 48, centre);
    context.moveTo(centre, centre - 48);
    context.lineTo(centre, centre + 48);
    context.stroke();
    texture.needsUpdate = true;
    return texture;
  }

  private createClusterMemberTexture() {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    if (!context) return texture;

    const centre = size / 2;
    const glow = context.createRadialGradient(centre, centre, 1, centre, centre, 50);
    glow.addColorStop(0, "rgba(255,255,255,1)");
    glow.addColorStop(0.1, "rgba(255,255,255,0.92)");
    glow.addColorStop(0.28, "rgba(255,255,255,0.36)");
    glow.addColorStop(0.64, "rgba(255,255,255,0.08)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, size, size);
    context.fillStyle = "rgba(255,255,255,0.5)";
    context.beginPath();
    context.arc(centre, centre, 2.2, 0, Math.PI * 2);
    context.fill();
    texture.needsUpdate = true;
    return texture;
  }

  private updateStreamedGaia(records: readonly GaiaTileRecord[]) {
    this.residentGaiaRecords = records;
    const curatedIds = new Set([
      ...STELLAR_OBJECTS.map((object) => object.sourceId),
      ...CONSTELLATION_FIGURE_STELLAR_OBJECTS.map((object) => object.sourceId),
      ...this.promotedGaiaSourceIds,
    ]);
    // Reserve stable slots for both catalogue batches, promoted stars and the Sun.
    // Do not reshuffle Gaia every time a pulsar blinks or crosses the viewport edge.
    const curatedPointCount =
      this.stellarSpriteLayers.reduce((sum, layer) => sum + layer.positions.length, 0) +
      this.promotedGaiaSourceIds.size +
      1;
    const pointBudget = remainingStellarPointBudget(
      curatedPointCount,
      this.pulsarCatalogueLayer.objects.length +
        (this.compactRemnantCatalogueLayer?.objects.length ?? 0),
    );
    const { detail: detailSelection, overview: overviewSelection } = selectGaiaPointLayers(
      records,
      this.gaiaTileStream.getOverviewRecords(),
      pointBudget,
      curatedIds,
    );
    const visibleRecords = new Map<string, GaiaTileRecord>();
    for (const record of overviewSelection.records) visibleRecords.set(record[0], record);
    for (const record of detailSelection.records) visibleRecords.set(record[0], record);
    this.streamedGaiaRecords = [...visibleRecords.values()];
    this.gaiaRecordVersion += 1;
    this.gaiaScreenIndexKey = "";
    this.detailGaiaUnresolvedFluxFraction = detailSelection.unresolvedFluxFraction;
    this.overviewGaiaUnresolvedFluxFraction = overviewSelection.unresolvedFluxFraction;
    this.detailGaiaCount = this.updateGaiaPointLayer(
      this.streamedGaia,
      this.streamedGaiaPositionAttribute,
      this.streamedGaiaColorAttribute,
      detailSelection.records,
    );
    this.overviewGaiaCount = this.updateGaiaPointLayer(
      this.overviewGaia,
      this.overviewGaiaPositionAttribute,
      this.overviewGaiaColorAttribute,
      overviewSelection.records,
    );
    this.streamedGaiaCount = visibleRecords.size;
    this.updateStellarAppearance();
  }

  private updateGaiaPointLayer(
    layer: Sprite,
    positionAttribute: InstancedBufferAttribute,
    colorAttribute: InstancedBufferAttribute,
    records: readonly GaiaTileRecord[],
  ) {
    const positions = positionAttribute.array as Float32Array;
    const colors = colorAttribute.array as Float32Array;
    records.forEach((record, recordIndex) => {
      const offset = recordIndex * 3;
      positions[offset] = record[1];
      positions[offset + 1] = record[2];
      positions[offset + 2] = record[3];
      const color = stellarColorFromBpRp(record[12]);
      const brightness = Math.min(1, Math.max(0.24, 1.15 - record[11] / 18));
      colors[offset] = color.r * brightness;
      colors[offset + 1] = color.g * brightness;
      colors[offset + 2] = color.b * brightness;
    });
    positionAttribute.needsUpdate = true;
    colorAttribute.needsUpdate = true;
    layer.count = records.length;
    return records.length;
  }

  private mapRingTextureRadially(geometry: RingGeometry, innerRadius: number, outerRadius: number) {
    const positions = geometry.attributes.position;
    const uvs = geometry.attributes.uv;
    const radialSpan = outerRadius - innerRadius;

    for (let index = 0; index < positions.count; index += 1) {
      const radius = Math.hypot(positions.getX(index), positions.getY(index));
      const radialCoordinate = Math.max(0, Math.min(1, (radius - innerRadius) / radialSpan));
      uvs.setXY(index, radialCoordinate, 0.5);
    }
    uvs.needsUpdate = true;
  }

  private createProceduralRingTexture(profile: RingProfile) {
    const width = 2048;
    const height = 4;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;

    if (!context || profile.kind !== "procedural radial model") return texture;

    const pixels = context.createImageData(width, height);
    const radialSpan = profile.outerRadius - profile.innerRadius;
    const bands = profile.bands.map((band) => ({ ...band, colorValue: new Color(band.color) }));

    for (let x = 0; x < width; x += 1) {
      const radius = profile.innerRadius + ((x + 0.5) / width) * radialSpan;
      let alpha = 0;
      let red = 0;
      let green = 0;
      let blue = 0;

      for (const band of bands) {
        if (radius < band.innerRadius || radius > band.outerRadius) continue;
        const bandWidth = band.outerRadius - band.innerRadius;
        const feather = Math.max(radialSpan / width, Math.min(bandWidth * 0.22, 0.025));
        const innerFade = smoothstep(band.innerRadius, band.innerRadius + feather, radius);
        const outerFade = 1 - smoothstep(band.outerRadius - feather, band.outerRadius, radius);
        const contribution = band.opacity * innerFade * outerFade;
        red += band.colorValue.r * contribution;
        green += band.colorValue.g * contribution;
        blue += band.colorValue.b * contribution;
        alpha += contribution;
      }

      const normalizedAlpha = Math.min(1, alpha);
      const colorScale = alpha > 0 ? 255 / alpha : 0;
      for (let y = 0; y < height; y += 1) {
        const offset = (y * width + x) * 4;
        pixels.data[offset] = Math.round(red * colorScale);
        pixels.data[offset + 1] = Math.round(green * colorScale);
        pixels.data[offset + 2] = Math.round(blue * colorScale);
        pixels.data[offset + 3] = Math.round(normalizedAlpha * 255);
      }
    }

    context.putImageData(pixels, 0, 0);
    texture.needsUpdate = true;
    return texture;
  }

  private getMeowsaSurfaceTexture() {
    if (!this.meowsaSurfaceTexture) {
      this.meowsaSurfaceTexture = new TextureLoader().load(MEOWSA_SURFACE_URL, neutralizeMeowsaSurface);
      this.meowsaSurfaceTexture.colorSpace = SRGBColorSpace;
    }
    return this.meowsaSurfaceTexture;
  }

  private getBrownDwarfSurfaceTexture() {
    if (!this.brownDwarfSurfaceTexture) {
      this.brownDwarfSurfaceTexture = new TextureLoader().load(BROWN_DWARF_SURFACE_ASSET.localUrl);
      this.brownDwarfSurfaceTexture.colorSpace = SRGBColorSpace;
    }
    return this.brownDwarfSurfaceTexture;
  }

  private getSharedStellarMarkerTexture() {
    this.stellarMarkerTexture ??= createStellarSpriteTexture("core");
    return this.stellarMarkerTexture;
  }

  private getSharedStellarHaloTexture() {
    this.stellarHaloTexture ??= createStellarSpriteTexture("halo");
    return this.stellarHaloTexture;
  }

  private createSolarSystemAnchor(halo = false) {
    // WebGPU point primitives are fixed at one physical pixel. Keep this
    // single collapsed-system marker as a regular billboard and derive its
    // world scale from a pixel diameter each frame.
    const material = new SpriteMaterial({
      color: new Color("#ffe0a0"),
      map: halo ? this.getSharedStellarHaloTexture() : this.getSharedStellarMarkerTexture(),
      transparent: true,
      opacity: halo ? 0.3 : 1,
      alphaTest: halo ? 0.002 : 0.015,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    });
    const anchor = new Sprite(material);
    anchor.userData.pixelSize = halo ? 28 : 9;
    anchor.visible = false;
    anchor.frustumCulled = false;
    anchor.renderOrder = halo ? 3 : 4;
    return anchor;
  }

  private updateSolarSystemAnchorScale() {
    syncSolarSystemAnchor({
      marker: this.solarSystemAnchor,
      halo: this.solarSystemAnchorHalo,
      pickProxy: this.objectRuntimes.get("sun")?.pickProxy,
      camera: this.camera,
      originOffset: this.originOffset,
      viewportHeight: this.container.clientHeight,
      localSunActive: !this.solarRuntimeDormant,
    });
  }

  private createPlutoBarycentreMarker() {
    const marker = new Group();
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute([0, 0, 0], 3));
    const point = new Points(
      geometry,
      new PointsMaterial({
        color: new Color("#8ad9ff"),
        size: 5,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.88,
        depthTest: false,
        depthWrite: false,
      }),
    );
    point.renderOrder = 8;
    const label = this.createLabel("Barycentre");
    label.userData.barycentreLabel = true;
    marker.add(point, label);
    marker.visible = false;
    return marker;
  }

  private updatePlutoBarycentreMarker() {
    const barycentre = this.physicalPositions.get(PLUTO_BARYCENTER_ID);
    if (!barycentre) {
      this.plutoBarycentreMarker.visible = false;
      return;
    }

    const position = new Vector3(barycentre[0], barycentre[2], -barycentre[1]).divideScalar(
      DISPLAY_UNIT_KM,
    );
    const selectedInSystem = PLUTO_SYSTEM_OBJECT_IDS.has(this.selectedId);
    const nearby = this.getAbsoluteCameraPosition().distanceTo(position) < 1.5;
    const visible =
      isLocalSolarLevel(this.atlasLevel) &&
      this.scaleMode === "true" &&
      (selectedInSystem || nearby);
    this.plutoBarycentreMarker.visible = visible;
    if (!visible) return;

    this.plutoBarycentreMarker.position.copy(position).sub(this.originOffset);
    const label = this.plutoBarycentreMarker.children.find(
      (child) => child instanceof Sprite && child.userData.barycentreLabel,
    );
    if (label instanceof Sprite) {
      const distance = this.getAbsoluteCameraPosition().distanceTo(position);
      const labelHeight = Math.max(distance * 0.022, 0.00003);
      const labelAspect = Number(label.userData.labelAspect ?? 0.25);
      label.position.set(0, labelHeight * 1.8, 0);
      label.scale.set(labelHeight / labelAspect, labelHeight, 1);
    }
  }

  private updateSolarObjects() {
    if (this.solarRuntimeDormant) return;

    for (const runtime of this.objectRuntimes.values()) {
      if (runtime.definition.type === "comet") {
        const visible =
          isLocalSolarLevel(this.atlasLevel) &&
          this.localStellarSystemId === "sun" &&
          this.isCategorizedSolarObjectVisible(runtime.definition);
        runtime.mesh.visible = visible;
        runtime.pickProxy.visible = visible;
        runtime.label.visible = visible;
      }
      if (runtime.definition.id === "sun" && runtime.stellarVisual) {
        const tint = this.provenanceMode
          ? PROVENANCE_COLORS[runtime.definition.status]
          : new Color(SUN_SURFACE_COLORS[this.scaleMode]);
        const tintKey = tint.getHexString();
        if (runtime.stellarTint !== tintKey) {
          runtime.stellarVisual.setTint(tint, !this.provenanceMode);
          runtime.stellarTint = tintKey;
        }
      }
      if (runtime.mesh.material instanceof MeshStandardMaterial) {
        const texture = runtime.surfaceTextures?.[this.scaleMode] ?? null;
        if (runtime.surfaceTextures && runtime.mesh.material.map !== texture) {
          runtime.mesh.material.map = texture;
          runtime.mesh.material.needsUpdate = true;
        }
        applySurfaceLighting(runtime.mesh.material, {
          color: this.provenanceMode
            ? PROVENANCE_COLORS[runtime.definition.status]
            : getSolarBodyNaturalMaterialColor(runtime.definition.color, Boolean(texture) && !getIllustrativeMoonSurfaceAsset(runtime.definition, this.scaleMode)),
          texture,
          shadowsVisible: this.shadowsVisible,
        });
      }
      if (runtime.nightSurface) {
        runtime.nightSurface.mesh.visible = !this.provenanceMode;
      }
      if (runtime.cloudLayer) {
        const cloudProfile = SOLAR_VISUALS[runtime.definition.id]?.cloudLayer;
        if (cloudProfile) {
          runtime.cloudLayer.setScale(
            this.scaleMode === "true" ? cloudProfile.trueScale : cloudProfile.readableScale,
          );
        }
        runtime.cloudLayer.root.visible =
          !this.provenanceMode && this.atmospheresVisible && isLocalSolarLevel(this.atlasLevel);
        runtime.cloudLayer.shadowMesh.visible = this.shadowsVisible;
      }
      const position = this.getObjectDisplayPosition(runtime.definition);
      const radius = getDisplayRadius(runtime.definition, this.scaleMode);
      const figureRadius = getSolarFigureBoundingRadius(runtime.definition, radius);
      const pickRadius = this.getPickRadius(
        figureRadius,
        this.getAbsoluteCameraPosition().distanceTo(position),
        runtime.definition,
      );

      const localPosition = position.clone().sub(this.originOffset);
      runtime.mesh.position.copy(localPosition);
      const renderRadius = Math.max(radius, this.scaleMode === "true" ? 1e-9 : 0.0001);
      setObjectScaleFromFigure(runtime.mesh, resolveSolarFigure(runtime.definition, renderRadius));
      runtime.pickProxy.position.copy(localPosition);
      runtime.pickProxy.scale.setScalar(pickRadius);
      runtime.label.position.copy(localPosition);
      runtime.axis.position.copy(localPosition);
      runtime.axis.scale.setScalar(getSolarFigureBoundingRadius(runtime.definition, renderRadius));
      if (runtime.atmosphere) {
        const atmosphere = SOLAR_VISUALS[runtime.definition.id]?.atmosphere;
        const atmosphereScale =
          (this.scaleMode === "true" ? atmosphere?.trueScale : atmosphere?.readableScale) ?? 1;
        runtime.atmosphere.mesh.position.copy(localPosition);
        setObjectScaleFromFigure(
          runtime.atmosphere.mesh,
          resolveSolarFigure(
            runtime.definition,
            Math.max(radius * atmosphereScale, this.scaleMode === "true" ? 1e-9 : 0.0001),
          ),
        );
        runtime.atmosphere.mesh.visible =
          this.atmospheresVisible && isLocalSolarLevel(this.atlasLevel);
      }
      if (runtime.rings) {
        runtime.rings.position.copy(localPosition);
        runtime.rings.scale.setScalar(
          getSolarFigureEquatorialRadius(runtime.definition, renderRadius),
        );
      }
    }

    this.updateSelectionRing();
    this.updateBodyRotations();
    this.updateSpacecraftVisuals();
  }

  private updateBodyRotations() {
    const elapsedHours = (this.getSolarModelTimeMs() - J2000_UNIX_MS) / 3_600_000;
    for (const runtime of this.objectRuntimes.values()) {
      const id = runtime.definition.id;
      const rotation = SOLAR_ROTATIONS[id];
      const periodHours = rotation?.periodHours ?? SOLAR_VISUALS[id]?.rotationPeriodHours;
      if (!periodHours) continue;
      const pole = solarRotationPole(id, elapsedHours / 24);
      if (pole) {
        runtime.baseOrientation.setFromUnitVectors(SPHERE_NORTH, pole);
        runtime.axis.quaternion.copy(runtime.baseOrientation);
      }
      const parent = rotation?.synchronousParentId
        ? this.objectRuntimes.get(rotation.synchronousParentId)
        : undefined;
      const synchronous =
        parent && pole
          ? synchronousRotation(pole, parent.mesh.position.clone().sub(runtime.mesh.position))
          : undefined;
      if (synchronous) {
        runtime.mesh.quaternion.copy(synchronous);
      } else {
        const spin = new Quaternion().setFromAxisAngle(
          SPHERE_NORTH,
          (elapsedHours / periodHours) * Math.PI * 2 +
            (id === "venus" && this.scenarioReplay?.kind === "formation"
              ? formationVenusSpin(this.simulationTimeMs)
              : 0),
        );
        runtime.mesh.quaternion.copy(runtime.baseOrientation).multiply(spin);
      }
      const cloudRotationPeriod =
        SOLAR_VISUALS[runtime.definition.id]?.cloudLayer?.relativeRotationPeriodHours;
      if (runtime.cloudLayer && cloudRotationPeriod) {
        runtime.cloudLayer.root.rotation.y =
          ((elapsedHours / cloudRotationPeriod) * Math.PI * 2) % (Math.PI * 2);
      }
    }
  }

  private updateSpacecraftVisuals() {
    const cameraPosition = this.getAbsoluteCameraPosition();
    const viewportHeight = this.container.clientHeight;
    const timeMs = this.getSolarModelTimeMs();
    const earthRuntime = this.objectRuntimes.get("earth");
    const earthPosition = earthRuntime
      ? this.getObjectDisplayPosition(earthRuntime.definition)
      : new Vector3();
    for (const runtime of this.objectRuntimes.values()) {
      if (!isSpacecraftId(runtime.definition.id)) continue;
      const state = getSpacecraftState(runtime.definition.id, timeMs);
      const position = this.getObjectDisplayPosition(runtime.definition);
      const layerVisible =
        Boolean(state) &&
        !this.solarRuntimeDormant &&
        isLocalSolarLevel(this.atlasLevel) &&
        this.localStellarSystemId === "sun" &&
        this.humanMadeObjectsVisible;
      const distance = cameraPosition.distanceTo(position);
      const lod = {
        layerVisible,
        selected:
          this.selectedId === runtime.definition.id ||
          this.scenarioReplay?.id === runtime.definition.id,
        distance,
        // Use the object's size before any minimum marker size is applied.
        diameterPixels: projectedStellarDiameterPixels(
          getDisplayRadius(runtime.definition, this.scaleMode),
          distance,
          this.camera.fov,
          viewportHeight,
        ),
      };
      if (!runtime.spacecraftModel && shouldLoadSpacecraftModel(lod)) {
        this.ensureSpacecraftModelLoaded(runtime.definition.id);
      }
      const modelVisible = shouldShowSpacecraftModel({
        ...lod,
        loaded: Boolean(runtime.spacecraftModel),
        wasVisible: runtime.spacecraftModel?.visible ?? false,
      });

      runtime.mesh.visible = layerVisible && !modelVisible;
      // Three.js still visits every descendant of invisible groups for matrix updates.
      if (runtime.spacecraftModel && runtime.spacecraftModel.visible !== modelVisible) {
        runtime.spacecraftModel.visible = modelVisible;
        if (modelVisible) this.solarDetailsRoot.add(runtime.spacecraftModel);
        else runtime.spacecraftModel.removeFromParent();
      }
      const hasSilhouette = isMissionReplaySpacecraftId(runtime.definition.id);
      if (!layerVisible || (!modelVisible && !hasSilhouette)) continue;
      const profile = SPACECRAFT_MODEL_PROFILES[runtime.definition.id];
      const orientation = getEarthPointingOrientation({
        modelAntennaAxis: profile.modelAntennaAxis,
        modelReferenceAxis: profile.modelReferenceAxis,
        earthDirection: earthPosition.clone().sub(position),
        celestialNorth: SPHERE_NORTH,
      });
      if (hasSilhouette) {
        runtime.mesh.quaternion.copy(orientation);
      }
      if (!modelVisible || !runtime.spacecraftModel) continue;
      if (runtime.spacecraftSeparablePart && profile.separablePart) {
        const { node, attachedPosition, travelOffset } = runtime.spacecraftSeparablePart;
        const { separationTimeMs, animationDurationMs } = profile.separablePart;
        const progress = MathUtils.smoothstep(
          timeMs,
          separationTimeMs,
          separationTimeMs + animationDurationMs,
        );
        node.visible = progress < 1;
        node.position.copy(attachedPosition).addScaledVector(travelOffset, progress);
      }
      runtime.spacecraftModel.position.copy(position).sub(this.originOffset);
      runtime.spacecraftModel.scale.setScalar(runtime.mesh.scale.x);
      runtime.spacecraftModel.quaternion.copy(orientation);
    }
  }

  private rebuildOrbits() {
    this.pendingTrails.clear();
    this.orbitGuideGeneration = 0;
    this.orbitTrailRuntimes.clear();
    this.catalogSatelliteTrailBatch = undefined;
    for (const root of [this.orbitsRoot, this.orbitTrailsRoot]) {
      for (const child of [...root.children]) {
        root.remove(child);
        if (child instanceof LineSegments || child instanceof Mesh) {
          child.geometry.dispose();
          const materials = Array.isArray(child.material) ? child.material : [child.material];
          materials.forEach((material) => material.dispose());
        }
      }
    }
    if (this.solarRuntimeDormant) return;

    const trailSettings = this.atlasVisualSettings.orbit.trailEnabled
      ? this.atlasVisualSettings.orbit
      : { ...this.atlasVisualSettings.orbit, trailEnabled: true };
    for (const object of SOLAR_OBJECTS) {
      if (!getOrbitCentreId(object) || (!object.meanOrbitRadiusKm && !isCometId(object.id))) continue;
      if (
        object.type === "moon" &&
        !shouldBuildMoonOrbit(
          isMajorSatellite(object.id) ? "major" : "minor",
          object.id,
          this.selectedId,
        )
      ) {
        continue;
      }

      // Geometry tiers share these model samples and retain the close-approach baseline.
      const segmentCount = object.type === "moon" ? 512 : 2_048;
      const {
        centre,
        centreId,
        points: path,
      } = getDisplayOrbitGuide(
        object,
        this.scaleMode,
        calculateOrbitOffsetsById(object.id, new Date(this.getSolarModelTimeMs()), segmentCount),
        (id) => this.physicalPositions.get(id),
      );

      if (path.length !== segmentCount + 1) continue;
      const geometry = createOrbitGuideGeometry(path);
      const orbitColor = new Color(object.type === "moon" ? "#7d91a6" : "#34566e");
      const baseOrbitOpacity = object.type === "moon" ? 0.54 : 0.42;
      const orbitBrightness = this.atlasVisualSettings.orbit.orbitBrightness;
      const orbit = new LineSegments(
        geometry,
        new LineBasicMaterial({
          color: orbitColor.clone().multiplyScalar(Math.max(0, orbitBrightness)),
          transparent: true,
          opacity: baseOrbitOpacity * Math.min(1, orbitBrightness),
          blending: orbitBrightness > 1 ? AdditiveBlending : NormalBlending,
          toneMapped: false,
        }),
      );
      orbit.position.copy(centre).sub(this.originOffset);
      orbit.userData.parentId = centreId ?? getOrbitCentreId(object);
      orbit.userData.objectId = object.id;
      orbit.userData.baseOpacity = orbit.material.opacity;
      orbit.userData.orbitGuideRadius = Math.sqrt(
        path.reduce((squared, point) => Math.max(squared, point.lengthSq()), 0),
      );
      this.orbitsRoot.add(orbit);

      const createMajorMoonTrail =
        object.type === "moon" &&
        isMajorSatellite(object.id) &&
        isSolarObjectInTopologySystem(object.id, this.localSystemId ?? "");
      if (this.orbitTrailsVisible && object.type !== "comet" && (object.type !== "moon" || createMajorMoonTrail)) {
        const currentOffset = this.getObjectDisplayPosition(object).sub(centre);
        const trail = new Mesh(
          createOrbitTrailGeometry(
            path,
            currentOffset,
            new Color(getSolarOrbitTrailColor(object.color)),
            trailSettings,
            this.getOrbitTrailHeadHalfWidth(object),
            this.getAbsoluteCameraPosition().clone().sub(centre),
          ),
          createOrbitTrailMaterial(this.atlasVisualSettings.orbit.trailOpacity),
        );
        trail.renderOrder = 4;
        trail.position.copy(centre).sub(this.originOffset);
        trail.userData.parentId = centreId ?? getOrbitCentreId(object);
        trail.userData.objectId = object.id;
        trail.userData.orbitTrail = true;
        trail.userData.baseOpacity = trail.material.opacity;
        if (shouldFadeOrbitTrail(object.type)) {
          this.initializeMoonTrailFade(trail, (factor) => {
            trail.material.opacity = this.atlasVisualSettings.orbit.trailOpacity * factor;
          });
        }
        this.orbitTrailsRoot.add(trail);
        this.orbitTrailRuntimes.set(object.id, { definition: object, path, trail });
        this.trailBufferReallocations += 1;
      }
    }

    this.createOrbitalObservatoryOrbitGuides();

    this.createSatelliteTrailBatch();

    this.orbitsRoot.visible = shouldShowSolarOrbitLayers(
      this.atlasLevel,
      this.localStellarSystemId,
      this.orbitsVisible,
    );
    this.orbitTrailsRoot.visible = shouldShowSolarOrbitLayers(
      this.atlasLevel,
      this.localStellarSystemId,
      this.orbitTrailsVisible,
    );
    this.spacecraftTrailsRoot.visible =
      isLocalSolarLevel(this.atlasLevel) &&
      spacecraftTrailsAllowed(this.scenarioReplay?.kind) &&
      this.localStellarSystemId === "sun" &&
      (this.orbitTrailsVisible || Boolean(this.scenarioReplay?.overviewCameraPose)) &&
      this.humanMadeObjectsVisible;
    this.moonTrailBuildContextKey = this.getCurrentMoonTrailBuildContextKey();
    this.trailUpdateElapsed = 0;
  }

  private createSatelliteTrailBatch() {
    if (this.orbitTrailsVisible && this.localSystemId) {
      const snapshots = SOLAR_OBJECTS.flatMap((object) => {
        if (
          object.type !== "moon" ||
          !isMinorSatellite(object.id) ||
          object.id !== this.selectedId ||
          !isSolarObjectInTopologySystem(object.id, this.localSystemId ?? "") ||
          !object.meanOrbitRadiusKm ||
          !this.isCategorizedSolarObjectVisible(object)
        ) {
          return [];
        }
        const { centre, points: path } = getDisplayOrbitGuide(
          object,
          this.scaleMode,
          calculateOrbitOffsetsById(object.id, new Date(this.getSolarModelTimeMs()), 256),
          (id) => this.physicalPositions.get(id),
        );
        return [
          {
            path,
            currentOffset: this.getObjectDisplayPosition(object).sub(centre),
            orbitCentre: centre,
            color: new Color("#86cce0"),
            headHalfWidth: getDisplayRadius(object, this.scaleMode) * 0.2,
          },
        ];
      });
      if (snapshots.length > 0) {
        this.catalogSatelliteTrailBatch = createCatalogSatelliteTrailBatch(
          snapshots,
          this.atlasVisualSettings.orbit.trailOpacity,
          this.atlasVisualSettings.orbit.trailBrightness,
          this.getTrailScreenHalfWidthPerDistance(),
        );
        this.catalogSatelliteTrailBatch.mesh.position.copy(this.originOffset).multiplyScalar(-1);
        this.initializeMoonTrailFade(
          this.catalogSatelliteTrailBatch.mesh,
          this.catalogSatelliteTrailBatch.setOpacityFactor,
        );
        this.orbitTrailsRoot.add(this.catalogSatelliteTrailBatch.mesh);
        this.trailBufferReallocations += 1;
      }
    }
  }

  private advanceOrbitGuides(seconds: number) {
    if (this.solarRuntimeDormant) return;
    this.orbitGuideUpdateElapsed += seconds;
    if (this.orbitGuideUpdateElapsed < 0.5) return;
    this.orbitGuideUpdateElapsed = 0;
    this.orbitGuideGeneration++;

    // Observatory coverage and the selected minor moon's immutable trail can change topology.
    for (const guide of [...this.orbitsRoot.children]) {
      if (!guide.userData.spacecraftOrbitGuide || !(guide instanceof LineSegments)) continue;
      this.orbitsRoot.remove(guide);
      guide.geometry.dispose();
      guide.material.dispose();
    }
    this.createOrbitalObservatoryOrbitGuides();
    if (this.catalogSatelliteTrailBatch) {
      const { mesh } = this.catalogSatelliteTrailBatch;
      this.orbitTrailsRoot.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
      this.catalogSatelliteTrailBatch = undefined;
      this.createSatelliteTrailBatch();
    }
  }

  // Refresh one visible path per frame. Oldest first keeps slow frames from
  // starving later planets. Hidden paths catch up when they become visible.
  private refreshOrbitGuides() {
    if (!this.orbitGuideGeneration) return false;
    let oldest = this.orbitGuideGeneration;
    let next: LineSegments | undefined;
    for (const guide of this.orbitsRoot.children) {
      if (guide.userData.spacecraftOrbitGuide || !(guide instanceof LineSegments)) continue;
      const generation = guide.userData.orbitGeneration ?? 0;
      if (generation >= oldest) continue;
      const trail = this.orbitTrailRuntimes.get(guide.userData.objectId)?.trail;
      if (!(this.orbitsRoot.visible && guide.visible) && !(this.orbitTrailsRoot.visible && trail?.visible))
        continue;
      oldest = generation;
      next = guide;
    }
    if (!next) return false;
    const object = SOLAR_OBJECTS_BY_ID.get(next.userData.objectId)!;
    const positions = next.geometry.getAttribute("position");
    const { points } = getDisplayOrbitGuide(
      object,
      this.scaleMode,
      calculateOrbitOffsetsById(object.id, new Date(this.getSolarModelTimeMs()), positions.count - 1),
      (id) => this.physicalPositions.get(id),
    );
    next.userData.orbitGeneration = this.orbitGuideGeneration;
    if (points.length !== positions.count) return false;
    let radiusSquared = 0;
    for (let i = 0; i < points.length; i++) {
      const point = points[i];
      positions.setXYZ(i, point.x, point.y, point.z);
      radiusSquared = Math.max(radiusSquared, point.lengthSq());
    }
    positions.needsUpdate = true;
    next.geometry.boundingSphere = null;
    next.userData.orbitGuideRadius = Math.sqrt(radiusSquared);
    const runtime = this.orbitTrailRuntimes.get(object.id);
    if (runtime) {
      runtime.path = points;
      if (runtime.trail.visible) this.pendingTrails.add(runtime);
    }
    return true;
  }

  private createOrbitalObservatoryOrbitGuides() {
    const timeMs = this.getSolarModelTimeMs();
    for (const id of ORBITAL_OBSERVATORY_IDS) {
      const object = SOLAR_OBJECTS_BY_ID.get(id);
      const samples = this.spacecraftOrbitGuideSamples.get(id);
      const coverage = getSpacecraftEphemerisCoverage(id);
      if (!object || !samples || !getSpacecraftState(id, timeMs)) continue;

      const currentMissionDay = (timeMs - coverage.startTimeMs) / DAY_MS;
      const guide = buildOrbitalObservatoryGuide(
        id,
        samples,
        currentMissionDay,
        this.scaleMode === "overview",
      );
      if (!guide) continue;

      const positions: number[] = [];
      for (let index = 0; index < guide.points.length - 1; index += 1) {
        positions.push(...guide.points[index].toArray(), ...guide.points[index + 1].toArray());
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
      const material = new LineBasicMaterial({
        color: new Color(object.color).multiplyScalar(0.72),
        transparent: true,
        opacity: 0.52,
        toneMapped: false,
      });
      const orbit = new LineSegments(geometry, material);
      const centre = SOLAR_OBJECTS_BY_ID.get(guide.centreId);
      orbit.position
        .copy(centre ? this.getObjectDisplayPosition(centre) : new Vector3())
        .sub(this.originOffset);
      orbit.userData.objectId = id;
      orbit.userData.parentId = guide.centreId;
      orbit.userData.spacecraftOrbitGuide = true;
      orbit.userData.baseOpacity = material.opacity;
      this.orbitsRoot.add(orbit);
    }
  }

  private getCurrentMoonTrailBuildContextKey() {
    return getMoonTrailBuildContextKey({
      atlasLevel: this.atlasLevel,
      localSystemId: this.localSystemId,
      orbitTrailsVisible: this.orbitTrailsVisible,
      selectedId: this.selectedId,
      selectedMoonClass: isMajorSatellite(this.selectedId)
        ? "major"
        : isMinorSatellite(this.selectedId)
          ? "minor"
          : undefined,
    });
  }

  private initializeMoonTrailFade(child: Object3D, setOpacityFactor: (factor: number) => void) {
    child.userData.moonTrailFadeProgress = 0;
    child.userData.moonTrailFadeTarget = 0;
    child.userData.setMoonTrailOpacityFactor = setOpacityFactor;
    setOpacityFactor(0);
    child.visible = false;
  }

  private setMoonTrailFadeTarget(child: Object3D, visible: boolean) {
    child.userData.moonTrailFadeTarget = visible ? 1 : 0;
    if (visible) child.visible = true;
  }

  private updateMoonTrailFades(elapsedSeconds: number) {
    for (const child of this.orbitTrailsRoot.children) {
      const setOpacityFactor = child.userData.setMoonTrailOpacityFactor as
        ((factor: number) => void) | undefined;
      if (!setOpacityFactor) continue;

      const current = Number(child.userData.moonTrailFadeProgress ?? 0);
      const target = Number(child.userData.moonTrailFadeTarget ?? 0);
      const next = advanceMoonTrailFadeProgress(current, target, elapsedSeconds);
      child.userData.moonTrailFadeProgress = next;
      setOpacityFactor(getMoonTrailFadeOpacity(next));
      if (next === 0 && target === 0) child.visible = false;
    }
    if (!this.orbitTrailsVisible && !this.hasActiveMoonTrailFade()) {
      this.orbitTrailsRoot.visible = false;
    }
  }

  private hasActiveMoonTrailFade() {
    return this.orbitTrailsRoot.children.some(
      (child) => Number(child.userData.moonTrailFadeProgress ?? 0) > 0,
    );
  }

  private ensureMoonTrailBuildContext() {
    if (!this.orbitTrailsVisible) return;
    if (this.moonTrailBuildContextKey === this.getCurrentMoonTrailBuildContextKey()) return;
    if (!this.hasActiveMoonTrailFade()) this.rebuildOrbits();
  }

  private getOrbitTrailHeadHalfWidth(object: CatalogObject) {
    const configuredHalfWidth = getDisplayRadius(object, this.scaleMode) * 0.2;
    if (this.scaleMode !== "overview") return configuredHalfWidth;

    const distance = this.getAbsoluteCameraPosition().distanceTo(
      this.getObjectDisplayPosition(object),
    );
    const minimumScreenHalfWidth =
      worldSizeForScreenPixels(
        distance,
        this.camera.fov,
        Math.max(this.container.clientHeight, 1),
        getVisualTrailMinimumWidthPixels(object),
      ) * 0.5;
    return Math.max(configuredHalfWidth, minimumScreenHalfWidth);
  }

  private getTrailScreenHalfWidthPerDistance(pixelWidth = 3.5) {
    return (
      worldSizeForScreenPixels(
        1,
        this.camera.fov,
        Math.max(this.container.clientHeight, 1),
        pixelWidth,
      ) * 0.5
    );
  }

  private getOrbitTrailUpdateKey() {
    const cameraPosition = this.getAbsoluteCameraPosition();
    const orbitSettings = this.atlasVisualSettings.orbit;
    return createTrailUpdateKey({
      simulationTimeMs: this.simulationTimeMs,
      cameraPosition: [cameraPosition.x, cameraPosition.y, cameraPosition.z],
      originOffset: [this.originOffset.x, this.originOffset.y, this.originOffset.z],
      fieldOfView: this.camera.fov,
      viewportHeight: this.container.clientHeight,
      scaleMode: this.scaleMode,
      atlasLevel: this.atlasLevel,
      localStellarSystemId: this.localStellarSystemId,
      orbitTrailsVisible: this.orbitTrailsVisible,
      humanMadeObjectsVisible: this.humanMadeObjectsVisible,
      trailLengthPercent: orbitSettings.trailLengthPercent,
      trailTaper: orbitSettings.trailTaper,
      trailFade: orbitSettings.trailFade,
      trailBrightness: orbitSettings.trailBrightness,
      trailOpacity: orbitSettings.trailOpacity,
    });
  }

  private updateStellarOrbitTrails(frameSeconds: number) {
    this.stellarTrailUpdateElapsed += frameSeconds;
    this.stellarOrbitTrailsRoot.visible =
      isLocalSolarLevel(this.atlasLevel) && this.orbitTrailsVisible;
    if (!this.stellarOrbitTrailsRoot.visible) return;
    const detailOpacity = getStellarSystemDetailOpacity(
      this.getStellarSystemScreenFraction(
        this.localStellarSystemId,
        this.getAbsoluteCameraPosition(),
      ) ?? 1,
    );
    this.stellarOrbitTrailsRoot.visible = detailOpacity > 0.002;
    if (!this.stellarOrbitTrailsRoot.visible) return;
    const updateKey = this.getOrbitTrailUpdateKey();
    const keyChanged = updateKey !== this.lastStellarTrailUpdateKey;
    const refresh = shouldRefreshTrailGeometry(keyChanged, this.stellarTrailUpdateElapsed);
    const settings = { ...this.atlasVisualSettings.orbit, trailEnabled: true };
    for (const runtime of this.stellarOrbitRuntimes) {
      const trail = runtime.trail;
      if (!trail) continue;
      trail.mesh.visible = runtime.systemId === this.localStellarSystemId;
      if (!trail.mesh.visible) continue;
      trail.mesh.position.copy(runtime.orbit.position);
      trail.mesh.scale.copy(runtime.orbit.scale);
      trail.mesh.material.opacity = settings.trailOpacity * detailOpacity;
      const star = this.stellarRuntimes.get(runtime.orbit.userData.objectId);
      if (!star) continue;
      const centre = runtime.orbit.position.clone().add(this.originOffset);
      const scale = runtime.orbit.scale.x;
      const cameraPosition = this.getAbsoluteCameraPosition();
      const pixelSize = worldSizeForScreenPixels(
        cameraPosition.distanceTo(star.position),
        this.camera.fov,
        Math.max(this.container.clientHeight, 1),
        1,
      );
      const headOffset = star.position.clone().sub(centre).divideScalar(scale);
      // Camera-only ribbon updates are throttled. Fast orbital motion can move
      // the head several pixels within that interval, especially in nested pairs.
      const drift = trail.lastHeadOffset.distanceTo(headOffset) * scale;
      if (
        !refresh &&
        trail.mesh.geometry.hasAttribute("position") &&
        drift <= (this.timePaused ? 0 : pixelSize * 0.25)
      ) continue;
      trail.lastHeadOffset.copy(headOffset);
      const screenHalfWidth = pixelSize * (this.scaleMode === "overview" ? 1.75 : 0.6);
      const halfWidth = Math.max(
        getStellarFigureBoundingDisplayRadius(star.definition) * 0.2,
        screenHalfWidth,
      );
      this.recordTrailBufferUpdate(
        updateOrbitTrailGeometry(
          trail.mesh.geometry,
          trail.path,
          headOffset,
          trail.color,
          settings,
          halfWidth / scale,
          cameraPosition.clone().sub(centre).divideScalar(scale),
        ),
      );
    }
    if (refresh) {
      this.stellarTrailUpdateElapsed = 0;
      this.lastStellarTrailUpdateKey = updateKey;
    }
  }

  private updateOrbitTrails(remaining: number) {
    this.catalogSatelliteTrailBatch?.setScreenHalfWidthPerDistance(
      this.getTrailScreenHalfWidthPerDistance(),
    );
    this.updateSpacecraftTrails();
    const updateKey = this.getOrbitTrailUpdateKey();
    if (!this.orbitTrailsVisible || !this.orbitTrailsRoot.visible) return;
    if (shouldRefreshTrailGeometry(updateKey !== this.lastTrailUpdateKey, this.trailUpdateElapsed)) {
      this.trailUpdateElapsed = 0;
      this.lastTrailUpdateKey = updateKey;
      for (const runtime of this.orbitTrailRuntimes.values()) {
        if (runtime.trail.visible) this.pendingTrails.add(runtime);
      }
    }
    if (!this.pendingTrails.size) return;

    const trailSettings = this.atlasVisualSettings.orbit.trailEnabled
      ? this.atlasVisualSettings.orbit
      : { ...this.atlasVisualSettings.orbit, trailEnabled: true };

    // Bound ribbon uploads per frame and coalesce changes while a refresh is pending.
    for (const runtime of this.pendingTrails) {
      this.pendingTrails.delete(runtime);
      if (!runtime.trail.visible) continue;
      const centre = runtime.trail.position.clone().add(this.originOffset);
      const currentOffset = this.getObjectDisplayPosition(runtime.definition).sub(centre);
      const update = updateOrbitTrailGeometry(
        runtime.trail.geometry,
        runtime.path,
        currentOffset,
        new Color(getSolarOrbitTrailColor(runtime.definition.color)),
        trailSettings,
        this.getOrbitTrailHeadHalfWidth(runtime.definition),
        this.getAbsoluteCameraPosition().clone().sub(centre),
      );
      this.recordTrailBufferUpdate(update);
      if (--remaining === 0) break;
    }
  }

  private updateSpacecraftTrails() {
    const activeReplay = this.scenarioReplay;
    const overview = activeReplay?.kind === "mission" ? activeReplay.overviewCamera : undefined;
    const visible =
      spacecraftTrailsAllowed(activeReplay?.kind) &&
      (this.orbitTrailsVisible || Boolean(overview)) &&
      isLocalSolarLevel(this.atlasLevel) &&
      this.localStellarSystemId === "sun" &&
      this.humanMadeObjectsVisible;
    this.spacecraftTrailsRoot.visible = visible;
    if (!visible) return;

    const settings = this.atlasVisualSettings.orbit.trailEnabled
      ? this.atlasVisualSettings.orbit
      : { ...this.atlasVisualSettings.orbit, trailEnabled: true };
    const encounterActorId = this.updateSpacecraftEncounterTrail(settings);
    const timeMs = this.getSolarModelTimeMs();
    for (const [id, trails] of this.spacecraftMotionTrails) {
      const runtime = this.objectRuntimes.get(id);
      const replay = activeReplay?.id === id;
      const overviewTrail = replay ? overview : undefined;
      const trailOpacity =
        overviewTrail && runtime
          ? 0.48 * MathUtils.smoothstep(
              this.getAbsoluteCameraPosition().distanceTo(
                this.getObjectDisplayPosition(runtime.definition),
              ),
              0.6,
              12,
            )
          : settings.trailOpacity;
      const activePath =
        id !== encounterActorId &&
        (this.orbitTrailsVisible || overviewTrail) &&
        (!overviewTrail || trailOpacity > 0)
          ? getActiveSpacecraftMotionPath(id, timeMs, replay)
          : undefined;
      for (const { path, startTimeMs, trail } of trails) {
        const centreId = path.kind === "orbit" ? path.centreId : null;
        trail.mesh.visible = false;
        if (path !== activePath || !runtime) continue;
        if (
          centreId &&
          !shouldShowOrbitalObservatoryPath({
            atlasLevel: this.atlasLevel,
            centreId,
            humanMadeObjectsVisible: this.humanMadeObjectsVisible,
            localStellarSystemId: this.localStellarSystemId,
            localSystemId: this.localSystemId,
          })
        ) {
          continue;
        }
        if (!getSpacecraftState(id, timeMs)) continue;

        const currentDay = (timeMs - startTimeMs) / DAY_MS;
        const durationDays = getSpacecraftMotionTrailDurationDays(
          path,
          id,
          timeMs,
          overviewTrail?.trailDays ??
            (replay
              ? Math.max(1, currentDay)
              : Math.max(30, currentDay * settings.trailLengthPercent * 0.01)),
        );
        const centre = centreId ? SOLAR_OBJECTS_BY_ID.get(centreId) : undefined;
        trail.mesh.position
          .copy(centre ? this.getObjectDisplayPosition(centre) : new Vector3())
          .sub(this.originOffset);
        trail.mesh.visible = true;
        trail.update(
          currentDay,
          durationDays,
          Math.max(runtime.mesh.scale.x * 0.2, 0.00002),
          overviewTrail
            ? { ...settings, trailBrightness: 1.55, trailOpacity, trailFade: 1.55 }
            : settings,
          this.scaleMode === "overview",
          this.getTrailScreenHalfWidthPerDistance(overviewTrail ? 2.2 : undefined),
        );
      }
    }
  }

  private updateSpacecraftEncounterTrail(settings: OrbitVisualSettings) {
    if (this.activeSpacecraftEncounterTrail) {
      this.activeSpacecraftEncounterTrail.mesh.visible = false;
    }
    const replay = this.scenarioReplay;
    if (replay?.kind !== "mission" || replay.overviewCamera || !replay.cameraAssistEnabled) return null;
    const event = activeReplayEvent(replay.events, replay.id, this.simulationTimeMs);
    const target = event?.targetId ? SOLAR_OBJECTS_BY_ID.get(event.targetId) : undefined;
    const profile = event?.encounterTrail;
    if (!event || !target || !profile) return null;

    const minuteMs = 60_000;
    const start = Math.max(replay.startTimeMs, event.timeMs - profile.beforeMinutes * minuteMs);
    const end = Math.min(replay.endTimeMs, event.timeMs + profile.afterMinutes * minuteMs);
    if (this.simulationTimeMs < start || this.simulationTimeMs > end) return null;

    let trail = this.spacecraftEncounterTrails.get(event.id);
    if (!trail) {
      const samples = buildSpacecraftEncounterTrailSamples(
        replay.id,
        target.id,
        start,
        end,
        profile.stepMinutes * minuteMs,
      );
      const color = SOLAR_OBJECTS_BY_ID.get(replay.id)?.color ?? "#8cd9d6";
      trail = createSpacecraftTrajectoryTrail(
        replay.id,
        new Color(color),
        settings,
        0.00005,
        samples,
      );
      this.spacecraftEncounterTrails.set(event.id, trail);
      this.spacecraftTrailsRoot.add(trail.mesh);
    }

    const durationDays = (end - start) / DAY_MS;
    this.activeSpacecraftEncounterTrail = trail;
    trail.mesh.visible = true;
    trail.mesh.position.copy(this.getObjectDisplayPosition(target)).sub(this.originOffset);
    // Keep the entire planet-relative encounter visible when the timeline pauses at closest approach.
    trail.update(
      durationDays,
      durationDays,
      0.00005,
      { ...settings, trailFade: 0, trailTaper: 0 },
      this.scaleMode === "overview",
      this.getTrailScreenHalfWidthPerDistance(),
    );
    return replay.id;
  }

  private recordTrailBufferUpdate(update: TrailGeometryUpdate) {
    if (update.vertexCount === 0) return;
    this.trailBufferUpdates += 1;
    this.trailBufferUploadedBytes += update.uploadedBytes;
    if (update.reallocated) this.trailBufferReallocations += 1;
  }

  private installGpuDiagnostics() {
    const defaultOnDeviceLost = this.renderer.onDeviceLost.bind(this.renderer);
    const defaultOnError = this.renderer.onError.bind(this.renderer);

    this.renderer.onDeviceLost = (info) => {
      this.recordGpuFault("lost", info);
      defaultOnDeviceLost(info);
    };
    this.renderer.onError = (info: unknown) => {
      this.recordGpuFault("error", info);
      defaultOnError(info as string);
    };
  }

  private recordGpuFault(status: "error" | "lost", info: unknown) {
    const details = normalizeGpuFault(info);
    this.gpuStatus = status;
    this.gpuMessage = details.message;
    const report = {
      timestamp: new Date().toISOString(),
      status,
      ...details,
      backend: this.backend,
      selectedId: this.selectedId,
      cameraMode: this.controller.mode,
      simulationTime: new Date(this.simulationTimeMs).toISOString(),
      scenarioReplay: this.scenarioReplay?.id ?? null,
      fps: this.smoothedFrameTime > 0 ? 1_000 / this.smoothedFrameTime : 0,
      frameTimeMs: this.smoothedFrameTime,
      drawCalls: this.renderer.info.render.drawCalls,
      rendererMemory: { ...this.renderer.info.memory },
      trailBufferUpdates: this.trailBufferUpdates,
      trailBufferReallocations: this.trailBufferReallocations,
      trailBufferUploadedBytes: this.trailBufferUploadedBytes,
    };
    this.lastGpuFault = report;
    console.error("Talk to Stars GPU fault", report);
    try {
      localStorage.setItem("space-travel:last-gpu-fault", JSON.stringify(report));
    } catch {
      // Diagnostics must never turn a GPU fault into a second application error.
    }
    this.emitState();
  }

  private updateSelectionRing() {
    if (!this.selectionRing) return;
    if (!this.atlasVisualSettings.selectionCursorVisible) {
      this.selectionRing.visible = false;
      return;
    }
    const position = this.getTargetPosition(this.selectedId);
    if (!position) {
      this.selectionRing.visible = false;
      return;
    }

    const solar = this.objectRuntimes.get(this.selectedId);
    const solarDefinition = solar?.definition ?? SOLAR_OBJECTS_BY_ID.get(this.selectedId);
    const exoplanet = this.exoplanetRuntimes.get(this.selectedId);
    const sourceAddress = this.getRuntimeStellarSourceAddress(this.selectedId);
    const sourceNode = sourceAddress?.system.topology.nodes.find(
      (node) => node.id === sourceAddress.nodeId,
    );
    const stellar =
      this.stellarRuntimes.get(this.selectedId) ??
      (sourceNode?.kind === "body" && sourceNode.objectId
        ? this.stellarRuntimes.get(sourceNode.objectId)
        : undefined);
    const constellationPosition =
      stellar && this.shouldProjectConstellationStar(stellar.definition.id)
        ? this.getConstellationDisplayPosition(stellar.position)
        : undefined;
    const cursorPosition = constellationPosition ?? position;
    if (solarDefinition && !this.isCategorizedSolarObjectVisible(solarDefinition)) {
      this.selectionRing.visible = false;
      return;
    }
    if (solarDefinition?.type === "spacecraft" && !this.humanMadeObjectsVisible) {
      this.selectionRing.visible = false;
      return;
    }
    // Dedicated regions are selected as volumes or boundaries. A circular cursor
    // would turn them back into apparent bodies; their own renderer is the visual.
    if (solarDefinition && usesOuterSolarRegionRenderer(solarDefinition.id)) {
      this.selectionRing.visible = false;
      return;
    }
    if (SUPERCLUSTER_BASIN_ENTITIES_BY_ID.has(this.selectedId)) {
      this.selectionRing.visible = false;
      return;
    }

    this.selectionRing.visible = true;
    this.selectionRing.position.copy(cursorPosition).sub(this.originOffset);
    this.selectionRing.scale.setScalar(
      this.getRuntimeStellarSubsystem(this.selectedId)
        ? this.getStellarMarkerRadiusFromPosition(position, 0)
        : exoplanet
          ? Math.max(exoplanet.mesh.scale.x * 1.8, exoplanet.pickProxy.scale.x)
          : stellar && constellationPosition
            ? this.getStellarMarkerRadiusFromPosition(
                constellationPosition,
                getStellarFigureBoundingDisplayRadius(stellar.definition),
              )
            : this.getTargetMarkerRadius(
                solarDefinition,
                stellar ? position : undefined,
                this.galaxyRuntimes.get(this.selectedId),
                this.galacticLandmarkRuntimes.get(this.selectedId),
                this.clusterScaleRuntimes.get(this.selectedId),
              ),
    );
  }

  private updateLabels() {
    const cameraPosition = this.getAbsoluteCameraPosition();
    const cameraUp = SPHERE_NORTH.clone().applyQuaternion(this.camera.quaternion).normalize();
    const viewportHeight = Math.max(this.container.clientHeight, 1);

    for (const runtime of this.objectRuntimes.values()) {
      const position = this.getObjectDisplayPosition(runtime.definition);
      const distance = cameraPosition.distanceTo(position);
      const baseRadius = getDisplayRadius(runtime.definition, this.scaleMode);
      const canUseScreenMinimum =
        runtime.definition.type === "star" ||
        runtime.definition.type === "planet" ||
        runtime.definition.type === "dwarf-planet" ||
        runtime.definition.type === "trans-neptunian" ||
        isAtlasMarker(runtime.definition);
      const minimumDiameterPixels = isSpacecraftId(runtime.definition.id)
        ? getSpacecraftMinimumDiameterPixels(runtime.definition.id, distance, runtime.definition.id === this.selectedId)
        : isAtlasMarker(runtime.definition)
          ? 6
          : getVisualMinimumDiameterPixels(runtime.definition);
      const scientificSpacecraftRadius = isSpacecraftId(runtime.definition.id)
        ? getSpacecraftRenderRadius({
            id: runtime.definition.id,
            mode: this.scaleMode,
            baseRadius,
            overviewRadius: runtime.definition.overviewRadius,
            distance,
            verticalFieldOfViewDegrees: this.camera.fov,
            viewportHeightPixels: viewportHeight,
          })
        : baseRadius;
      const renderedRadius =
        (this.scaleMode === "overview" || isAtlasMarker(runtime.definition)) && canUseScreenMinimum
          ? getReadableRadius(
              baseRadius,
              distance,
              this.camera.fov,
              viewportHeight,
              minimumDiameterPixels,
            )
          : scientificSpacecraftRadius;
      const renderRadius = Math.max(renderedRadius, this.scaleMode === "true" ? 1e-9 : 0.0001);
      const renderedFigureRadius = getSolarFigureBoundingRadius(runtime.definition, renderRadius);
      const pickRadius = this.getPickRadius(renderedFigureRadius, distance, runtime.definition);
      setObjectScaleFromFigure(runtime.mesh, resolveSolarFigure(runtime.definition, renderRadius));
      runtime.pickProxy.scale.setScalar(pickRadius);
      runtime.axis.scale.setScalar(renderedFigureRadius);
      if (runtime.rings) {
        runtime.rings.scale.setScalar(
          getSolarFigureEquatorialRadius(runtime.definition, renderRadius),
        );
      }
      if (runtime.atmosphere) {
        const atmosphere = SOLAR_VISUALS[runtime.definition.id]?.atmosphere;
        const atmosphereScale =
          (this.scaleMode === "true" ? atmosphere?.trueScale : atmosphere?.readableScale) ?? 1;
        setObjectScaleFromFigure(
          runtime.atmosphere.mesh,
          resolveSolarFigure(
            runtime.definition,
            Math.max(renderedRadius * atmosphereScale, this.scaleMode === "true" ? 1e-9 : 0.0001),
          ),
        );
      }

      const nearEnough = this.scaleMode === "true" ? distance < 3 : distance < 180;
      runtime.label.visible =
        isLocalSolarLevel(this.atlasLevel) &&
        this.localStellarSystemId === "sun" &&
        !usesOuterSolarRegionRenderer(runtime.definition.id) &&
        (runtime.definition.type !== "spacecraft" || this.humanMadeObjectsVisible) &&
        this.isCategorizedSolarObjectVisible(runtime.definition) &&
        this.shouldShowSolarLabel(runtime.definition, nearEnough);

      // Keep a stable angular text height. Width follows the texture aspect so
      // short and long names use the same font size instead of the same width.
      const labelAspect = Number(runtime.label.userData.labelAspect ?? 0.25);
      const labelHeight = Math.max(distance * LABEL_HEIGHT_TO_DISTANCE, 0.0002);
      const labelWidth = labelHeight / labelAspect;
      runtime.label.position.copy(position).sub(this.originOffset);
      runtime.label.position.addScaledVector(
        cameraUp,
        Math.max(renderedRadius * 1.35, labelHeight * 0.8),
      );
      runtime.label.scale.set(labelWidth, labelHeight, 1);
    }

    this.declutterLabels(cameraUp, viewportHeight);
  }

  private shouldSuspendStellarRuntime() {
    if (this.hostChain.localStructureId) return true;
    return (
      !isLocalSolarLevel(this.atlasLevel) &&
      this.atlasLevel !== "stellar" &&
      this.atlasLevel !== "galactic" &&
      !shouldShowMeowsaSystem(
        this.atlasLevel,
        this.localStellarSystemId,
        this.getAbsoluteCameraPosition().toArray(),
      )
    );
  }

  private beamPulseTimeMs(period: number) {
    // Optical response peaks a quarter spin into the sinusoid. Historical links
    // keep their original arbitrary epoch until Now establishes a new contact.
    return this.beamContactTimeMs === undefined
      ? this.simulationTimeMs
      : this.simulationTimeMs - this.beamContactTimeMs + period * 250;
  }

  private beamSpinPhase(period: number, visualPeriodFloor: number) {
    if (this.scaleMode === "overview") {
      const visualPeriod = Math.max(period, visualPeriodFloor);
      return 2 * Math.PI * ((this.pulsarPlaybackSeconds % visualPeriod) / visualPeriod);
    }
    const periodMs = period * 1000;
    return (2 * Math.PI * (this.beamPulseTimeMs(period) % periodMs)) / periodMs - Math.PI / 2;
  }

  private updateStellarObjects() {
    if (this.xrayBeam) this.xrayBeam.mesh.visible = false;
    const dormant = this.shouldSuspendStellarRuntime();
    if (dormant && this.stellarRuntimeDormant) return 0;
    this.stellarRuntimeDormant = dormant;
    if (!this.stellarSpriteLayers.length) return 0;
    let receiverFlash = 0;

    const cameraPosition = this.getAbsoluteCameraPosition();
    const stellarVisible =
      !this.hostChain.localStructureId &&
      (this.hostChain.galaxyId === "milky-way" || isLocalSolarLevel(this.atlasLevel)) &&
      this.atlasLevel !== "local-group" &&
      this.atlasLevel !== "local-volume" &&
      this.atlasLevel !== "galaxy-cluster";
    const meowsaVisible = shouldShowMeowsaSystem(
      this.atlasLevel,
      this.localStellarSystemId,
      cameraPosition.toArray(),
    );
    const frameHostId = this.stellarFrameTransition?.hostId;
    const frameLocalWeight = this.stellarFrameTransition?.transition.fromWeight ?? 0;
    const transitionSystem = frameHostId ? this.getRuntimeStellarSystem(frameHostId) : undefined;
    const localMultipleSystem =
      transitionSystem ??
      (isLocalSolarLevel(this.atlasLevel)
        ? this.getRuntimeStellarSystem(this.localStellarSystemId)
        : undefined);
    const localSystemMultiplicityWeight =
      transitionSystem && this.stellarFrameTransition?.metric === "system-extent"
        ? frameLocalWeight
        : localMultipleSystem && this.getRuntimeSystemStars(localMultipleSystem.id).length > 1
          ? getStellarSystemDetailOpacity(
              this.getStellarSystemScreenFraction(localMultipleSystem.id, cameraPosition) ?? 1,
            )
          : 1;
    const currentHostPosition = this.getCurrentStellarHostPosition();
    const distanceFromStellarHost = currentHostPosition
      ? cameraPosition.distanceTo(currentHostPosition)
      : cameraPosition.length();
    const stellarDetailWeight = isLocalSolarLevel(this.atlasLevel)
      ? 1
      : 1 -
        atlasBlendForDistance(
          distanceFromStellarHost,
          GALACTIC_LEVEL_EXIT_DISTANCE * 0.8,
          GALACTIC_LEVEL_ENTER_DISTANCE,
        );
    const cameraUp = SPHERE_NORTH.clone().applyQuaternion(this.camera.quaternion).normalize();
    const cameraForward = new Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const viewportHeight = Math.max(this.container.clientHeight, 1);
    const visibleLocalComponentIds = localMultipleSystem
      ? this.getVisibleStellarComponents(
          localMultipleSystem.id,
          cameraPosition,
          cameraUp,
          cameraForward,
          viewportHeight,
        )
      : null;
    const constellationWeights = areConstellationLayersAvailable(this.atlasLevel, this.hostChain)
      ? getConstellationStarTransitionWeights(
          this.stellarFrameTransition?.transition.toWeight ?? this.solarStellarTransition.toWeight,
          this.constellationStarsVisible,
        )
      : { local: 0, catalogue: 0 };
    const projectedStar = new Vector3();
    const localStar = new Vector3();
    const pulsarStates = new Map<string, PulsarMarkerState>();
    this.neutronStarLensVisible = false;
    for (const runtime of this.stellarRuntimes.values()) {
      const runtimeSystem = this.getRuntimeSystemForObject(runtime.definition.id);
      const isFrameHost =
        frameHostId !== undefined &&
        (runtime.definition.id === frameHostId || runtimeSystem?.id === frameHostId);
      const fictionalRuntime = runtime.definition.fictional === true;
      const runtimeStellarVisible = fictionalRuntime ? meowsaVisible : stellarVisible;
      const isConstellationFigureStar = this.isConstellationFigureStar(runtime.definition.id);
      const projectConstellationStar =
        this.localStellarSystemId === "sun" && !isFrameHost && isConstellationFigureStar;
      const collapsedSystem =
        !isLocalSolarLevel(this.atlasLevel) &&
        !(isFrameHost && frameLocalWeight > 0) &&
        runtimeSystem !== undefined &&
        this.getRuntimeSystemStars(runtimeSystem.id).length > 1;
      const runtimeAnchorId = runtimeSystem
        ? this.getRuntimeSystemAnchorObjectId(runtimeSystem.id)
        : undefined;
      const unresolvedSource =
        runtimeSystem &&
        this.cataloguedStellarSystems
          .get(runtimeSystem.id)
          ?.sourceBindings?.some(
            (b) =>
              b.objectId === runtime.definition.id &&
              (b.kind === "unresolved-subsystem" ||
                !this.getRuntimeSystemStars(runtimeSystem.id).some((s) => s.id === b.objectId)),
          );
      const isSystemRepresentative =
        (!collapsedSystem || runtime.definition.id === runtimeAnchorId) &&
        (!unresolvedSource || collapsedSystem);
      const isLocallyResolvedComponent =
        visibleLocalComponentIds === null ||
        runtimeSystem?.id !== localMultipleSystem?.id ||
        visibleLocalComponentIds.has(runtime.definition.id);
      const componentMultiplicityWeight =
        transitionSystem && runtimeSystem?.id === transitionSystem.id
          ? localSystemMultiplicityWeight
          : localMultipleSystem &&
              runtimeSystem?.id === localMultipleSystem.id &&
              runtime.definition.id !== this.getRuntimeSystemAnchorObjectId(localMultipleSystem.id)
            ? localSystemMultiplicityWeight
            : 1;
      const trueDisplayPosition = collapsedSystem
        ? (this.getStellarSystemPosition(runtimeSystem.id) ?? runtime.position)
        : runtime.position;
      const displayPosition = projectConstellationStar
        ? this.getConstellationDisplayPosition(trueDisplayPosition, projectedStar)
        : trueDisplayPosition;
      const localPosition = localStar.subVectors(displayPosition, this.originOffset);
      const distance = this.camera.position.distanceTo(localPosition);
      const physicalRadius = getStellarFigureBoundingDisplayRadius(runtime.definition);
      const lod = getStellarLod(
        projectedStellarDiameterPixels(physicalRadius, distance, this.camera.fov, viewportHeight),
      );
      runtime.lod = stellarDetailWeight === 1 ? lod : applyStellarDetailWeight(lod, stellarDetailWeight);
      const useResolvedRenderer = shouldUseResolvedStarRenderer(
        this.atlasLevel,
        runtime.lod.resolved,
        isFrameHost ? frameLocalWeight : 0,
      );
      const visual = useResolvedRenderer
        ? this.ensureStellarRuntimeVisual(runtime)
        : runtime.visual;
      if (visual && "updateBrownDwarf" in visual)
        visual.updateBrownDwarf(this.neutronRendererSeconds);
      const pointOpacity =
        isLocalSolarLevel(this.atlasLevel) || isFrameHost ? runtime.lod.pointOpacity : 1;
      if (runtime.definition.neutronStar)
        pulsarStates.set(runtime.definition.id, {
          position: projectConstellationStar ? displayPosition.clone() : displayPosition,
          opacity:
            isSystemRepresentative && isLocallyResolvedComponent
              ? pointOpacity * componentMultiplicityWeight
              : 0,
        });
      let displayExposure = getStellarDisplayExposure(runtime.definition);
      const irradiation = runtime.definition.irradiation;
      const irradiator = irradiation && this.stellarRuntimes.get(irradiation.sourceObjectId);
      if (irradiation && irradiator) {
        const toSource = irradiator.position.clone().sub(runtime.position);
        const separation = toSource.length();
        toSource.normalize();
        const toObserver = cameraPosition.clone().sub(runtime.position).normalize();
        const pulse = irradiation.kind === "pulsed-beam" ? irradiation : undefined;
        const incident = incidentIntensityAt(
          irradiation,
          pulse ? this.beamPulseTimeMs(pulse.spinPeriodSeconds) : 0,
          this.neutronExposureSeconds,
        );
        const illustrative = this.scaleMode === "overview";
        const phase = pulse
          ? this.beamSpinPhase(pulse.spinPeriodSeconds, pulse.visualPeriodFloor)
          : 0;
        const direction = pulse ? xraySweepDirection(toSource, phase) : toSource;
        const localPair =
          isLocalSolarLevel(this.atlasLevel) && runtimeSystem?.id === this.localStellarSystemId;
        const resolvedSweep =
          pulse &&
          (illustrative || Math.abs(this.neutronExposureSeconds) < pulse.spinPeriodSeconds / 4);
        const showBeam =
          localPair && resolvedSweep && separation > physicalRadius && runtimeStellarVisible;
        const heatingGain =
          showBeam && illustrative
            ? visualXrayHeatingGain(
                phase,
                Math.asin(physicalRadius / separation) + XRAY_BEAM_HALF_ANGLE,
              )
            : 0;
        const viewCosine = toSource.dot(toObserver);
        visual?.setIncidentLight?.(
          toSource,
          incident + heatingGain,
          separation / physicalRadius,
          direction,
          showBeam ? (illustrative ? pulse.visualSpotGain : pulse.pulseFraction * 8) : 0,
          irradiatedDiskIntensity(heatingGain, viewCosine) - 1,
        );
        if (showBeam) {
          if (!this.xrayBeam) {
            this.xrayBeam = createXrayBeamVisual(
              (this.pulsarBeamMap ??= createPulsarBeamTexture()),
            );
            this.worldRoot.add(this.xrayBeam.mesh);
          }
          const pixels = projectedStellarDiameterPixels(
            separation / 2,
            distance,
            this.camera.fov,
            viewportHeight,
          );
          const flash = this.xrayBeam.update(
            irradiator.position.clone().sub(this.originOffset),
            toSource,
            direction,
            this.camera,
            separation,
            physicalRadius,
            Math.min(1, Math.max(0, (pixels - 8) / 24)),
            illustrative,
            this.neutronRendererSeconds,
          );
          receiverFlash = Math.max(receiverFlash, flash);
        }
        displayExposure *= irradiatedDiskIntensity(incident + heatingGain, viewCosine);
      }
      const markerRadius = projectConstellationStar
        ? Math.max(distance * STELLAR_MARKER_ANGULAR_RADIUS, physicalRadius * 1.5)
        : this.getStellarMarkerRadius(runtime);
      if (runtime.photosphere) runtime.photosphere.position.copy(localPosition);
      const isLocalHost =
        isLocalSolarLevel(this.atlasLevel) &&
        (runtime.definition.id === this.localStellarSystemId ||
          runtimeSystem?.id === this.localStellarSystemId);
      const constellationStarVisible =
        isConstellationFigureStar &&
        (constellationWeights.local > 0 || constellationWeights.catalogue > 0);
      const starLayerVisible = isConstellationFigureStar
        ? constellationStarVisible || isLocalHost || isFrameHost
        : !isLocalSolarLevel(this.atlasLevel) || isLocalHost || isFrameHost;
      if (runtime.photosphere) {
        runtime.photosphere.visible =
          runtimeStellarVisible &&
          isSystemRepresentative &&
          isLocallyResolvedComponent &&
          starLayerVisible &&
          useResolvedRenderer;
        if (runtime.photosphere.visible) {
          visual?.updateFigureMotion?.(
            (this.simulationTimeMs - J2000_UNIX_MS) / 3_600_000,
            this.axesVisible && runtime.lod.resolved,
          );
        }
      }
      visual?.setOpacity(
        useResolvedRenderer && isSystemRepresentative && isLocallyResolvedComponent
          ? runtime.lod.photosphereOpacity * componentMultiplicityWeight
          : 0,
      );
      if (visual && "updateNeutronStar" in visual) {
        const sourceStudy = irradiationStudyFor(runtime.definition.id);
        const spinPeriod = runtime.definition.neutronStar?.periodSeconds;
        const flash = visual.updateNeutronStar(
          this.neutronRendererSeconds,
          (this.simulationTimeMs - Date.UTC(2000, 0, 1, 12)) / 1000,
          this.neutronExposureSeconds,
          this.scaleMode === "overview",
          runtime.photosphere?.visible ? this.camera : undefined,
          {
            visualSeconds: this.pulsarPlaybackSeconds,
            surfaceBand:
              runtime.definition.id === this.selectedId ? this.neutronStarSurfaceBand : "optical",
            phase:
              sourceStudy?.pulsarId === runtime.definition.id &&
              sourceStudy.response.kind === "pulsed-beam" &&
              spinPeriod
                ? this.beamSpinPhase(spinPeriod, sourceStudy.response.visualPeriodFloor)
                : undefined,
          },
        );
        receiverFlash = Math.max(receiverFlash, flash);
        this.neutronStarLensVisible ||= visual.backgroundLensVisible;
      }
      if (runtime.corona) {
        runtime.corona.position.copy(localPosition);
        runtime.corona.visible =
          runtimeStellarVisible &&
          isSystemRepresentative &&
          isLocallyResolvedComponent &&
          starLayerVisible &&
          this.scaleMode === "overview" &&
          useResolvedRenderer;
      }
      if (visual) visual.distantGlow.position.copy(localPosition);
      const systemGlowOpacity = shouldShowStellarSystemGlow(
        this.atlasLevel,
        isLocalHost,
        this.scaleMode === "overview",
      )
        ? getStellarSystemGlowOpacity(runtime.lod.projectedDiameterPixels)
        : isFrameHost && this.scaleMode === "overview"
          ? getStellarSystemGlowOpacity(runtime.lod.projectedDiameterPixels) * frameLocalWeight
          : 0;
      visual?.setDistantGlow(
        systemGlowOpacity * componentMultiplicityWeight * displayExposure,
        worldSizeForScreenPixels(
          distance,
          this.camera.fov,
          viewportHeight,
          this.starEffects.systemGlowPixels,
        ),
        displayPosition.clone().sub(cameraPosition).dot(cameraForward),
        this.camera.near,
      );
      if (runtime.marker) {
        runtime.marker.position.copy(localPosition);
        const isStreamedGaiaPromotion = runtime.definition.id.startsWith("gaia-catalog-");
        const constellationMarkerStyle =
          isConstellationFigureStar && (isLocalSolarLevel(this.atlasLevel) || !isFrameHost)
            ? getConstellationFigureMarkerStyle(
                getStellarDisplayMagnitude(runtime.definition),
                this.scaleMode === "overview",
              )
            : null;
        const constellationDiameterScale =
          this.atlasVisualSettings.constellation.starDiameterPixels / 3.6;
        const markerPixels = isStreamedGaiaPromotion
          ? getGaiaPointSizePixels(this.scaleMode === "overview")
          : constellationMarkerStyle
            ? constellationMarkerStyle.diameterPixels * constellationDiameterScale
            : this.scaleMode === "overview"
              ? 5.2
              : 3.2;
        const markerSize = worldSizeForScreenPixels(
          distance,
          this.camera.fov,
          viewportHeight,
          getStellarMarkerDiameter(markerPixels * Math.sqrt(displayExposure), this.atlasLevel, this.scaleMode, isLocalHost),
        );
        runtime.marker.scale.setScalar(markerSize);
        const markerBlending =
          constellationMarkerStyle && this.scaleMode === "overview"
            ? AdditiveBlending
            : NormalBlending;
        if (runtime.marker.material.blending !== markerBlending) {
          runtime.marker.material.blending = markerBlending;
          runtime.marker.material.needsUpdate = true;
        }
        runtime.marker.visible =
          !runtime.definition.neutronStar &&
          runtimeStellarVisible &&
          isSystemRepresentative &&
          starLayerVisible &&
          !(
            isFrameHost &&
            runtimeSystem === undefined &&
            (this.stellarFrameTransition?.transition.toWeight ?? 0) > 0.001
          ) &&
          (!isConstellationFigureStar ||
            isLocalSolarLevel(this.atlasLevel) ||
            (!isFrameHost && constellationWeights.local > 0)) &&
          pointOpacity > 0.005;
        runtime.marker.material.opacity =
          Math.min(
            1,
            pointOpacity *
              (this.atlasLevel === "solar" && isLocalHost && this.scaleMode === "overview" ? Math.max(0.7, displayExposure) : displayExposure) *
              componentMultiplicityWeight *
              (constellationMarkerStyle?.opacity ?? 1) *
              (constellationMarkerStyle
                ? this.atlasVisualSettings.constellation.starBrightness
                : 1),
          ) *
          (isConstellationFigureStar && !isLocalHost && !isFrameHost
            ? constellationWeights.local
            : 1);
      }
      runtime.pickProxy.position.copy(localPosition);
      runtime.pickProxy.scale.setScalar(markerRadius * 1.8);
      runtime.pickProxy.visible =
        runtimeStellarVisible &&
        isSystemRepresentative &&
        isLocallyResolvedComponent &&
        componentMultiplicityWeight > 0.05 &&
        starLayerVisible &&
        (!isConstellationFigureStar ||
          isLocalSolarLevel(this.atlasLevel) ||
          runtime.definition.id === this.selectedId);
      runtime.pickProxy.userData.objectId = collapsedSystem
        ? runtimeSystem.id
        : runtime.definition.id;
      runtime.label.visible =
        runtimeStellarVisible &&
        !collapsedSystem &&
        isLocallyResolvedComponent &&
        (!isConstellationFigureStar || runtime.definition.id === this.selectedId) &&
        (runtime.definition.id === MEOWSA_STAR_ID ||
          runtime.definition.id === this.selectedId ||
          runtimeSystem?.id === this.selectedId ||
          isLocalHost ||
          (runtimeStellarVisible && !isLocalSolarLevel(this.atlasLevel) && distance < 12_000_000));
      if (runtime.label.visible) {
        runtime.label.position.copy(localPosition).addScaledVector(cameraUp, markerRadius * 1.6);
        const labelHeight = Math.max(
          distance * LABEL_HEIGHT_TO_DISTANCE,
          runtime.definition.neutronStar ? physicalRadius * 0.2 : 0.0002,
        );
        const labelAspect = Number(runtime.label.userData.labelAspect ?? 0.25);
        runtime.label.scale.set(labelHeight / labelAspect, labelHeight, 1);
      }
    }

    if (this.xrayBeam && !this.xrayBeam.mesh.visible) this.xrayBeam.resetGlare();
    const localPulsarFrame = isLocalSolarLevel(this.atlasLevel);
    for (const catalogueLayer of [this.pulsarCatalogueLayer, this.compactRemnantCatalogueLayer])
      catalogueLayer?.update(
        this.camera,
        this.originOffset,
        Math.max(this.container.clientWidth, 1),
        viewportHeight,
        pulsarMarkersVisible(this.atlasLevel, this.hostChain.galaxyId, localPulsarFrame),
        pulsarMarkerDiameterPixels(
          this.stellarGalacticTransition.toWeight,
          this.scaleMode === "overview",
        ),
        (object) => {
          const state = pulsarStates.get(object.id);
          const system = state ? this.getRuntimeSystemForObject(object.id) : undefined;
          const localHost =
            object.id === this.localStellarSystemId || system?.id === this.localStellarSystemId;
          const frameHost =
            frameHostId !== undefined && (object.id === frameHostId || system?.id === frameHostId);
          if (localPulsarFrame && !localHost && !frameHost) return { opacity: 0 };
          if (
            this.atlasLevel === "galactic" &&
            neutronGalaxyId(object.neutronStar!) !== this.hostChain.galaxyId
          )
            return { opacity: 0 };
          return {
            position: state?.position,
            opacity: localPulsarFrame || frameHost ? (state?.opacity ?? 0) : 1,
          };
        },
      );

    for (const [systemId, label] of this.stellarSystemLabels) {
      const systemPosition = this.getStellarSystemPosition(systemId);
      if (!systemPosition) continue;
      const distance = cameraPosition.distanceTo(systemPosition);
      const markerRadius = this.getStellarMarkerRadiusFromPosition(systemPosition, 0.6957);
      const localPosition = systemPosition.clone().sub(this.originOffset);
      label.position.copy(localPosition).addScaledVector(cameraUp, markerRadius * 1.6);
      const labelHeight = Math.max(distance * LABEL_HEIGHT_TO_DISTANCE, 0.0002);
      const labelAspect = Number(label.userData.labelAspect ?? 0.25);
      label.scale.set(labelHeight / labelAspect, labelHeight, 1);
      label.visible =
        stellarVisible &&
        (systemId !== MEOWSA_SYSTEM_ID || meowsaVisible) &&
        !isLocalSolarLevel(this.atlasLevel) &&
        (systemId === this.selectedId || distance < 12_000_000);
    }

    const localSolarLevel = isLocalSolarLevel(this.atlasLevel);
    const viewportWidth = Math.max(this.container.clientWidth, 1);
    const cameraRight = new Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
    const tanHalfVerticalFov = Math.tan((this.camera.fov * Math.PI) / 360);
    const aspect = viewportWidth / viewportHeight;
    const projectionOffset = new Vector3();
    this.richCatalogueCrowdingGrid.reset(viewportWidth, viewportHeight);

    // Damping can settle just above zero on return from L3. Keep the entire
    // handoff on approach, including a host that belongs to a figure.
    const curatedOnly =
      localSolarLevel &&
      frameHostId === undefined &&
      (constellationWeights.catalogue === 0 ||
        (this.cameraTransitionProgress.solar === 0 && constellationWeights.catalogue < 0.0005));
    this.stellarSpriteLayers.forEach((layers) => {
      const count = curatedOnly ? layers.curatedCount : layers.positions.length;
      layers.core.count = layers.halo.count = count;
      for (let instanceIndex = 0; instanceIndex < count; instanceIndex++) {
        const position = layers.positions[instanceIndex];
        const objectId = layers.objectIds[instanceIndex];
        const runtime = this.stellarRuntimes.get(objectId);
        const runtimeSystem = runtime
          ? this.getRuntimeSystemForObject(runtime.definition.id)
          : undefined;
        const isFrameHost =
          frameHostId !== undefined &&
          (objectId === frameHostId || runtimeSystem?.id === frameHostId);
        const transitioningMultiple =
          isFrameHost &&
          runtimeSystem !== undefined &&
          this.getRuntimeSystemStars(runtimeSystem.id).length > 1 &&
          (this.stellarFrameTransition?.transition.toWeight ?? 0) > 0.001;
        const collapsedSystem =
          (!localSolarLevel || transitioningMultiple) &&
          runtimeSystem !== undefined &&
          this.getRuntimeSystemStars(runtimeSystem.id).length > 1;
        const runtimeAnchorId = runtimeSystem
          ? this.getRuntimeSystemAnchorObjectId(runtimeSystem.id)
          : undefined;
        const unresolvedSource =
          runtimeSystem &&
          this.cataloguedStellarSystems
            .get(runtimeSystem.id)
            ?.sourceBindings?.some(
              (b) =>
                b.objectId === objectId &&
                (b.kind === "unresolved-subsystem" ||
                  !this.getRuntimeSystemStars(runtimeSystem.id).some((s) => s.id === b.objectId)),
            );
        const isSystemRepresentative =
          (!collapsedSystem || runtime?.definition.id === runtimeAnchorId) &&
          (!unresolvedSource || collapsedSystem);
        const isLocallyResolvedComponent =
          visibleLocalComponentIds === null ||
          runtimeSystem?.id !== localMultipleSystem?.id ||
          visibleLocalComponentIds.has(objectId);
        const componentMultiplicityWeight =
          localMultipleSystem &&
          runtimeSystem?.id === localMultipleSystem.id &&
          runtime?.definition.id !== this.getRuntimeSystemAnchorObjectId(localMultipleSystem.id)
            ? localSystemMultiplicityWeight
            : 1;
        const trueDisplayPosition = collapsedSystem
          ? (this.getStellarSystemPosition(runtimeSystem.id) ?? runtime?.position ?? position)
          : (runtime?.position ?? position);
        const isConstellationFigureStar = this.isConstellationFigureStar(objectId);
        const displayPosition = layers.displayPositions[instanceIndex];
        if (isConstellationFigureStar && !isFrameHost) {
          this.getConstellationDisplayPosition(trueDisplayPosition, displayPosition);
        } else {
          displayPosition.copy(trueDisplayPosition);
        }
        const pointLayerVisible =
          (objectId !== MEOWSA_STAR_ID || meowsaVisible) &&
          (isConstellationFigureStar ? constellationWeights.catalogue > 0 || isFrameHost : true);
        const pointOpacity = transitioningMultiple
          ? (this.stellarFrameTransition?.transition.toWeight ?? 0)
          : localSolarLevel || isFrameHost
            ? (runtime?.lod.pointOpacity ?? 1)
            : 1;
        const cameraDepth = projectionOffset
          .copy(displayPosition)
          .sub(cameraPosition)
          .dot(cameraForward);
        const pointWeight =
          isSystemRepresentative &&
          isLocallyResolvedComponent &&
          pointLayerVisible &&
          isStellarPointInFront(cameraDepth, this.camera.near)
            ? pointOpacity * componentMultiplicityWeight
            : 0;
        layers.pointWeights[instanceIndex] = pointWeight;
        if ((localSolarLevel && !isFrameHost && !isConstellationFigureStar) || pointWeight <= 0)
          continue;

        const halfHeight = Math.max(cameraDepth * tanHalfVerticalFov, 1e-9);
        const screenX =
          ((projectionOffset.dot(cameraRight) / (halfHeight * aspect)) * 0.5 + 0.5) * viewportWidth;
        const screenY =
          (0.5 - (projectionOffset.dot(cameraUp) / halfHeight) * 0.5) * viewportHeight;
        const densityEnergy =
          getRichCatalogueDensityContribution(layers.apparentMagnitudes[instanceIndex]) *
          pointWeight *
          (isConstellationFigureStar && !isFrameHost ? constellationWeights.catalogue : 1);
        layers.screenX[instanceIndex] = screenX;
        layers.screenY[instanceIndex] = screenY;
        layers.densityEnergy[instanceIndex] = densityEnergy;
        this.richCatalogueCrowdingGrid.add(screenX, screenY, densityEnergy);
      }
    });

    const corePixels =
      this.scaleMode === "overview"
        ? RICH_CATALOGUE_STAR_STYLE.visualCorePixels
        : RICH_CATALOGUE_STAR_STYLE.scientificCorePixels;
    const matrix = new Matrix4();
    const localPosition = new Vector3();
    const scale = new Vector3();
    const coreColor = new Color();
    const haloColor = new Color();
    const galacticBlend = localSolarLevel ? 0 : this.stellarGalacticTransition.toWeight;
    this.stellarSpriteLayers.forEach((layers, brightnessBin) => {
      let maximumHaloOpacity = 0;
      layers.core.visible = stellarVisible && layers.core.count > 0;
      for (let instanceIndex = 0; instanceIndex < layers.core.count; instanceIndex++) {
        const pointWeight = layers.pointWeights[instanceIndex];
        const displayPosition = layers.displayPositions[instanceIndex];
        const isConstellationFigureStar = this.isConstellationFigureStar(
          layers.objectIds[instanceIndex],
        );
        const neighbourDensity =
          localSolarLevel && !isConstellationFigureStar
            ? 0
            : this.richCatalogueCrowdingGrid.sampleNeighbours(
                layers.screenX[instanceIndex],
                layers.screenY[instanceIndex],
                layers.densityEnergy[instanceIndex],
              );
        const lod = getRichCatalogueInstanceLod(
          neighbourDensity,
          layers.apparentMagnitudes[instanceIndex],
          galacticBlend,
        );
        const isFrameHost =
          frameHostId !== undefined &&
          (layers.objectIds[instanceIndex] === frameHostId ||
            this.getRuntimeSystemForObject(layers.objectIds[instanceIndex])?.id === frameHostId);
        // Both batches use additive blending: scale emitted light, not the quad
        // diameter, so the L3 halo grows in brightness without popping into view.
        const lightWeight =
          isConstellationFigureStar && !isFrameHost ? constellationWeights.catalogue : 1;
        maximumHaloOpacity = Math.max(
          maximumHaloOpacity,
          lod.haloOpacityScale * pointWeight * lightWeight,
        );
        coreColor
          .copy(layers.baseColors[instanceIndex])
          .multiplyScalar(lod.coreOpacityScale * lightWeight);
        haloColor
          .copy(layers.baseColors[instanceIndex])
          .multiplyScalar(lod.haloOpacityScale * lightWeight);
        layers.core.setColorAt(instanceIndex, coreColor);
        layers.halo.setColorAt(instanceIndex, haloColor);

        localPosition.copy(displayPosition).sub(this.originOffset);
        const distance = cameraPosition.distanceTo(displayPosition);
        const coreDiameter =
          corePixels[brightnessBin] * this.atlasVisualSettings.l3Stars.radiusScale * lod.coreRadiusScale;
        const id = layers.objectIds[instanceIndex];
        const isLocalHost = localSolarLevel && (id === this.localStellarSystemId ||
          this.getRuntimeSystemForObject(id)?.id === this.localStellarSystemId);
        const coreSize = worldSizeForScreenPixels(
          distance,
          this.camera.fov,
          viewportHeight,
          getStellarMarkerDiameter(coreDiameter, this.atlasLevel, this.scaleMode, isLocalHost),
        );
        const haloSize = worldSizeForScreenPixels(
          distance,
          this.camera.fov,
          viewportHeight,
          RICH_CATALOGUE_STAR_STYLE.visualHaloPixels[brightnessBin] *
            this.atlasVisualSettings.l3Stars.radiusScale *
            lod.haloRadiusScale,
        );

        scale.set(haloSize * pointWeight, haloSize * pointWeight, 1);
        matrix.compose(localPosition, this.camera.quaternion, scale);
        layers.halo.setMatrixAt(instanceIndex, matrix);
        scale.set(coreSize * pointWeight, coreSize * pointWeight, 1);
        matrix.compose(localPosition, this.camera.quaternion, scale);
        layers.core.setMatrixAt(instanceIndex, matrix);
      }
      layers.halo.visible =
        stellarVisible &&
        this.scaleMode === "overview" &&
        layers.halo.material instanceof MeshBasicMaterial &&
        layers.halo.material.opacity > 0.002 &&
        maximumHaloOpacity > 0.002;
      layers.halo.instanceMatrix.needsUpdate = true;
      layers.core.instanceMatrix.needsUpdate = true;
      if (layers.halo.instanceColor) layers.halo.instanceColor.needsUpdate = true;
      if (layers.core.instanceColor) layers.core.instanceColor.needsUpdate = true;
    });

    const sun = this.objectRuntimes.get("sun");
    if (sun?.stellarGlow) {
      const sunPosition = new Vector3();
      const localSunPosition = sunPosition.clone().sub(this.originOffset);
      const sunDistance = cameraPosition.distanceTo(sunPosition);
      const sunRadius = getDisplayRadius(sun.definition, this.scaleMode);
      const sunProjectedDiameter = projectedStellarDiameterPixels(
        sunRadius,
        sunDistance,
        this.camera.fov,
        viewportHeight,
      );
      sun.stellarGlow.position.copy(localSunPosition);
      setStellarSystemGlow(
        sun.stellarGlow,
        shouldShowStellarSystemGlow(
          this.atlasLevel,
          this.localStellarSystemId === "sun",
          this.scaleMode === "overview",
        )
          ? getStellarSystemGlowOpacity(sunProjectedDiameter) * this.starEffects.systemGlowOpacity
          : 0,
        worldSizeForScreenPixels(
          sunDistance,
          this.camera.fov,
          viewportHeight,
          this.starEffects.systemGlowPixels,
        ),
        sunPosition.clone().sub(cameraPosition).dot(cameraForward),
        this.camera.near,
      );
    }
    if (this.solarSystemAnchor.visible && !isLocalSolarLevel(this.atlasLevel) && sun) {
      const sunPosition = new Vector3();
      const markerRadius = this.getStellarMarkerRadiusFromPosition(sunPosition, 0.6957);
      const localSunPosition = sunPosition.sub(this.originOffset);
      sun.label.position.copy(localSunPosition).addScaledVector(cameraUp, markerRadius * 1.6);
      const labelHeight = Math.max(cameraPosition.length() * LABEL_HEIGHT_TO_DISTANCE, 0.0002);
      const labelAspect = Number(sun.label.userData.labelAspect ?? 0.25);
      sun.label.scale.set(labelHeight / labelAspect, labelHeight, 1);
      sun.label.visible = true;
    } else if (sun && !isLocalSolarLevel(this.atlasLevel)) {
      sun.label.visible = false;
      sun.pickProxy.visible = false;
    }

    if (this.stellarRuntimes.has(this.selectedId)) this.updateSelectionRing();
    return receiverFlash;
  }

  private updateKnownStellarSystems() {
    this.visualOrbitScales.clear();
    for (const system of KNOWN_STELLAR_SYSTEMS) {
      const barycentre = this.getStellarSystemPosition(system.id);
      if (!barycentre) continue;
      const topology = this.getTopologyDrivenKnownSystem(system.id);
      if (topology) {
        const physicalOffsets = evaluateCataloguedTopologyOffsets(topology, this.simulationTimeMs);
        const visualLayout =
          this.scaleMode === "overview"
            ? getStellarTopologyVisualLayout(topology, physicalOffsets)
            : undefined;
        const offsets = visualLayout?.offsets ?? physicalOffsets;
        if (visualLayout) this.visualOrbitScales.set(system.id, visualLayout.orbitScales);
        const anchorOffset =
          topology.spatialAnchor.address.systemId === topology.id
            ? offsets.get(topology.spatialAnchor.address.nodeId)
            : undefined;
        const positions = new Map<string, Vector3>();
        for (const [nodeId, offset] of offsets) {
          positions.set(
            nodeId,
            new Vector3(
              offset.xAu - (anchorOffset?.xAu ?? 0),
              offset.yAu - (anchorOffset?.yAu ?? 0),
              offset.zAu - (anchorOffset?.zAu ?? 0),
            )
              .multiplyScalar(AU_DISPLAY_UNITS)
              .add(barycentre),
          );
        }
        this.cataloguedNodePositions.set(system.id, positions);
        for (const node of topology.nodes) {
          if (node.kind !== "body" || node.objectId === null) continue;
          const runtime = this.stellarRuntimes.get(node.objectId);
          const position = positions.get(node.id);
          if (runtime && position) runtime.position.copy(position);
        }
        continue;
      }
      if (!getCurrentSystemMotionModel(system.id)) continue;
      const materialized = this.cataloguedStellarSystems.get(system.id);
      for (const component of getCurrentSystemComponentModels(system.id)) {
        const runtime = this.stellarRuntimes.get(component.id);
        if (!runtime) continue;
        // The enriched graph positions its direct bodies below. Referenced
        // children still resolve their own orbits in the shared root frame.
        if (
          materialized?.topology.nodes.some(
            (node) => node.kind === "body" && node.objectId === component.id,
          )
        ) continue;
        const relation = getCurrentComponentOrbit(component.id);
        if (!relation) {
          runtime.position.copy(barycentre);
          continue;
        }
        const { xAu, yAu, zAu } = evaluateOrbitOffset(relation, this.simulationTimeMs);
        runtime.position.set(xAu, yAu, zAu).multiplyScalar(AU_DISPLAY_UNITS).add(barycentre);
      }
      if (materialized) continue;
      if (this.scaleMode === "overview") {
        const topology = CURRENT_CELESTIAL_TOPOLOGY_REGISTRY.systemsById.get(system.id);
        if (topology) {
          const physicalOffsets = evaluateCataloguedTopologyOffsets(
            topology,
            this.simulationTimeMs,
          );
          this.visualOrbitScales.set(
            system.id,
            getStellarTopologyVisualLayout(topology, physicalOffsets).orbitScales,
          );
        }
      }
    }

    for (const materialized of this.cataloguedStellarSystems.values()) {
      const anchor = icrsDistanceToDisplayPosition(
        materialized.anchorPosition.raDegrees,
        materialized.anchorPosition.decDegrees,
        materialized.anchorPosition.distanceParsecs,
      );
      const physicalOffsets = (materialized.evaluateOffsets ?? evaluateCataloguedTopologyOffsets)(
        materialized.topology,
        this.simulationTimeMs,
      );
      const visualLayout =
        this.scaleMode === "overview" && !materialized.preservePhysicalLayout
          ? getStellarTopologyVisualLayout(materialized.topology, physicalOffsets)
          : undefined;
      const offsets = visualLayout?.offsets ?? physicalOffsets;
      if (visualLayout) {
        this.visualOrbitScales.set(materialized.descriptor.id, visualLayout.orbitScales);
      }
      const positions = new Map<string, Vector3>();
      for (const [nodeId, offset] of offsets) {
        positions.set(
          nodeId,
          new Vector3(offset.xAu, offset.yAu, offset.zAu)
            .multiplyScalar(AU_DISPLAY_UNITS)
            .add(anchor),
        );
      }
      this.cataloguedNodePositions.set(materialized.descriptor.id, positions);
      for (const binding of materialized.sourceBindings ?? []) {
        const runtime = this.stellarRuntimes.get(binding.objectId);
        const position = positions.get(binding.nodeId);
        if (runtime && position) runtime.position.copy(position);
      }
      applyTopologyBodyPositions(materialized.topology, positions, (objectId, position) => {
        const runtime =
          this.stellarRuntimes.get(objectId) ?? this.galacticLandmarkRuntimes.get(objectId);
        runtime?.position.copy(position);
      });
    }

    const localSystemScreenFraction = this.getStellarSystemScreenFraction(
      this.localStellarSystemId,
      this.getAbsoluteCameraPosition(),
    );
    const localSystemDetailOpacity =
      localSystemScreenFraction === undefined
        ? 1
        : getStellarSystemDetailOpacity(localSystemScreenFraction);
    const diskCentre = this.localStellarSystemId === PDS70_ID && isLocalSolarLevel(this.atlasLevel)
      ? this.getStellarSystemPosition(PDS70_ID) : null;
    if (diskCentre && localSystemDetailOpacity > 0.002) {
      if (!this.pdsDisk) {
        this.pdsDisk = createPds70Disk();
        this.worldRoot.add(this.pdsDisk.root);
      }
      this.pdsDisk.root.position.copy(diskCentre).sub(this.originOffset);
      this.pdsDisk.update(localSystemDetailOpacity);
    } else if (this.pdsDisk) this.pdsDisk.root.visible = false;
    this.camera.updateMatrixWorld();
    for (const runtime of this.stellarOrbitRuntimes) {
      const centre = runtime.centreNodeId
        ? this.cataloguedNodePositions.get(runtime.systemId)?.get(runtime.centreNodeId)
        : this.getStellarSystemPosition(runtime.systemId);
      if (centre) runtime.orbit.position.copy(centre).sub(this.originOffset);
      runtime.orbit.scale.setScalar(
        runtime.orbitId
          ? (this.visualOrbitScales.get(runtime.systemId)?.get(runtime.orbitId) ?? 1)
          : 1,
      );
      if (
        runtime.orbit.material instanceof LineBasicNodeMaterial ||
        runtime.orbit.material instanceof LineDashedNodeMaterial
      ) {
        runtime.orbit.material.opacity = orbitGuideOpacity(
          0.6,
          runtime.orbit.userData.objectId === this.selectedId,
          localSystemDetailOpacity,
        );
      }
      runtime.orbit.visible =
        isLocalSolarLevel(this.atlasLevel) &&
        this.localStellarSystemId === runtime.systemId &&
        this.orbitsVisible &&
        localSystemDetailOpacity > 0.002;
      if (runtime.projectedOrbiterNodeId) {
        const companion = this.cataloguedNodePositions
          .get(runtime.systemId)
          ?.get(runtime.projectedOrbiterNodeId);
        const endpointsVisible =
          centre &&
          companion &&
          updateProjectedSeparationGuide(
            runtime.orbit,
            centre,
            companion,
            this.originOffset,
            this.camera,
            Math.max(this.container.clientWidth, 1),
            Math.max(this.container.clientHeight, 1),
          );
        runtime.orbit.visible = runtime.orbit.visible && Boolean(endpointsVisible);
        const label = runtime.orbit.children.find(
          (child) => child.userData.projectedSeparationLabel,
        ) as Sprite | undefined;
        if (label && centre && companion) {
          label.visible = Number(runtime.orbit.userData.separationScreenPixels ?? 0) >= 128;
          label.position.copy(companion).sub(centre).multiplyScalar(0.5);
          const midpoint = centre.clone().add(companion).multiplyScalar(0.5);
          const height = worldSizeForScreenPixels(
            this.getAbsoluteCameraPosition().distanceTo(midpoint),
            this.camera.fov,
            Math.max(this.container.clientHeight, 1),
            12,
          );
          label.scale.set(height / Number(label.userData.labelAspect ?? 0.25), height, 1);
          const cameraUp = SPHERE_NORTH.clone().applyQuaternion(this.camera.quaternion);
          label.position.addScaledVector(cameraUp, height);
        }
      }
    }

    const systemLights = this.getRuntimeSystemLightVisibility(this.localStellarSystemId);
    this.sunLight.visible = true;
    this.sunLight.intensity = isLocalSolarLevel(this.atlasLevel) && systemLights.sun ? 3.2 : 0;
    for (const [componentId, light] of this.stellarSystemLights) {
      const runtime = this.stellarRuntimes.get(componentId);
      light.visible = true;
      light.intensity =
        isLocalSolarLevel(this.atlasLevel) && systemLights.componentIds.includes(componentId)
          ? 3.2
          : 0;
      if (runtime) {
        light.position.copy(runtime.position).sub(this.originOffset);
        light.color.copy(getStellarColor(runtime.definition));
      } else if (light.intensity > 0) {
        const host = this.getStellarSystemPosition(componentId);
        if (host) light.position.copy(host).sub(this.originOffset);
      }
    }

    const camera = this.getAbsoluteCameraPosition();
    const cameraUp = SPHERE_NORTH.clone().applyQuaternion(this.camera.quaternion).normalize();
    const viewportHeight = Math.max(this.container.clientHeight, 1);
    for (const runtime of this.exoplanetRuntimes.values()) {
      const system = this.getRuntimeStellarSystem(runtime.definition.systemId);
      const materialized = this.cataloguedStellarSystems.get(runtime.definition.systemId);
      const dynamicOrbit = materialized?.topology.orbits.find(
        ({ orbiterId }) => orbiterId === runtime.definition.id,
      );
      const dynamicPositions = this.cataloguedNodePositions.get(runtime.definition.systemId);
      const dynamicOrbitScale = dynamicOrbit
        ? (this.visualOrbitScales.get(runtime.definition.systemId)?.get(dynamicOrbit.id) ?? 1)
        : undefined;
      const knownTopology = materialized
        ? undefined
        : CURRENT_CELESTIAL_TOPOLOGY_REGISTRY.systemsById.get(runtime.definition.systemId);
      const knownPlanetNodeId = knownTopology?.nodes.find(
        (node) => node.kind === "body" && node.objectId === runtime.definition.id,
      )?.id;
      const knownOrbit = knownTopology?.orbits.find(
        ({ orbiterId }) => orbiterId === knownPlanetNodeId,
      );
      const orbitScale =
        dynamicOrbitScale ??
        (knownOrbit
          ? (this.visualOrbitScales.get(runtime.definition.systemId)?.get(knownOrbit.id) ?? 1)
          : 1);
      const centreId = materialized
        ? dynamicOrbit?.centreId
        : getImmediateCentreIdForObject(CURRENT_CELESTIAL_TOPOLOGY_REGISTRY, runtime.definition.id);
      const orbitCentre = materialized
        ? centreId
          ? dynamicPositions?.get(centreId)
          : undefined
        : ((centreId
            ? this.stellarRuntimes.get(centreId)?.position ?? this.exoplanetRuntimes.get(centreId)?.position
            : undefined) ??
          this.getStellarSystemPosition(runtime.definition.systemId));
      if (!system || !orbitCentre) continue;
      const visible =
        isLocalSolarLevel(this.atlasLevel) &&
        this.localStellarSystemId === system.id &&
        localSystemDetailOpacity > 0.002;
      const dynamicPosition = materialized
        ? dynamicPositions?.get(
            materialized.topology.nodes.find(
              (node) => node.kind === "body" && node.objectId === runtime.definition.id,
            )?.id ?? runtime.definition.id,
          )
        : undefined;
      if (dynamicPosition) runtime.position.copy(dynamicPosition);
      else if (!("semimajorAxisAu" in runtime.definition)) runtime.position.copy(orbitCentre);
      else {
        runtime.position
          .copy(orbitCentre)
          .add(
            getExoplanetOffset(runtime.definition, this.simulationTimeMs).multiplyScalar(
              orbitScale,
            ),
          );
      }
      const local = runtime.position.clone().sub(this.originOffset);
      const distance = camera.distanceTo(runtime.position);
      const physicalRadius = getExoplanetRadiusDisplayUnits(runtime.definition);
      const renderedRadius =
        this.scaleMode === "overview"
          ? getReadableRadius(
              physicalRadius,
              distance,
              this.camera.fov,
              viewportHeight,
              VISUAL_PLANET_MINIMUM_DIAMETER_PX,
            )
          : physicalRadius;
      const pickRadius = Math.max(
        renderedRadius * 1.8,
        worldSizeForScreenPixels(distance, this.camera.fov, viewportHeight, 8) * 0.5,
      );
      runtime.mesh.position.copy(local);
      runtime.mesh.scale.setScalar(renderedRadius);
      runtime.mesh.visible = visible;
      const planetMaterial =
        localSystemDetailOpacity < 0.999 ? runtime.fadeMaterial : runtime.opaqueMaterial;
      runtime.mesh.material = planetMaterial;
      planetMaterial.opacity = localSystemDetailOpacity;
      runtime.pickProxy.position.copy(local);
      runtime.pickProxy.scale.setScalar(pickRadius);
      runtime.pickProxy.visible = visible && localSystemDetailOpacity > 0.05;
      if (runtime.orbit) {
        runtime.orbit.position.copy(orbitCentre).sub(this.originOffset);
        runtime.orbit.scale.setScalar(orbitScale);
        if (runtime.orbit.material instanceof LineBasicNodeMaterial) {
          runtime.orbit.material.opacity = orbitGuideOpacity(
            0.58,
            runtime.definition.id === this.selectedId,
            localSystemDetailOpacity,
          );
        }
        runtime.orbit.visible = visible && this.orbitsVisible;
      }
      const labelHeight = Math.max(distance * LABEL_HEIGHT_TO_DISTANCE, 0.0002);
      const aspect = Number(runtime.label.userData.labelAspect ?? 0.25);
      runtime.label.position.copy(local).addScaledVector(cameraUp, renderedRadius * 1.6);
      runtime.label.scale.set(labelHeight / aspect, labelHeight, 1);
      if (runtime.label.material instanceof SpriteMaterial) {
        runtime.label.material.opacity = localSystemDetailOpacity;
      }
      runtime.label.visible =
        visible &&
        localSystemDetailOpacity > 0.05 &&
        (runtime.definition.id === this.selectedId || runtime.definition.id === this.hoveredObjectId || distance < 35);
    }
    this.exoplanetOrbitsRoot.visible =
      isLocalSolarLevel(this.atlasLevel) &&
      this.hasRuntimeStellarSystem(this.localStellarSystemId) &&
      this.orbitsVisible &&
      localSystemDetailOpacity > 0.002;
    this.stellarComponentOrbitsRoot.visible = this.exoplanetOrbitsRoot.visible;
    if (isLocalSolarLevel(this.atlasLevel)) this.declutterExoplanetLabels(cameraUp);
    if (this.exoplanetRuntimes.has(this.selectedId)) this.updateSelectionRing();
    this.syncExoplanetSurfaceTextures();
  }

  private declutterExoplanetLabels(cameraUp: Vector3) {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const placed: Array<{ x: number; y: number; width: number; height: number }> = [];
    const priority = (id: string) => id === this.selectedId ? 0 : id === this.hoveredObjectId ? 1 : 3;
    const candidates = [...this.exoplanetRuntimes.values()]
      .filter((runtime) => runtime.label.visible)
      .sort(
        (left, right) =>
          priority(left.definition.id) - priority(right.definition.id),
      );
    this.camera.updateMatrixWorld();
    for (const runtime of candidates) {
      const screen = runtime.label.position.clone().project(this.camera);
      if (screen.z < -1 || screen.z > 1) {
        runtime.label.visible = false;
        continue;
      }
      const x = (screen.x * 0.5 + 0.5) * width;
      const y = (-screen.y * 0.5 + 0.5) * height;
      const labelWidth = 64 + runtime.definition.name.length * 7;
      const anchor = { x, y, width: labelWidth, height: 20 };
      const placedY = placeSolarLabel(anchor, placed, priority(runtime.definition.id), width, height);
      if (placedY === undefined) {
        runtime.label.visible = false;
        continue;
      }
      if (placedY !== y) {
        const distance = this.camera.position.distanceTo(runtime.label.position);
        const unit = worldSizeForScreenPixels(distance, this.camera.fov, height, 1);
        runtime.label.position.addScaledVector(cameraUp, (y - placedY) * unit);
      }
      placed.push({ ...anchor, y: placedY });
    }
  }

  private updateGalacticLandmarks() {
    const camera = this.getAbsoluteCameraPosition();
    const cameraUp = SPHERE_NORTH.clone().applyQuaternion(this.camera.quaternion).normalize();
    const viewportHeight = Math.max(this.container.clientHeight, 1);
    const cameraForward = this.camera.getWorldDirection(new Vector3());
    for (const runtime of this.galacticLandmarkRuntimes.values()) {
      if (runtime.definition.landmarkType === "supernova-remnant") {
        this.updateNebulaLandmark(runtime, camera, cameraUp, viewportHeight);
        continue;
      }
      const host =
        runtime.definition.blackHole?.hostGalaxyId ??
        runtime.definition.catalogueContext?.hostGalaxyId ??
        "milky-way";
      const hostGalaxy = this.galaxyRuntimes.get(host);
      const hostDiameterPixels = hostGalaxy
        ? getGalaxyDiameterDisplayUnits(hostGalaxy.definition) /
          Math.max(
            worldSizeForScreenPixels(
              camera.distanceTo(hostGalaxy.position),
              this.camera.fov,
              viewportHeight,
              1,
            ),
            1e-12,
          )
        : 0;
      const visible = runtime.definition.blackHole
        ? isBlackHoleMarkerVisible(runtime.definition, {
            level: this.atlasLevel,
            galaxyId: this.hostChain.galaxyId,
            systemId: this.localStellarSystemId,
            selectedId: this.selectedId,
            hostDiameterPixels,
            catalogueVisible: this.blackHoleCatalogueVisible,
          })
        : runtime.definition.catalogueContext
          ? runtime.definition.id === this.selectedId ||
            (isLocalSolarLevel(this.atlasLevel) &&
              runtime.definition.catalogueContext.systemId === this.localStellarSystemId) ||
            (this.atlasLevel === "galactic" && host === this.hostChain.galaxyId)
          : this.atlasLevel === "galactic" &&
            host === this.hostChain.galaxyId &&
            runtime.definition.id === this.selectedId;

      const localPosition = runtime.position.clone().sub(this.originOffset);
      const distance = this.camera.position.distanceTo(localPosition);
      const cameraDepth = localPosition.clone().sub(this.camera.position).dot(cameraForward);
      const markerPixels =
        runtime.definition.landmarkType === "black-hole"
          ? 30
          : runtime.definition.landmarkType === "radio-core"
            ? 18
            : 54;
      const diameter = worldSizeForScreenPixels(
        distance,
        this.camera.fov,
        viewportHeight,
        markerPixels,
      );
      const physicalRadius = getGalacticLandmarkPhysicalRadius(runtime.definition);
      const physicalDiameter = physicalRadius * 5.2;
      let renderedDiameter = Math.max(diameter, physicalDiameter);
      const isBlackHole = runtime.definition.landmarkType === "black-hole";
      const localBlackHole =
        isBlackHole &&
        isLocalSolarLevel(this.atlasLevel) &&
        runtime.definition.id === "sagittarius-a-star" &&
        this.localStellarSystemId === "sgr-a-star-system";
      const landmarkVisible = (visible || localBlackHole) && cameraDepth > this.camera.near;
      const lod = getBlackHoleLod(distance, physicalRadius, this.camera.fov, viewportHeight);
      const resolved = isBlackHole && landmarkVisible ? lod.resolvedOpacity : 0;
      const selected = runtime.definition.id === this.selectedId;
      const hovered = runtime.definition.id === this.hoveredObjectId;
      const markerLayout = getBlackHoleMarkerLayout(
        cameraDepth,
        physicalRadius,
        this.camera.fov,
        viewportHeight,
        resolved,
        selected || hovered,
      );
      if (isBlackHole) renderedDiameter = markerLayout.diameter;
      runtime.marker.material.opacity = (1 - resolved) * (selected || hovered ? 1 : 0.85);
      runtime.markerRadius = mix(
        renderedDiameter * 0.5,
        physicalRadius * BLACK_HOLE_FLOW_OUTER_RADIUS_RS * 1.05,
        resolved,
      );
      if (isBlackHole) runtime.markerRadius = markerLayout.markerRadius;
      runtime.marker.position.copy(localPosition);
      runtime.marker.scale.set(renderedDiameter, renderedDiameter, 1);
      if (isBlackHole)
        runtime.marker.material.opacity *=
          1 - this.massTransferLayer.visibleDiskWeight(runtime.definition.id);
      runtime.marker.visible =
        landmarkVisible && resolved < 0.999 && runtime.marker.material.opacity > 0.001;
      runtime.pickProxy.position.copy(localPosition);
      runtime.pickProxy.scale.setScalar(
        isBlackHole ? markerLayout.pickRadius : runtime.markerRadius * 0.78,
      );
      runtime.pickProxy.visible =
        landmarkVisible && (isBlackHole || Boolean(runtime.definition.catalogueContext));
      runtime.label.position
        .copy(localPosition)
        .addScaledVector(
          cameraUp,
          runtime.markerRadius +
            worldSizeForScreenPixels(cameraDepth, this.camera.fov, viewportHeight, 11),
        );
      const labelHeight = worldSizeForScreenPixels(
        cameraDepth,
        this.camera.fov,
        viewportHeight,
        13,
      );
      const aspect = Number(runtime.label.userData.labelAspect ?? 0.25);
      runtime.label.scale.set(labelHeight / aspect, labelHeight, 1);
      runtime.label.visible =
        landmarkVisible && (selected || hovered || runtime.definition.id === "sagittarius-a-star");
    }
    this.declutterLandmarkLabels();
    if (this.galacticLandmarkRuntimes.has(this.selectedId)) this.updateSelectionRing();
  }

  private declutterLandmarkLabels() {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const placed: Array<{ x: number; y: number; width: number }> = [];
    const priority = (id: string) =>
      id === this.selectedId ? 2 : id === this.hoveredObjectId ? 1 : 0;
    const candidates = [...this.galacticLandmarkRuntimes.values()]
      .filter((runtime) => runtime.label.visible)
      .sort((a, b) => priority(b.definition.id) - priority(a.definition.id));
    for (const runtime of candidates) {
      const screen = runtime.label.position.clone().project(this.camera);
      const x = (screen.x * 0.5 + 0.5) * width;
      const y = (-screen.y * 0.5 + 0.5) * height;
      const labelWidth = 13 / Number(runtime.label.userData.labelAspect ?? 0.25);
      const collision = placed.some(
        (other) =>
          Math.abs(x - other.x) < (labelWidth + other.width) * 0.5 + 8 &&
          Math.abs(y - other.y) < 22,
      );
      if (
        screen.z < -1 ||
        screen.z > 1 ||
        (collision && runtime.definition.id !== this.selectedId)
      ) {
        runtime.label.visible = false;
      } else {
        placed.push({ x, y, width: labelWidth });
      }
    }
  }

  private updateNebulaLandmark(
    runtime: GalacticLandmarkRuntime,
    camera: Vector3,
    cameraUp: Vector3,
    viewportHeight: number,
  ) {
    const frame =
      this.scenarioReplay?.kind === "crab" ? getCrabEvolutionFrame(this.simulationTimeMs) : null;
    const viewCentre = frame ? this.getCrabEvolutionCentre() : runtime.position;
    const distance = camera.distanceTo(viewCentre);
    const diameter = CRAB_FIELD_PARSECS * PARSEC_DISPLAY_UNITS;
    const pixels =
      diameter / worldSizeForScreenPixels(distance, this.camera.fov, viewportHeight, 1);
    const localPosition = runtime.position.clone().sub(this.originOffset);
    const selected = runtime.definition.id === this.selectedId;
    const milkyWay = this.hostChain.galaxyId === "milky-way";
    const visible =
      milkyWay &&
      (this.atlasLevel === "galactic" ||
        this.atlasLevel === "stellar" ||
        this.hostChain.localStructureId === runtime.definition.id ||
        (selected && distance < diameter * 100));
    const alignment = getNebulaEarthAlignment(camera.clone().sub(runtime.position));
    if (
      visible &&
      getNebulaLod(pixels, alignment, viewportHeight).requestVolume &&
      !runtime.nebulaVisual
    ) {
      runtime.nebulaVisual = createCrabNebulaVisual();
      runtime.nebulaVisual.root.scale.setScalar(diameter);
      this.worldRoot.add(runtime.nebulaVisual.root);
    }
    const ready = runtime.nebulaVisual?.root.userData.loadState === "ready";
    if (runtime.nebulaVisual) {
      runtime.nebulaVisual.root.position.copy(localPosition);
      runtime.nebulaVisual.root.visible = visible && ready;
      if (visible)
        runtime.nebulaVisual.update(
          pixels,
          alignment,
          this.scenarioReplay?.kind === "crab" ? this.simulationTimeMs : undefined,
          viewportHeight,
        );
    }
    const currentDiameter = diameter * (frame ? Math.max(frame.scale, frame.flash * 0.000025) : 1);
    const markerDiameter = Math.max(
      currentDiameter * 0.8,
      worldSizeForScreenPixels(distance, this.camera.fov, viewportHeight, selected ? 20 : 8),
    );
    runtime.marker.position.copy(viewCentre).sub(this.originOffset);
    runtime.marker.scale.set(markerDiameter, markerDiameter, 1);
    runtime.marker.visible = visible && !ready;
    // Keep selection chrome and its label outside the saturated optical core.
    const glareRadius = frame ? diameter * frame.flashCoreSize * 0.9 * Math.sqrt(frame.flash) : 0;
    runtime.markerRadius = Math.max(currentDiameter * 0.5, markerDiameter * 0.5, glareRadius);
    runtime.pickProxy.position.copy(viewCentre).sub(this.originOffset);
    runtime.pickProxy.scale.setScalar(
      Math.max(
        currentDiameter * 0.45,
        worldSizeForScreenPixels(distance, this.camera.fov, viewportHeight, 10),
      ),
    );
    runtime.pickProxy.visible = visible;
    runtime.label.position
      .copy(viewCentre)
      .sub(this.originOffset)
      .addScaledVector(cameraUp, runtime.markerRadius * 1.12);
    const labelHeight = worldSizeForScreenPixels(distance, this.camera.fov, viewportHeight, 15);
    runtime.label.scale.set(
      labelHeight / Number(runtime.label.userData.labelAspect ?? 0.25),
      labelHeight,
      1,
    );
    runtime.label.visible = visible && (selected || pixels > 12);
  }

  /** Reuse one expensive ray tracer for the nearest resolved black hole. */
  private updateResolvedBlackHole() {
    const runtime = [...this.galacticLandmarkRuntimes.values()]
      .filter(
        (candidate) =>
          candidate.definition.landmarkType === "black-hole" && candidate.pickProxy.visible,
      )
      .filter(
        (candidate) =>
          candidate.position
            .clone()
            .sub(this.originOffset)
            .sub(this.camera.position)
            .dot(this.camera.getWorldDirection(new Vector3())) > 0,
      )
      .sort(
        (a, b) =>
          this.camera.position.distanceTo(a.position.clone().sub(this.originOffset)) /
            getGalacticLandmarkPhysicalRadius(a.definition) -
          this.camera.position.distanceTo(b.position.clone().sub(this.originOffset)) /
            getGalacticLandmarkPhysicalRadius(b.definition),
      )[0];
    if (!runtime) {
      if (this.blackHoleVisual) this.blackHoleVisual.mesh.visible = false;
      this.blackHolePreviousSimulationTimeMs = undefined;
      return;
    }
    const centre = runtime.position.clone().sub(this.originOffset);
    // Subtract in the rebased frame, preserving the camera's small local offset.
    const offset = this.camera.position.clone().sub(centre);
    const radius = getGalacticLandmarkPhysicalRadius(runtime.definition);
    const lod = getBlackHoleLod(
      offset.length(),
      radius,
      this.camera.fov,
      Math.max(this.container.clientHeight, 1),
    );
    const active = lod.resolvedOpacity > 0.001;
    const binaryDisk = this.massTransferLayer.diskFrame(runtime.definition.id);
    if (
      active &&
      (this.blackHoleVisualId !== runtime.definition.id ||
        this.blackHoleVisual?.binaryDisk !== binaryDisk)
    ) {
      this.blackHoleVisual?.mesh.removeFromParent();
      this.blackHoleVisual?.dispose();
      this.blackHoleVisual = undefined;
      this.blackHoleVisualId = undefined;
      this.blackHolePreviousSimulationTimeMs = undefined;
    }
    if (active && !this.blackHoleVisual) {
      const sky =
        this.skySphere.material instanceof MeshBasicMaterial ? this.skySphere.material.map : null;
      if (sky) {
        this.blackHoleVisual = createBlackHoleVisual(sky, {
          radius,
          binaryDisk,
          orientation: binaryDisk
            ? new Quaternion()
            : getBlackHoleReferenceOrientation(
                runtime.position,
                runtime.definition.blackHole?.referenceInclinationDegrees,
              ),
          extentRs: binaryDisk ? BINARY_DISK_LENS_EXTENT_RS : BLACK_HOLE_LENS_EXTENT_RS,
          gravitationalTimeSeconds: getBlackHolePhysicalModel(runtime.definition.massSolar!)
            .gravitationalTimeSeconds,
          luminousFlow:
            !runtime.definition.blackHole || runtime.definition.blackHole.activity === "accreting",
        });
        this.blackHoleVisualId = runtime.definition.id;
        this.blackHoleVisual.setSettings({ timeScale: 1 });
        this.worldRoot.add(this.blackHoleVisual.mesh);
      }
    }
    if (this.blackHoleVisual) {
      this.blackHoleVisual.mesh.visible = active;
      if (active) {
        this.blackHoleVisual.mesh.position.copy(centre);
        this.blackHoleVisual.setOpacity(lod.resolvedOpacity);
        const elapsed =
          this.blackHolePreviousSimulationTimeMs === undefined
            ? 0
            : (this.simulationTimeMs - this.blackHolePreviousSimulationTimeMs) / 1000;
        this.blackHoleVisual.update(this.camera, elapsed, 0, offset);
      }
    }
    this.blackHolePreviousSimulationTimeMs = active ? this.simulationTimeMs : undefined;
  }

  private quasarFrameDistance(camera: Vector3) {
    const host = this.galaxyRuntimes.get(QUASAR_HOST.id);
    if (!host) return null;
    const distance = camera.distanceTo(host.position);
    const boundary = this.hostChain.galaxyId === QUASAR_HOST.id ? 4 : 3;
    return distance < boundary * getGalaxyDiameterDisplayUnits(host.definition) ? distance : null;
  }

  private updateGalaxyObjects() {
    // Finish one normal pass to clear remote labels, pick proxies and detail
    // requests on entry. Detached plates need no per-frame world matrices.
    const localView =
      (isLocalSolarLevel(this.atlasLevel) || this.atlasLevel === "stellar") &&
      this.hostChain.galaxyId === "milky-way" &&
      this.galacticLocalGroupTransition.toWeight <= 0.004 &&
      this.localGroupLocalVolumeTransition.toWeight <= 0.004 &&
      this.localVolumeClusterTransition.toWeight <= 0.004 &&
      this.quasarFrameDistance(this.getAbsoluteCameraPosition()) === null &&
      !this.galaxyRuntimes.has(this.selectedId);
    if (localView) {
      if (!this.galaxyPlates.parent) return;
      this.galaxyPlates.removeFromParent();
    } else if (!this.galaxyPlates.parent) {
      this.worldRoot.add(this.galaxyPlates);
    }
    const now = performance.now();
    this.galaxyFarLayer.beginFrame();
    this.galaxyDetailCache.beginFrame();
    const camera = this.getAbsoluteCameraPosition();
    const cameraUp = SPHERE_NORTH.clone().applyQuaternion(this.camera.quaternion).normalize();
    const viewportHeight = Math.max(this.container.clientHeight, 1);
    this.camera.updateMatrixWorld();
    const viewFrustum = new Frustum().setFromProjectionMatrix(
      new Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse),
      this.camera.coordinateSystem,
    );
    const hostBounds = new Sphere();
    const localGroupVisible =
      this.galacticLocalGroupTransition.toWeight > 0.004 || this.atlasLevel === "local-group";
    const smcFrameVisible =
      this.hostChain.galaxyId === "small-magellanic-cloud" && this.atlasLevel === "galactic";
    const smcCentre = getSmcResolvedCepheidCentrePosition();
    const smcCameraDistance = camera.distanceTo(smcCentre);
    const resolvedWeight =
      1 -
      smoothstep(SMC_RESOLVED_LOD_NEAR_DISTANCE, SMC_RESOLVED_LOD_FAR_DISTANCE, smcCameraDistance);
    const densityWeight = mix(0.28, 1, 1 - resolvedWeight);
    const smcDensityVisible = smcFrameVisible && this.reconstructionVisible;
    if (smcFrameVisible) {
      this.galacticDensity.visible = false;
      this.streamedGaia.visible = false;
      this.overviewGaia.visible = false;
      if (this.milkyWayVisual) this.milkyWayVisual.root.visible = false;
    }
    this.smcResolvedPopulation.position.copy(smcCentre).sub(this.originOffset);
    this.smcResolvedPopulation.visible = smcFrameVisible;
    if (this.smcResolvedPopulation.material instanceof PointsMaterial) {
      this.smcResolvedPopulation.material.size =
        (this.scaleMode === "overview" ? 8 : 3) * PARSEC_DISPLAY_UNITS;
      this.smcResolvedPopulation.material.opacity =
        (this.scaleMode === "overview" ? 0.94 : 0.76) * resolvedWeight;
      this.smcResolvedPopulation.material.color.set(
        this.provenanceMode ? PROVENANCE_COLORS.Derived : "#ffffff",
      );
    }
    this.smcCepheidDensity.position.copy(smcCentre).sub(this.originOffset);
    this.smcCepheidDensity.visible = smcDensityVisible;
    if (this.smcCepheidDensity.material instanceof PointsMaterial) {
      this.smcCepheidDensity.material.size =
        (this.scaleMode === "overview" ? 14 : 8) * PARSEC_DISPLAY_UNITS;
      this.smcCepheidDensity.material.opacity =
        (this.scaleMode === "overview" ? 0.32 : 0.2) * densityWeight;
      this.smcCepheidDensity.material.color.set(
        this.provenanceMode ? PROVENANCE_COLORS.Derived : "#92b8ff",
      );
    }
    const localVolumeSpatialBudget = getLocalVolumeSpatialBudget(
      this.localGroupLocalVolumeTransition.toWeight,
    );
    const localVolumeWeight = this.localGroupLocalVolumeTransition.toWeight;
    let activeGalaxyVolumes = 0;
    for (const runtime of this.galaxyRuntimes.values()) {
      const localPosition = runtime.position.clone().sub(this.originOffset);
      const distance = camera.distanceTo(runtime.position);
      const diameter = getGalaxyDiameterDisplayUnits(runtime.definition);
      const isMilkyWay = runtime.definition.id === "milky-way";
      const localVolumeDefinition = isLocalVolumeGalaxy(runtime.definition)
        ? runtime.definition
        : null;
      const clusterScaleDefinition = isClusterScaleGalaxy(runtime.definition)
        ? runtime.definition
        : null;
      const isLocalVolume = localVolumeDefinition != null;
      const localGroupCatalogueDefinition = isLocalGroupRuntimeGalaxyObject(runtime.definition)
        ? runtime.definition
        : null;
      const isLocalGroupCatalogueModel = localGroupCatalogueDefinition != null;
      const clusterScaleWeight =
        this.localVolumeClusterTransition.toWeight * this.clusterSuperclusterTransition.fromWeight;
      const selected = runtime.definition.id === this.selectedId;
      const activeHost =
        this.atlasLevel === "galactic" && runtime.definition.id === this.hostChain.galaxyId;
      const localVolumeSpatialVisible =
        !localVolumeDefinition ||
        selected ||
        activeHost ||
        localVolumeDefinition.spatialLodRank < localVolumeSpatialBudget;
      const quasar = runtime.definition.id === QUASAR_HOST.id;
      const quasarVisible = quasar && (selected || distance < diameter * 6 || this.atlasLevel === "cosmological-survey");
      const visibilityWeight = activeHost || quasarVisible
        ? 1
        : clusterScaleDefinition
          ? selected
            ? Math.max(clusterScaleWeight, 0.9)
            : clusterScaleWeight
          : isLocalVolume
            ? selected
              ? Math.max(localVolumeWeight, 0.9)
              : localVolumeWeight
            : this.galacticLocalGroupTransition.toWeight;
      const visible =
        activeHost ||
        (quasar
          ? quasarVisible
          : clusterScaleDefinition
            ? clusterScaleWeight > 0.004 || this.atlasLevel === "galaxy-cluster" || selected
            : isLocalVolume
              ? localVolumeWeight > 0.004 ||
                this.atlasLevel === "local-volume" ||
                this.atlasLevel === "galaxy-cluster" ||
                selected
              : localGroupVisible ||
                this.atlasLevel === "local-volume" ||
                this.atlasLevel === "galaxy-cluster");
      const hiddenBehindMeowsa = shouldHideMeowsaHostGalaxy(
        this.atlasLevel,
        this.localStellarSystemId,
        runtime.definition.id,
      );
      runtime.mesh.position.copy(localPosition);
      let displayDiameter = diameter;
      let opacity = this.scaleMode === "overview" ? 0.92 : 0.72;
      let brightness = 1;
      if (isLocalVolume) {
        const physicalFieldDiameter = diameter * LOCAL_VOLUME_OBSERVED_FIELD_SCALE;
        const lod = getLocalVolumeGalaxyLod({
          physicalFieldDiameter,
          distance,
          verticalFieldOfViewDegrees: this.camera.fov,
          viewportHeightPixels: viewportHeight,
          absoluteBMagnitude: localVolumeDefinition.absoluteBMagnitude,
          visualMode: this.scaleMode === "overview",
          representation: localVolumeDefinition.representation,
        });
        displayDiameter = physicalFieldDiameter * lod.sizeMultiplier;
        runtime.mesh.scale.set(displayDiameter, displayDiameter, 1);
        opacity = lod.opacity;
        brightness = lod.brightnessMultiplier;
      } else if (localGroupCatalogueDefinition || clusterScaleDefinition) {
        const catalogueDefinition = localGroupCatalogueDefinition ?? clusterScaleDefinition!;
        const lod = getLocalGroupGalaxyLod({
          physicalDiameter: diameter,
          distance,
          verticalFieldOfViewDegrees: this.camera.fov,
          viewportHeightPixels: viewportHeight,
          visualMode: this.scaleMode === "overview",
          selected,
          representation: catalogueDefinition.scientificRepresentation ?? "catalogue-marker",
        });
        displayDiameter = lod.displayedDiameter;
        const axisRatio =
          diameter > 0
            ? catalogueDefinition.minorDiameterParsecs / catalogueDefinition.majorDiameterParsecs
            : 1;
        runtime.mesh.scale.set(displayDiameter, displayDiameter * axisRatio, 1);
        opacity = lod.opacity;
        brightness = lod.brightnessMultiplier;
      }
      runtime.displayDiameter = displayDiameter;
      // The Milky Way's external representation is the derived point-density
      // model. A translucent ellipsoid/plane reads as a measured solid disk
      // and hides the bar/arms, so it is never shown for our own Galaxy.
      runtime.mesh.visible =
        visible &&
        localVolumeSpatialVisible &&
        !isMilkyWay &&
        !hiddenBehindMeowsa &&
        !(smcFrameVisible && runtime.definition.id === "small-magellanic-cloud");
      if (runtime.mesh.material instanceof MeshBasicMaterial) {
        runtime.mesh.material.opacity = visibilityWeight * opacity;
        if (isLocalVolume) {
          runtime.mesh.material.color.setRGB(brightness, brightness, brightness);
        } else if (localGroupCatalogueDefinition || clusterScaleDefinition) {
          const catalogueDefinition = localGroupCatalogueDefinition ?? clusterScaleDefinition!;
          runtime.mesh.material.color.set(catalogueDefinition.color).multiplyScalar(brightness);
        }
      }
      // Resolve a statistical 3D host only when its physical extent is visible.
      // Keep catalogue-only mode and the measured Scientific plates intact.
      const reconstructionDiameter = runtime.reconstructionProfile
        ? runtime.reconstructionProfile.diameterParsecs *
          runtime.reconstructionProfile.extentScale *
          (quasar ? 1 + QUASAR_HOST.redshift : 1) * PARSEC_DISPLAY_UNITS
        : diameter;
      const physicalPixels =
        (reconstructionDiameter * viewportHeight) /
        (2 * Math.max(distance, 1e-12) * Math.tan((this.camera.fov * Math.PI) / 360));
      const modelEnabled =
        runtime.mesh.visible &&
        this.reconstructionVisible &&
        this.scaleMode === "overview" &&
        runtime.reconstructionProfile != null;
      const impostorDiameter = reconstructionDiameter * getGalaxyImpostorScale(physicalPixels);
      hostBounds.center.copy(localPosition);
      hostBounds.radius = impostorDiameter * 0.9;
      const useReconstruction =
        modelEnabled && (selected || activeHost || viewFrustum.intersectsSphere(hostBounds));
      if (modelEnabled) runtime.mesh.visible = false;
      const desiredBlend = getGalaxyReconstructionBlend(
        physicalPixels,
        useReconstruction && (selected || activeHost || activeGalaxyVolumes < 7),
      );
      const detail =
        desiredBlend > 0.001 && runtime.reconstructionProfile
          ? this.galaxyDetailCache.request(
              runtime.definition.id,
              runtime.reconstructionProfile,
              (selected || activeHost ? 1_000_000 : 0) + physicalPixels,
              now,
            )
          : undefined;
      if (desiredBlend > 0.001) activeGalaxyVolumes++;
      const reconstructionBlend = desiredBlend * (detail?.weight ?? 0);
      runtime.reconstruction = detail?.visual ?? null;
      if (useReconstruction && runtime.reconstructionProfile) {
        runtime.displayDiameter = impostorDiameter;
        this.galaxyFarLayer.add(
          runtime.reconstructionProfile,
          localPosition,
          runtime.reconstructionOrientation,
          impostorDiameter,
          (1 - reconstructionBlend) *
            visibilityWeight *
            getGalaxyIntegratedLightOpacity(distance / Math.max(reconstructionDiameter, 1e-12)) *
            getGalaxyApproachLod(distance / Math.max(reconstructionDiameter, 1e-12))
              .volumeOpacityScale,
          this.provenanceMode ? PROVENANCE_COLORS.Derived : undefined,
        );
      }
      if (runtime.reconstruction) {
        const volume = runtime.reconstruction;
        volume.root.position.copy(localPosition);
        volume.root.scale.setScalar(reconstructionDiameter);
        runtime.displayDiameter = Math.max(runtime.displayDiameter, reconstructionDiameter);
        volume.updateAppearance(
          reconstructionBlend * visibilityWeight,
          distance / Math.max(reconstructionDiameter, 1e-12),
          physicalPixels,
          this.provenanceMode ? PROVENANCE_COLORS.Derived : undefined,
        );
      }
      if (quasar) {
        const active = quasarVisible && this.reconstructionVisible && this.scaleMode === "overview";
        if (active) {
          if (!this.quasarCore) {
            this.quasarCore = createQuasarNucleusVisual();
            this.worldRoot.add(this.quasarCore.root);
          }
          const diskPixels = physicalPixels * (2 * QUASAR_DISK_UNIT / reconstructionDiameter);
          const weight = smoothstep(2, 28, diskPixels);
          this.quasarCore.update(localPosition, reconstructionDiameter, physicalPixels, 1 - weight);
          this.quasarCore.root.visible = weight < 1;
          if (weight > 0) {
            if (!this.quasarEngine) {
              this.quasarEngine = createQuasarInnerEngine();
              this.quasarEngine.align(QUASAR_INNER_AXIS);
              this.quasarEngine.root.scale.setScalar(QUASAR_DISK_UNIT);
              this.worldRoot.add(this.quasarEngine.root);
            }
            this.quasarEngine.root.position.copy(localPosition);
            this.quasarEngine.update(now, weight, camera.clone().sub(runtime.position).dot(QUASAR_INNER_AXIS), diskPixels);
          } else if (this.quasarEngine) this.quasarEngine.root.visible = false;
        } else {
          if (this.quasarCore) this.quasarCore.root.visible = false;
          if (this.quasarEngine) this.quasarEngine.root.visible = false;
        }
      }
      if (runtime.mesh.visible) {
        hostBounds.radius = Math.max(displayDiameter * 0.9, distance * 0.02);
        runtime.mesh.visible = viewFrustum.intersectsSphere(hostBounds);
        if (runtime.mesh.visible) this.ensureGalaxyPlate(runtime);
      }
      runtime.pickProxy.position.copy(localPosition);
      runtime.pickProxy.scale.setScalar(Math.max(diameter * 0.32, runtime.displayDiameter * 0.24));
      runtime.pickProxy.visible =
        localVolumeSpatialVisible &&
        (quasar || clusterScaleDefinition || isLocalVolume
          ? visible
          : this.atlasLevel === "local-group" ||
            this.atlasLevel === "local-volume" ||
            this.atlasLevel === "galaxy-cluster" ||
            selected);
      const requiredLabelRole = getRequiredGalaxyLabelRole(runtime.definition.id, this.atlasLevel);
      const labelHeight = requiredLabelRole
        ? getAtlasLabelWorldHeight(distance, this.camera.fov, viewportHeight, requiredLabelRole)
        : Math.max(distance * 0.026, diameter * 0.035);
      runtime.label.position
        .copy(localPosition)
        .addScaledVector(
          cameraUp,
          Math.max(diameter * 0.58, requiredLabelRole ? labelHeight * 0.9 : distance * 0.018),
        );
      const aspect = Number(runtime.label.userData.labelAspect ?? 0.25);
      runtime.label.scale.set(labelHeight / aspect, labelHeight, 1);
      runtime.label.visible =
        visible &&
        localVolumeSpatialVisible &&
        (requiredLabelRole != null ||
          selected ||
          (localVolumeDefinition != null &&
            this.atlasLevel === "local-volume" &&
            shouldShowLocalVolumeLabel(localVolumeDefinition.spatialLodRank, selected)) ||
          (!isLocalVolume &&
            !isLocalGroupCatalogueModel &&
            (this.atlasLevel === "local-group" || this.atlasLevel === "local-volume") &&
            distance < 45_000_000_000_000));
      hostBounds.center.copy(runtime.label.position);
      hostBounds.radius = (labelHeight / aspect) * Math.SQRT1_2;
      if (runtime.label.visible && viewFrustum.intersectsSphere(hostBounds)) {
        this.ensureGalaxyLabel(runtime);
        const readyAspect = Number(runtime.label.userData.labelAspect ?? 0.25);
        runtime.label.scale.set(labelHeight / readyAspect, labelHeight, 1);
      } else runtime.label.visible = false;
    }
    this.galaxyFarLayer.endFrame();
    this.galaxyDetailCache.endFrame(now);
    const localGroupLabelDistance = camera.distanceTo(this.localGroupLabelAnchor);
    const localGroupLabelHeight = getAtlasLabelWorldHeight(
      localGroupLabelDistance,
      this.camera.fov,
      viewportHeight,
      "landmark",
    );
    const localGroupLabelAspect = Number(this.localGroupLabel.userData.labelAspect ?? 0.25);
    this.localGroupLabel.position
      .copy(this.localGroupLabelAnchor)
      .sub(this.originOffset)
      .addScaledVector(cameraUp, localGroupLabelHeight * 0.9);
    this.localGroupLabel.scale.set(
      localGroupLabelHeight / localGroupLabelAspect,
      localGroupLabelHeight,
      1,
    );
    const localGroupLabelOpacity = getLocalGroupLabelOpacity(this.atlasLevel, localVolumeWeight);
    this.localGroupLabel.visible = localGroupLabelOpacity > 0.05;
    if (this.localGroupLabel.material instanceof SpriteMaterial) {
      this.localGroupLabel.material.opacity = localGroupLabelOpacity;
    }
    // The Local Volume is observer-centred, matching the L6 scale frame.
    const localVolumeLabelHeight = getAtlasLabelWorldHeight(
      camera.length(),
      this.camera.fov,
      viewportHeight,
      "region",
    );
    const localVolumeLabelAspect = Number(this.localVolumeLabel.userData.labelAspect ?? 0.25);
    this.localVolumeLabel.position
      .copy(this.originOffset)
      .negate()
      .addScaledVector(cameraUp, localVolumeLabelHeight * 0.9);
    this.localVolumeLabel.scale.set(
      localVolumeLabelHeight / localVolumeLabelAspect,
      localVolumeLabelHeight,
      1,
    );
    const localVolumeLabelOpacity = getLocalVolumeLabelOpacity(
      this.atlasLevel,
      this.localVolumeClusterTransition.toWeight,
    );
    this.localVolumeLabel.visible = localVolumeLabelOpacity > 0.05;
    if (this.localVolumeLabel.material instanceof SpriteMaterial) {
      this.localVolumeLabel.material.opacity = localVolumeLabelOpacity;
    }
    if (this.galaxyRuntimes.has(this.selectedId)) this.updateSelectionRing();
  }

  private updateClusterScaleStructures() {
    const cameraPosition = this.getAbsoluteCameraPosition();
    const cameraUp = SPHERE_NORTH.clone().applyQuaternion(this.camera.quaternion).normalize();
    const transitionWeight =
      this.localVolumeClusterTransition.toWeight * this.clusterSuperclusterTransition.fromWeight;
    for (const runtime of this.clusterScaleRuntimes.values()) {
      const selected = runtime.definition.id === this.selectedId;
      const visible = transitionWeight > 0.004 || this.atlasLevel === "galaxy-cluster" || selected;
      const localPosition = runtime.position.clone().sub(this.originOffset);
      const distance = cameraPosition.distanceTo(runtime.position);
      runtime.markerRadius = Math.max(distance * 0.008, runtime.footprintRadius * 0.045);

      runtime.pickProxy.position.copy(localPosition);
      runtime.pickProxy.scale.setScalar(runtime.markerRadius);
      runtime.pickProxy.visible = visible;

      runtime.label.position
        .copy(localPosition)
        .addScaledVector(cameraUp, runtime.footprintRadius * 0.92);
      const labelHeight = Math.max(distance * 0.032, runtime.footprintRadius * 0.085);
      const aspect = Number(runtime.label.userData.labelAspect ?? 0.25);
      runtime.label.scale.set(labelHeight / aspect, labelHeight, 1);
      runtime.label.visible = visible && (this.atlasLevel === "galaxy-cluster" || selected);
    }
    if (this.clusterScaleRuntimes.has(this.selectedId)) this.updateSelectionRing();
  }

  private updateSuperclusterBasinLayer() {
    this.superclusterBasinLayer.update({
      weight:
        this.clusterSuperclusterTransition.toWeight *
        getLaniakeaContextWeight(this.superclusterCosmicWebTransition.toWeight) *
        getLaniakeaL10ContextWeight(this.cosmicWebSurveyTransition.toWeight),
      boundaryVisible: this.superclusterBoundaryVisible,
      velocityVisible: this.superclusterVelocityVisible,
      originOffset: this.originOffset,
      camera: this.camera,
      viewportHeight: Math.max(this.container.clientHeight, 1),
      provenanceMode: this.provenanceMode,
    });
  }

  private updateNearbyCosmicWebLayer() {
    this.nearbyCosmicWebLayer.update({
      weight:
        this.superclusterCosmicWebTransition.toWeight *
        getNearbyCosmicWebContextWeight(this.cosmicWebSurveyTransition.toWeight),
      originOffset: this.originOffset,
    });
  }

  private updateCosmologicalSurveyLayer() {
    const visualMode = this.scaleMode === "overview";
    const realBeamsVisible = !visualMode || this.cosmologicalSurveyRealBeams;
    this.cosmologicalSurveyLayer.update({
      weight:
        this.cosmicWebSurveyTransition.toWeight *
        getObservableUniverseSurveyContextWeight(this.surveyUniverseTransition.toWeight),
      originOffset: this.originOffset,
      surveyView: {
        position: this.getAbsoluteCameraPosition(),
        verticalFovDegrees: this.camera.fov,
        heightPixels: this.container.clientHeight,
      },
      mode: visualMode ? "visual" : "scientific",
      modelVisible: visualMode,
      observedVisible: realBeamsVisible,
      shellsVisible: !visualMode,
      productionMorphologyVisible: visualMode,
      desiColors: this.cosmologicalSurveyDesiColors,
    });
  }

  private updateObservableUniverseLayer() {
    this.observableUniverseLayer.update({
      weight: this.l11BonusActive ? 0 : this.surveyUniverseTransition.toWeight,
      originOffset: this.originOffset,
      temperatureField: this.observableUniverseTemperatureField,
      pointScale: this.observableUniversePointScale,
    });
  }

  private declutterLabels(cameraUp: Vector3, viewportHeight: number) {
    const viewportWidth = Math.max(this.container.clientWidth, 1);
    const verticalWorldPerPixelFactor =
      (2 * Math.tan((this.camera.fov * Math.PI) / 360)) / viewportHeight;
    const placed: Array<{ x: number; y: number; width: number; height: number }> = [];
    const visible = [...this.objectRuntimes.values()]
      .filter((runtime) => runtime.label.visible)
      .sort((left, right) => {
        const priorityDelta =
          this.getSolarLabelPriority(left.definition) -
          this.getSolarLabelPriority(right.definition);
        if (priorityDelta !== 0) return priorityDelta;
        return left.definition.name.localeCompare(right.definition.name);
      });
    const planetaryWeight =
      this.localAtlasTransition?.from === "planetary" && this.localAtlasTransition.to === "solar"
        ? getAtlasLevelWeight(this.localAtlasTransition, "planetary")
        : 0;
    const transitionBudget = planetaryWeight > 0 ? 2 + Math.round(planetaryWeight * 4) : 2;
    const labelBudget =
      this.atlasLevel === "body"
        ? 2
        : this.atlasLevel === "planetary"
          ? 6
          : this.atlasLevel === "solar"
            ? Math.max(6, transitionBudget)
            : 8;

    this.camera.updateMatrixWorld();
    for (const runtime of visible) {
      const priority = this.getSolarLabelPriority(runtime.definition);
      if (placed.length >= labelBudget && priority > 1) {
        runtime.label.visible = false;
        continue;
      }
      const distance = this.getAbsoluteCameraPosition().distanceTo(
        this.getObjectDisplayPosition(runtime.definition),
      );
      const screen = runtime.label.position.clone().project(this.camera);
      if (screen.z < -1 || screen.z > 1) {
        runtime.label.visible = false;
        continue;
      }

      const width = runtime.label.scale.x / Math.max(distance, 1e-9) / verticalWorldPerPixelFactor;
      const height = width * Number(runtime.label.userData.labelAspect ?? 0.25);
      const x = (screen.x * 0.5 + 0.5) * viewportWidth;
      const initialY = (-screen.y * 0.5 + 0.5) * viewportHeight;
      const y = placeSolarLabel(
        { x, y: initialY, width, height }, placed, priority, viewportWidth, viewportHeight,
      );
      if (y === undefined) {
        runtime.label.visible = false;
        continue;
      }

      const verticalPixels = initialY - y;
      if (verticalPixels !== 0) {
        runtime.label.position.addScaledVector(
          cameraUp,
          verticalPixels * distance * verticalWorldPerPixelFactor,
        );
      }
      placed.push({ x, y, width, height });
    }
  }

  private shouldShowSolarLabel(object: CatalogObject, nearEnough: boolean) {
    if (object.id === this.selectedId || object.id === this.hoveredObjectId) return true;
    if (this.atlasLevel === "body") return object.id === this.localSystemId;
    if (this.atlasLevel === "planetary") return this.isObjectInLocalSystem(object);
    if (this.atlasLevel === "solar") {
      const planetaryWeight =
        this.localAtlasTransition?.from === "planetary" && this.localAtlasTransition.to === "solar"
          ? getAtlasLevelWeight(this.localAtlasTransition, "planetary")
          : 0;
      const enteringPlanetary = planetaryWeight > 0.28 && this.isObjectInLocalSystem(object);
      return (
        LABEL_LANDMARKS.has(object.id) ||
        enteringPlanetary ||
        (nearEnough && object.type !== "moon")
      );
    }
    return false;
  }

  private isObjectInLocalSystem(object: CatalogObject) {
    if (!this.localSystemId) return false;
    return isObjectInL1System(object, this.localSystemId);
  }

  private getSolarLabelPriority(object: CatalogObject) {
    if (object.id === this.selectedId) return 0;
    if (object.id === this.hoveredObjectId) return 1;
    if (object.id === (this.atlasLevel === "solar" ? "sun" : this.localSystemId)) return 2;
    if (object.type === "planet" || object.type === "dwarf-planet") return 3;
    if (LABEL_LANDMARKS.has(object.id)) return 4;
    if (object.type === "moon") return 5;
    return 6;
  }

  private getArrivalDistance(object: CatalogObject) {
    if (object.arrivalDistanceDisplayUnits) return object.arrivalDistanceDisplayUnits;
    return getSolarArrivalDistance(object, this.scaleMode);
  }

  private getTargetPosition(id: string) {
    if (id === CRAB_NEBULA.id && this.scenarioReplay?.kind === "crab")
      return this.getCrabEvolutionCentre();
    const subsystem = this.getRuntimeStellarSubsystem(id);
    if (subsystem)
      return this.cataloguedNodePositions
        .get(subsystem.system.descriptor.id)
        ?.get(subsystem.nodeId)
        ?.clone();
    const source = this.getRuntimeStellarSourceAddress(id);
    if (source)
      return this.cataloguedNodePositions
        .get(source.system.descriptor.id)
        ?.get(source.nodeId)
        ?.clone();
    const solar = this.objectRuntimes.get(id);
    if (solar) return this.getObjectDisplayPosition(solar.definition);
    const catalogSolar = SOLAR_OBJECTS_BY_ID.get(id);
    if (catalogSolar) return this.getObjectDisplayPosition(catalogSolar);
    const superclusterEntity = SUPERCLUSTER_BASIN_ENTITIES_BY_ID.get(id);
    if (superclusterEntity) {
      const navigationAnchor = this.superclusterBasinLayer?.getNavigationAnchor(id);
      if (navigationAnchor) return navigationAnchor;
      const coordinate =
        superclusterEntity.entityType === "supercluster-basin"
          ? LANIAKEA_CF4_SNAPSHOT.attractor.supergalacticMpcH
          : superclusterEntity.supergalacticMpcH;
      return supergalacticMpcHToDisplay(
        coordinate[0],
        coordinate[1],
        coordinate[2],
        LANIAKEA_CF4_SNAPSHOT.frame.hubbleParameterH,
      );
    }
    return (
      this.getStellarSystemPosition(id) ??
      this.exoplanetRuntimes.get(id)?.position ??
      this.stellarRuntimes.get(id)?.position ??
      this.galacticLandmarkRuntimes.get(id)?.position ??
      this.clusterScaleRuntimes.get(id)?.position ??
      this.galaxyRuntimes.get(id)?.position
    );
  }

  private getTargetArrivalDistance(id: string): number {
    const study = irradiationStudyFor(id);
    if (study && id === irradiationOverviewId(study)) {
      const source = this.stellarRuntimes.get(study.pulsarId);
      const companion = this.stellarRuntimes.get(study.companionId);
      if (source && companion) {
        const separation = source.position.distanceTo(companion.position);
        if (separation > 0) {
          const extent = separation + getEstimatedStellarRadiusDisplayUnits(companion.definition);
          const halfFov = (this.camera.getEffectiveFOV() * Math.PI) / 360;
          return (
            (1.15 * extent) /
            Math.sin(Math.atan(Math.tan(halfFov) * Math.min(1, this.camera.aspect)))
          );
        }
      }
    }
    const star = this.stellarRuntimes.get(id);
    if (star) {
      const compactRadius = this.getCompactStarRadius(
        star,
        this.getRuntimeSystemForObject(id)?.id ?? id,
      );
      if (compactRadius !== undefined) return compactRadius * 36;
    }
    const subsystem = this.getRuntimeStellarSubsystem(id);
    if (subsystem) {
      const positions = this.cataloguedNodePositions.get(subsystem.system.descriptor.id);
      const centre = positions?.get(subsystem.nodeId);
      const descendants = stellarTopologyDescendantIds(subsystem.system.topology, subsystem.nodeId);
      const visualRadius =
        centre && positions
          ? Math.max(
              0,
              ...[...positions]
                .filter(([nodeId]) => descendants.has(nodeId))
                .map(([, position]) => centre.distanceTo(position)),
            )
          : 0;
      return getStellarSystemOverviewArrivalDistance(
        Math.max(
          visualRadius,
          getStellarSubsystemRadiusAu(subsystem.system, subsystem.nodeId) * AU_DISPLAY_UNITS,
        ),
        0,
        0.1,
      );
    }
    const source = this.getRuntimeStellarSourceAddress(id);
    if (source) {
      const node = source.system.topology.nodes.find((candidate) => candidate.id === source.nodeId);
      const canonicalId =
        node?.kind === "body"
          ? node.objectId
          : node?.kind === "barycentre"
            ? stellarTopologyTargetId(source.system.descriptor.id, node.id)
            : undefined;
      if (canonicalId && canonicalId !== id) return this.getTargetArrivalDistance(canonicalId);
    }
    const solar = this.objectRuntimes.get(id);
    if (solar) return this.getArrivalDistance(solar.definition);
    const catalogSolar = SOLAR_OBJECTS_BY_ID.get(id);
    if (catalogSolar) return this.getArrivalDistance(catalogSolar);
    const superclusterEntity = SUPERCLUSTER_BASIN_ENTITIES_BY_ID.get(id);
    if (superclusterEntity) {
      const physicalExtentParsecs =
        (LANIAKEA_CF4_SNAPSHOT.display.displayExtentMpcH /
          LANIAKEA_CF4_SNAPSHOT.frame.hubbleParameterH) *
        1_000_000;
      return (
        physicalExtentParsecs *
        PARSEC_DISPLAY_UNITS *
        (superclusterEntity.entityType === "supercluster-basin" ? 0.62 : 0.34)
      );
    }
    const stellarSystem = this.getRuntimeStellarSystem(id);
    if (stellarSystem) {
      const outerPlanetAu = Math.max(
        0,
        ...this.getRuntimeSystemPlanets(stellarSystem.id).map((planet) => planet.semimajorAxisAu),
      );
      const systemRadius = this.getStellarSystemRadiusDisplayUnits(stellarSystem.id) ?? 0;
      if (isPlanetarySystemRoot(id)) {
        const halfFov = this.camera.getEffectiveFOV() * Math.PI / 360;
        return systemRadius * (0.5 + 1.35 / (Math.tan(halfFov) * Math.min(1, this.camera.aspect)));
      }
      return getStellarSystemOverviewArrivalDistance(
        systemRadius,
        outerPlanetAu * AU_DISPLAY_UNITS,
      );
    }
    const exoplanet = this.exoplanetRuntimes.get(id);
    if (exoplanet) return Math.max(getExoplanetRadiusDisplayUnits(exoplanet.definition) * 5, 0.02);
    const stellar = this.stellarRuntimes.get(id);
    if (stellar) {
      const system = this.getRuntimeSystemForObject(id);
      const planets = system
        ? this.getRuntimeSystemPlanets(system.id).filter((planet) => planet.orbitCentreId === id)
        : [];
      if (planets.length > 0) {
        const outerRadius = Math.max(
          ...planets.map(
            (planet) =>
              this.exoplanetRuntimes.get(planet.id)?.position.distanceTo(stellar.position) ??
              planet.semimajorAxisAu * AU_DISPLAY_UNITS,
          ),
        );
        return getStellarSystemOverviewArrivalDistance(outerRadius, 0);
      }
      return Math.max(
        getStellarFigureBoundingDisplayRadius(stellar.definition) *
          STELLAR_ARRIVAL_RADIUS_MULTIPLIER,
        MIN_STELLAR_ARRIVAL_DISTANCE,
      );
    }
    if (this.hasRuntimeStellarSystem(id)) return MIN_STELLAR_ARRIVAL_DISTANCE * 4;
    const galaxy = this.galaxyRuntimes.get(id);
    const cluster = this.clusterScaleRuntimes.get(id);
    const landmark = this.galacticLandmarkRuntimes.get(id);
    if (landmark) return getGalacticLandmarkArrivalDistance(landmark.definition);
    if (cluster) return Math.max(cluster.footprintRadius * 1.35, cluster.markerRadius * 8);
    return galaxy
      ? galaxy.definition.id === "small-magellanic-cloud"
        ? 22_000 * PARSEC_DISPLAY_UNITS
        : Math.max(getGalaxyDiameterDisplayUnits(galaxy.definition) * 1.1, 50_000_000_000)
      : MIN_STELLAR_ARRIVAL_DISTANCE;
  }

  private getStellarMarkerRadius(runtime: StellarRuntime) {
    const physicalRadius = getStellarFigureBoundingDisplayRadius(runtime.definition);
    if (runtime.lod.photosphereOpacity > 0.5) {
      const diskRadius =
        runtime.visual && "projectedLimbRadius" in runtime.visual
          ? runtime.visual.projectedLimbRadius
          : physicalRadius;
      return diskRadius * 1.5;
    }
    return this.getStellarMarkerRadiusFromPosition(runtime.position, physicalRadius);
  }

  private getStellarMarkerRadiusFromPosition(position: Vector3, physicalRadius: number) {
    return Math.max(
      cameraRelativePosition(position, this.originOffset, this.camera.position).length() *
        STELLAR_MARKER_ANGULAR_RADIUS,
      physicalRadius * 1.5,
    );
  }

  private getTargetMarkerRadius(
    object?: CatalogObject,
    stellarPosition?: Vector3,
    galaxy?: GalaxyRuntime,
    landmark?: GalacticLandmarkRuntime,
    cluster?: ClusterScaleRuntime,
  ) {
    if (object?.id === "sun" && !isLocalSolarLevel(this.atlasLevel)) {
      return this.getStellarMarkerRadiusFromPosition(new Vector3(), 0.6957);
    }
    if (object && this.smallBodyEncounter?.object.id === object.id) {
      return this.smallBodyEncounter.renderRadius * 1.16;
    }
    if (object) return this.getMarkerRadius(object);
    if (stellarPosition) {
      const runtime = [...this.stellarRuntimes.values()].find((candidate) =>
        candidate.position.equals(stellarPosition),
      );
      return runtime ? this.getStellarMarkerRadius(runtime) : 0.1;
    }
    if (galaxy?.definition.id === QUASAR_HOST.id) {
      const distance = cameraRelativePosition(galaxy.position, this.originOffset, this.camera.position).length();
      const unitPerPixel = 2 * distance * Math.tan(this.camera.fov * Math.PI / 360) /
        Math.max(this.container.clientHeight, 1);
      const hostRadius = galaxy.displayDiameter * 0.56;
      const framing = smoothstep(0.1, 1.2, distance / galaxy.displayDiameter);
      const nucleusRadius = Math.max(14 * unitPerPixel, QUASAR_DISK_UNIT * 1.3);
      return Math.min(hostRadius, Math.max(nucleusRadius, hostRadius * framing), distance * 0.3);
    }
    if (galaxy) return galaxy.displayDiameter * 0.56;
    if (landmark) return landmark.markerRadius * 1.25;
    if (cluster) return cluster.markerRadius * 1.35;
    return 0.1;
  }

  private updateCameraClipping() {
    if (this.smallBodyEncounter) {
      const target = this.getObjectDisplayPosition(this.smallBodyEncounter.object);
      const distance = cameraRelativePosition(
        target,
        this.originOffset,
        this.camera.position,
      ).length();
      const near = nearPlaneForTarget(distance, this.smallBodyEncounter.renderRadius, true);
      const far = farPlaneForDistance(
        Math.max(
          distance,
          this.getAbsoluteCameraPosition().distanceTo(
            this.getObjectDisplayPosition(this.smallBodyEncounter.parent),
          ),
        ),
      );
      if (
        Math.abs(this.camera.near - near) > Math.max(near * 0.01, 1e-12) ||
        Math.abs(this.camera.far - far) > far * 0.01
      ) {
        this.camera.near = near;
        this.camera.far = far;
        this.camera.updateProjectionMatrix();
      }
      return;
    }
    const formation = this.getFormationTrackingTarget();
    const selectedSolarDefinition =
      formation?.definition ??
      this.objectRuntimes.get(this.selectedId)?.definition ??
      SOLAR_OBJECTS_BY_ID.get(this.selectedId);
    if (!selectedSolarDefinition) {
      const selectedExoplanet = this.exoplanetRuntimes.get(this.selectedId);
      const selectedStar = this.stellarRuntimes.get(this.selectedId);
      const selectedSystem = this.getRuntimeStellarSystem(this.selectedId);
      const selectedGalaxy = this.galaxyRuntimes.get(this.selectedId);
      const selectedLandmark = this.galacticLandmarkRuntimes.get(this.selectedId);
      const selectedCluster = this.clusterScaleRuntimes.get(this.selectedId);
      const selectedSupercluster = SUPERCLUSTER_BASIN_ENTITIES_BY_ID.get(this.selectedId);
      const selectedPosition = this.getTargetPosition(this.selectedId);
      const selectedRadius = selectedExoplanet
        ? getExoplanetRadiusDisplayUnits(selectedExoplanet.definition)
        : selectedStar
          ? getStellarFigureBoundingDisplayRadius(selectedStar.definition)
          : selectedSystem
            ? (this.getStellarSystemRadiusDisplayUnits(selectedSystem.id) ?? 1)
            : selectedLandmark
              ? getGalacticLandmarkArrivalDistance(selectedLandmark.definition) * 0.2
              : selectedCluster
                ? selectedCluster.markerRadius
                : selectedSupercluster
                  ? this.getTargetArrivalDistance(selectedSupercluster.id) * 0.25
                  : selectedGalaxy
                    ? getGalaxyDiameterDisplayUnits(selectedGalaxy.definition) * 0.5
                    : 1;
      const distance = selectedPosition
        ? cameraRelativePosition(selectedPosition, this.originOffset, this.camera.position).length()
        : undefined;
      const near = distance !== undefined ? nearPlaneForTarget(distance, selectedRadius, true) : 10;
      const atlasExtent =
        this.atlasLevel === "galaxy-cluster"
          ? 6_000_000_000_000_000
          : this.atlasLevel === "local-volume"
            ? 700_000_000_000_000
            : this.atlasLevel === "local-group"
              ? 35_000_000_000_000
              : 2_000_000_000_000;
      const far = farPlaneForDistance(
        applyAtlasFarClippingFloor(this.atlasLevel, Math.max(distance ?? 0, atlasExtent)),
      );
      if (
        Math.abs(this.camera.near - near) > Math.max(near * 0.01, 1e-12) ||
        Math.abs(this.camera.far - far) > far * 0.01
      ) {
        this.camera.near = near;
        this.camera.far = far;
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    const referenceRadius = getDisplayRadius(selectedSolarDefinition, this.scaleMode);
    const radius = getSolarFigureBoundingRadius(selectedSolarDefinition, referenceRadius);
    const distance = this.getAbsoluteCameraPosition().distanceTo(
      formation?.position ?? this.getObjectDisplayPosition(selectedSolarDefinition),
    );
    const near = nearPlaneForTarget(
      distance,
      radius,
      this.scaleMode === "true" || selectedSolarDefinition.type === "moon",
    );
    const far = farPlaneForDistance(
      applyAtlasFarClippingFloor(
        this.atlasLevel,
        Math.max(
          distance,
          this.atlasLevel === "galaxy-cluster"
            ? 2_000_000_000_000_000
            : this.atlasLevel === "local-volume"
              ? 700_000_000_000_000
              : this.atlasLevel === "local-group"
                ? 35_000_000_000_000
                : this.atlasLevel === "galactic"
                  ? 2_000_000_000_000
                  : 0,
        ),
      ),
    );
    if (
      Math.abs(this.camera.near - near) < Math.max(near * 0.01, 1e-12) &&
      Math.abs(this.camera.far - far) < far * 0.01
    )
      return;

    this.camera.near = near;
    this.camera.far = far;
    this.camera.updateProjectionMatrix();
  }

  private getObjectDisplayPosition(object: CatalogObject) {
    if (isSpacecraftId(object.id)) {
      const positionKm = this.physicalPositions.get(object.id);
      const encounter =
        positionKm &&
        getSpacecraftEncounterDisplayPositions(object.id, this.getSolarModelTimeMs(), positionKm);
      if (encounter) {
        const point =
          this.scaleMode === "overview" ? encounter.overviewPosition : encounter.position;
        return rendererPosition(point.toArray());
      }
    }
    return getDisplayPosition(object, this.scaleMode, (id) => this.physicalPositions.get(id));
  }

  private getSolarModelTimeMs() {
    return clampModelTime(this.scenarioReplay?.returnClock?.timeMs ?? this.simulationTimeMs);
  }

  private calculatePhysicalPositions() {
    const positions = calculateSolarPositions(new Date(this.getSolarModelTimeMs()));
    for (const id of SPACECRAFT_IDS) {
      const state = getSpacecraftState(id, this.getSolarModelTimeMs());
      if (state) positions.set(id, state.positionKm);
    }
    return positions;
  }

  private getCrabFieldGlare() {
    if (this.scenarioReplay?.kind !== "crab") return 0;
    const { fieldGlare } = getCrabEvolutionFrame(this.simulationTimeMs);
    if (!fieldGlare) return 0;
    const source = this.getCrabEvolutionCentre().sub(this.originOffset);
    this.camera.worldToLocal(source);
    if (source.z >= 0) return 0;
    const referenceDistance =
      CRAB_FIELD_PARSECS * PARSEC_DISPLAY_UNITS * CRAB_REPLAY_VIEW_DISTANCE_FIELDS;
    const attenuation = Math.min(1, referenceDistance ** 2 / source.lengthSq());
    source.applyMatrix4(this.camera.projectionMatrix);
    const edge = Math.max(Math.abs(source.x), Math.abs(source.y));
    return fieldGlare * attenuation * Math.max(0, Math.min(1, (1 - edge) * 4));
  }

  private getCrabEvolutionCentre() {
    const anchor = this.galacticLandmarkRuntimes.get(CRAB_NEBULA.id)?.position ?? new Vector3();
    return new Vector3()
      .fromArray(getCrabExpansionCentre())
      .applyQuaternion(getCrabNebulaOrientation())
      .multiplyScalar(CRAB_FIELD_PARSECS * PARSEC_DISPLAY_UNITS)
      .add(anchor);
  }

  private updateCrabReplayCamera(seconds: number, immediate = false) {
    const replay = this.scenarioReplay;
    if (this.controller.mode === "orbit") return;
    if (!replay || !replay.cameraAssistEnabled || replay.kind !== "crab" || !replay.cameraDirection)
      return;
    if (replay.cameraAssistInteractionRevision !== this.controller.getUserInteractionRevision())
      return;
    const centre = this.getCrabEvolutionCentre();
    const distance = CRAB_FIELD_PARSECS * PARSEC_DISPLAY_UNITS * CRAB_REPLAY_VIEW_DISTANCE_FIELDS;
    const desired = centre
      .clone()
      .addScaledVector(replay.cameraDirection, distance)
      .sub(this.originOffset);
    const lookAt = centre.sub(this.originOffset);
    const rotation = new Quaternion().setFromRotationMatrix(
      new Matrix4().lookAt(desired, lookAt, SPHERE_NORTH),
    );
    const amount = immediate ? 1 : 1 - Math.exp(-5 * Math.max(0, seconds));
    this.camera.position.lerp(desired, amount);
    this.camera.quaternion.slerp(rotation, amount);
    this.controller.setSpeed(suggestedSpeedForDistance(distance));
  }

  private updateCometReplayCamera(seconds: number, immediate = false) {
    const replay = this.scenarioReplay;
    if (!replay || replay.kind !== "comet" || !replay.cameraAssistEnabled || !replay.cameraDirection || this.controller.mode === "orbit") return;
    if (replay.cameraAssistInteractionRevision !== this.controller.getUserInteractionRevision()) return;
    const sun = this.getObjectDisplayPosition(SOLAR_OBJECTS_BY_ID.get("sun")!);
    const comet = this.getObjectDisplayPosition(SOLAR_OBJECTS_BY_ID.get(replay.id)!);
    const centre = sun.clone().lerp(comet, 0.5);
    const distance = Math.max(sun.distanceTo(comet) * 2.2, AU_DISPLAY_UNITS);
    const desired = centre.clone().addScaledVector(replay.cameraDirection, distance).sub(this.originOffset);
    const lookAt = centre.sub(this.originOffset);
    const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(desired, lookAt, SPHERE_NORTH));
    const amount = immediate ? 1 : 1 - Math.exp(-5 * Math.max(0, seconds));
    this.camera.position.lerp(desired, amount);
    this.camera.quaternion.slerp(rotation, amount);
  }

  private updateImpactReplayCamera() {
    const replay = this.scenarioReplay;
    if (!replay || replay.kind !== "impact" || !replay.cameraAssistEnabled || this.controller.mode === "orbit") return;
    if (replay.cameraAssistInteractionRevision !== this.controller.getUserInteractionRevision()) return;
    const runtime = this.objectRuntimes.get("jupiter");
    if (!runtime) return;
    const centre = this.getObjectDisplayPosition(runtime.definition);
    const distance = Math.max(runtime.mesh.scale.x * 6, 0.5);
    const desired = centre.clone().addScaledVector(new Vector3(3.3, -8, 7.2).normalize(), distance).sub(this.originOffset);
    this.camera.position.copy(desired);
    this.camera.quaternion.setFromRotationMatrix(new Matrix4().lookAt(desired, centre.sub(this.originOffset), SPHERE_NORTH));
    this.followTargetId = "jupiter";
  }

  private updateMissionReplayCamera(
    event: ReplayTimelineEvent | null,
    elapsedSeconds: number,
    immediate = false,
  ) {
    const replay = this.scenarioReplay;
    if (
      !replay ||
      !replay.cameraAssistEnabled ||
      replay.kind !== "mission" ||
      this.controller.mode === "orbit"
    )
      return;
    if (replay.overviewCamera) {
      if (replay.cameraAssistInteractionRevision === this.controller.getUserInteractionRevision()) {
        this.updateMissionOverviewCamera(replay, event, elapsedSeconds, immediate);
      }
      return;
    }
    const eventId = event?.id ?? null;
    if (replay.cameraAssistEventId !== eventId) {
      replay.cameraAssistEventId = eventId;
      replay.cameraAssistInteractionRevision = this.controller.getUserInteractionRevision();
    }
    if (
      (!event && !immediate) ||
      replay.cameraAssistInteractionRevision !== this.controller.getUserInteractionRevision()
    ) {
      return;
    }

    const runtime = this.objectRuntimes.get(replay.id);
    const timeMs = this.getSolarModelTimeMs();
    const state = getSpacecraftState(replay.id, timeMs);
    if (!runtime || !state) return;

    const actorPosition = this.getObjectDisplayPosition(runtime.definition);
    const targetRuntime = event?.targetId ? this.objectRuntimes.get(event.targetId) : undefined;
    const targetPosition = targetRuntime
      ? this.getObjectDisplayPosition(targetRuntime.definition)
      : undefined;
    const minimumDistance = Math.max(
      this.getArrivalDistance(runtime.definition) * 1.5,
      targetRuntime ? this.getArrivalDistance(targetRuntime.definition) * 1.8 : 0.32,
    );
    const frame = {
      actorPosition,
      actorForward: rendererDirection(state.velocityKmPerSecond),
      celestialNorth: SPHERE_NORTH,
    };
    const view = event
      ? getReplayEventView({
          ...frame,
          ...event.profile.camera,
          targetPosition,
          verticalFovDegrees: this.camera.fov,
          minimumDistance,
        })
      : getReplayStartView({ ...frame, distance: minimumDistance });
    const desiredPosition = view.position.sub(this.originOffset);
    const desiredLookAt = view.lookAt.sub(this.originOffset);
    const desiredQuaternion = new Quaternion().setFromRotationMatrix(
      new Matrix4().lookAt(desiredPosition, desiredLookAt, SPHERE_NORTH),
    );
    const amount = immediate ? 1 : 1 - Math.exp(-2.4 * Math.min(Math.max(elapsedSeconds, 0), 0.25));
    this.camera.position.lerp(desiredPosition, amount);
    this.camera.quaternion.slerp(desiredQuaternion, amount);
  }

  private updateMissionOverviewCamera(
    replay: Extract<ScenarioReplayRuntime, { kind: "mission" }>,
    event: ReplayTimelineEvent | null,
    seconds: number,
    immediate: boolean,
  ) {
    const runtime = this.objectRuntimes.get(replay.id);
    const profile = replay.overviewCamera;
    const pose = replay.overviewCameraPose;
    if (!runtime || !profile || !pose) return;
    const actor = runtime.definition;

    const timeMs = this.getSolarModelTimeMs();
    const missionDays = (timeMs - replay.startTimeMs) / DAY_MS;
    const launchWeight =
      1 - MathUtils.smoothstep(
        missionDays,
        MISSION_OVERVIEW_LAUNCH_HOLD_DAYS,
        MISSION_OVERVIEW_PULLBACK_END_DAYS,
      );
    const separationWeight =
      event?.marker === "separation" ? getReplayCloseupWeight(event, timeMs) : 0;
    const fovSlope = Math.tan(MathUtils.degToRad(this.camera.fov * 0.5));
    const radius = getDisplayRadius(actor, this.scaleMode);
    const separationDistance =
      radius * Math.max(2.4, 2.4 / (fovSlope * Math.min(this.camera.aspect, 1)));
    const partProfile = SPACECRAFT_MODEL_PROFILES[replay.id].separablePart;
    let orientation = pose.orientation;
    if (separationWeight > 0 && partProfile) {
      const modelRotation = runtime.mesh.quaternion;
      const overviewSide = pose.direction.clone().applyQuaternion(modelRotation.clone().invert());
      const direction = new Vector3(...partProfile.closeupDirection);
      if (overviewSide.z < 0) direction.z *= -1;
      direction.applyQuaternion(modelRotation);
      const closeup = new Quaternion().setFromRotationMatrix(
        new Matrix4().lookAt(direction, new Vector3(), SPHERE_NORTH),
      );
      orientation = orientation.clone().slerp(closeup, separationWeight);
    }
    const framing = getSolarReplayFraming({
      actorPosition: this.getObjectDisplayPosition(actor),
      direction: pose.direction,
      orbitRadius: profile.orbitRadiusAu * AU_DISPLAY_UNITS,
      verticalFovDegrees: this.camera.fov,
      aspect: this.camera.aspect,
      closeDistance:
        separationWeight > 0 ? separationDistance : Math.max(this.getArrivalDistance(actor), 0.32),
      closeWeight: Math.max(launchWeight, separationWeight),
    });
    if (immediate) this.camera.quaternion.copy(orientation);
    else this.camera.quaternion.rotateTowards(orientation, MathUtils.degToRad(30) * seconds);
    this.camera.position
      .set(0, 0, framing.distance)
      .applyQuaternion(this.camera.quaternion)
      .add(framing.lookAt)
      .sub(this.originOffset);
  }

  private refreshScientificPositions() {
    const previousFollowPosition = this.followTargetId
      ? this.getTargetPosition(this.followTargetId)?.clone()
      : null;

    if (!this.solarRuntimeDormant) {
      this.physicalPositions = this.calculatePhysicalPositions();
      this.updateSolarObjects();
      this.updateOrbitGuideCentres();
    }
    this.updateKnownStellarSystems();

    const followed = this.followTargetId ? this.getTargetPosition(this.followTargetId) : undefined;
    if (followed && previousFollowPosition && this.controller.mode === "flight") {
      const movement = followed.clone().sub(previousFollowPosition);
      this.camera.position.add(movement);
    }
    const selected = this.getTargetPosition(this.selectedId);
    if (selected) {
      this.controller.updateOrbitTarget(this.absoluteToLocal(selected.toArray()));
    }
  }

  private updateOrbitGuideCentres() {
    for (const child of [...this.orbitsRoot.children, ...this.orbitTrailsRoot.children]) {
      if (child.userData.catalogSatelliteTrailBatch) {
        child.position.copy(this.originOffset).multiplyScalar(-1);
        continue;
      }
      const parentId = child.userData.parentId as string | undefined;
      const parent = parentId ? SOLAR_OBJECTS_BY_ID.get(parentId) : undefined;
      if (parent) {
        child.position.copy(this.getObjectDisplayPosition(parent)).sub(this.originOffset);
      } else if (parentId) {
        const position = this.physicalPositions.get(parentId);
        if (position) {
          child.position
            .set(position[0], position[2], -position[1])
            .divideScalar(DISPLAY_UNIT_KM)
            .sub(this.originOffset);
        }
      }
    }
  }

  private syncSceneToOrigin(inAnimationFrame = false) {
    this.worldRoot.position.set(0, 0, 0);
    this.sunLight.position.copy(this.originOffset).multiplyScalar(-1);
    this.asteroidBelt?.position.copy(this.originOffset).multiplyScalar(-1);
    this.kuiperBelt?.position.copy(this.originOffset).multiplyScalar(-1);
    this.heliosphereRoot?.position.copy(this.originOffset).multiplyScalar(-1);
    this.oortCloudRoot?.position.copy(this.originOffset).multiplyScalar(-1);
    this.streamedGaia?.position.copy(this.originOffset).multiplyScalar(-1);
    this.galacticDensity?.position.copy(this.originOffset).multiplyScalar(-1);
    const milkyWay = LOCAL_GROUP_OBJECTS.find((object) => object.id === "milky-way");
    if (this.milkyWayVisual && milkyWay) {
      this.milkyWayVisual.root.position.copy(getGalaxyPosition(milkyWay)).sub(this.originOffset);
    }
    if (!inAnimationFrame) this.updateConstellationLayers();
    this.updatePlutoBarycentreMarker();
    if (this.objectRuntimes.size > 0) {
      this.updateSolarObjects();
      this.updateOrbitGuideCentres();
    }
    // The animation loop updates these layers after resolving the new atlas level.
    if (inAnimationFrame) return;
    this.updateKnownStellarSystems();
    this.updateStellarObjects();
    this.updateGalacticLandmarks();
    this.updateGalaxyObjects();
  }

  private getCurrentStellarHostPosition() {
    if (this.localStellarSystemId === "sun") return new Vector3();
    if (this.cataloguedStellarSystems.has(this.localStellarSystemId))
      return this.getStellarSystemPosition(this.localStellarSystemId);
    const blackHole = getBlackHoleForSystem(this.localStellarSystemId);
    if (blackHole) return this.galacticLandmarkRuntimes.get(blackHole.id)?.position ?? null;
    return (
      this.getStellarSystemPosition(this.localStellarSystemId) ??
      this.stellarRuntimes.get(this.localStellarSystemId)?.position ??
      null
    );
  }

  private getRuntimeStellarSystem(systemId: string) {
    return (
      KNOWN_STELLAR_SYSTEMS_BY_ID.get(systemId) ??
      this.cataloguedStellarSystems.get(systemId)?.descriptor
    );
  }

  private hasRuntimeStellarSystem(systemId: string) {
    return this.getRuntimeStellarSystem(systemId) !== undefined;
  }

  private getRuntimeStellarSourceAddress(id: string) {
    for (const system of this.cataloguedStellarSystems.values()) {
      const binding = system.sourceBindings?.find((candidate) => candidate.objectId === id);
      if (binding) return { system, nodeId: binding.nodeId };
    }
    return undefined;
  }

  private getRuntimeStellarSubsystem(objectId: string) {
    const address = parseStellarTopologyTargetId(objectId);
    if (!address) return undefined;
    const system = this.cataloguedStellarSystems.get(address.systemId);
    if (!system || !getStellarSubsystemTarget(system.descriptor, system.topology, address.nodeId))
      return undefined;
    return { system, nodeId: address.nodeId };
  }

  private getRuntimeSystemForObject(
    objectId: string,
  ): CataloguedStellarSystem | KnownStellarSystem | undefined {
    const subsystem = this.getRuntimeStellarSubsystem(objectId);
    if (subsystem) return subsystem.system.descriptor;
    const staticSystem = getSystemForObject(objectId);
    if (staticSystem) return staticSystem;
    const direct = this.cataloguedStellarSystems.get(objectId)?.descriptor;
    if (direct) return direct;
    for (const materialized of this.cataloguedStellarSystems.values()) {
      if (
        materialized.stars.some(({ id }) => id === objectId) ||
        materialized.planets.some(({ id }) => id === objectId) ||
        materialized.sourceBindings?.some((b) => b.objectId === objectId) ||
        materialized.topology.nodes.some((n) => n.kind === "body" && n.objectId === objectId)
      ) {
        return materialized.descriptor;
      }
    }
    return undefined;
  }

  private getRuntimeSystemStars(systemId: string) {
    return this.cataloguedStellarSystems.get(systemId)?.stars ?? getCurrentSystemStars(systemId);
  }

  private getRuntimeSystemPlanets(systemId: string) {
    return (
      this.cataloguedStellarSystems.get(systemId)?.planets ?? getCurrentSystemPlanets(systemId)
    );
  }

  private getRuntimeSystemAnchorObjectId(systemId: string) {
    const curatedAnchorId = getCurrentSystemAnchorObjectId(systemId);
    if (curatedAnchorId) return curatedAnchorId;
    const materialized = this.cataloguedStellarSystems.get(systemId);
    if (!materialized) return getCurrentSystemAnchorObjectId(systemId);
    const address = materialized.topology.spatialAnchor.address;
    const source = materialized.sourceBindings?.find((b) => b.nodeId === address.nodeId);
    if (source) return source.objectId;
    const node = materialized.topology.nodes.find(({ id }) => id === address.nodeId);
    return node?.kind === "body" ? (node.objectId ?? undefined) : materialized.stars[0]?.id;
  }

  private getRuntimeSystemLightVisibility(systemId: string) {
    const materialized = this.cataloguedStellarSystems.get(systemId);
    return materialized
      ? { sun: false, componentIds: materialized.stars.map(({ id }) => id) }
      : getStellarSystemLightVisibility(systemId);
  }

  private getTopologyDrivenKnownSystem(systemId: string) {
    const topology = CURRENT_CELESTIAL_TOPOLOGY_REGISTRY.systemsById.get(systemId);
    if (!topology) return undefined;
    const legacyComponentIds = new Set(
      getCurrentSystemComponentModels(systemId).map(({ id }) => id),
    );
    const hasTopologyOnlyStellarBody = topology.nodes.some(
      (node) =>
        node.kind === "body" &&
        node.objectId !== null &&
        ["star", "brown-dwarf", "white-dwarf", "neutron-star"].includes(node.bodyKind) &&
        !legacyComponentIds.has(node.objectId),
    );
    return hasTopologyOnlyStellarBody ? topology : undefined;
  }

  private getStellarSystemPosition(systemId: string) {
    const host = EXOMOON_SYSTEMS_BY_ID.get(systemId)?.host;
    if (host) return icrsDistanceToDisplayPosition(host.raDegrees, host.decDegrees, host.distanceParsecs);
    const materialized = this.cataloguedStellarSystems.get(systemId);
    if (materialized) {
      const rootPosition = this.cataloguedNodePositions
        .get(systemId)
        ?.get(materialized.topology.rootNodeId);
      if (rootPosition) return rootPosition.clone();
      return icrsDistanceToDisplayPosition(
        materialized.anchorPosition.raDegrees,
        materialized.anchorPosition.decDegrees,
        materialized.anchorPosition.distanceParsecs,
      );
    }
    const anchorId = getCurrentSystemAnchorObjectId(systemId);
    const anchor = anchorId ? this.stellarRuntimes.get(anchorId) : undefined;
    return anchor ? getStellarPosition(anchor.definition) : null;
  }

  private getStellarSystemFrameDistances(systemId: string) {
    const systemRadius = this.getStellarSystemRadiusDisplayUnits(systemId);
    if (systemRadius === undefined) return { enterDistance: 32, exitDistance: 48 };
    return {
      enterDistance: Math.max(32, systemRadius * 2),
      // Keep the entire outer orbit explorable before collapsing to L3.
      // The wider exit radius also provides deliberate hysteresis around L2.
      exitDistance: Math.max(48, systemRadius * 6),
    };
  }

  private getStellarSystemRadiusDisplayUnits(systemId: string) {
    const system = this.getRuntimeStellarSystem(systemId);
    if (!system) return undefined;
    const materialized = this.cataloguedStellarSystems.get(systemId);
    const topology = isPlanetarySystemRoot(systemId)
      ? CURRENT_CELESTIAL_TOPOLOGY_REGISTRY.systemsById.get(systemId)
      : materialized?.topology ?? this.getTopologyDrivenKnownSystem(systemId);
    // L2 must enclose the same orbits that the renderer draws, including compact Visual systems.
    const scales = this.scaleMode === "overview" ? this.visualOrbitScales.get(systemId) : undefined;
    const cataloguedOrbitRadii = topology?.orbits.map(({ id, geometry }) => {
      const scale = scales?.get(id) ?? 1;
      if (geometry.kind === "projected-separation") return geometry.separationAu.value * scale;
      if (geometry.kind !== "keplerian") return 0;
      return (geometry.semimajorAxisAu?.value ?? 0) * (1 + (geometry.eccentricity?.value ?? 0)) * scale;
    });
    const motionModel = getCurrentSystemMotionModel(system.id);
    const systemRadiusAu = Math.max(
      systemId === PDS70_ID ? PDS70_RADIUS_AU : 0,
      ...(cataloguedOrbitRadii ?? []),
      ...getCurrentSystemComponentModels(system.id).map(
        (component) =>
          component.barycentricSemimajorAxisAu *
          (1 + (component.orbitEccentricity ?? motionModel?.binaryEccentricity ?? 0)),
      ),
      ...this.getRuntimeSystemPlanets(system.id).map(
        (planet) => planet.semimajorAxisAu * (1 + planet.eccentricity),
      ),
      0,
    );
    return systemRadiusAu > 0 ? systemRadiusAu * AU_DISPLAY_UNITS : undefined;
  }

  private getStellarHostDiameterPixels(hostId: string) {
    const anchorId = this.getRuntimeSystemAnchorObjectId(hostId) ?? hostId;
    const runtime = this.stellarRuntimes.get(anchorId);
    if (!runtime) return undefined;
    return projectedStellarDiameterPixels(
      getStellarFigureBoundingDisplayRadius(runtime.definition),
      cameraRelativePosition(runtime.position, this.originOffset, this.camera.position).length(),
      this.camera.fov,
      Math.max(this.container.clientHeight, 1),
    );
  }

  private getStellarSystemScreenFraction(systemId: string, cameraPosition: Vector3) {
    const systemRadius = this.getStellarSystemRadiusDisplayUnits(systemId);
    const systemPosition = this.getStellarSystemPosition(systemId);
    if (systemRadius === undefined || !systemPosition) return undefined;
    const viewportHeight = Math.max(this.container.clientHeight, 1);
    const viewportMinDimension = Math.max(
      Math.min(this.container.clientWidth, this.container.clientHeight),
      1,
    );
    const projectedDiameter = projectedStellarDiameterPixels(
      systemRadius,
      cameraPosition.distanceTo(systemPosition),
      this.camera.fov,
      viewportHeight,
    );
    return projectedDiameter / viewportMinDimension;
  }

  private getVisibleStellarComponents(
    systemId: string,
    cameraPosition: Vector3,
    cameraUp: Vector3,
    cameraForward: Vector3,
    viewportHeight: number,
  ) {
    const stars = this.getRuntimeSystemStars(systemId);
    if (stars.length <= 1) return new Set(stars.map(({ id }) => id));

    const viewportWidth = Math.max(this.container.clientWidth, 1);
    const cameraRight = new Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
    const tanHalfVerticalFov = Math.tan((this.camera.fov * Math.PI) / 360);
    const aspect = viewportWidth / viewportHeight;
    const offset = new Vector3();
    const projected = stars.flatMap((star) => {
      const runtime = this.stellarRuntimes.get(star.id);
      if (!runtime) return [];
      offset.copy(runtime.position).sub(cameraPosition);
      const depth = offset.dot(cameraForward);
      if (!isStellarPointInFront(depth, this.camera.near)) return [];
      const halfHeight = Math.max(depth * tanHalfVerticalFov, 1e-9);
      return [
        {
          id: star.id,
          screenX: ((offset.dot(cameraRight) / (halfHeight * aspect)) * 0.5 + 0.5) * viewportWidth,
          screenY: (0.5 - (offset.dot(cameraUp) / halfHeight) * 0.5) * viewportHeight,
          apparentMagnitude: getStellarDisplayMagnitude(star),
          selected: star.id === this.selectedId,
        },
      ];
    });
    const visible = getVisibleStellarComponentIds(projected, 28);
    for (const star of stars) {
      if (!projected.some(({ id }) => id === star.id)) visible.add(star.id);
    }
    return visible;
  }

  private getNearestExternalStellarHost(cameraPosition: Vector3) {
    let nearest: {
      id: string;
      distance: number;
      enterDistance: number;
      exitDistance: number;
      screenFraction?: number;
      stellarDiameterPixels?: number;
    } | null = null;
    // A planetary root has no star runtime to encounter during a free flight.
    for (const { host } of EXOMOON_SYSTEMS) {
      const position = this.getStellarSystemPosition(host.id);
      if (!position) continue;
      const distance = cameraPosition.distanceTo(position);
      if (nearest && distance >= nearest.distance) continue;
      nearest = {
        id: host.id,
        distance,
        ...this.getStellarSystemFrameDistances(host.id),
        screenFraction: this.getStellarSystemScreenFraction(host.id, cameraPosition),
      };
    }
    const visitedSystems = new Set<string>();
    for (const runtime of this.stellarRuntimes.values()) {
      const system = this.getRuntimeSystemForObject(runtime.definition.id);
      if (system && visitedSystems.has(system.id)) continue;
      if (system) visitedSystems.add(system.id);
      const hostId = system?.id ?? runtime.definition.id;
      const hostPosition = system ? this.getStellarSystemPosition(system.id) : runtime.position;
      if (!hostPosition) continue;
      const distance = cameraPosition.distanceTo(hostPosition);
      const frameDistances = system
        ? this.getStellarSystemFrameDistances(system.id)
        : { enterDistance: 32, exitDistance: 48 };
      if (!nearest || distance < nearest.distance) {
        nearest = {
          id: hostId,
          distance,
          ...frameDistances,
          screenFraction: system
            ? this.getStellarSystemScreenFraction(system.id, cameraPosition)
            : undefined,
          stellarDiameterPixels: this.getStellarHostDiameterPixels(hostId),
        };
      }
    }
    return nearest;
  }

  private setLandmarkHost(id: string, local = true) {
    const object = this.galacticLandmarkRuntimes.get(id)?.definition;
    const host = object?.blackHole?.hostGalaxyId ?? object?.catalogueContext?.hostGalaxyId;
    if (!object || !host) return;
    this.hostChain = createAtlasHostChain({
      ...this.hostChain,
      galaxyId: host,
      galaxyGroupId:
        object.catalogueContext?.galaxyGroupId ??
        object.blackHole?.hostGalaxyGroupId ??
        (host === "vcc-1316" ? "virgo-cluster" : "local-group"),
      clusterScaleId: host === "vcc-1316" ? "virgo-cluster" : "nearby-cluster-volume",
      ...(local
        ? {
            stellarNeighbourhoodId: `${host}-black-hole-field`,
            stellarSystemId: object.catalogueContext?.systemId ?? getBlackHoleSystemId(id),
          }
        : {}),
    });
  }

  private updateBlackHoleFrame(_camera: Vector3) {
    const current = getBlackHoleForSystem(this.localStellarSystemId);
    if (current && this.cataloguedStellarSystems.has(this.localStellarSystemId)) return false;
    const nearest = [...this.galacticLandmarkRuntimes.values()]
      .filter(
        ({ definition }) =>
          definition.blackHole &&
          definition.id !== "sagittarius-a-star" &&
          !this.cataloguedStellarSystems.has(getBlackHoleSystemId(definition.id)),
      )
      .map((runtime) => ({
        runtime,
        distance: this.camera.position.distanceTo(runtime.position.clone().sub(this.originOffset)),
      }))
      .sort((a, b) => a.distance - b.distance)[0];
    if (
      nearest &&
      isWithinBlackHoleFrame(nearest.distance, nearest.runtime.definition.id === current?.id)
    ) {
      const hostId = getBlackHoleSystemId(nearest.runtime.definition.id);
      const metrics = this.getCompactObjectAtlasMetrics(hostId);
      const previousLevel =
        this.localStellarSystemId === hostId && isLocalSolarLevel(this.atlasLevel)
          ? this.atlasLevel
          : "solar";
      const level = metrics ? updateLocalAtlasLevel(previousLevel, metrics) : "solar";
      const changed = this.localStellarSystemId !== hostId || this.atlasLevel !== level;
      this.setLandmarkHost(nearest.runtime.definition.id);
      this.atlasLevel = level;
      this.localAtlasTransition = metrics ? getLocalAtlasTransition(metrics) : null;
      this.stellarFrameTransition = null;
      this.syncSolarRuntimeLifecycle();
      if (changed) {
        this.updateSkyAppearance();
        this.updateStellarAppearance();
        this.emitState();
      }
      return true;
    }
    if (current && current.id !== "sagittarius-a-star") {
      this.localStellarSystemId = "sun";
      this.atlasLevel = "galactic";
      if (current.blackHole.hostGalaxyId === "milky-way")
        this.hostChain = createAtlasHostChain(DEFAULT_ATLAS_HOST_CHAIN);
      this.updateSkyAppearance();
      this.updateStellarAppearance();
      this.emitState();
    }
    return false;
  }

  private setGalaxyFrameHost(id: string) {
    if (id === this.hostChain.galaxyId) return;
    if (id === "milky-way") {
      this.hostChain = createAtlasHostChain(DEFAULT_ATLAS_HOST_CHAIN);
      return;
    }
    const galaxy = this.galaxyRuntimes.get(id)?.definition;
    const clusterId = galaxy && isClusterScaleGalaxy(galaxy) ? galaxy.clusterId : null;
    const smc = id === "small-magellanic-cloud";
    this.hostChain = createAtlasHostChain({
      ...this.hostChain,
      galaxyId: id,
      galaxyGroupId: id === QUASAR_HOST.id ? "unassigned-galaxy-group" : clusterId ?? "local-group",
      clusterScaleId: id === QUASAR_HOST.id ? "unassigned-cluster" : clusterId ?? "nearby-cluster-volume",
      superclusterBasinId: id === QUASAR_HOST.id ? "unassigned-supercluster"
        : this.hostChain.galaxyId === QUASAR_HOST.id ? DEFAULT_ATLAS_HOST_CHAIN.superclusterBasinId
        : this.hostChain.superclusterBasinId,
      stellarNeighbourhoodId: smc ? "smc-resolved-cepheids" : `${id}-stellar-field`,
      stellarSystemId: smc ? "smc-unresolved-systems" : `${id}-unresolved-systems`,
    });
  }

  private updateLocalStructureFrame(camera: Vector3) {
    const runtime = this.galacticLandmarkRuntimes.get(CRAB_NEBULA.id);
    const active = this.hostChain.localStructureId === CRAB_NEBULA.id;
    const candidate = runtime
      ? resolveLocalStructureFrame(
          this.atlasLevel,
          active,
          camera.distanceTo(this.getCrabEvolutionCentre()),
          CRAB_FIELD_PARSECS * PARSEC_DISPLAY_UNITS * 0.5,
        )
      : null;
    const nearbyHost = candidate ? this.getNearestExternalStellarHost(camera) : null;
    const preferStellarHost =
      nearbyHost &&
      nearbyHost.distance < nearbyHost.enterDistance &&
      this.selectedId !== CRAB_NEBULA.id;
    const frame = preferStellarHost ? null : candidate;
    if (!frame) {
      if (this.hostChain.localStructureId) {
        this.hostChain = createAtlasHostChain({ ...this.hostChain, localStructureId: undefined });
        this.localStructureTransition = null;
        this.atlasLevel = "galactic";
        this.syncSolarRuntimeLifecycle();
        this.updateSkyAppearance();
        this.updateStellarAppearance();
        this.emitState();
      }
      return false;
    }
    const changed = !active || this.atlasLevel !== frame.level;
    this.hostChain = createAtlasHostChain({
      ...this.hostChain,
      galaxyId: "milky-way",
      localStructureId: CRAB_NEBULA.id,
    });
    this.localStructureTransition = frame.transition;
    this.localAtlasTransition = null;
    this.stellarFrameTransition = null;
    this.atlasLevel = frame.level;
    this.syncSolarRuntimeLifecycle();
    if (changed) {
      this.updateSkyAppearance();
      this.updateStellarAppearance();
      this.emitState();
    }
    return true;
  }

  // resolveGalaxyFrame can reject the level or retain the host before visiting
  // the rest of the catalogue.
  private *galaxyFrameCandidates(camera: Vector3) {
    for (const { definition, position } of this.galaxyRuntimes.values()) {
      yield {
        id: definition.id,
        diameter: getGalaxyDiameterDisplayUnits(definition),
        distance: camera.distanceTo(position),
      };
    }
  }

  private updateAtlasLevel() {
    if (this.l11BonusActive) return;
    const encounter = this.smallBodyEncounter;
    if (encounter) {
      const cameraDistance = this.getAbsoluteCameraPosition().distanceTo(
        this.getObjectDisplayPosition(encounter.object),
      );
      const bodyDiameterPixels = projectedStellarDiameterPixels(
        encounter.renderRadius,
        cameraDistance,
        this.camera.fov,
        Math.max(this.container.clientHeight, 1),
      );
      if (
        !encounter.pendingOrbit &&
        this.controller.mode !== "fly-to" &&
        bodyDiameterPixels < BODY_LEVEL_EXIT_DIAMETER_PX
      ) {
        this.exitSmallBodyEncounter({
          preserveCamera: true,
          atlasLevel: "planetary",
          localSystemId: encounter.parent.id,
        });
        return;
      }
      this.localSystemId = encounter.parent.id;
      this.localAtlasTransition = null;
      this.stellarFrameTransition = null;
      if (this.atlasLevel !== "body") this.atlasLevel = "body";
      this.syncSolarRuntimeLifecycle();
      return;
    }
    const absoluteCamera = this.getAbsoluteCameraPosition();
    const currentCompactHost =
      !this.hostChain.localStructureId &&
      isLocalSolarLevel(this.atlasLevel) &&
      this.getRuntimeSystemStars(this.localStellarSystemId).some((s) => s.neutronStar);
    if (!currentCompactHost && this.updateLocalStructureFrame(absoluteCamera)) return;
    if (!currentCompactHost && this.updateBlackHoleFrame(absoluteCamera)) return;
    const quasarDistance = this.quasarFrameDistance(absoluteCamera);
    const viewCoverageMpc = getViewportCoverageMpc(quasarDistance ?? absoluteCamera.length(), this.camera.fov);
    this.cataloguedSystemApproach.update(absoluteCamera);
    const distanceFromSun = absoluteCamera.length();
    let currentHostPosition = this.getCurrentStellarHostPosition();
    let distanceFromCurrentHost = currentHostPosition
      ? absoluteCamera.distanceTo(currentHostPosition)
      : distanceFromSun;
    const selectedSystem = this.getRuntimeSystemForObject(this.selectedId);
    const selectedCataloguedSystem = selectedSystem
      ? this.cataloguedStellarSystems.get(selectedSystem.id)
      : undefined;
    const selectedTarget = selectedCataloguedSystem
      ? this.getTargetPosition(this.selectedId)
      : undefined;
    let cataloguedHostChanged = false;
    if (
      selectedCataloguedSystem &&
      selectedTarget &&
      this.localStellarSystemId !== selectedCataloguedSystem.descriptor.id &&
      absoluteCamera.distanceTo(selectedTarget) <=
        this.getTargetArrivalDistance(this.selectedId) * 1.05
    ) {
      this.localStellarSystemId = selectedCataloguedSystem.descriptor.id;
      const blackHoleHost = selectedCataloguedSystem.landmarks?.find(
        (body) => body.blackHole || body.catalogueContext,
      );
      if (blackHoleHost) this.setLandmarkHost(blackHoleHost.id);
      const compactRecord = selectedCataloguedSystem.stars.find((s) => s.neutronStar)?.neutronStar;
      if (compactRecord) {
        const galaxyId = neutronGalaxyId(compactRecord);
        this.hostChain = createAtlasHostChain({
          ...this.hostChain,
          galaxyId,
          stellarNeighbourhoodId:
            galaxyId === "milky-way" ? "solar-neighbourhood" : `${galaxyId}-pulsars`,
          stellarSystemId: this.localStellarSystemId,
        });
      }
      cataloguedHostChanged = true;
      // Direct catalogue flights can arrive from any outer Atlas level.
      // The materialized system, rather than observer distance, owns this local frame.
      this.atlasLevel = "solar";
      currentHostPosition = this.getCurrentStellarHostPosition();
      distanceFromCurrentHost = currentHostPosition
        ? absoluteCamera.distanceTo(currentHostPosition)
        : distanceFromSun;
    }
    const currentSystemScreenFraction = this.getStellarSystemScreenFraction(
      this.localStellarSystemId,
      absoluteCamera,
    );
    const currentHostStellarDiameterPixels = this.getStellarHostDiameterPixels(
      this.localStellarSystemId,
    );
    const currentHostExitDistance =
      this.localStellarSystemId === "sun"
        ? undefined
        : this.getStellarSystemFrameDistances(this.localStellarSystemId).exitDistance;
    const distanceFromGalacticCentre = getDistanceFromGalacticCentre(
      this.getAbsoluteCameraPosition(),
    );
    const nearestExternalHost =
      isLocalSolarLevel(this.atlasLevel) && this.localStellarSystemId === "sun"
        ? null
        : this.getNearestExternalStellarHost(absoluteCamera);
    const galaxyFrame = resolveGalaxyFrame(
      this.atlasLevel,
      this.hostChain.galaxyId,
      this.galaxyFrameCandidates(absoluteCamera),
    );
    const inExternalSystem =
      isLocalSolarLevel(this.atlasLevel) && this.localStellarSystemId !== "sun";
    const transitionHost = inExternalSystem
      ? {
          id: this.localStellarSystemId,
          screenFraction: currentSystemScreenFraction,
          stellarDiameterPixels: currentHostStellarDiameterPixels,
        }
      : this.atlasLevel === "stellar" &&
          nearestExternalHost &&
          nearestExternalHost.distance < distanceFromSun
        ? nearestExternalHost
        : null;
    const previousFrameTransition = this.stellarFrameTransition;
    this.stellarFrameTransition = transitionHost
      ? getStellarFrameVisualTransition({
          ...transitionHost,
          localLevel: isPlanetarySystemRoot(transitionHost.id) ? "planetary" : "solar",
        })
      : null;
    const frameTransitionChanged =
      previousFrameTransition?.hostId !== this.stellarFrameTransition?.hostId ||
      Math.abs(
        (previousFrameTransition?.transition.progress ?? 1) -
          (this.stellarFrameTransition?.transition.progress ?? 1),
      ) > 0.00001;
    const localMetrics = inExternalSystem
      ? isPlanetarySystemRoot(this.localStellarSystemId)
        ? this.getPlanetaryRootMetrics(this.localStellarSystemId)
        : this.getCompactObjectAtlasMetrics(this.localStellarSystemId)
      : this.getLocalAtlasMetrics();
    this.localAtlasTransition =
      isLocalSolarLevel(this.atlasLevel) && localMetrics
        ? getLocalAtlasTransition(localMetrics)
        : null;
    const previousGalaxyId = this.hostChain.galaxyId;
    let nextLevel = this.atlasLevel;
    if (quasarDistance !== null) {
      this.setGalaxyFrameHost(QUASAR_HOST.id);
      nextLevel = "galactic";
    } else if (galaxyFrame && this.atlasLevel !== "galactic") {
      this.setGalaxyFrameHost(galaxyFrame.id);
      nextLevel = getGalaxyFrameEntryLevel(this.atlasLevel);
    } else if (this.atlasLevel === "galactic" && this.hostChain.galaxyId !== "milky-way") {
      if (galaxyFrame) {
        this.setGalaxyFrameHost(galaxyFrame.id);
        if (
          nearestExternalHost &&
          isMeowsaSystemObject(nearestExternalHost.id) &&
          nearestExternalHost.distance <= nearestExternalHost.enterDistance
        ) {
          nextLevel = "solar";
          this.localStellarSystemId = MEOWSA_SYSTEM_ID;
        }
      } else if (this.hostChain.galaxyId === QUASAR_HOST.id) {
        this.setGalaxyFrameHost("milky-way");
        nextLevel = "cosmological-survey";
      } else nextLevel = "local-group";
    } else if (isLocalSolarLevel(this.atlasLevel)) {
      if (inExternalSystem) {
        const resolved = resolveStellarFrame(this.atlasLevel, {
          currentHostId: this.localStellarSystemId,
          distanceFromCurrentHost,
          distanceFromSun,
          currentHostExitDistance,
          currentSystemScreenFraction,
          currentHostStellarDiameterPixels,
          nearestExternalHost,
        });
        nextLevel = isLocalSolarLevel(resolved.level)
          ? localMetrics
            ? updateLocalAtlasLevel(resolved.level, localMetrics)
            : "solar"
          : resolved.level;
        this.localStellarSystemId = resolved.hostId;
      } else if (localMetrics) {
        nextLevel = updateLocalAtlasLevel(this.atlasLevel, localMetrics);
      }
      if (
        this.localStellarSystemId === "sun" &&
        nextLevel === "solar" &&
        distanceFromSun >= STELLAR_LEVEL_ENTER_DISTANCE
      ) {
        nextLevel = "stellar";
      }
    } else if (this.atlasLevel === "stellar" || this.atlasLevel === "galactic") {
      const resolved = resolveStellarFrame(this.atlasLevel, {
        currentHostId: this.localStellarSystemId,
        distanceFromCurrentHost,
        distanceFromSun,
        currentHostExitDistance,
        currentSystemScreenFraction,
        currentHostStellarDiameterPixels,
        nearestExternalHost,
      });
      nextLevel = resolved.level === "solar" && isPlanetarySystemRoot(resolved.hostId)
        ? "planetary"
        : resolved.level;
      this.localStellarSystemId = resolved.hostId;
      if (
        nextLevel === "galactic" &&
        distanceFromGalacticCentre >= getGalaxyFrameDistances("milky-way", 0).exitDistance
      ) {
        nextLevel = "local-group";
      }
    } else if (this.atlasLevel === "local-group") {
      if (
        nearestExternalHost &&
        isMeowsaSystemObject(nearestExternalHost.id) &&
        nearestExternalHost.distance <= nearestExternalHost.enterDistance
      ) {
        nextLevel = "solar";
        this.localStellarSystemId = MEOWSA_SYSTEM_ID;
      } else if (
        distanceFromGalacticCentre <= getGalaxyFrameDistances("milky-way", 0).enterDistance
      ) {
        nextLevel = "galactic";
      } else if (distanceFromGalacticCentre >= LOCAL_VOLUME_LEVEL_ENTER_DISTANCE) {
        nextLevel = "local-volume";
      }
    } else if (this.atlasLevel === "local-volume") {
      if (distanceFromGalacticCentre <= LOCAL_VOLUME_LEVEL_EXIT_DISTANCE) {
        nextLevel = "local-group";
      } else {
        nextLevel = updateClusterScaleLevel(
          this.atlasLevel,
          absoluteCamera.length() / PARSEC_DISPLAY_UNITS / 1_000_000,
        );
      }
    } else if (this.atlasLevel === "galaxy-cluster") {
      const clusterScaleLevel = updateClusterScaleLevel(
        this.atlasLevel,
        absoluteCamera.length() / PARSEC_DISPLAY_UNITS / 1_000_000,
      );
      nextLevel =
        clusterScaleLevel === "galaxy-cluster"
          ? updateSuperclusterBasinLevel(clusterScaleLevel, viewCoverageMpc)
          : clusterScaleLevel;
    } else if (this.atlasLevel === "supercluster-basin") {
      const basinLevel = updateSuperclusterBasinLevel(this.atlasLevel, viewCoverageMpc);
      nextLevel =
        basinLevel === "supercluster-basin" &&
        this.nearbyCosmicWebLayer.getLoadState().status === "ready"
          ? updateNearbyCosmicWebLevel(basinLevel, viewCoverageMpc)
          : basinLevel;
    } else if (this.atlasLevel === "nearby-cosmic-web") {
      const nearbyLevel = updateNearbyCosmicWebLevel(this.atlasLevel, viewCoverageMpc);
      nextLevel =
        nearbyLevel === "nearby-cosmic-web" &&
        this.cosmologicalSurveyLayer.getLoadState().status === "ready"
          ? updateCosmologicalSurveyLevel(nearbyLevel, viewCoverageMpc)
          : nearbyLevel;
    } else if (this.atlasLevel === "cosmological-survey") {
      const distanceFromObserverMpc = absoluteCamera.length() / PARSEC_DISPLAY_UNITS / 1_000_000;
      const observableUniverseLevel =
        this.observableUniverseLayer.getLoadState().status === "ready"
          ? updateObservableUniverseLevel(this.atlasLevel, distanceFromObserverMpc)
          : this.atlasLevel;
      nextLevel =
        observableUniverseLevel === "cosmological-survey"
          ? updateCosmologicalSurveyLevel(observableUniverseLevel, viewCoverageMpc)
          : observableUniverseLevel;
    } else if (this.atlasLevel === "observable-universe") {
      nextLevel = updateObservableUniverseLevel(
        this.atlasLevel,
        absoluteCamera.length() / PARSEC_DISPLAY_UNITS / 1_000_000,
      );
    }
    const galaxyHostChanged = previousGalaxyId !== this.hostChain.galaxyId;
    if (nextLevel === this.atlasLevel) {
      this.syncSolarRuntimeLifecycle();
      if (frameTransitionChanged || galaxyHostChanged) {
        this.updateSkyAppearance();
        this.updateStellarAppearance();
      }
      if (cataloguedHostChanged || galaxyHostChanged) this.emitState();
      return;
    }

    const previousLevel = this.atlasLevel;
    this.atlasLevel = nextLevel;
    this.syncSolarRuntimeLifecycle();
    const localSystemVisible = isLocalSolarLevel(nextLevel);
    const solarVisible = localSystemVisible && this.localStellarSystemId === "sun";
    const navigationTargetId = this.scenarioReplay?.kind === "formation"
      ? this.scenarioReplay.id
      : this.pendingOrbitId ?? this.orbitTargetId ?? this.followTargetId;
    if (
      nextLevel === "solar" &&
      previousLevel !== "solar" &&
      this.controller.mode !== "fly-to" &&
      navigationTargetId !== this.selectedId
    ) {
      const selected =
        this.objectRuntimes.get(this.selectedId)?.definition ??
        SOLAR_OBJECTS_BY_ID.get(this.selectedId);
      if (selected?.type === "moon" && this.isObjectInLocalSystem(selected)) {
        this.cancelScenarioReplay();
        this.selectedId = getSolarNavigationHostId(selected.id) ?? this.selectedId;
        this.updateSelectionRing();
      }
    }
    const selectedSolar =
      this.objectRuntimes.get(this.selectedId)?.definition ??
      SOLAR_OBJECTS_BY_ID.get(this.selectedId);
    const solarSelectionAction = getSolarSelectionTransitionAction({
      atlasLevel: nextLevel,
      localStellarSystemId: this.localStellarSystemId,
      selectedSolarId: selectedSolar?.id ?? null,
      navigationTargetId,
    });
    if (solarSelectionAction === "select-sun") {
      this.cancelScenarioReplay();
      this.selectedId = "sun";
      this.followTargetId = null;
      this.orbitTargetId = null;
      this.pendingOrbitId = null;
      if (this.controller.mode !== "flight") this.controller.enterFlightMode();
      this.updateSelectionRing();
    }
    const solarAnchorVisibility = getSolarSystemAnchorVisibility(
      this.atlasLevel,
      this.scaleMode === "overview",
    );
    for (const runtime of this.objectRuntimes.values()) {
      const isSystemStar = runtime.definition.id === "sun" && solarAnchorVisibility.marker;
      const usesRegionRenderer = usesOuterSolarRegionRenderer(runtime.definition.id);
      const objectVisible =
        solarVisible &&
        (runtime.definition.type !== "spacecraft" || this.humanMadeObjectsVisible) &&
        this.isCategorizedSolarObjectVisible(runtime.definition);
      // Dedicated regions own their visual renderer. Their generic body mesh
      // and point-sized pick proxy must not turn the volume or boundary into a pin.
      runtime.mesh.visible = objectVisible && !usesRegionRenderer;
      runtime.pickProxy.visible = (objectVisible || isSystemStar) && !usesRegionRenderer;
      runtime.label.visible = (objectVisible || isSystemStar) && !usesRegionRenderer;
      runtime.axis.visible =
        objectVisible && this.axesVisible && hasSolarRotationAxis(runtime.definition.id);
      if (runtime.atmosphere) {
        runtime.atmosphere.mesh.visible = objectVisible && this.atmospheresVisible;
      }
      if (runtime.rings) runtime.rings.visible = objectVisible;
    }
    this.orbitsRoot.visible = solarVisible && this.orbitsVisible;
    this.orbitTrailsRoot.visible = solarVisible && this.orbitTrailsVisible;
    this.spacecraftTrailsRoot.visible =
      solarVisible &&
      spacecraftTrailsAllowed(this.scenarioReplay?.kind) &&
      (this.orbitTrailsVisible || Boolean(this.scenarioReplay?.overviewCameraPose)) &&
      this.humanMadeObjectsVisible;
    this.asteroidBelt.visible =
      solarVisible && this.smallBodiesVisible && this.reconstructionVisible;
    this.solarSystemAnchor.visible = solarAnchorVisibility.marker;
    this.solarSystemAnchorHalo.visible = solarAnchorVisibility.halo;
    this.options.onHoverChange?.(null);
    this.updateSkyAppearance();
    this.updateStellarAppearance();
  }

  private getCompactStarRadius(star: StellarRuntime, hostId: string) {
    if (!star.definition.neutronStar && !NEARBY_WHITE_DWARF_IDS.has(star.definition.id)) {
      const topology =
        this.cataloguedStellarSystems.get(hostId)?.topology ??
        CURRENT_CELESTIAL_TOPOLOGY_REGISTRY.systemsById.get(hostId);
      const whiteDwarf = topology?.nodes.some(
        (node) =>
          node.kind === "body" &&
          node.bodyKind === "white-dwarf" &&
          node.objectId === star.definition.id,
      );
      if (!whiteDwarf) return undefined;
    }
    return getStellarFigureBoundingDisplayRadius(star.definition);
  }

  private getPlanetaryRootMetrics(hostId: string): LocalAtlasMetrics {
    this.localSystemId = hostId;
    const selected = this.exoplanetRuntimes.get(this.selectedId);
    const bodyDiameterPixels = selected?.definition.systemId === hostId
      ? projectedStellarDiameterPixels(
          getExoplanetRadiusDisplayUnits(selected.definition),
          cameraRelativePosition(selected.position, this.originOffset, this.camera.position).length(),
          this.camera.fov,
          Math.max(this.container.clientHeight, 1),
        )
      : 0;
    return { bodyDiameterPixels, systemDistanceInExtents: null };
  }

  private getCompactObjectAtlasMetrics(hostId: string): LocalAtlasMetrics | null {
    this.localSystemId = null;
    const id = this.selectedId;
    const star = this.stellarRuntimes.get(id);
    const landmark = this.galacticLandmarkRuntimes.get(id);
    const systemId = this.getRuntimeSystemForObject(id)?.id;
    let radius: number | undefined;
    let position: Vector3;
    if (star && (systemId ?? id) === hostId) {
      radius = this.getCompactStarRadius(star, hostId);
      position = star.position;
    } else if (
      landmark?.definition.landmarkType === "black-hole" &&
      (systemId ?? getBlackHoleSystemId(id)) === hostId
    ) {
      radius = getGalacticLandmarkPhysicalRadius(landmark.definition);
      position = landmark.position;
    } else return null;
    if (!radius) return null;
    this.localSystemId = id;
    const distance = cameraRelativePosition(
      position,
      this.originOffset,
      this.camera.position,
    ).length();
    return {
      bodyDiameterPixels: projectedStellarDiameterPixels(
        radius,
        distance,
        this.camera.fov,
        this.container.clientHeight,
      ),
      // Match the eight-radius vicinity used for a Solar body without satellites.
      systemDistanceInExtents: distance / (8 * radius),
    };
  }

  private getLocalAtlasMetrics(): LocalAtlasMetrics {
    const cameraPosition = this.getAbsoluteCameraPosition();
    const viewportHeight = Math.max(this.container.clientHeight, 1);
    const formation = this.getFormationTrackingTarget();
    const selected =
      formation?.definition ??
      this.objectRuntimes.get(this.selectedId)?.definition ??
      SOLAR_OBJECTS_BY_ID.get(this.selectedId);
    const selectedSystemId = getSelectedL1SystemId(selected);
    let bodyDiameterPixels = 0;
    let systemDistanceInExtents = Number.POSITIVE_INFINITY;

    this.localSystemId = selectedSystemId;
    if (!selectedSystemId) return { bodyDiameterPixels, systemDistanceInExtents };

    for (const runtime of this.objectRuntimes.values()) {
      const object = runtime.definition;
      if (
        isAtlasMarker(object) ||
        object.type === "spacecraft" ||
        object.type === "inferred-region" ||
        !isObjectInL1System(object, selectedSystemId)
      ) {
        continue;
      }
      const position = formation?.definition.id === object.id
        ? formation.position
        : this.getObjectDisplayPosition(object);
      const distance = cameraPosition.distanceTo(position);
      const referenceRadius = getDisplayRadius(object, this.scaleMode);
      const radius = getSolarFigureBoundingRadius(object, referenceRadius);
      if (object.id === selected?.id) {
        bodyDiameterPixels = projectedStellarDiameterPixels(
          radius,
          distance,
          this.camera.fov,
          viewportHeight,
        );
      }

      if (object.id !== selectedSystemId) continue;
      let extent = Math.max(radius * 8, 0.02);
      for (const child of this.objectRuntimes.values()) {
        if (
          child.definition.id === object.id ||
          !isObjectInL1System(child.definition, selectedSystemId)
        ) {
          continue;
        }
        const childPosition = this.getObjectDisplayPosition(child.definition);
        extent = Math.max(
          extent,
          position.distanceTo(childPosition) +
            getSolarFigureBoundingRadius(
              child.definition,
              getDisplayRadius(child.definition, this.scaleMode),
            ),
        );
      }
      const distanceInExtents = distance / extent;
      systemDistanceInExtents = distanceInExtents;
    }

    return { bodyDiameterPixels, systemDistanceInExtents };
  }

  private updateHumanMadeObjectVisibility() {
    for (const runtime of this.objectRuntimes.values()) {
      if (runtime.definition.type !== "spacecraft") continue;
      const visible =
        isLocalSolarLevel(this.atlasLevel) &&
        this.localStellarSystemId === "sun" &&
        this.humanMadeObjectsVisible;
      runtime.mesh.visible = visible;
      runtime.pickProxy.visible = visible;
      runtime.label.visible = visible;
    }
    this.updateSpacecraftVisuals();
    if (!this.humanMadeObjectsVisible) this.options.onHoverChange?.(null);
  }

  private updateSolarInteractivity() {
    const localSolar = isLocalSolarLevel(this.atlasLevel) && this.localStellarSystemId === "sun";
    for (const runtime of this.objectRuntimes.values()) {
      const object = runtime.definition;
      if (object.type === "moon") {
        const visible =
          localSolar &&
          (this.atlasLevel === "planetary" || this.atlasLevel === "body") &&
          this.isObjectInLocalSystem(object) &&
          this.isCategorizedSolarObjectVisible(object);
        runtime.mesh.visible = visible;
        runtime.axis.visible = visible && this.axesVisible && hasSolarRotationAxis(object.id);
        if (runtime.atmosphere) {
          runtime.atmosphere.mesh.visible = visible && this.atmospheresVisible;
        }
        if (runtime.rings) runtime.rings.visible = visible;
      }
      if (usesOuterSolarRegionRenderer(object.id)) {
        runtime.pickProxy.visible = false;
        continue;
      }
      if (!this.isCategorizedSolarObjectVisible(object)) {
        runtime.pickProxy.visible = false;
        continue;
      }
      let interactive: boolean;
      if (!localSolar) {
        interactive = object.id === "sun";
      } else if (object.type === "spacecraft") {
        interactive = shouldEnableSpacecraftPicking({
          atlasLevel: this.atlasLevel,
          humanMadeObjectsVisible: this.humanMadeObjectsVisible,
          localStellarSystemId: this.localStellarSystemId,
        });
      } else if (this.atlasLevel === "body") {
        interactive = object.id === this.selectedId || object.id === this.localSystemId;
      } else if (this.atlasLevel === "planetary") {
        interactive = this.isObjectInLocalSystem(object);
      } else {
        interactive = object.type !== "moon";
      }
      runtime.pickProxy.visible = interactive;
    }
  }

  private updateAtlasTransition(elapsedSeconds: number) {
    const absoluteCamera = this.getAbsoluteCameraPosition();
    const hostPosition = this.getCurrentStellarHostPosition();
    const distance = hostPosition
      ? absoluteCamera.distanceTo(hostPosition)
      : absoluteCamera.length();
    const distanceFromGalacticCentre = getDistanceFromGalacticCentre(absoluteCamera);
    const atlasGalaxy = this.galaxyRuntimes.get(this.hostChain.galaxyId);
    const distanceFromAtlasGalaxy = atlasGalaxy
      ? absoluteCamera.distanceTo(atlasGalaxy.position)
      : distanceFromGalacticCentre;
    const galaxyDistances = getGalaxyFrameDistances(
      this.hostChain.galaxyId,
      atlasGalaxy ? getGalaxyDiameterDisplayUnits(atlasGalaxy.definition) : 0,
    );
    const solarStellarTarget = atlasBlendForDistance(distance);
    const solarStellarNext = dampAtlasTransition(
      this.solarStellarTransition,
      solarStellarTarget,
      elapsedSeconds,
    );
    const galacticTarget = atlasBlendForDistance(distance, 900_000_000, 3_200_000_000);
    const stellarGalacticNext = dampAtlasTransition(
      this.stellarGalacticTransition,
      galacticTarget,
      elapsedSeconds,
      0.35,
    );
    const localGroupTarget = atlasBlendForDistance(
      distanceFromAtlasGalaxy,
      galaxyDistances.enterDistance,
      galaxyDistances.exitDistance *
        (this.hostChain.galaxyId === "small-magellanic-cloud" ? 1 : 1.3),
    );
    const galacticLocalGroupNext = dampAtlasTransition(
      this.galacticLocalGroupTransition,
      localGroupTarget,
      elapsedSeconds,
      0.45,
    );
    const localVolumeTarget = atlasBlendForDistance(
      distanceFromGalacticCentre,
      LOCAL_VOLUME_LEVEL_EXIT_DISTANCE,
      LOCAL_VOLUME_LEVEL_ENTER_DISTANCE * 1.2,
    );
    const localGroupLocalVolumeNext = dampAtlasTransition(
      this.localGroupLocalVolumeTransition,
      localVolumeTarget,
      elapsedSeconds,
      0.55,
    );
    const clusterScaleTarget = getClusterScaleTransition(
      absoluteCamera.length() / PARSEC_DISPLAY_UNITS / 1_000_000,
    ).progress;
    const localVolumeClusterNext = dampAtlasTransition(
      this.localVolumeClusterTransition,
      clusterScaleTarget,
      elapsedSeconds,
      0.65,
    );
    const quasarDistance = this.quasarFrameDistance(absoluteCamera);
    const viewCoverageMpc = getViewportCoverageMpc(quasarDistance ?? absoluteCamera.length(), this.camera.fov);
    const superclusterTarget = getSuperclusterBasinTransition(viewCoverageMpc).progress;
    if (this.atlasLevel === "galaxy-cluster" || superclusterTarget > 0) {
      void this.superclusterBasinLayer.preload();
      this.ensureDeferredBackground(this.l8WorldSphere);
    }
    const clusterSuperclusterNext = dampAtlasTransition(
      this.clusterSuperclusterTransition,
      superclusterTarget,
      elapsedSeconds,
      0.75,
    );
    if (shouldPreloadNearbyCosmicWeb(viewCoverageMpc)) {
      void this.nearbyCosmicWebLayer.preload();
    }
    const cosmicWebTarget =
      this.nearbyCosmicWebLayer.getLoadState().status === "ready"
        ? getNearbyCosmicWebTransition(viewCoverageMpc).progress
        : 0;
    const superclusterCosmicWebNext = dampAtlasTransition(
      this.superclusterCosmicWebTransition,
      cosmicWebTarget,
      elapsedSeconds,
      0.85,
    );
    if (shouldPreloadCosmologicalSurvey(viewCoverageMpc)) {
      void this.cosmologicalSurveyLayer.preload();
    }
    const cosmologicalSurveyTarget =
      this.cosmologicalSurveyLayer.getLoadState().status === "ready"
        ? getCosmologicalSurveyTransition(viewCoverageMpc).progress
        : 0;
    const cosmicWebSurveyNext = dampAtlasTransition(
      this.cosmicWebSurveyTransition,
      cosmologicalSurveyTarget,
      elapsedSeconds,
      0.95,
    );
    const observableUniverseDistanceMpc =
      absoluteCamera.length() / PARSEC_DISPLAY_UNITS / 1_000_000;
    if (shouldPreloadObservableUniverse(observableUniverseDistanceMpc)) {
      void this.observableUniverseLayer.preload();
    }
    const observableUniverseTarget =
      this.observableUniverseLayer.getLoadState().status === "ready"
        ? getObservableUniverseTransition(observableUniverseDistanceMpc).progress
        : 0;
    const surveyUniverseNext = dampAtlasTransition(
      this.surveyUniverseTransition,
      observableUniverseTarget,
      elapsedSeconds,
      1.05,
    );
    this.cameraTransitionProgress = {
      solar: solarStellarTarget,
      stellar: galacticTarget,
      galactic: localGroupTarget,
      "local-group": localVolumeTarget,
      "local-volume": clusterScaleTarget,
      "galaxy-cluster": superclusterTarget,
      "supercluster-basin": cosmicWebTarget,
      "nearby-cosmic-web": cosmologicalSurveyTarget,
      "cosmological-survey": observableUniverseTarget,
    };
    if (
      Math.abs(solarStellarNext.progress - this.solarStellarTransition.progress) < 0.00001 &&
      Math.abs(stellarGalacticNext.progress - this.stellarGalacticTransition.progress) < 0.00001 &&
      Math.abs(galacticLocalGroupNext.progress - this.galacticLocalGroupTransition.progress) <
        0.00001 &&
      Math.abs(localGroupLocalVolumeNext.progress - this.localGroupLocalVolumeTransition.progress) <
        0.00001 &&
      Math.abs(localVolumeClusterNext.progress - this.localVolumeClusterTransition.progress) <
        0.00001 &&
      Math.abs(clusterSuperclusterNext.progress - this.clusterSuperclusterTransition.progress) <
        0.00001 &&
      Math.abs(superclusterCosmicWebNext.progress - this.superclusterCosmicWebTransition.progress) <
        0.00001 &&
      Math.abs(cosmicWebSurveyNext.progress - this.cosmicWebSurveyTransition.progress) < 0.00001 &&
      Math.abs(surveyUniverseNext.progress - this.surveyUniverseTransition.progress) < 0.00001
    ) {
      return;
    }

    this.solarStellarTransition = solarStellarNext;
    this.stellarGalacticTransition = stellarGalacticNext;
    this.galacticLocalGroupTransition = galacticLocalGroupNext;
    this.localGroupLocalVolumeTransition = localGroupLocalVolumeNext;
    this.localVolumeClusterTransition = localVolumeClusterNext;
    this.clusterSuperclusterTransition = clusterSuperclusterNext;
    this.superclusterCosmicWebTransition = superclusterCosmicWebNext;
    this.cosmicWebSurveyTransition = cosmicWebSurveyNext;
    this.surveyUniverseTransition = surveyUniverseNext;
    if (!isLocalSolarLevel(this.atlasLevel)) {
      this.localAtlasTransition = null;
    }
    this.updateSkyAppearance();
    this.updateStellarAppearance();
    this.updateGalaxyObjects();
    this.updateSuperclusterBasinLayer();
    this.updateNearbyCosmicWebLayer();
    this.updateCosmologicalSurveyLayer();
    this.updateObservableUniverseLayer();
    if (this.provenanceMode) this.updateProvenanceAppearance();
  }

  private updateOrbitVisibility() {
    const cameraPosition = this.getAbsoluteCameraPosition().clone();
    const selected = SOLAR_OBJECTS_BY_ID.get(this.selectedId);
    const solarWeight =
      this.localAtlasTransition?.from === "planetary" && this.localAtlasTransition.to === "solar"
        ? getAtlasLevelWeight(this.localAtlasTransition, "solar")
        : this.atlasLevel === "solar"
          ? 1
          : 0;
    const planetaryWeight =
      this.localAtlasTransition &&
      (this.localAtlasTransition.from === "planetary" ||
        this.localAtlasTransition.to === "planetary")
        ? getAtlasLevelWeight(this.localAtlasTransition, "planetary")
        : this.atlasLevel === "planetary"
          ? 1
          : 0;
    for (const child of [...this.orbitsRoot.children, ...this.orbitTrailsRoot.children]) {
      if (child.userData.catalogSatelliteTrailBatch) {
        const selectedMoon = SOLAR_OBJECTS_BY_ID.get(this.selectedId);
        this.setMoonTrailFadeTarget(
          child,
          this.orbitTrailsVisible &&
            selectedMoon?.type === "moon" &&
            isMinorSatellite(selectedMoon.id) === true &&
            shouldShowMoonTrail({
              atlasLevel: this.atlasLevel,
              cameraMode: this.controller.mode,
              localSystemId: this.localSystemId,
              moonClass: "minor",
              objectId: selectedMoon.id,
              parentId: getSolarNavigationHostId(selectedMoon.id),
              selectedId: this.selectedId,
              timePaused: this.timePaused,
            }),
        );
        continue;
      }
      const objectId = child.userData.objectId as string | undefined;
      const object = objectId ? SOLAR_OBJECTS_BY_ID.get(objectId) : undefined;
      if (!object) continue;

      const base = Number(child.userData.baseOpacity ?? 1);
      const opacity = child.userData.orbitTrail
        ? base
        : orbitGuideOpacity(base, object.id === this.selectedId);
      if (!child.userData.orbitTrail && child instanceof LineSegments && !Array.isArray(child.material)) {
        child.material.opacity = opacity;
      }

      if (child.userData.spacecraftOrbitGuide) {
        const centreId = child.userData.parentId as "earth" | "sun";
        child.visible =
          this.orbitsVisible &&
          this.isCategorizedSolarObjectVisible(object) &&
          shouldShowOrbitalObservatoryPath({
            atlasLevel: this.atlasLevel,
            centreId,
            humanMadeObjectsVisible: this.humanMadeObjectsVisible,
            localStellarSystemId: this.localStellarSystemId,
            localSystemId: this.localSystemId,
          });
        continue;
      }

      if (object.type === "moon" && child.userData.orbitTrail) {
        this.setMoonTrailFadeTarget(
          child,
          this.orbitTrailsVisible &&
            this.isCategorizedSolarObjectVisible(object) &&
            shouldShowMoonTrail({
              atlasLevel: this.atlasLevel,
              cameraMode: this.controller.mode,
              localSystemId: this.localSystemId,
              moonClass: isMajorSatellite(object.id) ? "major" : "minor",
              objectId: object.id,
              parentId: getSolarNavigationHostId(object.id),
              selectedId: this.selectedId,
              timePaused: this.timePaused,
            }),
        );
        continue;
      }

      const layerVisible = child.userData.orbitTrail ? this.orbitTrailsVisible : this.orbitsVisible;
      if (!layerVisible) {
        child.visible = false;
        continue;
      }

      if (!this.isCategorizedSolarObjectVisible(object)) {
        child.visible = false;
        continue;
      }

      if (object.type === "asteroid") {
        child.visible = object.id === this.selectedId;
        continue;
      }
      if (object.type === "comet" && object.id !== this.selectedId) {
        child.visible = false;
        continue;
      }
      if (object.type !== "moon") {
        // Preserve spatial continuity into L1 by retaining the host planet's
        // heliocentric path at a quieter opacity. Other L2 paths cross-fade out.
        const contextOpacity = getOrbitLocalContextOpacity({
          atlasLevel: this.atlasLevel,
          localSystemId: this.localSystemId,
          objectId: object.id,
          objectType: object.type,
          orbitTrail: child.userData.orbitTrail === true,
          parentId: getSolarTopologyParentId(object.id),
          planetaryWeight,
          selectedId: this.selectedId,
          selectedType: selected?.type,
          solarWeight,
          nearParent: false,
        });
        if (child instanceof LineSegments || child instanceof Mesh) {
          const materials = Array.isArray(child.material) ? child.material : [child.material];
          for (const material of materials) material.opacity = opacity * contextOpacity;
        }
        child.visible = contextOpacity > 0.001;
        continue;
      }
      if (this.atlasLevel !== "planetary" && this.atlasLevel !== "body") {
        child.visible = false;
        continue;
      }

      // Orbit-guide density remains contextual and independent from trail policy.
      const parentId = getSolarNavigationHostId(object.id);
      const parent = parentId ? SOLAR_OBJECTS_BY_ID.get(parentId) : undefined;
      const nearParent =
        parent &&
        cameraPosition.distanceTo(this.getObjectDisplayPosition(parent)) <
          Math.max(getDisplayOrbitRadius(object, this.scaleMode) * 4, 3);
      child.visible = shouldShowOrbitInLocalContext({
        atlasLevel: this.atlasLevel,
        objectMoonClass: isMajorSatellite(object.id) ? "major" : "minor",
        objectId: object.id,
        objectType: object.type,
        parentId,
        selectedId: this.selectedId,
        selectedMoonClass:
          selected?.type === "moon"
            ? isMajorSatellite(selected.id)
              ? "major"
              : "minor"
            : undefined,
        selectedParentId: selected ? getSolarNavigationHostId(selected.id) : undefined,
        selectedType: selected?.type,
        nearParent: Boolean(nearParent),
      });
    }

    const focalLength = this.container.clientHeight / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
    for (const guide of this.orbitsRoot.children) {
      if (!guide.visible || !(guide instanceof LineSegments)) continue;
      const radius = guide.userData.orbitGuideRadius;
      if (typeof radius !== "number") continue;
      if (isCometId(String(guide.userData.objectId))) {
        const segments = guide.geometry.getAttribute("position").count - 1;
        const { start, count } = getCometOrbitGuideDrawRange(segments);
        guide.geometry.setDrawRange(start, count);
        continue;
      }
      const { start, count } = getOrbitGuideDrawRange(
        guide.geometry.getAttribute("position").count - 1,
        radius,
        guide.position.distanceTo(this.camera.position),
        focalLength,
      );
      guide.geometry.setDrawRange(start, count);
    }
  }

  private isDwarfPlanetLayerObject(object: CatalogObject) {
    return object.type === "dwarf-planet" || PLUTO_SYSTEM_OBJECT_IDS.has(object.id);
  }

  private isDwarfPlanetLayerObjectVisible(object: CatalogObject) {
    return !this.isDwarfPlanetLayerObject(object) || this.dwarfPlanetsVisible;
  }

  private isCategorizedSolarObjectVisible(object: CatalogObject) {
    return (
      this.isDwarfPlanetLayerObjectVisible(object) &&
      (!isCometId(object.id) ||
        (this.cometsVisible && Boolean(getCometState(object.id, this.getSolarModelTimeMs())))) &&
      (object.type !== "trans-neptunian" || this.transNeptunianObjectsVisible) &&
      (!isSpacecraftId(object.id) ||
        Boolean(getSpacecraftState(object.id, this.getSolarModelTimeMs())))
    );
  }

  private getMarkerRadius(object: CatalogObject) {
    const runtime = this.objectRuntimes.get(object.id);
    const radius =
      this.scaleMode === "overview"
        ? runtime
          ? Math.max(runtime.mesh.scale.x, runtime.mesh.scale.y, runtime.mesh.scale.z)
          : getSolarFigureBoundingRadius(object, getDisplayRadius(object, this.scaleMode))
        : getSolarFigureBoundingRadius(object, getDisplayRadius(object, this.scaleMode));
    return getSelectionCursorRadius(radius, runtime?.pickProxy.scale.x ?? 0);
  }

  private getPickRadius(renderedRadius: number, distance: number, object: CatalogObject) {
    const viewportHeight = Math.max(this.container.clientHeight, 1);
    const worldUnitsPerPixel =
      (distance * 2 * Math.tan((this.camera.fov * Math.PI) / 360)) / viewportHeight;
    const minimumHitRadiusPixels =
      object.type === "spacecraft"
        ? getSpacecraftPickRadiusPixels(object.id)
        : isAtlasMarker(object)
          ? 8
          : 5;
    const pixelHitRadius = worldUnitsPerPixel * minimumHitRadiusPixels;
    return Math.max(renderedRadius * 1.3, pixelHitRadius, 1e-10);
  }

  private createSelectionRing() {
    const ring = new Mesh(
      new RingGeometry(0.97, 1, 64),
      applyLocalObjectPrecision(
        new MeshBasicNodeMaterial({
          color: new Color("#d9fbff"),
          transparent: true,
          opacity: 0.78,
          depthTest: false,
          side: DoubleSide,
        }),
      ),
    );
    ring.renderOrder = 10;
    return ring;
  }

  private createHoldProgressIndicator(): HoldProgressIndicator {
    const root = new Group();
    const track = new Mesh(
      new RingGeometry(
        HOLD_PROGRESS_INNER_RADIUS,
        HOLD_PROGRESS_OUTER_RADIUS,
        HOLD_PROGRESS_SEGMENTS,
      ),
      new MeshBasicMaterial({
        color: new Color("#67efff"),
        transparent: true,
        opacity: 0.14,
        depthTest: false,
        depthWrite: false,
        side: DoubleSide,
      }),
    );
    const positions: number[] = [];
    const innerRadius = HOLD_PROGRESS_INNER_RADIUS;
    const outerRadius = HOLD_PROGRESS_OUTER_RADIUS;

    for (let index = 0; index < HOLD_PROGRESS_SEGMENTS; index += 1) {
      const start = Math.PI / 2 - (index / HOLD_PROGRESS_SEGMENTS) * Math.PI * 2;
      const end = Math.PI / 2 - ((index + 1) / HOLD_PROGRESS_SEGMENTS) * Math.PI * 2;
      const innerStart = [Math.cos(start) * innerRadius, Math.sin(start) * innerRadius, 0.002];
      const outerStart = [Math.cos(start) * outerRadius, Math.sin(start) * outerRadius, 0.002];
      const innerEnd = [Math.cos(end) * innerRadius, Math.sin(end) * innerRadius, 0.002];
      const outerEnd = [Math.cos(end) * outerRadius, Math.sin(end) * outerRadius, 0.002];
      positions.push(
        ...innerStart,
        ...outerStart,
        ...outerEnd,
        ...innerStart,
        ...outerEnd,
        ...innerEnd,
      );
    }

    const arcGeometry = new BufferGeometry();
    arcGeometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    arcGeometry.setDrawRange(0, 0);
    const arc = new Mesh(
      arcGeometry,
      new MeshBasicMaterial({
        color: new Color("#d9fbff"),
        transparent: true,
        opacity: 0.96,
        depthTest: false,
        depthWrite: false,
        side: DoubleSide,
      }),
    );
    track.renderOrder = 11;
    arc.renderOrder = 12;
    root.visible = false;
    root.add(track, arc);
    return { root, arc };
  }

  private createLabel(name: string) {
    return createAtlasLabelSprite(name);
  }

  private createAxis(id: string, axialTiltDegrees: number) {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute([0, -1.65, 0, 0, 1.65, 0], 3));
    const axis = new LineSegments(
      geometry,
      new LineBasicMaterial({
        color: new Color(id === "earth" ? "#74dcff" : "#9cb4c7"),
        transparent: true,
        opacity: 0.72,
        depthTest: true,
      }),
    );
    axis.quaternion.setFromAxisAngle(TILT_AXIS, (axialTiltDegrees * Math.PI) / 180);
    axis.renderOrder = 7;
    return axis;
  }

  private createSkySphere() {
    const texture = new TextureLoader().load("/assets/gaia-edr3-sky.png", (loaded) => {
      loaded.colorSpace = SRGBColorSpace;
    });
    texture.colorSpace = SRGBColorSpace;
    const sky = new Mesh(
      new SphereGeometry(3_000_000, 64, 32),
      new MeshBasicMaterial({
        map: texture,
        color: new Color(this.scaleMode === "overview" ? "#596875" : "#333d47"),
        side: BackSide,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    sky.quaternion.copy(createGaiaSkyQuaternion());
    sky.frustumCulled = false;
    sky.renderOrder = -20;
    return sky;
  }

  private createDeepSpaceSphere() {
    return this.createBackgroundCube(DEEP_SPACE_BACKGROUND_CUBE_URLS);
  }

  private createL8WorldSphere() {
    return this.createBackgroundCube(L8_WORLD_SPHERE_CUBE_URLS, true);
  }

  private ensureDeferredBackground(sky: Mesh) {
    const urls = sky.userData.deferredBackgroundUrls as readonly string[] | undefined;
    if (!urls) return;
    delete sky.userData.deferredBackgroundUrls;
    const materials = Array.isArray(sky.material) ? sky.material : [sky.material];
    let loadedFaces = 0;
    materials.forEach((material, index) => {
      if (!(material instanceof MeshBasicMaterial)) return;
      const texture = new TextureLoader().load(urls[index], () => {
        if (++loadedFaces === urls.length && !this.disposed) {
          sky.userData.backgroundReady = true;
          this.updateSkyAppearance();
        }
      });
      texture.colorSpace = SRGBColorSpace;
      material.map = texture;
      material.needsUpdate = true;
    });
  }

  private createBackgroundCube(urls: readonly string[], deferred = false) {
    const materials = urls.map((url) => {
      const texture = deferred
        ? null
        : new TextureLoader().load(url, (loaded) => {
            loaded.colorSpace = SRGBColorSpace;
          });
      if (texture) texture.colorSpace = SRGBColorSpace;
      return new MeshBasicMaterial({
        map: texture,
        color: new Color("#ffffff"),
        side: BackSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      });
    });
    const sky = new Mesh(new BoxGeometry(5_900_000, 5_900_000, 5_900_000), materials);
    sky.quaternion.copy(createGaiaSkyQuaternion());
    sky.frustumCulled = false;
    sky.visible = false;
    sky.renderOrder = -21;
    if (deferred) {
      sky.userData.deferredBackgroundUrls = urls;
      sky.userData.backgroundReady = false;
    }
    return sky;
  }

  private createAsteroidBelt() {
    const positions: number[] = [];
    const pointCount = 3_500;
    let seed = 0x5f3759df;
    const random = () => {
      seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
      return seed / 0x1_0000_0000;
    };

    while (positions.length / 3 < pointCount) {
      const semimajorAxisAu = 2.08 + random() * 1.22;
      const inGap = [2.5, 2.82, 2.95].some(
        (gap) => Math.abs(semimajorAxisAu - gap) < 0.018 + random() * 0.012,
      );
      if (inGap) continue;

      const eccentricity = random() * 0.18;
      const anomaly = random() * Math.PI * 2;
      const radius =
        ((semimajorAxisAu * AU_KM) / DISPLAY_UNIT_KM) *
        ((1 - eccentricity * eccentricity) / (1 + eccentricity * Math.cos(anomaly)));
      const inclination = (random() - 0.5) * (random() < 0.94 ? 0.18 : 0.42);
      const x = Math.cos(anomaly) * radius;
      const eclipticY = Math.sin(anomaly) * radius;
      const eclipticZ = Math.sin(inclination) * radius;
      positions.push(x, eclipticZ, -eclipticY);
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    const belt = new Points(
      geometry,
      new PointsMaterial({
        color: new Color("#aa9f8b"),
        size: 1.25,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
    );
    belt.visible = this.smallBodiesVisible;
    belt.userData.status = "Simulated density context; points are not catalog objects";
    return belt;
  }

  private createKuiperBelt() {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(createKuiperPopulation(), 3));
    const material = new PointsMaterial({
      color: new Color("#8eb7d1"),
      size: 1.2,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    material.userData.baseOpacity = 0.44;
    const belt = new Points(geometry, material);
    belt.frustumCulled = false;
    belt.userData.status =
      "Simulated Kuiper/scattered-disk density; points are not catalog objects";
    return belt;
  }

  private createHeliosphere() {
    const root = new Group();
    const flowDirection = rendererDirection(
      eclipticPositionKm(
        1,
        INTERSTELLAR_FLOW_DIRECTION.eclipticLongitudeDegrees,
        INTERSTELLAR_FLOW_DIRECTION.eclipticLatitudeDegrees,
      ),
    );
    root.add(
      this.createHeliosphereBoundary(
        HELIOSPHERE_MODEL.terminationShockNoseAu,
        HELIOSPHERE_MODEL.terminationShockTailAu,
        HELIOSPHERE_MODEL.terminationShockTransverseAu,
        flowDirection,
        "#4fc8ff",
        0.055,
      ),
      this.createHeliosphereBoundary(
        HELIOSPHERE_MODEL.heliopauseNoseAu,
        HELIOSPHERE_MODEL.heliopauseTailAu,
        HELIOSPHERE_MODEL.heliopauseTransverseAu,
        flowDirection,
        "#7c6dff",
        0.045,
      ),
    );

    for (const mission of VOYAGER_MISSIONS) {
      const current = rendererPosition(
        eclipticPositionKm(
          mission.distanceAu,
          mission.eclipticLongitudeDegrees,
          mission.eclipticLatitudeDegrees,
        ),
      );
      const direction = current.clone().normalize();
      const milestones = [mission.terminationShockAu, mission.heliopauseAu].flatMap(
        (distanceAu) => {
          const point = direction.clone().multiplyScalar(distanceAu * AU_DISPLAY_UNITS);
          return [point.x, point.y, point.z];
        },
      );
      const markerGeometry = new BufferGeometry();
      markerGeometry.setAttribute("position", new Float32BufferAttribute(milestones, 3));
      const markerMaterial = new PointsMaterial({
        color: new Color(mission.color),
        size: 5,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      markerMaterial.userData.baseOpacity = 0.9;
      root.add(new Points(markerGeometry, markerMaterial));
    }

    root.userData.status = "Derived false-colour model; Voyager crossing points are measured";
    return root;
  }

  private createHeliosphereBoundary(
    noseAu: number,
    tailAu: number,
    transverseAu: number,
    direction: Vector3,
    color: string,
    opacity: number,
  ) {
    const material = new MeshBasicMaterial({
      color: new Color(color),
      transparent: true,
      opacity,
      side: DoubleSide,
      depthWrite: false,
      wireframe: true,
    });
    material.userData.baseOpacity = opacity;
    const boundary = new Mesh(new SphereGeometry(1, 44, 24), material);
    const axialRadius = (noseAu + tailAu) * 0.5 * AU_DISPLAY_UNITS;
    boundary.scale.set(
      axialRadius,
      transverseAu * AU_DISPLAY_UNITS,
      transverseAu * AU_DISPLAY_UNITS,
    );
    boundary.quaternion.setFromUnitVectors(new Vector3(1, 0, 0), direction);
    boundary.position.addScaledVector(direction, (noseAu - tailAu) * 0.5 * AU_DISPLAY_UNITS);
    // Scientific context layers are never navigation targets. Keep the shell
    // inert even if a future picker traverses the scene recursively.
    boundary.raycast = () => {};
    boundary.renderOrder = 1;
    return boundary;
  }

  private createOortCloud() {
    const root = new Group();
    const clouds = createOortPointClouds();
    for (const [positions, color, size, opacity] of [
      [clouds.inner, "#7f9fd1", 1.15, 0.24],
      [clouds.outer, "#a5b8dc", 1, 0.18],
    ] as const) {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
      const material = new PointsMaterial({
        color: new Color(color),
        size,
        sizeAttenuation: false,
        transparent: true,
        opacity,
        depthWrite: false,
      });
      material.userData.baseOpacity = opacity;
      const points = new Points(geometry, material);
      points.frustumCulled = false;
      root.add(points);
    }
    root.userData.status = "Inferred probability field; particles are not observed bodies";
    return root;
  }

  private updateOuterSolarLayers() {
    const distance = this.getAbsoluteCameraPosition().length();
    const solarLayerOpacity =
      isLocalSolarLevel(this.atlasLevel) && this.localStellarSystemId === "sun" ? 1 : 0;
    const modelOpacity = this.reconstructionVisible ? 1 : 0;
    this.applyLayerOpacity(
      this.kuiperBelt,
      this.kuiperBeltVisible
        ? getOuterLayerOpacity("kuiper", distance) * solarLayerOpacity * modelOpacity
        : 0,
    );
    this.applyLayerOpacity(
      this.heliosphereRoot,
      this.heliosphereVisible
        ? getOuterLayerOpacity("heliosphere", distance) * solarLayerOpacity * modelOpacity
        : 0,
    );
    const oortOpacity = this.oortCloudVisible
      ? getOuterLayerOpacity("oort", distance) * solarLayerOpacity * modelOpacity
      : 0;
    this.applyLayerOpacity(this.oortCloudRoot, oortOpacity);
  }

  private applyLayerOpacity(object: Group | Points, opacity: number) {
    object.visible = opacity > 0.002;
    object.traverse((child) => {
      if (!(child instanceof Mesh || child instanceof LineSegments || child instanceof Points)) {
        return;
      }
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
        const baseOpacity = Number(material.userData.baseOpacity ?? 1);
        material.opacity = baseOpacity * opacity;
      }
    });
  }

  private updateSkyAppearance() {
    if (this.l11BonusActive) {
      this.skySphere.visible = false;
      this.deepSpaceSphere.visible = false;
      this.l8WorldSphere.visible = false;
      return;
    }
    const solarStellarTransition =
      this.stellarFrameTransition?.transition ?? this.solarStellarTransition;
    const skyOpacities = getAtlasSkyOpacities(
      this.scaleMode === "overview",
      solarStellarTransition.toWeight,
      this.stellarGalacticTransition.toWeight,
    );
    const externalGalaxyFrame =
      this.atlasLevel === "galactic" && this.hostChain.galaxyId !== "milky-way";
    const l8WorldSphereWeight =
      shouldUseL8WorldSphere(this.atlasLevel) &&
      this.l8WorldSphere.userData.backgroundReady !== false
        ? this.clusterSuperclusterTransition.toWeight *
          this.superclusterCosmicWebTransition.fromWeight
        : 0;
    const cosmologicalSurveyBackdropWeight = getCosmologicalSurveyBackdropWeight(
      this.cosmicWebSurveyTransition.toWeight,
    );
    const material = this.skySphere.material;
    if (material instanceof MeshBasicMaterial) {
      material.color.set(this.scaleMode === "overview" ? "#596875" : "#333d47");
      material.opacity = externalGalaxyFrame ? 0 : skyOpacities.gaiaSky;
      this.skySphere.visible = material.opacity > 0.002;
    }
    const deepSpaceMaterials = Array.isArray(this.deepSpaceSphere.material)
      ? this.deepSpaceSphere.material
      : [this.deepSpaceSphere.material];
    for (const deepSpaceMaterial of deepSpaceMaterials) {
      if (!(deepSpaceMaterial instanceof MeshBasicMaterial)) continue;
      // Expose for the active nucleus. A bright generic backdrop masks the faint optical jet.
      const quasarExposure = externalGalaxyFrame && this.hostChain.galaxyId === QUASAR_HOST.id ? 0.12 : 1;
      const brightness = this.atlasVisualSettings.deepSpace.brightness * quasarExposure;
      deepSpaceMaterial.color.setRGB(brightness, brightness, brightness);
      deepSpaceMaterial.opacity =
        (externalGalaxyFrame ? 1 : skyOpacities.deepSpace) *
        (1 - l8WorldSphereWeight) *
        cosmologicalSurveyBackdropWeight;
    }
    this.deepSpaceSphere.visible =
      (externalGalaxyFrame || skyOpacities.deepSpace > 0.002) &&
      l8WorldSphereWeight < 0.998 &&
      cosmologicalSurveyBackdropWeight > 0.002;

    const l8Materials = Array.isArray(this.l8WorldSphere.material)
      ? this.l8WorldSphere.material
      : [this.l8WorldSphere.material];
    for (const l8Material of l8Materials) {
      if (!(l8Material instanceof MeshBasicMaterial)) continue;
      const brightness = this.atlasVisualSettings.deepSpace.brightness * L8_WORLD_SPHERE_BRIGHTNESS;
      l8Material.color.setRGB(brightness, brightness * 0.91, brightness * 0.78);
      l8Material.opacity = L8_WORLD_SPHERE_OPACITY * l8WorldSphereWeight;
    }
    this.l8WorldSphere.visible = l8WorldSphereWeight > 0.002;
  }

  private updateStellarAppearance() {
    this.updateRichCatalogueStarAppearance();
    const visual = this.scaleMode === "overview";
    for (const runtime of this.stellarRuntimes.values()) {
      runtime.visual?.setTint(runtime.definition.id === MEOWSA_STAR_ID
        ? getMeowsaStarColor()
        : getStellarSurfaceColor(runtime.definition, visual));
    }
    const pointSize = getGaiaPointSizePixels(visual);
    const pointOpacity = visual
      ? STREAMED_GAIA_POINT_STYLE.visualOpacity
      : STREAMED_GAIA_POINT_STYLE.scientificOpacity;
    const gaiaWeights = getGaiaCatalogueTransitionWeights(
      this.stellarGalacticTransition.toWeight,
      this.galacticLocalGroupTransition.toWeight,
    );
    const milkyWayHostVisible = this.hostChain.galaxyId === "milky-way";
    const catalogueScaleVisible =
      milkyWayHostVisible &&
      this.atlasLevel !== "local-group" &&
      this.atlasLevel !== "local-volume" &&
      this.atlasLevel !== "galaxy-cluster";
    const catalogueScaleWeight = this.stellarFrameTransition
      ? this.stellarFrameTransition.transition.toWeight
      : isLocalSolarLevel(this.atlasLevel)
        ? 0
        : 1;
    const milkyWayLayerRequested =
      milkyWayHostVisible &&
      this.reconstructionVisible &&
      !isLocalSolarLevel(this.atlasLevel) &&
      (this.atlasLevel === "galactic" ||
        this.atlasLevel === "local-group" ||
        this.atlasLevel === "local-volume" ||
        this.atlasLevel === "galaxy-cluster" ||
        this.stellarGalacticTransition.toWeight > 0.002);
    if (milkyWayLayerRequested) this.ensureMilkyWayVisualLoaded();
    for (const [layer, count, weight] of [
      [this.streamedGaia, this.detailGaiaCount, gaiaWeights.detail],
      [this.overviewGaia, this.overviewGaiaCount, gaiaWeights.overview],
    ] as const) {
      if (!(layer.material instanceof PointsNodeMaterial)) continue;
      layer.material.size = pointSize;
      layer.material.opacity = pointOpacity * weight * catalogueScaleWeight;
      layer.visible = catalogueScaleVisible && count > 0 && layer.material.opacity > 0.002;
    }
    this.unresolvedGaiaFluxFraction = blendGaiaUnresolvedFlux(
      this.detailGaiaUnresolvedFluxFraction,
      this.overviewGaiaUnresolvedFluxFraction,
      this.stellarGalacticTransition.toWeight,
    );
    if (this.galacticDensity.material instanceof PointsMaterial) {
      this.galacticDensity.material.size = visual ? 1.8 : 1.05;
      const unresolvedBoost = Math.sqrt(this.unresolvedGaiaFluxFraction) * 0.18;
      this.galacticDensity.material.opacity =
        ((visual ? 0.34 : 0.2) + unresolvedBoost) *
        getGalacticDensityHandoffWeight(this.stellarGalacticTransition.toWeight) *
        mix(1, 0.72, this.galacticLocalGroupTransition.toWeight);
      this.galacticDensity.visible =
        milkyWayHostVisible &&
        !this.milkyWayVisual &&
        this.reconstructionVisible &&
        !isLocalSolarLevel(this.atlasLevel) &&
        this.galacticDensity.material.opacity > 0.002;
    }
    if (this.milkyWayVisual) {
      const opacity =
        this.stellarGalacticTransition.toWeight *
        mix(1, 0.72, this.galacticLocalGroupTransition.toWeight);
      this.milkyWayVisual.setOpacity?.(opacity);
      this.milkyWayVisual.root.visible = milkyWayLayerRequested && opacity > 0.002;
    }
    const solarAnchorVisibility = getSolarSystemAnchorVisibility(
      this.atlasLevel,
      visual,
    );
    this.solarSystemAnchor.userData.pixelSize = visual ? 9 : 3.2;
    this.solarSystemAnchor.visible = solarAnchorVisibility.marker;
    if (this.solarSystemAnchorHalo.material instanceof SpriteMaterial) {
      this.solarSystemAnchorHalo.userData.pixelSize = 28;
      this.solarSystemAnchorHalo.visible = solarAnchorVisibility.halo;
    }
  }

  private updateRichCatalogueStarAppearance() {
    const visual = this.scaleMode === "overview";
    const coreOpacities = visual
      ? RICH_CATALOGUE_STAR_STYLE.visualCoreOpacities
      : RICH_CATALOGUE_STAR_STYLE.scientificCoreOpacities;
    const haloOpacities = RICH_CATALOGUE_STAR_STYLE.visualHaloOpacities;
    const solarStellarWeight =
      this.stellarFrameTransition?.transition.toWeight ?? this.solarStellarTransition.toWeight;
    const coreBlend = mix(0.55, 1, solarStellarWeight);
    const haloBlend = mix(0.18, 1, solarStellarWeight);
    const l3Brightness = this.atlasVisualSettings.l3Stars.brightness;

    this.stellarSpriteLayers.forEach((layers, index) => {
      if (layers.core.material instanceof MeshBasicMaterial) {
        layers.core.material.opacity = coreOpacities[index] * coreBlend * l3Brightness;
      }
      if (layers.halo.material instanceof MeshBasicMaterial) {
        layers.halo.visible =
          visual &&
          this.atlasLevel !== "local-group" &&
          this.atlasLevel !== "local-volume" &&
          this.atlasLevel !== "galaxy-cluster" &&
          haloBlend > 0.002;
        layers.halo.material.opacity = visual ? haloOpacities[index] * haloBlend * l3Brightness : 0;
      }
    });
  }

  private updateProvenanceAppearance() {
    for (const runtime of this.objectRuntimes.values()) {
      const material = runtime.mesh.material;
      if (material instanceof MeshStandardMaterial) {
        const texture = runtime.surfaceTextures?.[this.scaleMode] ?? null;
        applySurfaceLighting(material, {
          color: this.provenanceMode
            ? PROVENANCE_COLORS[runtime.definition.status]
            : getSolarBodyNaturalMaterialColor(runtime.definition.color, Boolean(texture) && !getIllustrativeMoonSurfaceAsset(runtime.definition, this.scaleMode)),
          texture,
          shadowsVisible: this.shadowsVisible,
        });
      } else if (this.provenanceMode && material instanceof MeshBasicMaterial) {
        material.color.copy(PROVENANCE_COLORS[runtime.definition.status]);
      }
    }

    for (const runtime of this.stellarRuntimes.values()) {
      runtime.visual?.setTint(
        this.provenanceMode
          ? PROVENANCE_COLORS.Derived
          : runtime.definition.id === MEOWSA_STAR_ID
            ? getMeowsaStarColor()
            : getStellarSurfaceColor(runtime.definition, this.scaleMode === "overview"),
      );
    }
    this.updateExoplanetSurfaceLighting();
    for (const layers of this.stellarSpriteLayers) {
      for (const mesh of [layers.core, layers.halo]) {
        if (mesh.material instanceof MeshBasicMaterial) {
          mesh.material.color.copy(
            this.provenanceMode ? PROVENANCE_COLORS.Derived : new Color("#ffffff"),
          );
        }
      }
    }

    for (const points of [this.streamedGaia]) {
      if (!(points.material instanceof PointsNodeMaterial)) continue;
      points.material.colorNode = this.provenanceMode
        ? materialColor
        : points.material.userData.spectralColorNode;
      points.material.color.copy(
        this.provenanceMode ? PROVENANCE_COLORS.Observed : new Color("#ffffff"),
      );
      points.material.needsUpdate = true;
    }
    if (this.galacticDensity.material instanceof PointsMaterial) {
      this.galacticDensity.material.vertexColors = !this.provenanceMode;
      this.galacticDensity.material.color.copy(
        this.provenanceMode ? PROVENANCE_COLORS.Inferred : new Color("#ffffff"),
      );
      this.galacticDensity.material.needsUpdate = true;
    }

    for (const runtime of this.galaxyRuntimes.values()) {
      const color = this.provenanceMode
        ? PROVENANCE_COLORS[runtime.definition.status]
        : new Color(runtime.definition.color);
      if (runtime.mesh.material instanceof MeshBasicMaterial) {
        runtime.mesh.material.color.copy(color);
      }
    }

    this.tintLayerForProvenance(this.asteroidBelt, PROVENANCE_COLORS.Simulated);
    this.tintLayerForProvenance(this.kuiperBelt, PROVENANCE_COLORS.Simulated);
    this.tintLayerForProvenance(this.heliosphereRoot, PROVENANCE_COLORS.Derived);
    this.tintLayerForProvenance(this.oortCloudRoot, PROVENANCE_COLORS.Inferred);
  }

  private syncExoplanetSurfaceTextures() {
    let changed = false;
    for (const runtime of this.exoplanetRuntimes.values()) {
      if (runtime.definition.fictional) continue;
      const active =
        this.scaleMode === "overview" &&
        runtime.mesh.visible &&
        isLocalSolarLevel(this.atlasLevel) &&
        runtime.definition.systemId === this.localStellarSystemId;
      let texture: Texture | null = null;
      if (active) {
        if (!this.exoplanetAppearanceCatalog && !this.exoplanetAppearanceRequest) {
          this.exoplanetAppearanceRequest = loadExoplanetAppearanceCatalog()
            .then((catalog) => {
              if (this.disposed) return;
              this.exoplanetAppearanceCatalog = catalog;
              this.syncExoplanetSurfaceTextures();
            })
            .catch(() => {
              if (this.disposed) return;
              this.exoplanetAppearanceFailed = true;
              this.syncExoplanetSurfaceTextures();
            });
        }
        if (this.exoplanetAppearanceCatalog || this.exoplanetAppearanceFailed) {
          runtime.appearanceChoice ??= this.exoplanetAppearanceCatalog
            ? this.exoplanetAppearanceCatalog.getCataloguedExoplanetAppearance(runtime.definition)
            : resolveExoplanetAppearance(runtime.definition);
          if (runtime.appearanceChoice.assetId)
            texture = this.exoplanetSurfaceTextures.get(runtime.appearanceChoice.assetId);
        }
      }
      if (runtime.illustrativeSurface !== texture) {
        runtime.illustrativeSurface = texture;
        changed = true;
      }
    }
    if (changed) this.updateExoplanetSurfaceLighting();
  }

  private updateExoplanetSurfaceLighting() {
    for (const runtime of this.exoplanetRuntimes.values()) {
      const texture =
        runtime.canonicalSurface ??
        (this.scaleMode === "overview" ? runtime.illustrativeSurface : null);
      const color = this.provenanceMode
        ? PROVENANCE_COLORS.Simulated
        : runtime.canonicalSurface
          ? "#ffffff"
          : runtime.definition.color;
      if (runtime.definition.id === KOTIKA_PLANET_ID) {
        setCatEarShadowsVisible(runtime.mesh, this.shadowsVisible);
      }
      applyExoplanetSurfaceMaterials([runtime.opaqueMaterial, runtime.fadeMaterial], {
        color,
        texture,
        scarletKelvin: this.provenanceMode ? undefined : runtime.appearanceChoice?.scarletKelvin,
        shadowsVisible: this.shadowsVisible && !EXOMOON_SYSTEMS_BY_ID.has(runtime.definition.id),
      });
    }
  }

  private tintLayerForProvenance(root: Group | Points, tint: Color) {
    root.traverse((child) => {
      if (!(child instanceof Mesh || child instanceof LineSegments || child instanceof Points)) {
        return;
      }
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
        if (!("color" in material) || !(material.color instanceof Color)) continue;
        if (typeof material.userData.naturalColor !== "number") {
          material.userData.naturalColor = material.color.getHex();
        }
        material.color.set(this.provenanceMode ? tint : Number(material.userData.naturalColor));
      }
    });
  }

  private constrainSolarCamera(end: Vector3, start?: Vector3) {
    if (this.solarRuntimeDormant) return false;
    const direction = start ? end.clone().sub(start) : undefined;
    const distance = direction?.length() ?? 0;
    if (direction && distance > 0) direction.divideScalar(distance);
    let allowed = distance;
    let corrected = false;
    for (const runtime of this.objectRuntimes.values()) {
      if (isAtlasMarker(runtime.definition) || this.formationHidesSolarObject(runtime.definition.id))
        continue;
      const actor = runtime.definition.id === "mercury" ? this.formationActor : undefined;
      const centre = actor?.getPlanet("mercury")
        ? actor.root.position.clone().add(actor.mercury)
        : runtime.mesh.position;
      const radius = runtime.cameraClearance[this.scaleMode];
      if (start && direction) {
        allowed = limitTravelAtSphere(start, direction, allowed, centre, radius);
      } else if (end.distanceToSquared(centre) < radius * radius) {
        const offset = end.clone().sub(centre);
        if (offset.lengthSq() === 0) offset.copy(SPHERE_NORTH);
        end.copy(centre).add(offset.setLength(radius));
        corrected = true;
      }
    }
    if (start && direction && allowed < distance) {
      end.copy(start).addScaledVector(direction, allowed);
      return true;
    }
    return corrected;
  }

  private preventCameraInsideObjects() {
    if (this.constrainSolarCamera(this.camera.position)) this.controller.syncOrbitAfterCollision();
    if (this.controller.mode !== "flight") return;

    const localCamera = this.camera.position.clone();
    if (this.smallBodyEncounter) {
      const centre = this.getObjectDisplayPosition(this.smallBodyEncounter.object)
        .clone()
        .sub(this.originOffset);
      const minimumDistance = this.smallBodyEncounter.renderRadius * 1.05;
      const offset = localCamera.clone().sub(centre);
      if (offset.lengthSq() < minimumDistance * minimumDistance) {
        if (offset.lengthSq() < 1e-18) offset.copy(SPHERE_NORTH);
        offset.setLength(minimumDistance);
        const corrected = centre.clone().add(offset);
        this.camera.position.copy(corrected);
        localCamera.copy(corrected);
      }
    }
    const stellarCentre = new Vector3();
    const offset = new Vector3();
    for (const runtime of this.stellarRuntimes.values()) {
      const minimumDistance = getStellarFigureBoundingDisplayRadius(runtime.definition) * 1.03;
      stellarCentre.subVectors(runtime.position, this.originOffset);
      offset.subVectors(localCamera, stellarCentre);
      if (offset.lengthSq() >= minimumDistance * minimumDistance) continue;

      if (offset.lengthSq() < 1e-12) offset.copy(SPHERE_NORTH);
      offset.setLength(minimumDistance);
      localCamera.addVectors(stellarCentre, offset);
      this.camera.position.copy(localCamera);
    }
    for (const runtime of this.exoplanetRuntimes.values()) {
      if (!runtime.mesh.visible) continue;
      const minimumDistance = getExoplanetRadiusDisplayUnits(runtime.definition) * 1.03;
      const centre = runtime.position.clone().sub(this.originOffset);
      const offset = localCamera.clone().sub(centre);
      if (offset.lengthSq() >= minimumDistance * minimumDistance) continue;

      if (offset.lengthSq() < 1e-12) offset.copy(SPHERE_NORTH);
      offset.setLength(minimumDistance);
      const corrected = centre.add(offset);
      this.camera.position.copy(corrected);
      localCamera.copy(corrected);
    }
    for (const runtime of this.galacticLandmarkRuntimes.values()) {
      const physicalRadius = getGalacticLandmarkPhysicalRadius(runtime.definition);
      if (physicalRadius <= 0) continue;
      const minimumDistance = physicalRadius * 2.6 * 1.03;
      const centre = runtime.position.clone().sub(this.originOffset);
      const offset = localCamera.clone().sub(centre);
      if (offset.lengthSq() >= minimumDistance * minimumDistance) continue;

      if (offset.lengthSq() < 1e-12) offset.copy(SPHERE_NORTH);
      offset.setLength(minimumDistance);
      const corrected = centre.add(offset);
      this.camera.position.copy(corrected);
      localCamera.copy(corrected);
    }
  }
}

function setObjectScaleFromFigure(object: Object3D, figure: ReturnType<typeof resolveSolarFigure>) {
  const axes = figure.displaySemiAxes;
  object.scale.set(axes.equatorialMajor, axes.polar, axes.equatorialMinor);
}

function getMinimumObjectScale(object: Object3D) {
  return Math.min(Math.abs(object.scale.x), Math.abs(object.scale.y), Math.abs(object.scale.z));
}

// The bounding radius depends on the catalogue figure, not its orbital phase.
const stellarBounds = new WeakMap<StellarObject, number>();

function getStellarFigureBoundingDisplayRadius(object: StellarObject) {
  const cached = stellarBounds.get(object);
  if (cached !== undefined) return cached;
  const radiusSolar = getEstimatedStellarRadiusSolar(object);
  const displayRadius = getEstimatedStellarRadiusDisplayUnits(object);
  const radius = object.rocheFigure
    ? (displayRadius * object.rocheFigure.tipRadiusSolar) / radiusSolar
    : resolveStellarFigure(object.id, radiusSolar, displayRadius).boundingRadius;
  stellarBounds.set(object, radius);
  return radius;
}

function disposeDetachedMilkyWayVisual(visual: MilkyWayComparisonVisual) {
  visual.root.traverse((object) => {
    if (object instanceof Mesh || object instanceof Points) {
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => material.dispose());
    } else if (object instanceof Sprite) {
      object.material.dispose();
    }
  });
  visual.textures.forEach((texture) => texture.dispose());
}

function isLocalVolumeGalaxy(definition: GalaxyObject): definition is LocalVolumeGalaxyObject {
  return "atlasScope" in definition && definition.atlasScope === "local-volume";
}

function orientObservedGalaxyPlate(
  mesh: Mesh,
  definition: LocalVolumeGalaxyObject,
  position: Vector3,
) {
  const radial = position.clone().normalize();
  const north = icrsDistanceToDisplayPosition(
    definition.raDegrees,
    Math.min(89.999, definition.decDegrees + 0.01),
    definition.distanceParsecs,
  ).sub(position);
  north.addScaledVector(radial, -north.dot(radial)).normalize();
  const east = icrsDistanceToDisplayPosition(
    definition.raDegrees + 0.01,
    definition.decDegrees,
    definition.distanceParsecs,
  ).sub(position);
  east.addScaledVector(radial, -east.dot(radial)).normalize();
  mesh.quaternion.setFromRotationMatrix(
    new Matrix4().makeBasis(east.multiplyScalar(-1), north, radial),
  );
}

function seededRandom(key: string) {
  let seed = 2_166_136_261;
  for (let index = 0; index < key.length; index += 1) {
    seed ^= key.charCodeAt(index);
    seed = Math.imul(seed, 16_777_619);
  }
  return () => {
    seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
    return seed / 0x1_0000_0000;
  };
}

function smoothstep(minimum: number, maximum: number, value: number) {
  if (minimum === maximum) return value < minimum ? 0 : 1;
  const normalized = Math.max(0, Math.min(1, (value - minimum) / (maximum - minimum)));
  return normalized * normalized * (3 - 2 * normalized);
}

function stellarColorFromBpRp(bpRp: number | null) {
  if (bpRp == null) return new Color("#eef4ff");
  if (bpRp < 0.2) return new Color("#b9d9ff");
  if (bpRp < 0.8) return new Color("#e1ecff");
  if (bpRp < 1.35) return new Color("#fff1d2");
  if (bpRp < 2.2) return new Color("#ffd09a");
  if (bpRp < 3.2) return new Color("#ff9b68");
  return new Color("#ff7651");
}

function getStellarBrightnessBin(apparentMagnitudeG: number) {
  if (apparentMagnitudeG <= 5) return 0;
  if (apparentMagnitudeG <= 8.5) return 1;
  return 2;
}

function clampModelTime(timestamp: number) {
  return Math.min(Math.max(timestamp, Date.parse(MODEL_START_ISO)), Date.parse(MODEL_END_ISO));
}

function rendererPosition(positionKm: readonly number[]) {
  return new Vector3(positionKm[0], positionKm[2], -positionKm[1]).divideScalar(DISPLAY_UNIT_KM);
}

function rendererDirection(positionKm: readonly number[]) {
  return new Vector3(positionKm[0], positionKm[2], -positionKm[1]).normalize();
}

function normalizeGpuFault(info: unknown) {
  if (typeof info === "string") return { message: info, type: null, reason: null };
  if (!info || typeof info !== "object") {
    return { message: "Unknown GPU fault", type: null, reason: null };
  }
  const record = info as Record<string, unknown>;
  return {
    message: typeof record.message === "string" ? record.message : "Unknown GPU fault",
    type: typeof record.type === "string" ? record.type : null,
    reason: typeof record.reason === "string" ? record.reason : null,
  };
}

function readStoredGpuFault(): { timestamp: string; message: string } | null {
  try {
    const value = JSON.parse(localStorage.getItem("space-travel:last-gpu-fault") ?? "null") as {
      timestamp?: unknown;
      message?: unknown;
    } | null;
    return value && typeof value.timestamp === "string" && typeof value.message === "string"
      ? { timestamp: value.timestamp, message: value.message }
      : null;
  } catch {
    return null;
  }
}

function isAtlasMarker(object: CatalogObject) {
  return (
    object.type === "spacecraft" ||
    object.type === "derived-boundary" ||
    object.type === "inferred-region"
  );
}
