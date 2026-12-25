import { EXOMOON_SYSTEMS } from "../features/stellar/exomoonCatalog";
import {
  CLUSTER_SCALE_GALAXIES_BY_ID,
  CLUSTER_SCALE_STRUCTURES,
} from "../features/extragalactic/clusterScaleCatalog";
import { describe, expect, it } from "vitest";

import { SOLAR_OBJECTS_BY_ID } from "../features/solar/solarCatalog";
import { GALACTIC_LANDMARKS_BY_ID } from "../features/cosmos/galacticLandmarks";
import { VISUAL_ASSETS_BY_ID } from "../features/solar/assetManifest";
import { getSurfaceProfile, SOLAR_VISUALS } from "../features/solar/solarVisualCatalog";
import { STELLAR_OBJECTS } from "../features/stellar/stellarCatalog";
import { NEARBY_DWARF_OBJECTS } from "../features/stellar/nearbyDwarfObjects";
import { CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID } from "../features/cosmos/constellationSkyFigures";
import { TRAPPIST_PLANETS } from "../features/stellar/trappistSystem";
import { KOTIKA_PLANET, MEOWSA_STAR } from "../features/fictional/meowsaSystem";
import { LOCAL_VOLUME_GALAXIES } from "../features/extragalactic/localVolumeRuntimeCatalog";
import { LOCAL_GROUP_OBJECTS_BY_ID } from "../features/cosmos/localGroupCatalog";
import { LOCAL_GROUP_RUNTIME_GALAXIES_BY_ID } from "../features/extragalactic/localGroupRuntimeGalaxyCatalog";
import {
  buildExoplanetDataSections,
  buildLandmarkDataSections,
  buildGalaxyDataSections,
  buildClusterScaleStructureDataSections,
  buildSolarObjectDataSections,
  buildStellarObjectDataSections,
} from "./objectDataSources";

