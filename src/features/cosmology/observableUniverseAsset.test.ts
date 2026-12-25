import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  decodePlanckCmbBinaryPack,
  getPlanckCmbConfidence,
  hasPlanckCmbInpaintedTemperature,
  hasPlanckCmbObservedTemperature,
} from "./planckCmbBinaryPack";

const ASSET_ROOT = new URL("../../../public/assets/observable-universe/", import.meta.url);

describe("bundled L11 Planck CMB runtime asset", () => {
  it("matches its manifest and preserves the audited source identity", () => {
    const manifest = JSON.parse(
      readFileSync(new URL("cmb-runtime-manifest.json", ASSET_ROOT), "utf8"),
    );
    const binary = readFileSync(new URL("cmb-temperature.bin", ASSET_ROOT));
    const pack = decodePlanckCmbBinaryPack(binary);

    expect(manifest.publishable).toBe(true);
    expect(manifest.blockedBy).toEqual([]);
    expect(manifest.source.bundled).toBe(false);
    expect(pack.header).toMatchObject({
      schemaVersion: 1,
      sourceNside: 2048,
      runtimeNside: 256,
      pixelCount: 786_432,
      ordering: "NESTED",
      frame: "Galactic",
      sourceSha256: manifest.source.sha256,
    });
    expect(manifest.summary.pixelCount).toBe(pack.header.pixelCount);
    expect(createHash("sha256").update(binary).digest("hex")).toBe(
      manifest.assets.renderPack.sha256,
    );
  });

  it("keeps observed, mask and inpainted channels independently queryable", () => {
    const pack = decodePlanckCmbBinaryPack(
      readFileSync(new URL("cmb-temperature.bin", ASSET_ROOT)),
    );
    expect(pack.header.observedPixels).toBeGreaterThan(0);
    expect(pack.header.inpaintedPixels).toBe(pack.header.pixelCount);
    expect(pack.header.fullConfidencePixels).toBeLessThan(pack.header.pixelCount);

    const maskedPixel = pack.confidence.findIndex((value) => value < 255);
    expect(maskedPixel).toBeGreaterThanOrEqual(0);
    expect(getPlanckCmbConfidence(pack, maskedPixel)).toBeLessThan(1);
    expect(hasPlanckCmbInpaintedTemperature(pack, maskedPixel)).toBe(true);
    expect(typeof hasPlanckCmbObservedTemperature(pack, maskedPixel)).toBe("boolean");
  });
});
