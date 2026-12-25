export interface TrailUpdateState {
  simulationTimeMs: number;
  cameraPosition: readonly [number, number, number];
  originOffset: readonly [number, number, number];
  fieldOfView: number;
  viewportHeight: number;
  scaleMode: string;
  atlasLevel: string;
  localStellarSystemId: string;
  orbitTrailsVisible: boolean;
  humanMadeObjectsVisible: boolean;
  trailLengthPercent: number;
  trailTaper: number;
  trailFade: number;
  trailBrightness: number;
  trailOpacity: number;
}

// Trail ribbons depend on the camera because they face the viewer, but uploading
// every ribbon on every camera frame can saturate WebGPU command/memory traffic.
// Five updates per second remain visually continuous while flying and bound the
// amount of dynamic geometry sent to the GPU.
export const TRAIL_UPDATE_INTERVAL_SECONDS = 0.2;

export function shouldRefreshTrailGeometry(
  keyChanged: boolean,
  elapsedSeconds: number,
  intervalSeconds = TRAIL_UPDATE_INTERVAL_SECONDS,
) {
  return keyChanged && elapsedSeconds >= intervalSeconds;
}

export function createTrailUpdateKey(state: TrailUpdateState) {
  return [
    state.simulationTimeMs,
    ...state.cameraPosition,
    ...state.originOffset,
    state.fieldOfView,
    state.viewportHeight,
    state.scaleMode,
    state.atlasLevel,
    state.localStellarSystemId,
    Number(state.orbitTrailsVisible),
    Number(state.humanMadeObjectsVisible),
    state.trailLengthPercent,
    state.trailTaper,
    state.trailFade,
    state.trailBrightness,
    state.trailOpacity,
  ].join(":");
}