describe("object data provenance", () => {
  it("cites the transit fit and astrometry without claiming confirmed NASA membership", () => {
    for (const { host, moons, astrometry } of EXOMOON_SYSTEMS) {
      for (const body of [host, ...moons]) {
        const sections = buildExoplanetDataSections(body);
        expect(sections.flatMap((section) => section.sources.map((source) => source.url))).toEqual([
          host.sourceUrl,
          astrometry.url,
        ]);
        expect(sections.find((section) => section.id === "surface")?.basis).toContain(
          "illustrative Auto texture",
        );
        expect(JSON.stringify(sections)).not.toContain("Confirmed membership");
      }
    }
  });

  it("groups infrared measurements from one catalogue into a single stable source link", () => {
    const dwarf = NEARBY_DWARF_OBJECTS.find((s) => s.name === "WISE 0855-0714")!;
    const photometry = buildStellarObjectDataSections(dwarf).find((s) => s.id === "photometry")!;
    expect(photometry.sources).toHaveLength(1);
    expect(photometry.sources[0].label).toContain("WISE W1");
    expect(photometry.sources[0].label).toContain("WISE W2");
    expect(photometry.basis).toContain("evidence only");
    const surface = buildStellarObjectDataSections(dwarf).find((s) => s.id === "surface")!;
    expect(surface.basis).toContain("scarlet cloud wisps");
    expect(surface.basis).toContain("not magma");
    expect(surface.sources[0].label).toContain("Screaming Brain Studios");
  });
  it("separates Crab observations, approximate distance and assumed depth", () => {
    const sections = buildLandmarkDataSections(GALACTIC_LANDMARKS_BY_ID.get("crab-nebula")!);
    expect(sections.find(({ id }) => id === "position")?.basis).toContain(
      "does not provide a formal uncertainty",
    );
    expect(sections.find(({ id }) => id === "position")?.basis).not.toContain(
      "Galactic-centre distance",
    );
    expect(sections.find(({ id }) => id === "dimensions")?.basis).toContain("depth is assumed");
    expect(sections.find(({ id }) => id === "appearance")?.basis).toContain(
      "not measured tomography",
    );
  });
  it("discloses statistical galaxy structure and assumed orientation separately from measurements", () => {
    const marker = LOCAL_VOLUME_GALAXIES.find(
      (object) => object.representation === "published-diameter-marker",
    )!;
    const sections = buildGalaxyDataSections(marker);
    expect(sections.find((section) => section.id === "appearance")?.basis).toContain(
      "stable assumed orientation",
    );
    expect(sections.find((section) => section.id === "appearance")?.basis).toContain(
      "not individual observed stars",
    );
    expect(sections.find((section) => section.id === "appearance")?.basis).toContain(
      "Distant integrated light and resolved detail share the same 3D orientation",
    );
    expect(sections.find((section) => section.id === "position")?.basis).toContain(
      "Catalogued ICRS centre",
    );
    const m81 = LOCAL_VOLUME_GALAXIES.find((object) => object.id === "m81-pilot")!;
    expect(
      buildGalaxyDataSections(m81).find((section) => section.id === "appearance")?.basis,
    ).toContain("Published sky position angle");
  });
  it("separates individual cluster distances, calibration errors and unresolved fallbacks", () => {
    const measured = buildGalaxyDataSections(CLUSTER_SCALE_GALAXIES_BY_ID.get("vcc-1316")!);
    const radial = measured.find((section) => section.id === "radial-distance")!;
    expect(radial.basis).toContain("SBF");
    expect(radial.basis).toContain("0.15 mag calibration systematic");
    expect(radial.basis).toContain("not averaged");
    expect(radial.sources[0].label).toContain("Blakeslee");
    const unresolved = buildGalaxyDataSections(CLUSTER_SCALE_GALAXIES_BY_ID.get("vcc-92")!);
    expect(unresolved.find((section) => section.id === "radial-distance")?.basis).toContain(
      "unknown individual depth",
    );
  });
  it("discloses cluster-galaxy models and removes the old aggregate-area representation", () => {
    const appearance = buildGalaxyDataSections(CLUSTER_SCALE_GALAXIES_BY_ID.get("fcc-121")!).find(
      (section) => section.id === "appearance",
    )!;
    expect(appearance.basis).toContain("3D barred-spiral");
    expect(appearance.basis).toContain("Illustrative size proxy");
    expect(appearance.basis).toContain(
      "Disk inclination, thickness and near-side geometry are assumed",
    );
    for (const cluster of CLUSTER_SCALE_STRUCTURES) {
      expect(cluster.representation).toBe("catalogue-member-group");
      expect(
        buildClusterScaleStructureDataSections(cluster).find(
          (section) => section.id === "appearance",
        )?.basis,
      ).toContain("no aggregate glow, area sprite or boundary");
    }
  });
  it("separates a planet's catalog, surface and ring sources", () => {
    const saturn = SOLAR_OBJECTS_BY_ID.get("saturn");
    const visual = SOLAR_VISUALS.saturn;
    const surface = getSurfaceProfile(visual, "overview");
    expect(saturn).toBeDefined();
    expect(surface).toBeDefined();

    const sections = buildSolarObjectDataSections(
      saturn!,
      visual,
      surface,
      surface ? VISUAL_ASSETS_BY_ID.get(surface.assetId) : undefined,
    );

    expect(sections.map((section) => section.id)).toEqual(
      expect.arrayContaining(["position", "dimensions", "figure", "system", "surface", "rings"]),
    );
    expect(sections.find((section) => section.id === "surface")?.sources.length).toBeGreaterThan(0);
    expect(sections.find((section) => section.id === "rings")?.sources.length).toBeGreaterThan(0);
    expect(sections.find((section) => section.id === "figure")?.basis).toContain(
      "equatorial, polar",
    );
  });

  it("discloses the shared representational surface for Gaia stars", () => {
    const gaiaStar = STELLAR_OBJECTS.find((object) => !object.catalogLabel)!;
    const sections = buildStellarObjectDataSections(gaiaStar);
    expect(sections.find((section) => section.id === "position")?.sources).toEqual(
      expect.arrayContaining([expect.objectContaining({ label: "Gaia Archive" })]),
    );
    const surface = sections.find((section) => section.id === "surface");
    expect(surface?.basis).toContain("Illustrative convection cells");
    expect(surface?.sources.map((item) => item.label)).toEqual(
      expect.arrayContaining([expect.stringContaining("MIT"), expect.stringContaining("CC0")]),
    );
  });

  it("discloses Achernar's aliased physical figure and observed spin orientation", () => {
    const achernar = CONSTELLATION_FIGURE_STELLAR_OBJECTS_BY_ID.get("hip-7588")!;
    const sections = buildStellarObjectDataSections(achernar);

    expect(sections.map((section) => section.id)).toEqual(
      expect.arrayContaining(["figure", "gravity-darkening", "spin-orientation"]),
    );
    expect(sections.find((section) => section.id === "spin-orientation")?.basis).toContain(
      "Achernar",
    );
  });

  it("does not mislabel the bright Alpha Centauri components as Gaia DR3 sources", () => {
    const alphaCentauriA = STELLAR_OBJECTS.find((object) => object.id === "alpha-centauri-a")!;
    const sections = buildStellarObjectDataSections(alphaCentauriA);
    expect(sections.find((section) => section.id === "position")?.sources).toEqual([
      expect.objectContaining({ label: "HIPPARCOS + LITERATURE" }),
    ]);
    expect(sections.find((section) => section.id === "position")?.basis).toContain("Hipparcos");
  });

  it("marks TRAPPIST surfaces as simulated instead of borrowing another planet map", () => {
    const sections = buildExoplanetDataSections(TRAPPIST_PLANETS[0]);
    const surface = sections.find((section) => section.id === "surface");
    expect(surface?.basis).toContain("illustrative Auto texture");
    expect(surface?.sources).toEqual([]);
  });

  it("labels both easter-egg objects as fictional without scientific sources", () => {
    const starSections = buildStellarObjectDataSections(MEOWSA_STAR);
    const planetSections = buildExoplanetDataSections(KOTIKA_PLANET);

    expect(starSections.every((section) => section.sources.length === 0)).toBe(true);
    expect(planetSections.every((section) => section.sources.length === 0)).toBe(true);
    expect(starSections.map((section) => section.id)).toContain("fictional-appearance");
    expect(planetSections.map((section) => section.id)).toContain("fictional-surface");
  });

  it("distinguishes published half-light models from symbolic galaxy markers", () => {
    const model = LOCAL_GROUP_RUNTIME_GALAXIES_BY_ID.get("ngc-6822")!;
    const marker = LOCAL_GROUP_RUNTIME_GALAXIES_BY_ID.get("mcconnachie-andromeda-xviii")!;
    const modelSections = buildGalaxyDataSections(model);
    const markerSections = buildGalaxyDataSections(marker);

    expect(modelSections.find((section) => section.id === "dimensions")?.basis).toContain(
      "published projected half-light radius",
    );
    expect(modelSections.find((section) => section.id === "appearance")?.basis).toContain(
      "generic derived density",
    );
    expect(markerSections.find((section) => section.id === "dimensions")?.label).toBe(
      "Distance & missing structure",
    );
    expect(markerSections.find((section) => section.id === "appearance")?.basis).toContain(
      "Sky position angle is unavailable",
    );
  });

  it("separates the SMC resolved catalogue from its density display model", () => {
    const smc = LOCAL_GROUP_OBJECTS_BY_ID.get("small-magellanic-cloud")!;
    const sections = buildGalaxyDataSections(smc);

    expect(sections.find((section) => section.id === "resolved-population")?.basis).toContain(
      "4,158",
    );
    expect(sections.find((section) => section.id === "density-lod")?.basis).toContain(
      "model samples, not additional stars",
    );
    expect(sections.find((section) => section.id === "hi-ppv")?.basis).toContain(
      "no measured gas depth",
    );
  });
});
