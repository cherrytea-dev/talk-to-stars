import {
  COMPACT_BINARY_TRANSFER_STUDIES,
  materializeCompactBinarySystem,
} from "../features/compact-objects/compactBinarySystems";
import { describe, expect, it } from "vitest";

import {
  LEGACY_SUN_SURFACE_COLORS,
  SUN_RESOLVED_STAR_APPEARANCE,
  SUN_SURFACE_COLORS,
} from "../features/stellar/stellarVisualPolicy";
import {
  getVisualLabObjectCount,
  VISUAL_LAB_GROUPS,
  VISUAL_LAB_LANIAKEA_VARIANTS,
  VISUAL_LAB_MOONS,
  VISUAL_LAB_MILKY_WAY_VARIANTS,
  VISUAL_LAB_SOLAR_OBJECTS,
  VISUAL_LAB_STARS,
  VISUAL_LAB_TRAPPIST_PLANETS,
} from "./visualLabCatalog";
import { COSMIC_BACKGROUND_SAMPLES } from "./cosmicBackgroundCatalog";
import { PLANCK_CMB_SOURCE, WORLD_SPHERE_VARIANTS } from "./worldSphereCatalog";

describe("visual lab catalogue", () => {
  it("labels the main groups by Atlas level and orders them from near to far", () => {
    expect(VISUAL_LAB_GROUPS.map(({ id, level }) => [id, level])).toEqual([
      ["solar", "L0"],
      ["comets", "LAB"],
      ["mercury-impact", "LAB"],
      ["moons", "L0"],
      ["trappist", "L0"],
      ["exoplanet-textures", "LAB"],
      ["easter-egg", "FICTIONAL"],
      ["stars", "L0–2"],
      ["stellar-surfaces", "LAB"],
      ["pulsars", "L0–2"],
      ["mass-transfer", "L1–2"],
      ["brown-dwarfs", "LAB"],
      ["orbits", "L1–2"],
      ["constellations", "L2–4"],
      ["l3-stars", "L3–4"],
      ["milky-way", "L4"],
      ["quasars", "AGN"],
      ["black-hole", "L4"],
      ["cosmic-backgrounds", "L4–5"],
      ["world-sphere", "L8"],
      ["local-volume", "L5–6"],
      ["laniakea", "L8"],
      ["cosmic-web", "L9"],
      ["cosmological-survey", "L10"],
    ]);
  });

  it("lists each admitted transferring pair once using navigable catalogue IDs", () => {
    expect(getVisualLabObjectCount("mass-transfer")).toBe(COMPACT_BINARY_TRANSFER_STUDIES.length);
    expect(COMPACT_BINARY_TRANSFER_STUDIES.map((s) => s.name)).toEqual(
      expect.arrayContaining(["V404 Cygni", "XTE J1118+480", "Cygnus X-1"]),
    );
    for (const study of COMPACT_BINARY_TRANSFER_STUDIES) {
      expect(materializeCompactBinarySystem(study.id)?.massTransfers).toHaveLength(1);
    }
  });
  it("contains all planets and the five canonical dwarf planets", () => {
    expect(VISUAL_LAB_SOLAR_OBJECTS.map((object) => object.id)).toEqual([
      "mercury",
      "venus",
      "earth",
      "mars",
      "jupiter",
      "saturn",
      "uranus",
      "neptune",
      "pluto",
      "eris",
      "haumea",
      "makemake",
      "ceres",
    ]);
  });

  it("keeps the requested comparison sets compact", () => {
    expect(VISUAL_LAB_MOONS).toHaveLength(14);
    expect(VISUAL_LAB_TRAPPIST_PLANETS).toHaveLength(7);
    expect(VISUAL_LAB_STARS).toHaveLength(12);
    expect(
      VISUAL_LAB_STARS.find(({ id }) => id === "xrb:fortin-lmxb:v404cyg-f87e7469:donor")
        ?.rocheMassRatio,
    ).toBeGreaterThan(0);
    expect(VISUAL_LAB_MILKY_WAY_VARIANTS).toHaveLength(9);
    expect(COSMIC_BACKGROUND_SAMPLES).toHaveLength(6);
    expect(getVisualLabObjectCount("stellar-surfaces")).toBe(4);
    expect(getVisualLabObjectCount("pulsars")).toBe(3);
    expect(getVisualLabObjectCount("milky-way")).toBe(9);
    expect(getVisualLabObjectCount("cosmic-backgrounds")).toBe(6);
    expect(getVisualLabObjectCount("world-sphere")).toBe(3);
    expect(getVisualLabObjectCount("local-volume")).toBe(17);
    expect(getVisualLabObjectCount("laniakea")).toBe(3);
    expect(getVisualLabObjectCount("cosmic-web")).toBe(2);
    expect(getVisualLabObjectCount("cosmological-survey")).toBe(8);
    expect(getVisualLabObjectCount("easter-egg")).toBe(2);
    expect(getVisualLabObjectCount("l3-stars")).toBe(1);
    expect(getVisualLabObjectCount("constellations")).toBe(1);
    expect(getVisualLabObjectCount("orbits")).toBe(1);
    expect(getVisualLabObjectCount("black-hole")).toBe(1);
    expect(getVisualLabObjectCount("brown-dwarfs")).toBe(4);
  });

  it("offers an observed quiet CMB sphere without presenting the hybrid as observation", () => {
    expect(WORLD_SPHERE_VARIANTS).toEqual([
      expect.objectContaining({
        id: "world-sphere-deep-galaxies",
        scientificStatus: expect.stringContaining("Derived isotropic"),
      }),
      expect.objectContaining({
        id: "world-sphere-cmb",
        scientificStatus: expect.stringContaining("Observed microwave"),
      }),
      expect.objectContaining({
        id: "world-sphere-hybrid",
        scientificStatus: expect.stringContaining("Display study"),
      }),
    ]);
    expect(PLANCK_CMB_SOURCE).toMatchObject({
      credit: "ESA/Planck Collaboration",
      textureUrl: "/assets/world-sphere-lab/planck-cmb-legacy-2018.jpg",
    });
  });

  it("offers three matched Laniakea density treatments", () => {
    expect(VISUAL_LAB_LANIAKEA_VARIANTS).toEqual([
      expect.objectContaining({ id: "laniakea-points" }),
      expect.objectContaining({ id: "laniakea-cloudlets" }),
      expect.objectContaining({ id: "laniakea-soft-field" }),
    ]);
  });

  it("includes measured rapid-rotator figure studies", () => {
    expect(VISUAL_LAB_STARS.slice(-2).map(({ id }) => id)).toEqual([
      "star-altair",
      "star-achernar",
    ]);
  });

  it("keeps the observed 2MASS XSC draft distinct from the synthetic background", () => {
    expect(
      COSMIC_BACKGROUND_SAMPLES.find(({ id }) => id === "cosmic-background-2mass-xsc-observed"),
    ).toMatchObject({
      status: "Observed catalogue rendering",
      presentation: "sky-globe",
      textureUrl: "/assets/cosmic-background-lab/2mass-xsc-observed.png",
    });
    expect(
      COSMIC_BACKGROUND_SAMPLES.find(({ id }) => id === "cosmic-background-derived"),
    ).toMatchObject({ status: "Derived reconstruction", presentation: "sky-globe" });
    expect(
      COSMIC_BACKGROUND_SAMPLES.find(({ id }) => id === "cosmic-background-2mass-xsc-modelled"),
    ).toMatchObject({
      status: "Observed + modelled catalogue rendering",
      presentation: "sky-globe",
      textureUrl: "/assets/cosmic-background-lab/2mass-xsc-modelled.png",
    });
    expect(
      COSMIC_BACKGROUND_SAMPLES.filter(({ presentation }) => presentation === "sky-globe"),
    ).toHaveLength(3);
  });

  it("keeps the Solar colour study isolated from the production baseline", () => {
    const solarStudy = VISUAL_LAB_STARS.slice(0, 4);

    expect(solarStudy.map((sample) => sample.id)).toEqual([
      "star-sun-legacy",
      "star-sun-current",
      "star-sun-rosy",
      "star-sun-bright",
    ]);
    expect(solarStudy.every((sample) => sample.seed === "sun")).toBe(true);
    expect(solarStudy.every((sample) => sample.temperatureKelvin === 5_772)).toBe(true);
    expect(solarStudy[0].color).toBe(LEGACY_SUN_SURFACE_COLORS.overview);
    expect(solarStudy[0].appearance).toBeUndefined();
    expect(solarStudy[1].color).toBe(SUN_SURFACE_COLORS.overview);
    expect(solarStudy[1].appearance).toEqual(SUN_RESOLVED_STAR_APPEARANCE);
    expect(solarStudy.slice(1).every((sample) => sample.appearance)).toBe(true);
  });
});
