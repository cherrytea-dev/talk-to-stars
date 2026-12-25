// Angular coordinates are tangents in units of the outer beam slope.
// Each floating-point profile is sampled on the same grid for the ray marcher and the lab inset.
export const ATLAS_VISUAL_BEAM_PROFILE = "patchy" as const;

export const PULSAR_BEAM_PROFILES = [
  { id: "filled", name: "Filled beam", note: "Smooth central maximum" },
  { id: "core-cone", name: "Core + cone", note: "Narrow core and broad annulus" },
  { id: "patchy", name: "Patchy cone", note: "Current Atlas Visual profile" },
] as const;

export type PulsarBeamProfile = (typeof PULSAR_BEAM_PROFILES)[number]["id"];
export const BEAM_MAP_SIZE = 96;

function smoothEdge(radius: number) {
  const t = Math.min(1, Math.max(0, radius));
  return 1 - t * t * (3 - 2 * t);
}

export function createBeamMap(profile: PulsarBeamProfile) {
  const pixels = new Uint8Array(BEAM_MAP_SIZE ** 2 * 4);
  for (let row = 0; row < BEAM_MAP_SIZE; row++) {
    for (let col = 0; col < BEAM_MAP_SIZE; col++) {
      const x = (2 * (col + 0.5)) / BEAM_MAP_SIZE - 1;
      const y = (2 * (row + 0.5)) / BEAM_MAP_SIZE - 1;
      const r = Math.hypot(x, y);
      let intensity = smoothEdge(r);
      if (profile !== "filled") {
        const core = Math.exp(-0.5 * (r / 0.17) ** 2);
        const annulus = Math.exp(-0.5 * ((r - 0.63) / 0.16) ** 2);
        const angle = Math.atan2(y, x);
        // Broad, stationary patches in magnetic coordinates rotate with the pole.
        const sectors =
          profile === "patchy"
            ? 0.08 +
              0.92 * Math.exp(3 * (Math.cos(angle - 0.4) - 1)) +
              0.52 * Math.exp(4 * (Math.cos(angle + 2.1) - 1))
            : 1;
        intensity =
          (core * (profile === "patchy" ? 0.32 : 0.9) + 0.9 * annulus * sectors) *
          smoothEdge((r - 0.77) / 0.23);
      }
      const index = (row * BEAM_MAP_SIZE + col) * 4;
      const value = Math.round(Math.min(1, intensity) * 255);
      pixels.set([value, value, value, 255], index);
    }
  }
  return pixels;
}
