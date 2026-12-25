export interface GalaxyApproachLod {
  volumeOpacityScale: number;
  highVolumeRequested: boolean;
  highVolumeWeight: number;
  hazeOpacityScale: number;
  billboardOpacityScale: number;
  starBillboardScale: number;
  hiiBillboardScale: number;
  nearStructureOpacityScale: number;
  bulgeOpacityScale: number;
}

/**
 * Keeps a galaxy's integrated haze and large billboard textures useful from a
 * distance, then yields to the 3D volume as the camera enters the galactic
 * disc. Distance is expressed in displayed galaxy diameters.
 */
export function getGalaxyApproachLod(distanceInGalaxyDiameters: number): GalaxyApproachLod {
  const distance = Number.isFinite(distanceInGalaxyDiameters)
    ? Math.max(0, distanceInGalaxyDiameters)
    : 1;
  // The integrated volume remains useful until the camera enters the disc,
  // but the additive haze and large billboard sprites need to yield earlier.
  // Keeping them at full strength until the disc fills the viewport produces
  // a brief white flash during a normal cross-level Fly to approach.
  const volumeBlend = smootherstep(0.34, 0.62, distance);
  const distantStructureBlend = smootherstep(0.68, 1.25, distance);
  // The high volume is an 800-voxel refinement of the same physical box.
  // Start fetching before it contributes so a normal approach hides network
  // and decompression latency. Its contribution is restricted to the inner
  // galaxy where the extra samples are actually resolvable on screen.
  const highVolumeWeight = 1 - smootherstep(0.28, 0.56, distance);
  return {
    volumeOpacityScale: mix(0.45, 1, volumeBlend),
    highVolumeRequested: distance < 0.72,
    highVolumeWeight,
    hazeOpacityScale: distantStructureBlend,
    billboardOpacityScale: mix(0.035, 1, distantStructureBlend),
    starBillboardScale: mix(0.025, 1, distantStructureBlend),
    hiiBillboardScale: mix(0.015, 1, distantStructureBlend),
    nearStructureOpacityScale: 1 - distantStructureBlend,
    bulgeOpacityScale: mix(0.32, 1, distantStructureBlend),
  };
}

/** Integrated light is an external view, including the analytic fallback
 * while a worker is preparing detail. Inside the host only local structure
 * belongs in the scene; the imported Milky Way adapter keeps its own policy. */
export function getGalaxyIntegratedLightOpacity(distanceInGalaxyDiameters: number) {
  const distance = Number.isFinite(distanceInGalaxyDiameters)
    ? Math.max(0, distanceInGalaxyDiameters)
    : 1;
  return smootherstep(0.45, 0.6, distance);
}

function smootherstep(edge0: number, edge1: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function mix(from: number, to: number, amount: number) {
  return from + (to - from) * amount;
}
