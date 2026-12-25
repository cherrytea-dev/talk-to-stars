import { EXOPLANET_LAB_ASSETS } from "../features/solar/assetManifest";

export const EXOPLANET_TEXTURE_SOURCE_URL =
  "https://screamingbrainstudios.itch.io/planet-texture-pack-1";

export interface ExoplanetTexturePreviewOptions {
  textured: boolean;
  tinted: boolean;
  color: string;
  auto?: { assetId: string | null; planetName: string; color: string; scarletKelvin?: number };
}

export const EXOPLANET_AUTO_PREVIEW_OBJECTS: readonly {
  id: string;
  name: string;
  note?: string;
}[] = [
  { id: "exoplanet-auto-plain", name: "Plain baseline" },
  { id: "exoplanet-auto-surface", name: "Automatic skin" },
];

export const EXOPLANET_TEXTURE_SAMPLES = [
  {
    id: "exoplanet-plain",
    name: "Plain baseline",
    note: "Current illustrative colour",
    asset: null,
  },
  ...EXOPLANET_LAB_ASSETS.map((asset) => ({
    id: asset.id,
    name: asset.id.replace("sbs-lab-", "").replace(/-/g, " "),
    note: "SBS · CC0 · illustrative",
    asset,
  })),
];
