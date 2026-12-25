import { describe, expect, it } from "vitest";

import {
  evaluateExoplanetSnapshot,
  EXOPLANET_SNAPSHOT_SCHEMA_VERSION,
  type ExoplanetAdmissionContext,
  type ExoplanetCatalogSnapshot,
  type ImportedExoplanetCandidate,
} from "./exoplanetImportPolicy";

const SOURCE = {
  catalog: "NASA Exoplanet Archive",
  table: "pscomppars",
  recordId: "Example b",
  sourceUrl: "https://exoplanetarchive.ipac.caltech.edu/",
} as const;

const CANDIDATE: ImportedExoplanetCandidate = {
  externalId: "nasa:example-b",
  name: "Example b",
  confirmed: true,
  matchedHostObjectId: "gaia-example",
  hostNature: "star",
  orbitCentre: { kind: "host-object", objectId: null },
  radiusEarth: 1.2,
  massEarth: null,
  hostMassSolar: 1,
  semimajorAxisAu: 0.2,
  orbitalPeriodDays: 30,
  eccentricity: 0.05,
  source: SOURCE,
};

const CONTEXT: ExoplanetAdmissionContext = {
  existingExternalIds: new Set(),
  hostsByObjectId: new Map([
    [
      "gaia-example",
      { objectId: "gaia-example", systemId: "imported:gaia-example", nature: "star" },
    ],
  ]),
  orbitCentresByObjectId: new Map([
    [
      "example-ab-barycentre",
      {
        objectId: "example-ab-barycentre",
        systemId: "imported:gaia-example",
        kind: "system-barycentre",
      },
    ],
  ]),
};

