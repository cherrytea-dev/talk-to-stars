export type BrownDwarfSurfaceKind = "source" | "copper" | "scarlet" | "cold";
export interface BrownDwarfSurfaceSettings {
  darkColor: string;
  bandColor: string;
  wispColor: string;
  wispStrength: number;
  emission: number;
}
export const BROWN_DWARF_SURFACE_SETTINGS: Readonly<BrownDwarfSurfaceSettings> = {
  darkColor: "#28120f",
  bandColor: "#9c603d",
  wispColor: "#d32b21",
  wispStrength: 0.7,
  emission: 0.65,
};

/** A bounded display grade, not a bolometric luminosity or visible spectrum model. */
export function brownDwarfDisplayHeat(temperatureKelvin: number) {
  if (!Number.isFinite(temperatureKelvin)) return 0;
  const t = Math.min(1, Math.max(0, (temperatureKelvin - 700) / 1300));
  return t * t * (3 - 2 * t);
}

export function normalizeBrownDwarfSurfaceSettings(settings: Partial<BrownDwarfSurfaceSettings>) {
  const color = (value: string | undefined, fallback: string) =>
    /^#[0-9a-f]{6}$/i.test(value ?? "") ? value! : fallback;
  const bounded = (value: number | undefined, fallback: number) =>
    value !== undefined && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
  const defaults = BROWN_DWARF_SURFACE_SETTINGS;
  return {
    darkColor: color(settings.darkColor, defaults.darkColor),
    bandColor: color(settings.bandColor, defaults.bandColor),
    wispColor: color(settings.wispColor, defaults.wispColor),
    wispStrength: bounded(settings.wispStrength, defaults.wispStrength),
    emission: bounded(settings.emission, defaults.emission),
  };
}

export function brownDwarfSurfaceKind(temperatureKelvin: number | undefined): "scarlet" | "cold" {
  return brownDwarfDisplayHeat(temperatureKelvin ?? 0) > 0 ? "scarlet" : "cold";
}
