import { describe, expect, it } from "vitest";

import {
  EXOPLANET_HOST_CATALOG,
  EXOPLANET_HOST_CATALOG_SNAPSHOT,
} from "../stellar/exoplanetHostCatalog";
import sourceJson from "../stellar/data/nasaExoplanetCatalog.snapshot.json";
import reportJson from "../../../reports/query-data-audit.json";
import type { NasaExoplanetSourceSnapshot } from "../stellar/nasaExoplanetCatalog";
import { auditExoplanetQueryData } from "./exoplanetQueryAudit";
import {
  QUERY_FIXTURE_EXPECTED,
  QUERY_FIXTURE_HOST_REVISION,
  QUERY_FIXTURE_HOSTS,
  QUERY_FIXTURE_SOURCE,
} from "./fixtures/exoplanetQueryFixture";

function fixture(source = QUERY_FIXTURE_SOURCE) {
  return auditExoplanetQueryData(source, QUERY_FIXTURE_HOSTS, QUERY_FIXTURE_HOST_REVISION);
}

describe("scientific query contract: established system boundaries and source values", () => {
  it("counts distinct planets across shared and nested host bindings, including table-only systems", () => {
    const audit = fixture();
    expect(
      audit.systems
        .filter((system) => system.cataloguedConfirmedPlanetCount === 4)
        .map(({ id }) => id),
    ).toEqual(QUERY_FIXTURE_EXPECTED.q01);
    expect(audit.planets.find((planet) => planet.name === "Single b")?.sourceRowIndices).toEqual([
      0, 4,
    ]);
    expect(
      audit.systems.find((system) => system.id === "fixture:system:nested")?.hostNames,
    ).toEqual(["Nested A", "Nested Ba", "Nested Bb"]);
    expect(audit.systems.find((system) => system.id === "fixture:system:table-only")).toMatchObject(
      { cataloguedConfirmedPlanetCount: 4, navigable: false },
    );
  });

  it("keeps unresolved multiples and unresolved identities out of exact system counts", () => {
    const audit = fixture();
    expect(
      audit.systems
        .filter((system) => system.cataloguedConfirmedPlanetCount === null)
        .map((system) => [system.id, system.listedPlanetCount]),
    ).toEqual([
      ["fixture:system:unknown-host", 4],
      ["fixture:system:unknown-multiple", 4],
    ]);
    expect(
      audit.systems.find((system) => system.id === "fixture:system:three")
        ?.cataloguedConfirmedPlanetCount,
    ).toBe(3);
  });

  it("distinguishes exactly four from at least four", () => {
    expect(
      fixture()
        .systems.filter(
          (system) =>
            system.cataloguedConfirmedPlanetCount !== null &&
            system.cataloguedConfirmedPlanetCount >= 4,
        )
        .map(({ id }) => id),
    ).toEqual(QUERY_FIXTURE_EXPECTED.q02);
  });

  it("preserves null radius before display fallback and includes both range boundaries in Q03", () => {
    const audit = fixture();
    expect(audit.planets.find((planet) => planet.name === "Single c")).toMatchObject({
      radiusEarth: null,
      radiusBasis: "missing",
    });
    const matchingPlanetIds = new Set(
      audit.planets
        .filter(
          (planet) =>
            planet.radiusEarth !== null && planet.radiusEarth >= 0.8 && planet.radiusEarth <= 1.5,
        )
        .map(({ id }) => id),
    );
    expect(
      audit.systems
        .filter(
          (system) =>
            system.cataloguedConfirmedPlanetCount !== null &&
            system.planetIds.some((id) => matchingPlanetIds.has(id)),
        )
        .map(({ id }) => id),
    ).toEqual(QUERY_FIXTURE_EXPECTED.q03);
    expect(audit.planets.find((planet) => planet.name === "Single b")?.radiusBasis).toBe(
      "source-published",
    );
  });

  it.each([0, -1, "invalid", "Infinity"])(
    "does not turn an invalid radius %s into a plausible measurement",
    (radius) => {
      const audit = fixture({
        ...QUERY_FIXTURE_SOURCE,
        rows: QUERY_FIXTURE_SOURCE.rows.map((row) =>
          row[0] === "Single c" ? [row[0], row[1], radius] : row,
        ),
      });
      expect(audit.planets.find((planet) => planet.name === "Single c")).toMatchObject({
        radiusEarth: null,
        radiusBasis: "invalid",
      });
    },
  );

  it("retains missing-host records instead of inventing a system binding", () => {
    const rows = [...QUERY_FIXTURE_SOURCE.rows, ["Orphan b", "Missing host", 1]];
    const audit = fixture({
      ...QUERY_FIXTURE_SOURCE,
      rows,
      cohort: { ...QUERY_FIXTURE_SOURCE.cohort, pinnedPlanets: rows.length },
    });
    expect(audit.planets.find((planet) => planet.name === "Orphan b")).toMatchObject({
      hostId: null,
      systemId: null,
      membershipBasis: "missing-host",
    });
  });

  it("fails closed on conflicting duplicate identity instead of choosing an arbitrary system", () => {
    const rows = [...QUERY_FIXTURE_SOURCE.rows, ["Single b", "Three", 0.8]];
    expect(() =>
      fixture({
        ...QUERY_FIXTURE_SOURCE,
        rows,
        cohort: { ...QUERY_FIXTURE_SOURCE.cohort, pinnedPlanets: rows.length },
      }),
    ).toThrow("Conflicting source rows");
  });

  it("rejects wrong host versions, missing required columns and truncated source rows", () => {
    expect(() => fixture({ ...QUERY_FIXTURE_SOURCE, hostSnapshotRevision: "different" })).toThrow(
      "pinned host crosswalk",
    );
    expect(() =>
      fixture({ ...QUERY_FIXTURE_SOURCE, columns: ["pl_name", "hostname", "pl_name"] }),
    ).toThrow("exactly one");
    expect(() =>
      fixture({ ...QUERY_FIXTURE_SOURCE, rows: [[], ...QUERY_FIXTURE_SOURCE.rows.slice(1)] }),
    ).toThrow("invalid width");
  });

  it("rejects changed source multiplicity instead of using an obsolete single-host boundary", () => {
    expect(() =>
      fixture({
        ...QUERY_FIXTURE_SOURCE,
        columns: [...QUERY_FIXTURE_SOURCE.columns, "sy_snum"],
        rows: QUERY_FIXTURE_SOURCE.rows.map((row) => [...row, 2]),
      }),
    ).toThrow("Source stellar count differs");
  });
});

describe("pinned real-data query audit", () => {
  it("reproduces the committed exact-four selection and separates unresolved boundaries", () => {
    const source = sourceJson as unknown as NasaExoplanetSourceSnapshot;
    const audit = auditExoplanetQueryData(
      source,
      EXOPLANET_HOST_CATALOG,
      EXOPLANET_HOST_CATALOG_SNAPSHOT.sourceRevision,
    );
    expect(audit.systems.filter((system) => system.cataloguedConfirmedPlanetCount === 4)).toEqual(
      reportJson.systems.exactFour,
    );
    expect(
      audit.systems.filter((system) => system.cataloguedConfirmedPlanetCount === null),
    ).toHaveLength(reportJson.systems.unresolvedBoundary);
    expect(audit.planets).toHaveLength(source.cohort.pinnedPlanets);
    expect(audit.planets.every((planet) => planet.hostId !== null)).toBe(true);
  });
});
