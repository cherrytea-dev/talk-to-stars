import { describe, expect, it } from "vitest";

import {
  AUDITED_DESI_EDR_EPOVIZ_GATE,
  canPublishCosmologicalSurveySource,
  COSMOLOGICAL_SURVEY_LAYER_CONTRACT,
  L10_EVOLVING_WEB_VISUAL_CONTRACT,
  DESI_EDR_EPOVIZ_SOURCE,
  DESI_EDR_EPOVIZ_SOURCE_AUDIT,
  getCosmologicalSurveySourceBlockers,
} from "./cosmologicalSurveyContract";

describe("L10 cosmological survey contract", () => {
  it("pins the official DESI EDR visualization VAC and its published checksum", () => {
    expect(DESI_EDR_EPOVIZ_SOURCE.version).toBe("1.0");
    expect(DESI_EDR_EPOVIZ_SOURCE.recordCount).toBe(669_377);
    expect(DESI_EDR_EPOVIZ_SOURCE.rosetteCount).toBe(20);
    expect(DESI_EDR_EPOVIZ_SOURCE.sourceSha256).toHaveLength(64);
    expect(DESI_EDR_EPOVIZ_SOURCE_AUDIT.records).toEqual(
      expect.objectContaining({ QSO: 54_084, ELG: 261_489, LRG: 125_174, BGS: 228_630 }),
    );
    expect(DESI_EDR_EPOVIZ_SOURCE_AUDIT.rights.licence).toBe("CC-BY-4.0");
  });

  it("keeps the flyable field hybrid-modelled and its observed layers explicit", () => {
    expect(L10_EVOLVING_WEB_VISUAL_CONTRACT.provenance).toBe("hybrid-model");
    expect(L10_EVOLVING_WEB_VISUAL_CONTRACT.boundaryBridge).toContain("2MRS");
    expect(L10_EVOLVING_WEB_VISUAL_CONTRACT.boundaryBridge).toContain(
      "statistical field is continuous",
    );
    expect(L10_EVOLVING_WEB_VISUAL_CONTRACT.observedOverlay).toContain("DESI EDR");
    expect(L10_EVOLVING_WEB_VISUAL_CONTRACT.visualLabVariants).toHaveLength(8);
    expect(L10_EVOLVING_WEB_VISUAL_CONTRACT.productionVisual).toContain("radial DESI colours");
    expect(L10_EVOLVING_WEB_VISUAL_CONTRACT.productionVisual).toContain("beam overlay");
    expect(L10_EVOLVING_WEB_VISUAL_CONTRACT.productionMorphologyGate).toContain(
      "voids, walls, filaments and nodes",
    );
    expect(L10_EVOLVING_WEB_VISUAL_CONTRACT.limitations).toContain(
      "not a unique reconstruction of the unobserved Universe",
    );
  });

  it("keeps observed, derived and coverage layers semantically separate", () => {
    expect(COSMOLOGICAL_SURVEY_LAYER_CONTRACT).toEqual([
      expect.objectContaining({ id: "tracers", provenance: "catalogued" }),
      expect.objectContaining({
        id: "observed-cells",
        provenance: "aggregate",
        pickKind: "aggregate-cell",
      }),
      expect.objectContaining({ id: "lookback-shells", provenance: "derived" }),
      expect.objectContaining({ id: "survey-footprint", provenance: "coverage" }),
      expect.objectContaining({ id: "comoving-projection", provenance: "derived" }),
    ]);
    expect(
      COSMOLOGICAL_SURVEY_LAYER_CONTRACT.find(({ id }) => id === "tracers")?.radialMeaning,
    ).toBe("observed-redshift");
  });

  it("opens the source gate only when every audit dimension is verified", () => {
    expect(canPublishCosmologicalSurveySource(AUDITED_DESI_EDR_EPOVIZ_GATE)).toBe(true);
    const incomplete = { ...AUDITED_DESI_EDR_EPOVIZ_GATE, selectionVerified: false };
    expect(canPublishCosmologicalSurveySource(incomplete)).toBe(false);
    expect(getCosmologicalSurveySourceBlockers(incomplete)).toEqual(["selectionVerified"]);
  });
});
