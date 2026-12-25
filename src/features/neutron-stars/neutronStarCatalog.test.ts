import { describe, expect, it } from "vitest";
import {
  parseAtnfDatabase,
  selectAtnfDistance,
  atnfUncertainty,
  equatorialPosition,
} from "../../../scripts/lib/atnf-pulsar.mjs";
import {
  NEUTRON_STAR_RECORDS,
  NEUTRON_STAR_SOURCE,
  NEUTRON_STAR_SYSTEMS,
  NEUTRON_STAR_SPATIAL_OBJECTS,
  NEUTRON_STAR_MODEL,
  createNeutronStarObject,
  getNeutronStarRecord,
  materializeNeutronStarSystem,
  hasNeutronStarPosition,
  neutronHost,
  neutronGalaxyId,
} from "./neutronStarCatalog";
import { getAtlasHostName } from "../atlas/atlasHostChain";
import { getEstimatedStellarRadiusSolar } from "../stellar/stellarCatalog";
import {
  getCataloguedStellarSystemDescriptor,
  materializeCataloguedStellarSystem,
  searchCataloguedStellarSystems,
  getCataloguedStellarSystemStructure,
} from "../stellar/cataloguedStellarSystem";
import { getNeutronStarFrame, shouldShowNeutronStarBeams } from "./neutronStarVisualPolicy";
import { validateCelestialSystemTopology } from "../celestial/celestialSystemTopology";

describe("ATNF importer", () => {
  it("retains references, negative Pdot and unavailable values, deriving P from frequency", () => {
    const { records } = parseAtnfDatabase(
      "#CATALOGUE 2.9.0\n# Number of pulsars is 1\nPSRJ J0000+0000 ref\nF0 100 1 timing\nF1 1e-15 2 timing\nRAJ 00:00:00 ref\nDECJ +00:00:00 ref\n@",
    );
    expect(records[0].periodSeconds).toBe(0.01);
    expect(records[0].periodDerivative).toBeCloseTo(-1e-19, 25);
    expect(records[0].characteristicAgeYears).toBeNull();
    expect(records[0].dipoleFieldGauss).toBeNull();
    expect(records[0].distance.parsecs).toBeNull();
    expect(records[0].fields.F0).toEqual(["100", "1", "timing"]);
  });
  it("uses independent estimates before significant parallax, then bounded DM and YMW16", () => {
    expect(selectAtnfDistance({ DIST_A: ["2"], PX: ["5.0", "1"], DIST_DM: ["8"] })).toMatchObject({
      parsecs: 2000,
      method: "independent",
    });
    expect(selectAtnfDistance({ PX: ["5.0", "1"] })).toMatchObject({
      parsecs: 200,
      method: "parallax",
    });
    expect(selectAtnfDistance({ PX: ["0.1", "5"], DIST_DM: ["8"] })).toMatchObject({
      parsecs: 8000,
      method: "dispersion-model-ymw16",
    });
    expect(selectAtnfDistance({ DIST_AMN: ["1"], DIST_AMX: ["2"], DIST_DM: ["9"] }).parsecs).toBe(
      2000,
    );
    expect(selectAtnfDistance({ DIST_AMN: ["1"], DIST_AMX: ["2"] }).parsecs).toBe(1500);
    expect(selectAtnfDistance({ DIST_AMN: ["1"] }).parsecs).toBeNull();
    expect(selectAtnfDistance({ DIST_DM: ["-1"] }).parsecs).toBeNull();
    expect(atnfUncertainty(["1.234e-3", "12"])).toBeCloseTo(0.000012, 10);
  });
  it("converts published ecliptic positions without inventing missing coordinates", () => {
    expect(equatorialPosition({ ELONG: ["0"], ELAT: ["0"] })).toMatchObject({
      raDegrees: 0,
      decDegrees: 0,
    });
    expect(equatorialPosition({ ELONG: ["90"], ELAT: ["0"] }).decDegrees).toBeCloseTo(
      23.4392911,
      6,
    );
    expect(equatorialPosition({})).toMatchObject({ raDegrees: null, decDegrees: null });
  });
});

