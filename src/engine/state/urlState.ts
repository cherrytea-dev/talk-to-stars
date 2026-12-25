import { findEventReplay, type EventReplayId } from "../../features/replay/eventReplay";
import { crabTimeFromYear } from "../../features/cosmos/crabNebulaEvolution";
import { resolveGalaxyIdentity } from "../../features/extragalactic/localVolumeIdentityLinks";
import type { SolarScaleMode } from "../../features/solar/solarScale";
import type { ObservableUniverseRadialMode } from "../../features/cosmology/observableUniverseCoordinates";
import type { CmbTemperatureField } from "../../features/cosmology/observableUniverseVisual";
import {
  createAtlasHostChain,
  decodeAtlasHostChain,
  encodeAtlasHostChain,
  type AtlasHostChain,
} from "../../features/atlas/atlasHostChain";

export interface FlightSnapshot {
  position: [number, number, number];
  quaternion: [number, number, number, number];
  speed: number;
  fieldOfView?: number;
  selectedId?: string;
  scaleMode?: SolarScaleMode;
  simulationTime?: string;
  timePaused?: boolean;
  timeRate?: number;
  /** Actor using the shared simulation clock; historical scenario links open paused. */
  scenarioId?: "crab-nebula" | EventReplayId;
  eventView?: number;
  variant?: number;
  eventObserver?: boolean;
  /** A manually orbited event uses a local pose distinct from the return position. */
  eventPose?: number[];
  hostChain?: AtlasHostChain;
  /** Legacy single-host field retained only for reading older shared links. */
  hostId?: string;
  materializedSourceId?: string;
  materializedDr4SourceId?: string;
  /** Catalogue inspection does not move the camera or change its physical host. */
  catalogueInspectionId?: string;
  /** Explicit Object link. Ordinary camera links leave panel visibility to the viewer. */
  showObjectDetails?: boolean;
  /** Selected materialized catalogue, independently of the camera's current host. */
  cataloguedSystemId?: string;
  materializedStarData?: [number, number, number, number, number, number, number];
  observableUniverse?: ObservableUniverseSnapshot;
}

export interface ObservableUniverseSnapshot {
  revealProgress: number;
  radialMode: ObservableUniverseRadialMode;
  temperatureField: CmbTemperatureField;
  pointScale: number;
}

const POSITION_KEY = "p";
const QUATERNION_KEY = "q";
const SPEED_KEY = "s";
const FOV_KEY = "fov";
const SELECTED_KEY = "target";
const SCALE_KEY = "scale";
const TIME_KEY = "time";
const TIME_RATE_KEY = "rate";
const HOST_KEY = "host";
const HOST_CHAIN_KEY = "hosts";
const SOURCE_KEY = "source";
const DR4_SOURCE_KEY = "sourceDR4";
const STAR_DATA_KEY = "star";
const L11_REVEAL_KEY = "l11";
const L11_RADIAL_KEY = "l11radial";
const L11_CMB_KEY = "l11cmb";
const L11_HISTORY_KEY = "l11history";
const L11_HORIZON_KEY = "l11horizon";
const L11_POINT_SCALE_KEY = "l11points";

