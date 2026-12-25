import { describe, expect, it } from "vitest";

import {
  getSmcResolvedCepheidCentrePosition,
  getSmcResolvedCepheidPosition,
  SMC_RESOLVED_CEPHEIDS,
  SMC_RESOLVED_CEPHEID_SNAPSHOT,
  SMC_RESOLVED_CEPHEID_UNCERTAINTY_PARSECS,
} from "./smcResolvedCepheids";
import { PARSEC_DISPLAY_UNITS } from "../stellar/coordinates";

describe("SMC resolved Cepheid snapshot", () => {
  it("keeps the reproducible VMC/OGLE join and published quality policy", () => {
    expect(SMC_RESOLVED_CEPHEIDS).toHaveLength(4_158);
    expect(new Set(SMC_RESOLVED_CEPHEIDS.map((record) => record.ogleId)).size).toBe(4_158);
    expect(SMC_RESOLVED_CEPHEID_SNAPSHOT.summary).toMatchObject({
      inputVmcRecords: 4_793,
      records: 4_158,
      modes: { F: 2_518, "1O": 1_640 },
      rejected: {
        unsupportedMode: 380,
        missingJoin: 0,
        missingPhotometry: 166,
        outsidePublishedSigmaClip: 89,
      },
    });
    expect(SMC_RESOLVED_CEPHEID_SNAPSHOT.method.qualityCutSigma).toBe(3.5);
  });

  it("retains observed sky coordinates while disclosing derived radial coordinates", () => {
    expect(SMC_RESOLVED_CEPHEIDS.every((record) => record.raDegrees >= 0)).toBe(true);
    expect(SMC_RESOLVED_CEPHEIDS.every((record) => record.raDegrees < 360)).toBe(true);
    expect(SMC_RESOLVED_CEPHEIDS.every((record) => record.decDegrees >= -90)).toBe(true);
    expect(SMC_RESOLVED_CEPHEIDS.every((record) => record.decDegrees <= 90)).toBe(true);
    expect(SMC_RESOLVED_CEPHEID_SNAPSHOT.method.caveat).toContain("not a geometric Gaia parallax");
    expect(SMC_RESOLVED_CEPHEID_UNCERTAINTY_PARSECS).toBe(1_600);
  });

  it("preserves the published line-of-sight depth instead of flattening the SMC", () => {
    expect(SMC_RESOLVED_CEPHEID_SNAPSHOT.summary.minimumDistanceParsecs).toBe(47_946);
    expect(SMC_RESOLVED_CEPHEID_SNAPSHOT.summary.maximumDistanceParsecs).toBe(83_541);
    expect(SMC_RESOLVED_CEPHEID_SNAPSHOT.summary.medianDistanceParsecs).toBe(63_212);
    expect(
      SMC_RESOLVED_CEPHEID_SNAPSHOT.summary.maximumDistanceParsecs -
        SMC_RESOLVED_CEPHEID_SNAPSHOT.summary.minimumDistanceParsecs,
    ).toBeGreaterThan(25_000);
  });

  it("converts every catalogue point into the same atlas coordinate frame", () => {
    const centre = getSmcResolvedCepheidCentrePosition();
    const first = getSmcResolvedCepheidPosition(SMC_RESOLVED_CEPHEIDS[0]);

    expect(centre.length()).toBeCloseTo(63_000 * PARSEC_DISPLAY_UNITS, -4);
    expect(first.length()).toBeCloseTo(65_740 * PARSEC_DISPLAY_UNITS, -4);
    expect(first.distanceTo(centre)).toBeGreaterThan(1_000 * PARSEC_DISPLAY_UNITS);
  });
});
