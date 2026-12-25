import { describe, expect, it } from "vitest";
import audit from "../../../reports/galactic-centre-import-audit.json";
import { buildNavigatorTree, searchNavigatorTree } from "../../catalog/navigatorTree";
import { buildStellarObjectDataSections } from "../../labs/objectDataSources";
import { getStellarDisplayMagnitude, getAbsoluteMagnitudeG } from "../stellar/stellarCatalog";
import { canNavigateStellarEntity } from "../stellar/stellarSystemTargets";
import {
  getCataloguedStellarSystemDescriptor,
  getCataloguedStellarSystemStructure,
  materializeCataloguedStellarSystem,
  materializeCataloguedStellarSystemWithPhotometry,
  searchCataloguedStellarSystems,
} from "../stellar/cataloguedStellarSystem";
import {
  GALACTIC_CENTRE_CATALOG,
  getGalacticCentreOrbitAdmissionIssues,
  getGalacticCentrePotential,
  getSelectedGalacticCentreOrbit,
} from "./galacticCentreCatalog";
import {
  materializeGalacticCentreSystem,
  GALACTIC_CENTRE_SYSTEM_ID,
} from "./galacticCentreSystems";
import { createGalacticCentreOrbitProvider } from "./galacticCentreOrbits";

describe("Gillessen 2017 catalogue extension", () => {
  const catalog = GALACTIC_CENTRE_CATALOG;
  const system = materializeGalacticCentreSystem(GALACTIC_CENTRE_SYSTEM_ID)!;

  it("materializes all spatial members through the shared async Navigator facade", async () => {
    const materialized =
      await materializeCataloguedStellarSystemWithPhotometry(GALACTIC_CENTRE_SYSTEM_ID);
    expect(materialized?.stars).toHaveLength(39);
    expect(materialized?.catalogueOnlyMembers?.[0].descriptor.id).toBe("gc-s111");
    expect(
      getCataloguedStellarSystemDescriptor(GALACTIC_CENTRE_SYSTEM_ID)?.capabilities
        ?.spatialNavigation,
    ).not.toBe(false);
  });

  it("imports all 40 CDS identities and 44 independent solutions without replacing the four priorities", () => {
    expect(audit).toMatchObject({
      sourceRows: 40,
      cataloguedObjects: 40,
      addedObjects: 36,
      orbitSolutions: 44,
      unsupportedBoundMotion: ["gc-s111"],
    });
    expect(catalog.stars).toHaveLength(40);
    expect(new Set(catalog.stars.map((star) => star.objectId)).size).toBe(40);
    const supplement = catalog.stars
      .flatMap((star) => star.solutions)
      .filter((solution) => solution.sourceId === "gillessen-2017-table3");
    expect(supplement).toHaveLength(40);
    for (const name of ["S2", "S29", "S38", "S55"]) {
      const star = catalog.stars.find((star) => star.name === name)!;
      expect(star.solutions).toHaveLength(2);
      expect(getSelectedGalacticCentreOrbit(star)?.sourceId).toBe("gravity-2022-four-star-fit");
    }
    expect(catalog.stars.find((star) => star.name === "R34")?.objectId).toBe("gc-r34");
    expect(catalog.stars.find((star) => star.name === "R44")?.objectId).toBe("gc-r44");
    expect(catalog.stars.find((star) => star.name === "S1")?.aliases).toContain("[EG97] S1");
  });

  it("uses the combined-S2 calibration and the published classical period without inventing an osculating epoch", () => {
    const star = catalog.stars.find((star) => star.name === "S1")!;
    const solution = getSelectedGalacticCentreOrbit(star)!;
    const potential = getGalacticCentrePotential(solution)!;
    expect(potential.massSolar).toMatchObject({
      value: 4_350_000,
      uncertainty: 130_000,
      sourceRow: "Table1:3",
    });
    expect(potential.distanceParsecs).toMatchObject({ value: 8330, uncertainty: 120 });
    expect(solution.osculatingEpochJulianYear).toBeNull();
    expect(getGalacticCentreOrbitAdmissionIssues(solution, potential)).toEqual([]);
    const provider = createGalacticCentreOrbitProvider(solution, potential);
    expect(provider.semimajorAxisAu).toBeCloseTo(4956.35);
    expect(provider.orbitalPeriodDays).toBe(166 * 365.25);
    expect(solution.publishedPeriodYears).toMatchObject({
      value: 166,
      uncertainty: 5.8,
      unit: "yr",
      sourceRow: "table3:S1",
    });
    expect(
      system.topology.orbits.find((orbit) => orbit.orbiterId === star.objectId)?.geometry,
    ).toMatchObject({ orbitalPeriodDays: { value: 166 * 365.25, basis: "real" } });
    expect(
      getGalacticCentreOrbitAdmissionIssues(
        { ...solution, publishedPeriodYears: { ...solution.publishedPeriodYears!, value: 0 } },
        potential,
      ),
    ).toContain("invalid-published-period");
  });

  it("retains infrared evidence separately from illustrative optical cues and fitted parameters", () => {
    for (const star of system.stars) {
      expect(star.photometryEvidence?.[0].band).toBe("K");
      expect(star.photometry).toBeUndefined();
      expect(star.apparentMagnitudeG).toBeUndefined();
      expect(getAbsoluteMagnitudeG(star)).toBeUndefined();
      expect(Number.isFinite(getStellarDisplayMagnitude(star))).toBe(true);
      if (!star.stellarAppearance?.published) {
        expect(star.temperatureKelvin).toBeUndefined();
        expect(star.radiusSolar).toBeUndefined();
      }
    }
    const s1 = system.stars.find((star) => star.id === "gc-s1")!;
    expect(s1.photometryEvidence?.[0].apparentMagnitude).toBe(14.7);
    expect(
      buildStellarObjectDataSections(s1).find((section) => section.id === "photometry")?.sources[0],
    ).toMatchObject({ label: "K measurements", url: s1.photometryEvidence![0].sourceUrl });
  });

  it("makes S111 inspectable through the common tree/search/restore facade without a renderable target", () => {
    const descriptor = getCataloguedStellarSystemDescriptor("gc-s111")!;
    expect(canNavigateStellarEntity(descriptor)).toBe(false);
    expect(materializeCataloguedStellarSystem("gc-s111")).toBeUndefined();
    const structure = getCataloguedStellarSystemStructure("gc-s111")!;
    expect(structure.facts).toContainEqual({
      label: "Published eccentricity",
      value: "1.092 ± 0.064",
    });
    expect(system.stars.some((star) => star.id === "gc-s111")).toBe(false);
    expect(system.orbitPaths?.has("orbit-gc-s111")).toBe(false);
    expect(searchCataloguedStellarSystems("S111")[0].id).toBe("gc-s111");
    const tree = buildNavigatorTree(
      "solar",
      "all",
      [],
      GALACTIC_CENTRE_SYSTEM_ID,
      false,
      [],
      [system],
    );
    const result = searchNavigatorTree(tree, "S111");
    expect(
      result.map((entry) => ({ id: entry.node.entity.id, name: entry.node.entity.name })),
    ).toEqual([{ id: "gc-s111", name: "S111" }]);
    expect(result[0].node.entity.id).toBe("gc-s111");
    expect(canNavigateStellarEntity(result[0].node.entity)).toBe(false);
  });
});
