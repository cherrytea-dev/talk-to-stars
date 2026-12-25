import { describe, expect, it, vi } from "vitest";

import {
  CATALOGUED_EXOPLANET_SYSTEMS,
  evaluateCataloguedTopologyOffsets,
  getCataloguedExoplanetOrbitGeometry,
  materializeCataloguedExoplanetSystem,
  materializeCataloguedExoplanetSystemWithPhotometry,
  searchCataloguedExoplanetSystems,
} from "./cataloguedExoplanetSystem";
import { orientCataloguedOrbitPoint } from "./cataloguedTopologyMotion";

describe("catalogued exoplanet system materialization", () => {
  it("keeps curated Proxima photometry and referenced components offline and unchanged", async () => {
    const fetcher = vi.fn();
    const baseline = materializeCataloguedExoplanetSystem("alpha-centauri")!;
    const enriched = await materializeCataloguedExoplanetSystemWithPhotometry(
      "alpha-centauri",
      fetcher,
    );
    expect(fetcher).not.toHaveBeenCalled();
    expect(enriched?.stars).toEqual(baseline.stars);
    for (let i = 0; i < baseline.stars.length; i++)
      expect(enriched?.stars[i]).toBe(baseline.stars[i]);
  });
  it("keeps the bulk catalogue searchable without manually registered systems", () => {
    expect(CATALOGUED_EXOPLANET_SYSTEMS.length).toBeGreaterThan(4_000);
    const [kelt] = searchCataloguedExoplanetSystems("KELT-4");
    expect(kelt).toMatchObject({
      name: "KELT-4",
      cataloguedStarCount: 3,
      cataloguedPlanetCount: 1,
      topologySource: "msc",
    });
  });

  it("materializes KELT-4 and PH1 from the same generic topology path", () => {
    const keltDescriptor = searchCataloguedExoplanetSystems("KELT-4")[0];
    const ph1Descriptor = searchCataloguedExoplanetSystems("PH1")[0];
    const kelt = materializeCataloguedExoplanetSystem(keltDescriptor.id)!;
    const ph1 = materializeCataloguedExoplanetSystem(ph1Descriptor.id)!;

    expect(kelt.stars).toHaveLength(3);
    expect(kelt.planets.map(({ name }) => name)).toEqual(["KELT-4 A b"]);
    expect(ph1.stars).toHaveLength(4);
    expect(ph1.planets.map(({ name }) => name)).toEqual(["PH1 b"]);
  });

  it("evaluates nested barycentres before the planet attached to them", () => {
    const descriptor = searchCataloguedExoplanetSystems("PH1")[0];
    const system = materializeCataloguedExoplanetSystem(descriptor.id)!;
    const offsets = evaluateCataloguedTopologyOffsets(system.topology, Date.UTC(2026, 0, 1));
    const planet = system.planets[0];
    const orbit = system.topology.orbits.find(({ orbiterId }) => orbiterId === planet.id)!;

    expect(orbit.centreId).toBe("msc-subsystem-A");
    expect(offsets.get(orbit.centreId)).toBeDefined();
    expect(offsets.get(planet.id)).toBeDefined();
  });

  it("keeps catalogue binary siblings opposite their shared barycentre", () => {
    const descriptor = searchCataloguedExoplanetSystems("KELT-4")[0];
    const system = materializeCataloguedExoplanetSystem(descriptor.id)!;
    const offsets = evaluateCataloguedTopologyOffsets(system.topology, Date.UTC(2026, 0, 1));
    const root = offsets.get("msc-root")!;
    const a = offsets.get("msc-component-A")!;
    const b = offsets.get("msc-subsystem-B")!;
    const ba = offsets.get("msc-component-Ba")!;
    const bb = offsets.get("msc-component-Bb")!;
    const relative = (
      point: { xAu: number; yAu: number; zAu: number },
      centre: { xAu: number; yAu: number; zAu: number },
    ) => ({
      x: point.xAu - centre.xAu,
      y: point.yAu - centre.yAu,
      z: point.zAu - centre.zAu,
    });
    const dot = (
      left: { x: number; y: number; z: number },
      right: { x: number; y: number; z: number },
    ) => left.x * right.x + left.y * right.y + left.z * right.z;

    expect(dot(relative(a, root), relative(b, root))).toBeLessThan(0);
    expect(dot(relative(ba, b), relative(bb, b))).toBeLessThan(0);
  });

  it("uses the same measured inclination for PH1 component positions and orbit guides", () => {
    const descriptor = searchCataloguedExoplanetSystems("PH1")[0];
    const system = materializeCataloguedExoplanetSystem(descriptor.id)!;
    const orbit = system.topology.orbits.find(({ orbiterId }) => orbiterId === "msc-component-Ab")!;
    expect(orbit.geometry.kind).toBe("keplerian");
    if (orbit.geometry.kind !== "keplerian") return;

    const point = orientCataloguedOrbitPoint(orbit.geometry, 0, 1);
    expect(Math.abs(point.yAu)).toBeGreaterThan(0.75);
    expect(Math.hypot(point.xAu, point.yAu, point.zAu)).toBeCloseTo(1, 8);
  });

  it("uses PH1 b's published near-coplanar orbit instead of the default reference plane", () => {
    const descriptor = searchCataloguedExoplanetSystems("PH1")[0];
    const system = materializeCataloguedExoplanetSystem(descriptor.id)!;
    const binaryOrbit = system.topology.orbits.find(
      ({ orbiterId }) => orbiterId === "msc-component-Ab",
    )!;
    const planetOrbit = system.topology.orbits.find(
      ({ orbiterId }) => orbiterId === system.planets[0].id,
    )!;
    expect(binaryOrbit.geometry.kind).toBe("keplerian");
    expect(planetOrbit.geometry.kind).toBe("keplerian");
    if (binaryOrbit.geometry.kind !== "keplerian" || planetOrbit.geometry.kind !== "keplerian") {
      return;
    }

    expect(planetOrbit.geometry.inclinationDegrees).toMatchObject({
      value: 90.05,
      basis: "real",
      sourceId: "https://arxiv.org/abs/1210.3612",
    });
    expect(planetOrbit.geometry.longitudeAscendingNodeDegrees?.value).toBe(0.89);

    expect(getCataloguedExoplanetOrbitGeometry(system, system.planets[0].id)).toBe(
      planetOrbit.geometry,
    );

    const radians = (degrees: number) => (degrees * Math.PI) / 180;
    const binaryInclination = radians(binaryOrbit.geometry.inclinationDegrees!.value);
    const planetInclination = radians(planetOrbit.geometry.inclinationDegrees!.value);
    const nodeDifference = radians(
      planetOrbit.geometry.longitudeAscendingNodeDegrees!.value -
        binaryOrbit.geometry.longitudeAscendingNodeDegrees!.value,
    );
    const mutualInclination = Math.acos(
      Math.sin(binaryInclination) * Math.sin(planetInclination) * Math.cos(nodeDifference) +
        Math.cos(binaryInclination) * Math.cos(planetInclination),
    );

    expect((mutualInclination * 180) / Math.PI).toBeCloseTo(2.62, 1);
  });

  it("replaces an MSC appearance model with Gaia photometry when available", async () => {
    const descriptor = searchCataloguedExoplanetSystems("Kepler-1647")[0];
    const system = await materializeCataloguedExoplanetSystemWithPhotometry(
      descriptor.id,
      async (sourceId) => ({
        sourceId,
        designation: `Gaia DR3 ${sourceId}`,
        raDegrees: 1,
        decDegrees: 2,
        parallaxMas: 3,
        parallaxErrorMas: 0.1,
        apparentMagnitudeG: 13.2,
        bpRp: 1.72,
        temperatureKelvin: 4_180,
      }),
    );
    const primary = system!.stars.find(({ sourceId }) => /^\d+$/.test(sourceId))!;

    expect(primary).toMatchObject({
      name: "Kepler-1647",
      apparentMagnitudeG: 13.2,
      bpRp: 1.72,
      temperatureKelvin: 4_180,
      magnitudeLabel: "Gaia G",
      colorIndexLabel: "Gaia BP−RP",
    });
    expect(primary.radiusSolar).toBeUndefined();
  });
});
