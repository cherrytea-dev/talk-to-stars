import type { FlightLabState } from "../engine/rendering/types";

// These readings belong to the technical panel or to individual live readouts.
// Changes to any other field still refresh the page, including new controls.
const readings = new Set<keyof FlightLabState>([
  "fps",
  "frameTime",
  "drawCalls",
  "trailBufferUpdates",
  "trailBufferReallocations",
  "trailBufferUploadedBytes",
  "catalogRecords",
  "aggregateLayers",
  "unresolvedCatalogFluxFraction",
  "modelSamples",
  "galaxyModelSamples",
  "galaxyFarModels",
  "galaxyDetailResident",
  "galaxyDetailQueued",
  "galaxyDetailJobs",
  "speed",
  "position",
  "localPosition",
  "origin",
  "selectedDistance",
  "atlasBlend",
  "localGroupBlend",
  "atlasTransitionProgress",
]);

function pageChanged(previous: FlightLabState, next: FlightLabState) {
  for (const key of Object.keys(next) as (keyof FlightLabState)[]) {
    if (previous[key] === next[key] || readings.has(key)) continue;
    if (key === "hostChain") {
      const before = previous.hostChain;
      const after = next.hostChain;
      if (Object.keys(before).length !== Object.keys(after).length) return true;
      if (
        Object.keys(after).some(
          (id) => before[id as keyof typeof before] !== after[id as keyof typeof after],
        )
      )
        return true;
      continue;
    }
    if (key === "simulationTime" && !next.replayScenario) continue;
    if (
      (key === "observableUniverseDistanceMpc" ||
        key === "observableUniverseLookbackTimeGyr" ||
        key === "observableUniverseRedshift") &&
      next.atlasLevel !== "cosmological-survey" &&
      next.atlasLevel !== "observable-universe"
    )
      continue;
    return true;
  }
  return false;
}

/** Keep all renderer samples available without reconciling Navigator on each one. */
export function createFlightPanelStore(initial: FlightLabState) {
  let latest = initial;
  let page = initial;
  const listeners = new Set<() => void>();
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    publish(next: FlightLabState) {
      latest = next;
      if (pageChanged(page, next)) page = next;
      for (const listener of listeners) listener();
    },
    getSnapshot: () => latest,
    getPageSnapshot: () => page,
  };
}

export type FlightPanelStore = ReturnType<typeof createFlightPanelStore>;