describe("exoplanet import admission", () => {
  it("admits a confirmed planet around an existing host without requiring a prebuilt system", () => {
    const report = evaluateExoplanetSnapshot(snapshot([CANDIDATE]), CONTEXT);

    expect(report.rejected).toEqual([]);
    expect(report.additions).toHaveLength(1);
    expect(report.additions[0]).toMatchObject({
      externalId: CANDIDATE.externalId,
      systemId: "imported:gaia-example",
      hostObjectId: "gaia-example",
      orbitCentreId: "gaia-example",
      phaseBasis: "illustrative",
      visualizationBasis: "real",
    });
    expect(report.additions[0].phaseRadians).toBeGreaterThanOrEqual(0);
    expect(report.additions[0].phaseRadians).toBeLessThan(Math.PI * 2);
  });

  it("does not re-add an existing planet or duplicate a row from one snapshot", () => {
    const report = evaluateExoplanetSnapshot(snapshot([CANDIDATE, CANDIDATE]), {
      ...CONTEXT,
      existingExternalIds: new Set([CANDIDATE.externalId]),
    });

    expect(report.additions).toEqual([]);
    expect(report.rejected).toHaveLength(2);
    expect(report.rejected.every(({ reasons }) => reasons.includes("already-present"))).toBe(true);
    expect(report.rejected.every(({ reasons }) => reasons.includes("duplicate-in-snapshot"))).toBe(
      true,
    );
  });

  it("keeps a planet for review when its host is not cross-matched or visualizable", () => {
    const unmatched = { ...CANDIDATE, matchedHostObjectId: null };
    const unknown = { ...CANDIDATE, externalId: "nasa:unknown-b", matchedHostObjectId: "missing" };
    const report = evaluateExoplanetSnapshot(snapshot([unmatched, unknown]), CONTEXT);

    expect(report.additions).toEqual([]);
    expect(report.rejected[0].reasons).toContain("missing-host-crossmatch");
    expect(report.rejected[1].reasons).toContain("host-not-admission-eligible");
  });

  it("models missing orbital scale and uses explicit illustrative fallbacks", () => {
    const missing = { ...CANDIDATE, semimajorAxisAu: null, eccentricity: null };
    const unbound = { ...CANDIDATE, externalId: "nasa:unbound-b", eccentricity: 1.2 };
    const report = evaluateExoplanetSnapshot(snapshot([missing, unbound]), CONTEXT);

    expect(report.additions[0]).toMatchObject({
      semimajorAxisBasis: "modelled",
      eccentricity: 0,
      eccentricityBasis: "illustrative",
      visualizationBasis: "illustrative",
    });
    expect(report.rejected).toHaveLength(1);
    expect(report.rejected[0].reasons).toContain("invalid-geometry");
  });

  it("uses an illustrative system barycentre for an unresolved multiple host", () => {
    const unresolved = {
      ...CANDIDATE,
      hostNature: "multiple" as const,
      orbitCentre: { kind: "unknown" as const, objectId: null },
    };
    const report = evaluateExoplanetSnapshot(snapshot([unresolved]), CONTEXT);

    expect(report.rejected).toEqual([]);
    expect(report.additions[0]).toMatchObject({
      orbitCentreId: "imported:gaia-example",
      orbitCentreKind: "system-barycentre",
      orbitCentreBasis: "illustrative",
    });
  });

  it("admits an exotic orbit centre only when the topology already exists", () => {
    const circumbinary = {
      ...CANDIDATE,
      hostNature: "binary" as const,
      orbitCentre: {
        kind: "system-barycentre" as const,
        objectId: "example-ab-barycentre",
      },
    };
    const accepted = evaluateExoplanetSnapshot(snapshot([circumbinary]), CONTEXT);
    const rejected = evaluateExoplanetSnapshot(snapshot([circumbinary]), {
      ...CONTEXT,
      orbitCentresByObjectId: new Map(),
    });

    expect(accepted.additions[0]).toMatchObject({
      orbitCentreId: "example-ab-barycentre",
      orbitCentreKind: "system-barycentre",
      orbitCentreBasis: "modelled",
      hostNature: "binary",
    });
    expect(rejected.rejected[0].reasons).toContain("orbit-centre-not-visualizable");
  });

  it("keeps fully missing scale visible with an explicit Jupiter-like illustration", () => {
    const sparse = {
      ...CANDIDATE,
      radiusEarth: null,
      hostMassSolar: null,
      semimajorAxisAu: null,
      orbitalPeriodDays: null,
      eccentricity: null,
    };
    const report = evaluateExoplanetSnapshot(snapshot([sparse]), CONTEXT);

    expect(report.rejected).toEqual([]);
    expect(report.additions[0]).toMatchObject({
      radiusEarth: 11.209,
      radiusBasis: "illustrative",
      semimajorAxisAu: 5.2044,
      semimajorAxisBasis: "illustrative",
      orbitalPeriodDays: 4332.59,
      orbitalPeriodBasis: "illustrative",
      eccentricity: 0,
      eccentricityBasis: "illustrative",
    });
  });

  it("does not auto-admit candidates or centres that disagree with the host system", () => {
    const candidate = {
      ...CANDIDATE,
      confirmed: false,
      orbitCentre: {
        kind: "subsystem-barycentre" as const,
        objectId: "foreign-barycentre",
      },
    };
    const report = evaluateExoplanetSnapshot(snapshot([candidate]), {
      ...CONTEXT,
      orbitCentresByObjectId: new Map([
        [
          "foreign-barycentre",
          {
            objectId: "foreign-barycentre",
            systemId: "another-system",
            kind: "subsystem-barycentre",
          },
        ],
      ]),
    });

    expect(report.additions).toEqual([]);
    expect(report.rejected[0].reasons).toEqual(
      expect.arrayContaining(["not-confirmed", "orbit-centre-system-mismatch"]),
    );
  });

  it("never interprets a refresh as permission to delete existing planets", () => {
    const report = evaluateExoplanetSnapshot(snapshot([]), {
      ...CONTEXT,
      existingExternalIds: new Set(["nasa:existing-b"]),
    });

    expect(report).toEqual({ additions: [], rejected: [] });
  });
});

function snapshot(candidates: readonly ImportedExoplanetCandidate[]): ExoplanetCatalogSnapshot {
  return {
    schemaVersion: EXOPLANET_SNAPSHOT_SCHEMA_VERSION,
    retrievedAt: "2026-11-10T00:00:00.000Z",
    sourceRevision: "test-snapshot",
    candidates,
  };
}
