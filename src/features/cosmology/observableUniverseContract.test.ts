import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  AUDITED_PLANCK_PR3_SMICA_L11_GATE,
  canPublishObservableUniverseSource,
  getObservableUniverseSourceBlockers,
  L11_COSMOLOGY_CONTRACT,
  OBSERVABLE_UNIVERSE_LAYER_CONTRACT,
  PLANCK_PR3_SMICA_L11_SOURCE,
} from "./observableUniverseContract";

const ASSET_ROOT = new URL("../../../public/assets/observable-universe/", import.meta.url);

describe("L11 observable-universe source contract", () => {
  it("pins one official Planck PR3 SMICA full-mission source", () => {
    expect(PLANCK_PR3_SMICA_L11_SOURCE).toMatchObject({
      release: "PR3 (2018)",
      sourceFile: "COM_CMB_IQU-smica_2048_R3.00_full.fits",
      sourceByteSize: 2_013_312_960,
      sourceMd5: "ee2fc49a2eb70c2eca0d582e4aae5d05",
      retrieval: {
        lastModified: "2018-06-04T09:47:13Z",
        method: expect.stringContaining("official IRSA source"),
      },
      nativeProduct: {
        frame: "Galactic",
        ordering: "NESTED",
        nside: 2048,
        observedTemperatureField: "I_STOKES",
        confidenceMaskField: "TMASK",
        effectiveIntensityBeamField: "INT_BEAM",
      },
    });
    expect(PLANCK_PR3_SMICA_L11_SOURCE.sourceSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(PLANCK_PR3_SMICA_L11_SOURCE.terms.explicitOpenLicenceIdentifier).toBeNull();
    expect(PLANCK_PR3_SMICA_L11_SOURCE.terms.usage).toBe("no usage restrictions");
  });

  it("keeps measured, masked, inpainted and model-derived roles separate", () => {
    expect(OBSERVABLE_UNIVERSE_LAYER_CONTRACT).toEqual([
      expect.objectContaining({ id: "deep-time-volume", provenance: "model-derived" }),
      expect.objectContaining({
        id: "cmb-temperature",
        provenance: "observed-component-separated",
        sourceField: "I_STOKES",
      }),
      expect.objectContaining({
        id: "cmb-confidence-mask",
        provenance: "quality-mask",
        sourceField: "TMASK",
      }),
      expect.objectContaining({
        id: "cmb-inpainted-temperature",
        provenance: "derived-inpainted",
        sourceField: "I_STOKES_INP",
      }),
    ]);
  });

  it("reuses the Atlas-wide Planck 2018 cosmology without treating it as map data", () => {
    expect(L11_COSMOLOGY_CONTRACT).toMatchObject({
      cosmologyId: "planck-2018-base-lcdm-v1",
      hubbleConstantKmPerSecondPerMpc: 67.4,
      matterDensityParameter: 0.315,
      darkEnergyDensityParameter: 0.685,
      sourceDoi: "10.1051/0004-6361/201833910",
    });
    expect(L11_COSMOLOGY_CONTRACT.scope).toContain("not a direct measurement");
  });

  it("matches the committed source manifest and records the built runtime pack", () => {
    const manifestBytes = readFileSync(new URL("source-manifest.json", ASSET_ROOT));
    const manifest = JSON.parse(manifestBytes.toString("utf8"));
    expect(manifest.publishable).toBe(true);
    expect(manifest.blockedBy).toEqual([]);
    expect(manifest.source.sourceSha256).toBe(PLANCK_PR3_SMICA_L11_SOURCE.sourceSha256);
    expect(manifest.product.healpix).toMatchObject({
      frame: "Galactic",
      ordering: "NESTED",
      nside: 2048,
      pixelCount: 50_331_648,
    });
    expect(manifest.admission.rawSourceBundled).toBe(false);
    expect(manifest.admission.runtimeAssetBuilt).toBe(true);
    expect(createHash("sha256").update(manifestBytes).digest("hex")).toMatch(/^[a-f0-9]{64}$/);
  });

  it("opens the source and runtime-data gates without claiming the full level is integrated", () => {
    expect(canPublishObservableUniverseSource(AUDITED_PLANCK_PR3_SMICA_L11_GATE)).toBe(true);
    const incomplete = { ...AUDITED_PLANCK_PR3_SMICA_L11_GATE, beamVerified: false };
    expect(canPublishObservableUniverseSource(incomplete)).toBe(false);
    expect(getObservableUniverseSourceBlockers(incomplete)).toEqual(["beamVerified"]);
    expect(PLANCK_PR3_SMICA_L11_SOURCE.admission.runtimeAssetBuilt).toBe(true);
    expect(PLANCK_PR3_SMICA_L11_SOURCE.admission.runtimeAsset).toMatchObject({
      nside: 256,
      ordering: "NESTED",
      frame: "Galactic",
    });
  });
});
