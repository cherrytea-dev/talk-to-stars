import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { decodeTwoMrsBinaryPack } from "./twoMrsBinaryPack";

const ASSET_ROOT = new URL("../../../public/assets/nearby-cosmic-web/", import.meta.url);

describe("bundled L9 nearby cosmic web asset", () => {
  it("matches its publishable NASA HEASARC manifest", () => {
    const manifest = JSON.parse(readFileSync(new URL("manifest.json", ASSET_ROOT), "utf8"));
    const binary = readFileSync(new URL("nearby-cosmic-web.bin", ASSET_ROOT));
    const decoded = decodeTwoMrsBinaryPack(binary);

    expect(manifest).toMatchObject({
      publishable: true,
      blockedBy: [],
      source: {
        catalogue: "NASA HEASARC 2MASS Redshift Survey (2MRS)",
        table: "twomassrsc",
        rightsUri: "https://www.usa.gov/government-works",
      },
      summary: {
        tracers: 44_599,
        tracersWithCz: 43_533,
        tracersWithoutCz: 1_066,
        populatedDensityTiles: 15_989,
      },
    });
    expect(decoded.header).toMatchObject({
      tracerCount: 44_599,
      densityTileCount: 15_989,
      tracersWithoutCz: 1_066,
    });
    expect(createHash("sha256").update(binary).digest("hex")).toBe(
      manifest.assets.renderPack.sha256,
    );
  });
});