describe("catalogue neutron stars", () => {
  it("preserves the complete pinned catalogue and gates 3D independently", () => {
    expect(NEUTRON_STAR_SOURCE.version).toBe("2.9.0");
    expect(NEUTRON_STAR_RECORDS).toHaveLength(4503);
    expect(NEUTRON_STAR_SYSTEMS).toHaveLength(4503);
    expect(new Set(NEUTRON_STAR_SYSTEMS.map((s) => s.id)).size).toBe(4503);
    expect(NEUTRON_STAR_SPATIAL_OBJECTS).toHaveLength(4429);
    for (const record of NEUTRON_STAR_RECORDS.filter((r) => !hasNeutronStarPosition(r))) {
      expect(createNeutronStarObject(record)).toBeUndefined();
      const id = `atnf:${record.name}`;
      expect(materializeNeutronStarSystem(id)).toBeUndefined();
      expect(
        getCataloguedStellarSystemStructure(id)?.descriptor.capabilities?.spatialNavigation,
      ).toBe(false);
    }
  });
  it("finds common, J and B names through the existing system search", () => {
    expect(getAtlasHostName("atnf:J0534+2200")).toBe("PSR J0534+2200");
    for (const query of ["Crab", "J0534+2200", "B0531+21", "Vela", "нейтронная звезда"]) {
      expect(searchCataloguedStellarSystems(query).some((s) => s.topologySource === "atnf")).toBe(
        true,
      );
    }
    const crab = materializeCataloguedStellarSystem("atnf:J0534+2200")!;
    expect(crab.stars[0].neutronStar?.periodSeconds).toBeCloseTo(1 / 29.946923, 12);
    expect(crab.stars[0].distanceParsecs).toBe(2000);
    expect(validateCelestialSystemTopology(crab.topology)).toEqual([]);
    expect(crab.stars[0].radiusSolar).toBeUndefined();
    expect(getEstimatedStellarRadiusSolar(crab.stars[0])).toBe(
      NEUTRON_STAR_MODEL.representativeRadiusKm / 695700,
    );
    expect(crab.stars[0].apparentMagnitudeG).toBeUndefined();
  });
  it("preserves published Magellanic membership rather than inferring it from distance", () => {
    const external = NEUTRON_STAR_RECORDS.filter((r) =>
      /EXGAL:(SMC|LMC)/.test(r.association ?? ""),
    );
    expect(external).toHaveLength(59);
    expect(neutronGalaxyId(getNeutronStarRecord("J0040-7326")!)).toBe("small-magellanic-cloud");
    expect(external.some((r) => neutronGalaxyId(r) === "large-magellanic-cloud")).toBe(true);
    expect(neutronGalaxyId(getNeutronStarRecord("J0534+2200")!)).toBe("milky-way");
  });
  it("routes pulsar planet hosts to their existing identity and retains their planets", () => {
    const record = getNeutronStarRecord("PSR B1257+12")!;
    const host = neutronHost(record)!;
    const descriptor = getCataloguedStellarSystemDescriptor(host.systemId)!;
    const result = materializeCataloguedStellarSystem(descriptor.id)!;
    expect(descriptor.topologySource).not.toBe("atnf");
    expect(result.planets.length).toBeGreaterThan(0);
    expect(result.stars.some((s) => s.neutronStar?.name === "J1300+1240")).toBe(true);
    expect(result.stars[0].id).toBe(host.objectId);
    expect(result.stars[0].radiusSolar).toBeUndefined();
    expect(
      searchCataloguedStellarSystems("Lich").filter((s) => s.id === descriptor.id),
    ).toHaveLength(1);
  });
});

describe("pulsar presentation", () => {
  it("slows Visual to three seconds using renderer time independently of simulation", () => {
    const state = getNeutronStarFrame(0.01, true, 0.75, 1234, 86400);
    expect(state.phase).toBeCloseTo(Math.PI / 2);
    expect(state.slowdown).toBe(300);
    expect(state.beamWeight).toBe(1);
    expect(state).toEqual(getNeutronStarFrame(0.01, true, 0.75, 98765, 0));
    expect(getNeutronStarFrame(8, true, 2, 0, 0).slowdown).toBe(1);
  });
  it("uses physical Scientific spin and averages unresolved motion without strobing", () => {
    expect(getNeutronStarFrame(1, false, 0, 0.25, 0.01).phase).toBeCloseTo(Math.PI / 2);
    expect(getNeutronStarFrame(0.001, false, 0, 0.25, 1 / 60)).toMatchObject({
      beamWeight: 0,
      envelopeWeight: 1,
      slowdown: 1,
    });
    expect(getNeutronStarFrame(0.001, false, 0, 0.25, 0)).toMatchObject({
      beamWeight: 1,
      envelopeWeight: 0,
    });
    expect(getNeutronStarFrame(null, true, 1, 1, 1)).toMatchObject({
      beamWeight: 0,
      envelopeWeight: 0,
      slowdown: null,
    });
    for (const type of ["AXP", "XINS,NRAD", "RRAT", "RRAT(?)", "NRAD"])
      expect(shouldShowNeutronStarBeams(type)).toBe(false);
  });
});
