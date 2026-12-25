import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { EXOPLANET_LAB_ASSETS, VISUAL_ASSET_MANIFEST } from "../features/solar/assetManifest";
import { EXOPLANET_TEXTURE_SAMPLES } from "./exoplanetTextureCatalog";
import { getVisualLabObjectCount } from "./visualLabCatalog";

describe("exoplanet surface review", () => {
  it("shares seven approved fictional Visual-only assets with Atlas surface selection", () => {
    expect(EXOPLANET_TEXTURE_SAMPLES).toHaveLength(8);
    expect(EXOPLANET_TEXTURE_SAMPLES[0].asset).toBeNull();
    expect(getVisualLabObjectCount("exoplanet-textures")).toBe(8);
    for (const asset of EXOPLANET_LAB_ASSETS) {
      expect(asset.evidenceKind).toBe("fictional");
      expect(asset.allowedModes).toEqual(["visual"]);
      expect(asset.license.label).toBe("CC0 1.0 Universal");
      expect(asset.sourceUrl).toMatch(/^https:\/\/screamingbrainstudios.com\//);
      expect(VISUAL_ASSET_MANIFEST.find((canonical) => canonical.id === asset.id)).toBe(asset);
    }
  });

  it("bundles pinned original 2:1 PNGs rather than rendered sprites", () => {
    const root = new URL("../../public/assets/exoplanet-lab/", import.meta.url);
    const checksums = JSON.parse(readFileSync(new URL("checksums.json", root), "utf8")) as {
      file: string;
      sha256: string;
    }[];
    expect(checksums).toHaveLength(EXOPLANET_LAB_ASSETS.length);
    for (const asset of EXOPLANET_LAB_ASSETS) {
      const file = asset.localUrl.split("/").at(-1)!;
      const bytes = readFileSync(new URL(file, root));
      expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
      expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual(asset.resolution);
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(
        checksums.find((entry) => entry.file === file)?.sha256,
      );
    }
  });
});
