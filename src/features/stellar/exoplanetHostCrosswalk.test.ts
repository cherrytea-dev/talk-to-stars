import { describe, expect, it } from "vitest";

import snapshot from "./data/exoplanetHostCrosswalk.snapshot.json";

describe("exoplanet host crosswalk snapshot", () => {
  it("maps every current NASA host to one stable record and sky position", () => {
    expect(snapshot.hosts).toHaveLength(snapshot.summary.hosts);
    expect(new Set(snapshot.hosts.map((host) => host.id)).size).toBe(snapshot.hosts.length);
    expect(new Set(snapshot.hosts.map((host) => host.name)).size).toBe(snapshot.hosts.length);
    expect(snapshot.hosts.every((host) => Number.isFinite(host.astrometry.raDegrees))).toBe(true);
    expect(snapshot.hosts.every((host) => Number.isFinite(host.astrometry.decDegrees))).toBe(true);
    expect(snapshot.hosts.every((host) => host.planetNames.length > 0)).toBe(true);
  });

  it("keeps semantic identity separate from local Gaia-pack availability", () => {
    expect(snapshot.summary.gaiaDr3Identifiers).toBeGreaterThan(
      snapshot.summary.localGaiaStatus.present,
    );
    expect(snapshot.summary.localGaiaStatus["external-only"]).toBeGreaterThan(0);
    expect(
      Object.values(snapshot.summary.localGaiaStatus).reduce((sum, count) => sum + count, 0),
    ).toBe(snapshot.summary.hosts);
  });

  it("classifies every host into one mutually exclusive catalogue relation", () => {
    const classifications = snapshot.hosts.map((host) => host.catalogueClassification.category);
    const allowed = new Set([
      "gaia-dr3-source",
      "non-gaia-catalogued-object",
      "system-component-or-barycenter",
      "unresolved",
    ]);

    expect(classifications.every((classification) => allowed.has(classification))).toBe(true);
    expect(
      Object.values(snapshot.summary.catalogueClassification).reduce(
        (sum, count) => sum + count,
        0,
      ),
    ).toBe(snapshot.summary.hosts);
    expect(snapshot.summary.catalogueClassification["gaia-dr3-source"]).toBe(
      snapshot.summary.gaiaDr3Identifiers,
    );
  });

  it("does not position-match microlensing lenses or pulsars to unrelated optical sources", () => {
    const specialHosts = snapshot.hosts.filter(
      (host) => host.detectionFlags.microlensing || host.detectionFlags.pulsarTiming,
    );

    expect(specialHosts.length).toBeGreaterThan(0);
    expect(specialHosts.every((host) => !host.gaiaPositionMatch)).toBe(true);
    expect(
      specialHosts
        .filter((host) => !host.identifiers.gaiaDr3)
        .every((host) => host.catalogueClassification.category === "non-gaia-catalogued-object"),
    ).toBe(true);
  });

  it("separates multiple Gaia counterparts from truly unresolved crowded fields", () => {
    const kepler1031 = snapshot.hosts.find((host) => host.name === "Kepler-1031");
    const binaryImagingHost = snapshot.hosts.find(
      (host) => host.name === "2MASS J01033563-5515561 A",
    );
    const unresolved = snapshot.hosts
      .filter((host) => host.catalogueClassification.category === "unresolved")
      .map((host) => host.name)
      .sort();

    expect(kepler1031?.catalogueClassification).toMatchObject({
      category: "system-component-or-barycenter",
      subtype: "multiple-gaia-counterparts",
    });
    expect(binaryImagingHost?.catalogueClassification).toMatchObject({
      category: "system-component-or-barycenter",
      subtype: "multiple-positional-counterparts",
    });
    expect(unresolved).toEqual(["MXB 1658-298", "SWEEPS-11", "SWEEPS-4"]);
  });

  it("accepts a positional Gaia source only with isolating astrometric evidence", () => {
    const k2288b = snapshot.hosts.find((host) => host.name === "K2-288 B");

    expect(k2288b).toMatchObject({
      identifiers: { gaiaDr3Basis: "gaia-position-astrometry" },
      catalogueClassification: {
        category: "gaia-dr3-source",
        confidence: "high",
      },
      gaiaPositionMatch: {
        status: "confirmed",
        validation: {
          distanceConsistent: true,
          properMotionConsistent: true,
          isolatedByPosition: true,
        },
      },
    });
  });

  it("uses CNS5 to recover nearby hosts missing from NASA's Gaia cross-identification", () => {
    const lalande21185 = snapshot.hosts.find((host) => host.name === "GJ 411");

    expect(lalande21185).toMatchObject({
      identityBasis: "cns5",
      identifiers: {
        hip: "54035",
        cns5: "2696",
        gj: "411",
      },
      mappingStatus: "three-dimensional",
    });
    expect(lalande21185?.astrometry.distanceParsecs).toBeCloseTo(5.676, 2);
  });

  it("retains unresolved lens and compact-object systems instead of dropping them", () => {
    const positionOnly = snapshot.hosts.filter(
      (host) => host.mappingStatus === "sky-position-only",
    );

    expect(positionOnly).toHaveLength(snapshot.summary.mappingStatus["sky-position-only"]);
    expect(positionOnly.some((host) => host.name === "OGLE-2016-BLG-1227L")).toBe(true);
    expect(positionOnly.some((host) => host.name === "PSR B1620-26")).toBe(true);
  });
});
