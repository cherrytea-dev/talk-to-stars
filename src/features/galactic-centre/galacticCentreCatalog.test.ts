import { describe, expect, it } from "vitest";
import { assertValidCelestialSystemTopology } from "../celestial/celestialSystemTopology";
import {
  createCelestialTopologyRegistry,
  validateCelestialTopologyRegistry,
} from "../celestial/celestialTopologyRegistry";
import { BASE_CELESTIAL_SYSTEM_TOPOLOGIES } from "../celestial/baseCelestialTopologyRegistry";
import {
  getAbsoluteMagnitudeG,
  getStellarColor,
  getStellarDisplayMagnitude,
  getStellarPosition,
} from "../stellar/stellarCatalog";
import { getGalacticCentrePosition } from "../cosmos/galacticReference";
import {
  GALACTIC_CENTRE_CATALOG,
  getGalacticCentreOrbitAdmissionIssues,
  getSelectedGalacticCentreOrbit,
  getGalacticCentrePotential,
  validateGalacticCentreCatalog,
} from "./galacticCentreCatalog";
import {
  GALACTIC_CENTRE_SYSTEM_ID,
  getGalacticCentreSystemForObject,
  materializeGalacticCentreSystem,
  searchGalacticCentreSystems,
} from "./galacticCentreSystems";

