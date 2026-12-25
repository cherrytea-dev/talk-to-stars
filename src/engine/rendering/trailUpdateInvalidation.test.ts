import { describe, expect, it } from "vitest";

import {
  createTrailUpdateKey,
  shouldRefreshTrailGeometry,
  TRAIL_UPDATE_INTERVAL_SECONDS,
  type TrailUpdateState,
} from "./trailUpdateInvalidation";

const BASE_STATE: TrailUpdateState = {
  simulationTimeMs: 1_700_000_000_000,
  cameraPosition: [1, 2, 3],
  originOffset: [0, 0, 0],
  fieldOfView: 95,
  viewportHeight: 900,
  scaleMode: "overview",
  atlasLevel: "solar",
  localStellarSystemId: "sun",
  orbitTrailsVisible: true,
  humanMadeObjectsVisible: true,
  trailLengthPercent: 20,
  trailTaper: 0.8,
  trailFade: 1.2,
  trailBrightness: 1,
  trailOpacity: 0.7,
};

describe("trail update invalidation", () => {
  it("bounds camera-driven GPU uploads while preserving changed state", () => {
    expect(shouldRefreshTrailGeometry(true, TRAIL_UPDATE_INTERVAL_SECONDS - 0.001)).toBe(false);
    expect(shouldRefreshTrailGeometry(true, TRAIL_UPDATE_INTERVAL_SECONDS)).toBe(true);
    expect(shouldRefreshTrailGeometry(false, TRAIL_UPDATE_INTERVAL_SECONDS * 10)).toBe(false);
  });

  it("keeps a stable key for an unchanged scene", () => {
    expect(createTrailUpdateKey(BASE_STATE)).toBe(
      createTrailUpdateKey({ ...BASE_STATE, cameraPosition: [1, 2, 3] }),
    );
  });

  it.each([
    ["simulation time", { simulationTimeMs: BASE_STATE.simulationTimeMs + 1 }],
    ["camera position", { cameraPosition: [1, 2, 4] as const }],
    ["floating origin", { originOffset: [10, 0, 0] as const }],
    ["field of view", { fieldOfView: 70 }],
    ["viewport", { viewportHeight: 1_080 }],
    ["trail settings", { trailTaper: 0.4 }],
    ["visibility", { orbitTrailsVisible: false }],
  ])("changes when %s changes", (_label, change) => {
    expect(createTrailUpdateKey({ ...BASE_STATE, ...change })).not.toBe(
      createTrailUpdateKey(BASE_STATE),
    );
  });
});
