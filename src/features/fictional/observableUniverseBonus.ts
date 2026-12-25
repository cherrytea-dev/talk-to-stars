import type { ObservableUniverseLayerId } from "../cosmology/observableUniverseContract";
import type { AtlasHostChain } from "../atlas/atlasHostChain";
import {
  L11_OBSERVER_EVENT,
  PLANCK_2018_L11_COSMOLOGY,
  type ObservableUniverseRadialMode,
} from "../cosmology/observableUniverseCoordinates";

export const L11_BONUS_SNAPSHOT_SCHEMA_VERSION = 1;

export const L11_BONUS_SCENE_CONTRACT = Object.freeze({
  id: "l11bonus-cats-outside-universe-v1",
  label: "FICTIONAL EASTER EGG",
  atlasLevel: null,
  scientificTelemetry: false,
  searchable: false,
  contributesToCatalogueCounts: false,
  composition: {
    cats: "static-background-image",
    observableUniverse: "planck-smica-textured-rotating-3d-sphere",
    nearToFar: ["viewer", "observable-universe-sphere", "cats-background"],
    rotationControl: "renderer-time-plus-pointer-drag",
    surfaceField: "selected-l11-planck-smica-display",
  },
  catsAsset: {
    id: "l11bonus-four-cats-meme-v1",
    localUrl: "/assets/fictional/l11bonus-four-cats.jpg",
    selectedSourceUrl:
      "https://habrastorage.org/getpro/habr/upload_files/c90/86e/f6c/c9086ef6c8d9a28cfd76eb37b3fe2fdd.jpeg",
    originalReferenceUrl:
      "https://koshka.top/uploads/posts/2021-12/1639837723_2-koshka-top-p-koti-mi-vse-uronili-2.jpg",
    widthPixels: 1280,
    heightPixels: 978,
    byteSize: 229_695,
    sha256: "53a5ae4330370d9aed9d97da6c9899aec0073571cec91098406d61d78f46e425",
    creator: "unknown",
    licence: "not-identified",
    admission:
      "User-selected meme asset; remove or replace if a substantiated rightsholder claim is received.",
  },
  transition: {
    entry: "continue-outward-past-the-l11-display-boundary",
    return: "approach-the-observable-universe-sphere",
    requiresWorkingL11: true,
    productionWiringEnabled: true,
  },
} as const);

type Vector3Tuple = readonly [number, number, number];
type QuaternionTuple = readonly [number, number, number, number];

export interface L11CameraState {
  position: Vector3Tuple;
  quaternion: QuaternionTuple;
  verticalFovDegrees: number;
}

export interface L11ScientificState {
  observerEventId: typeof L11_OBSERVER_EVENT.id;
  cosmologyId: typeof PLANCK_2018_L11_COSMOLOGY.id;
  radialMode: ObservableUniverseRadialMode;
  radialRedshift: number;
  revealProgress: number;
  cmbField: "observed" | "inpainted-display";
  visibleLayerIds: readonly ObservableUniverseLayerId[];
  pointScale: number;
  speed: number;
  camera: L11CameraState;
  selectedObjectId: string | null;
  hostChain: AtlasHostChain;
}

export interface L11BonusEntrySnapshot {
  schemaVersion: typeof L11_BONUS_SNAPSHOT_SCHEMA_VERSION;
  sourceScene: "l11-observable-universe";
  restoreState: L11ScientificState;
}

const RADIAL_MODES: readonly ObservableUniverseRadialMode[] = [
  "redshift",
  "lookback-time",
  "comoving-distance",
];

const L11_LAYER_IDS: readonly ObservableUniverseLayerId[] = [
  "cmb-temperature",
  "cmb-confidence-mask",
  "cmb-inpainted-temperature",
  "cosmic-history-shells",
  "particle-horizon",
];

export function captureL11BonusEntrySnapshot(state: L11ScientificState): L11BonusEntrySnapshot {
  validateL11ScientificState(state);
  return Object.freeze({
    schemaVersion: L11_BONUS_SNAPSHOT_SCHEMA_VERSION,
    sourceScene: "l11-observable-universe",
    restoreState: freezeStateClone(state),
  });
}