export function readFlightSnapshot(search = window.location.search): FlightSnapshot | null {
  const params = new URLSearchParams(search);
  const position = parseTuple(params.get(POSITION_KEY), 3);
  const quaternion = parseTuple(params.get(QUATERNION_KEY), 4);
  const speed = Number(params.get(SPEED_KEY));
  const fieldOfView = Number(params.get(FOV_KEY));

  if (!position || !quaternion || !Number.isFinite(speed) || speed <= 0) {
    return null;
  }

  const event = findEventReplay(params.get("scenario"));
  const view = Number(params.get("eventView"));
  const legacyHostId = parseId(params.get(HOST_KEY));
  const hostChain =
    decodeAtlasHostChain(params.get(HOST_CHAIN_KEY)) ??
    (legacyHostId ? createAtlasHostChain({ stellarSystemId: legacyHostId }) : undefined);

  const materializedSourceId = parseSourceId(params.get(SOURCE_KEY));
  const dr4SourceId = params.get(DR4_SOURCE_KEY);
  const materializedDr4SourceId =
    materializedSourceId && dr4SourceId && /^\d{10,19}$/.test(dr4SourceId)
      ? dr4SourceId
      : undefined;

  return {
    position: position as FlightSnapshot["position"],
    quaternion: quaternion as FlightSnapshot["quaternion"],
    speed,
    fieldOfView: fieldOfView > 0 && fieldOfView < 180 ? fieldOfView : undefined,
    selectedId: params.has(SELECTED_KEY)
      ? resolveGalaxyIdentity(params.get(SELECTED_KEY)!)
      : undefined,
    scaleMode: params.get(SCALE_KEY) === "true" ? "true" : "overview",
    simulationTime:
      params.has("crabYear") &&
      params.get("crabYear")!.trim() &&
      Number.isFinite(Number(params.get("crabYear")))
        ? new Date(crabTimeFromYear(Number(params.get("crabYear")))).toISOString()
        : parseTime(params.get(TIME_KEY)),
    timePaused: params.get(TIME_RATE_KEY) === null || params.get(TIME_RATE_KEY) === "0",
    timeRate: parseRate(params.get(TIME_RATE_KEY)),
    hostChain,
    hostId: legacyHostId,
    materializedSourceId,
    ...(materializedDr4SourceId ? { materializedDr4SourceId } : {}),
    catalogueInspectionId: params.get("catalogue") || undefined,
    showObjectDetails: params.get("details") === "1" || undefined,
    cataloguedSystemId: params.get("catalogSystem") || undefined,
    materializedStarData:
      (parseTuple(params.get(STAR_DATA_KEY), 7) as FlightSnapshot["materializedStarData"]) ??
      undefined,
    scenarioId:
      params.get("scenario") === "crab-nebula" ||
      (params.has("crabYear") &&
        params.get("crabYear")!.trim() !== "" &&
        Number.isFinite(Number(params.get("crabYear"))))
        ? "crab-nebula"
        : event?.id,
    eventObserver: event?.setting?.legend && params.get("observer") === "1" ? true : undefined,
    variant: event?.comparison?.options[Number(params.get("alternate"))] ? Number(params.get("alternate")) || undefined : undefined,
    eventPose: event ? (parseTuple(params.get("eventPose"), 10) ?? undefined) : undefined,
    eventView: event && Number.isInteger(view) && event.views[view] ? view : undefined,
    observableUniverse: parseObservableUniverseSnapshot(params),
  };
}

export function createFlightUrl(snapshot: FlightSnapshot, baseUrl = window.location.href) {
  const url = new URL(baseUrl);

  url.searchParams.set(POSITION_KEY, serializeTuple(snapshot.position));
  url.searchParams.set(QUATERNION_KEY, serializeTuple(snapshot.quaternion));
  url.searchParams.set(SPEED_KEY, round(snapshot.speed));
  if (snapshot.fieldOfView !== undefined)
    url.searchParams.set(FOV_KEY, round(snapshot.fieldOfView));
  else url.searchParams.delete(FOV_KEY);

  if (snapshot.selectedId) {
    url.searchParams.set(SELECTED_KEY, snapshot.selectedId);
  } else {
    url.searchParams.delete(SELECTED_KEY);
  }

  if (snapshot.scaleMode === "true") {
    url.searchParams.set(SCALE_KEY, "true");
  } else {
    url.searchParams.delete(SCALE_KEY);
  }

  if (snapshot.simulationTime) {
    url.searchParams.set(TIME_KEY, snapshot.simulationTime);
  }

  url.searchParams.set(
    TIME_RATE_KEY,
    snapshot.timePaused || snapshot.scenarioId ? "0" : String(snapshot.timeRate ?? 30),
  );

  const hostChain =
    snapshot.hostChain ?? createAtlasHostChain({ stellarSystemId: snapshot.hostId });
  url.searchParams.set(HOST_CHAIN_KEY, encodeAtlasHostChain(hostChain));
  url.searchParams.delete(HOST_KEY);
  setOptional(url.searchParams, SOURCE_KEY, snapshot.materializedSourceId);
  setOptional(
    url.searchParams,
    DR4_SOURCE_KEY,
    snapshot.materializedSourceId ? snapshot.materializedDr4SourceId : undefined,
  );
  setOptional(url.searchParams, "catalogue", snapshot.catalogueInspectionId);
  setOptional(url.searchParams, "details", snapshot.showObjectDetails ? "1" : undefined);
  setOptional(url.searchParams, "catalogSystem", snapshot.cataloguedSystemId);
  if (snapshot.materializedSourceId && snapshot.materializedStarData) {
    url.searchParams.set(STAR_DATA_KEY, serializeTuple(snapshot.materializedStarData));
  } else {
    url.searchParams.delete(STAR_DATA_KEY);
  }
  url.searchParams.delete("crabYear");
  setOptional(url.searchParams, "scenario", snapshot.scenarioId);
  setOptional(url.searchParams, "eventView", snapshot.eventView?.toString());
  setOptional(url.searchParams, "observer", snapshot.eventObserver ? "1" : undefined);
  setOptional(url.searchParams, "alternate", snapshot.variant ? String(snapshot.variant) : undefined);
  setOptional(
    url.searchParams,
    "eventPose",
    snapshot.eventPose && serializeTuple(snapshot.eventPose),
  );
  setObservableUniverseSnapshot(url.searchParams, snapshot.observableUniverse);

  return url.toString();
}

