import { EXOPLANET_LAB_ASSETS } from "../features/solar/assetManifest";

export const BROWN_DWARF_LAB_ASSET = EXOPLANET_LAB_ASSETS.find(
  (asset) => asset.id === "sbs-lab-gaseous-05",
)!;

export const BROWN_DWARF_LAB_SAMPLES = [
  {
    id: "brown-dwarf-source",
    name: "Original Gaseous 05",
    note: "SBS · CC0 · source artwork",
    kind: "source",
    temperatureKelvin: 1600,
  },
  {
    id: "brown-dwarf-copper",
    name: "Copper bands",
    note: "1600 K study · no scarlet wisps",
    kind: "copper",
    temperatureKelvin: 1600,
  },
  {
    id: "brown-dwarf-scarlet",
    name: "Scarlet wisps",
    note: "1600 K study · illustrative cloud detail",
    kind: "scarlet",
    temperatureKelvin: 1600,
  },
  {
    id: "brown-dwarf-cold",
    name: "Cold Y dwarf",
    note: "250 K study · externally lit · no emission",
    kind: "cold",
    temperatureKelvin: 250,
  },
] as const;

export type BrownDwarfLabSample = (typeof BROWN_DWARF_LAB_SAMPLES)[number];
export {
  BROWN_DWARF_SURFACE_SETTINGS as DEFAULT_BROWN_DWARF_LAB_SETTINGS,
  brownDwarfDisplayHeat as brownDwarfPreviewHeat,
  normalizeBrownDwarfSurfaceSettings as normalizeBrownDwarfLabSettings,
} from "../features/stellar/brownDwarfVisualPolicy";
export type { BrownDwarfSurfaceSettings as BrownDwarfLabSettings } from "../features/stellar/brownDwarfVisualPolicy";