export function getL11RestoreState(snapshot: L11BonusEntrySnapshot): L11ScientificState {
  if (snapshot.schemaVersion !== L11_BONUS_SNAPSHOT_SCHEMA_VERSION) {
    throw new RangeError(`Unsupported L11bonus snapshot schema: ${snapshot.schemaVersion}`);
  }
  if (snapshot.sourceScene !== "l11-observable-universe") {
    throw new RangeError(`Invalid L11bonus source scene: ${snapshot.sourceScene}`);
  }
  validateL11ScientificState(snapshot.restoreState);
  return cloneState(snapshot.restoreState);
}

function validateL11ScientificState(state: L11ScientificState) {
  if (state.observerEventId !== L11_OBSERVER_EVENT.id) {
    throw new RangeError(`Invalid L11 observer event: ${state.observerEventId}`);
  }
  if (state.cosmologyId !== PLANCK_2018_L11_COSMOLOGY.id) {
    throw new RangeError(`Invalid L11 cosmology: ${state.cosmologyId}`);
  }
  if (!RADIAL_MODES.includes(state.radialMode)) {
    throw new RangeError(`Invalid L11 radial mode: ${state.radialMode}`);
  }
  if (!Number.isFinite(state.radialRedshift) || state.radialRedshift < 0) {
    throw new RangeError("L11 radial redshift must be finite and non-negative");
  }
  if (
    !Number.isFinite(state.revealProgress) ||
    state.revealProgress < 0 ||
    state.revealProgress > 1
  ) {
    throw new RangeError("L11 reveal progress must be between 0 and 1");
  }
  if (state.cmbField !== "observed" && state.cmbField !== "inpainted-display") {
    throw new RangeError(`Invalid L11 CMB field: ${state.cmbField}`);
  }

  const visibleLayerIds = new Set<ObservableUniverseLayerId>();
  for (const layerId of state.visibleLayerIds) {
    if (!L11_LAYER_IDS.includes(layerId)) {
      throw new RangeError(`Invalid L11 layer: ${layerId}`);
    }
    if (visibleLayerIds.has(layerId)) {
      throw new RangeError(`Duplicate L11 layer: ${layerId}`);
    }
    visibleLayerIds.add(layerId);
  }

  validateFiniteTuple(state.camera.position, 3, "camera position");
  validateFiniteTuple(state.camera.quaternion, 4, "camera quaternion");
  const quaternionLength = Math.hypot(...state.camera.quaternion);
  if (quaternionLength < 1e-9) throw new RangeError("L11 camera quaternion must be non-zero");
  if (
    !Number.isFinite(state.camera.verticalFovDegrees) ||
    state.camera.verticalFovDegrees <= 0 ||
    state.camera.verticalFovDegrees >= 180
  ) {
    throw new RangeError("L11 camera field of view must be between 0 and 180 degrees");
  }
  if (state.selectedObjectId !== null && state.selectedObjectId.length === 0) {
    throw new RangeError("L11 selected object ID cannot be empty");
  }
  if (!Number.isFinite(state.pointScale) || state.pointScale < 0.65 || state.pointScale > 2.5) {
    throw new RangeError("L11 point scale must be between 0.65 and 2.5");
  }
  if (!Number.isFinite(state.speed) || state.speed <= 0) {
    throw new RangeError("L11 flight speed must be finite and positive");
  }
  if (
    Object.values(state.hostChain).some((hostId) => hostId !== undefined && hostId.length === 0)
  ) {
    throw new RangeError("L11 host chain IDs cannot be empty");
  }
}

function validateFiniteTuple(tuple: readonly number[], length: number, label: string) {
  if (tuple.length !== length || tuple.some((value) => !Number.isFinite(value))) {
    throw new RangeError(`L11 ${label} must contain ${length} finite values`);
  }
}

function freezeStateClone(state: L11ScientificState): L11ScientificState {
  const clone = cloneState(state);
  Object.freeze(clone.camera.position);
  Object.freeze(clone.camera.quaternion);
  Object.freeze(clone.camera);
  Object.freeze(clone.visibleLayerIds);
  Object.freeze(clone.hostChain);
  return Object.freeze(clone);
}

function cloneState(state: L11ScientificState): L11ScientificState {
  return {
    ...state,
    visibleLayerIds: [...state.visibleLayerIds],
    camera: {
      position: [...state.camera.position],
      quaternion: [...state.camera.quaternion],
      verticalFovDegrees: state.camera.verticalFovDegrees,
    },
    hostChain: { ...state.hostChain },
  };
}