function setObservableUniverseSnapshot(
  params: URLSearchParams,
  snapshot: ObservableUniverseSnapshot | undefined,
) {
  // Drop retired guide flags even when sharing a legacy URL.
  params.delete(L11_HISTORY_KEY);
  params.delete(L11_HORIZON_KEY);
  if (!snapshot) {
    for (const key of [
      L11_REVEAL_KEY,
      L11_RADIAL_KEY,
      L11_CMB_KEY,
      L11_HISTORY_KEY,
      L11_HORIZON_KEY,
      L11_POINT_SCALE_KEY,
    ]) {
      params.delete(key);
    }
    return;
  }
  params.set(L11_REVEAL_KEY, round(clamp(snapshot.revealProgress, 0, 1)));
  params.set(L11_RADIAL_KEY, snapshot.radialMode);
  params.set(L11_CMB_KEY, snapshot.temperatureField);
  params.set(L11_POINT_SCALE_KEY, round(clamp(snapshot.pointScale, 0.65, 2.5)));
}

function parseObservableUniverseSnapshot(params: URLSearchParams) {
  const revealProgress = Number(params.get(L11_REVEAL_KEY));
  if (params.get(L11_REVEAL_KEY) === null || !Number.isFinite(revealProgress)) return undefined;
  const radial = params.get(L11_RADIAL_KEY);
  const cmb = params.get(L11_CMB_KEY);
  const pointScale = Number(params.get(L11_POINT_SCALE_KEY));
  return {
    revealProgress: clamp(revealProgress, 0, 1),
    radialMode: radial === "redshift" || radial === "comoving-distance" ? radial : "lookback-time",
    temperatureField: cmb === "inpainted" ? "inpainted" : "observed",
    pointScale: Number.isFinite(pointScale) ? clamp(pointScale, 0.65, 2.5) : 1,
  } satisfies ObservableUniverseSnapshot;
}

function setOptional(params: URLSearchParams, key: string, value: string | undefined) {
  if (value) params.set(key, value);
  else params.delete(key);
}

function parseId(value: string | null) {
  return value && /^[a-z0-9-]{1,80}$/i.test(value) ? value : undefined;
}

function parseSourceId(value: string | null) {
  // The streamed Gaia Sky pack also contains local numeric identifiers for
  // Hipparcos entries. They can be restored from an embedded star snapshot.
  return value && /^\d{1,22}$/.test(value) ? value : undefined;
}

function parseTime(value: string | null) {
  if (!value) return undefined;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : undefined;
}

function parseRate(value: string | null) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 30;
}

function parseTuple(value: string | null, expectedLength: number) {
  if (!value) {
    return null;
  }

  const parsed = value.split(",").map(Number);

  if (parsed.length !== expectedLength || parsed.some((item) => !Number.isFinite(item))) {
    return null;
  }

  return parsed;
}

function serializeTuple(values: readonly number[]) {
  // Preserve every representable coordinate digit. Ten significant digits can
  // move an interstellar camera by kilometres or an extragalactic one by AU.
  return values.map((value) => value.toString()).join(",");
}

function round(value: number) {
  return Number(value.toPrecision(10)).toString();
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}