describe("strict Galactic-centre catalogue", () => {
  const catalog = GALACTIC_CENTRE_CATALOG;
  it("preserves the indivisible four-star fit and its measurement provenance", () => {
    expect(validateGalacticCentreCatalog(catalog)).toEqual([]);
    expect(
      catalog.stars
        .filter((star) => star.selectedSolutionId.startsWith("gravity-2022"))
        .map(({ name }) => name)
        .sort(),
    ).toEqual(["S2", "S29", "S38", "S55"]);
    expect(catalog.potentials[0].massSolar).toMatchObject({
      value: 4_297_000,
      uncertainty: 12_000,
      sourceRow: "A2.T1.2.2",
    });
    expect(catalog.potentials[0].distanceParsecs.value).toBe(8277);
    for (const star of catalog.stars)
      expect(
        getGalacticCentreOrbitAdmissionIssues(
          getSelectedGalacticCentreOrbit(star)!,
          getGalacticCentrePotential(getSelectedGalacticCentreOrbit(star)!)!,
        ),
      ).toEqual(star.name === "S111" ? ["nonpositive-semimajor-axis", "nonelliptic-orbit"] : []);
    expect(getSelectedGalacticCentreOrbit(catalog.stars[0])!.semimajorAxisArcsec).toMatchObject({
      value: 0.12495,
      uncertainty: 0.00004,
    });
  });
  it("rejects missing phase, mixed fits, unsupported frames, bad units and nonelliptic orbits", () => {
    const solution = getSelectedGalacticCentreOrbit(catalog.stars[0])!;
    expect(
      getGalacticCentreOrbitAdmissionIssues(
        { ...solution, pericentreJulianYear: null },
        catalog.potentials[0],
      ),
    ).toContain("invalid-pericentreJulianYear");
    expect(
      getGalacticCentreOrbitAdmissionIssues(
        { ...solution, potentialId: "other-fit" },
        catalog.potentials[0],
      ),
    ).toContain("incompatible-potential");
    expect(
      getGalacticCentreOrbitAdmissionIssues(
        { ...solution, frame: "ecliptic" },
        catalog.potentials[0],
      ),
    ).toContain("unsupported-reference-frame");
    expect(
      getGalacticCentreOrbitAdmissionIssues(
        { ...solution, eccentricity: { ...solution.eccentricity!, value: 1 } },
        catalog.potentials[0],
      ),
    ).toContain("nonelliptic-orbit");
    expect(
      getGalacticCentreOrbitAdmissionIssues(
        { ...solution, semimajorAxisArcsec: { ...solution.semimajorAxisArcsec!, unit: "mas" } },
        catalog.potentials[0],
      ),
    ).toContain("invalid-semimajorAxisArcsec");
  });
  it("selects a new publication and its own potential without changing stellar identity", () => {
    const star = catalog.stars[0];
    const original = getSelectedGalacticCentreOrbit(star)!;
    const alternative = {
      ...original,
      id: "alternative-s2",
      sourceId: "alternative-publication",
      potentialId: "alternative-potential",
    };
    const potential = {
      ...catalog.potentials[0],
      id: alternative.potentialId,
      sourceId: alternative.sourceId,
    };
    const updated = {
      ...catalog,
      sources: [...catalog.sources, { ...catalog.sources[0], id: alternative.sourceId }],
      potentials: [...catalog.potentials, potential],
      stars: [
        {
          ...star,
          selectedSolutionId: alternative.id,
          solutions: [...star.solutions, alternative],
        },
        ...catalog.stars.slice(1),
      ],
    };
    expect(validateGalacticCentreCatalog(updated)).toEqual([]);
    const selected = getSelectedGalacticCentreOrbit(updated.stars[0])!;
    expect(selected.id).toBe(alternative.id);
    expect(updated.stars[0].objectId).toBe(star.objectId);
    expect(getGalacticCentrePotential(selected, updated)).toBe(potential);
    expect(getGalacticCentreOrbitAdmissionIssues(selected, potential)).toEqual([]);
    expect(getGalacticCentreOrbitAdmissionIssues(selected, catalog.potentials[0])).toContain(
      "incompatible-potential",
    );
  });
  it("adds one partial body-centred topology without duplicating the existing black hole", () => {
    const materialized = materializeGalacticCentreSystem(GALACTIC_CENTRE_SYSTEM_ID)!;
    assertValidCelestialSystemTopology(materialized.topology);
    const registry = createCelestialTopologyRegistry([
      ...BASE_CELESTIAL_SYSTEM_TOPOLOGIES,
      materialized.topology,
    ]);
    expect(validateCelestialTopologyRegistry(registry)).toEqual([]);
    expect(materialized.topology.completeness).toBe("partial");
    expect(materialized.stars).toHaveLength(39);
    expect(materialized.descriptor.cataloguedStarCount).toBe(40);
    expect(materialized.catalogueOnlyMembers?.map((member) => member.descriptor.id)).toEqual([
      "gc-s111",
    ]);
    expect(
      materialized.topology.orbits.find((orbit) => orbit.orbiterId === "gc-s111"),
    ).toMatchObject({ binding: "unknown", geometry: { kind: "unknown" } });
    expect(
      materialized.evaluateOffsets!(materialized.topology, Date.UTC(2026, 10, 26)).has("gc-s111"),
    ).toBe(false);
    expect(materialized.planets).toEqual([]);
    expect(
      materialized.topology.nodes.filter(
        (node) => node.kind === "body" && node.objectId === "sagittarius-a-star",
      ),
    ).toHaveLength(1);
    expect(materialized.stars.some(({ id }) => id === "sagittarius-a-star")).toBe(false);
    expect(materialized.preservePhysicalLayout).toBe(true);
  });
  it("keeps display models out of catalogue photometry and physical measurement fields", () => {
    const system = materializeGalacticCentreSystem(GALACTIC_CENTRE_SYSTEM_ID)!;
    for (const star of system.stars) {
      expect(star.parallaxMas).toBeUndefined();
      expect(star.apparentMagnitudeG).toBeUndefined();
      expect(star.bpRp).toBeUndefined();
      if (star.stellarAppearance?.published) {
        expect(star.radiusSolar).toBe(star.stellarAppearance.published.radiusSolar.value);
        expect(star.temperatureKelvin).toBe(
          star.stellarAppearance.published.temperatureKelvin.value,
        );
      } else {
        expect(star.radiusSolar).toBeUndefined();
        expect(star.temperatureKelvin).toBeUndefined();
      }
      expect(getAbsoluteMagnitudeG(star)).toBeUndefined();
      expect(Number.isFinite(getStellarDisplayMagnitude(star))).toBe(true);
      if (star.stellarAppearance?.basis === "neutral")
        expect(getStellarColor(star).getHexString()).toBe("eef4ff");
      expect(getStellarPosition(star).distanceTo(getGalacticCentrePosition())).toBe(0);
      expect(star.displayRepresentation).toContain("illustrative");
    }
  });
  it("finds the shared system by star or black-hole identity", () => {
    expect(searchGalacticCentreSystems("S29")[0].id).toBe(GALACTIC_CENTRE_SYSTEM_ID);
    expect(searchGalacticCentreSystems("Sgr A*")).toHaveLength(1);
    expect(searchGalacticCentreSystems("", 0)).toEqual([]);
    expect(getGalacticCentreSystemForObject("sagittarius-a-star")?.id).toBe(
      GALACTIC_CENTRE_SYSTEM_ID,
    );
    expect(getGalacticCentreSystemForObject("gc-s55")?.id).toBe(GALACTIC_CENTRE_SYSTEM_ID);
    expect(getGalacticCentreSystemForObject("sun")).toBeUndefined();
    expect(materializeGalacticCentreSystem("sun")).toBeUndefined();
  });
});
