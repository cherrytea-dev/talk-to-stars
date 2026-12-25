import type { AtlasLevel } from "../atlas/atlasLevels";

/** Symbolic display rhythm, deliberately unrelated to physical spin frequency. */
export function pulsarMarkerRhythm(id: string) {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
  return {
    phase: (seed / 0xffffffff) * Math.PI * 2,
    hertz: 0.45 + (((seed >>> 8) % 1000) / 1000) * 0.5,
  };
}

export function pulsarMarkerBrightness(id: string, rendererSeconds: number) {
  const rhythm = pulsarMarkerRhythm(id);
  return (
    0.12 +
    0.88 * ((1 + Math.sin(rendererSeconds * rhythm.hertz * Math.PI * 2 + rhythm.phase)) / 2) ** 4
  );
}

export function pulsarMarkersVisible(level: AtlasLevel, galaxyId: string, local: boolean) {
  return (
    local ||
    ((level === "stellar" || level === "galactic") &&
      ["milky-way", "small-magellanic-cloud", "large-magellanic-cloud"].includes(galaxyId))
  );
}

/** FWHM of a sampled point spread, in CSS pixels; no resolved stellar disk. */
export function pulsarMarkerDiameterPixels(galacticWeight: number, visual: boolean) {
  const weight = Math.min(1, Math.max(0, galacticWeight));
  const near = visual ? 1.6 : 1.25;
  const far = visual ? 0.95 : 0.85;
  return near + (far - near) * weight;
}
