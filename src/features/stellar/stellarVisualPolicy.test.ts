import { EXOMOON_SYSTEMS, STORM_58, STORM_58_MOONS } from "./exomoonCatalog";
import { getCataloguedExoplanetAppearance } from "./exoplanetAppearanceCatalog";
import { EXOPLANET_AUTO_PREVIEW_PLANETS } from "../../labs/exoplanetAutoPreviewCatalog";
import { materializeCataloguedStellarSystem } from "./cataloguedStellarSystem";
import { describe, expect, it } from "vitest";
import { getStellarMarkerDiameter, getStellarVisualModel } from "./stellarVisualPolicy";
import {
  materializeCompactBinarySystem,
  searchCompactBinarySystems,
} from "../compact-objects/compactBinarySystems";
import {
  incidentIntensityAt,
  irradiatedDiskIntensity,
  visualXrayHeatingGain,
} from "./stellarIrradiation";
import { PROCEDURAL_VISUAL_MODELS } from "../solar/assetManifest";
import {
  ATLAS_VISUAL_BEAM_PROFILE,
  BEAM_MAP_SIZE,
  createBeamMap,
} from "../neutron-stars/pulsarBeamProfiles";
import {
  getNeutronStarSurfaceStudy,
  NEUTRON_STAR_SURFACE_TINT,
  NEUTRON_STAR_SURFACE_VIEWS,
} from "../neutron-stars/neutronStarSurface";
import {
  createNeutronStarObject,
  getNeutronStarRecord,
  NEUTRON_STAR_MODEL,
} from "../neutron-stars/neutronStarCatalog";
import { BROWN_DWARF_SURFACE_ASSET, VISUAL_ASSETS_BY_ID } from "../solar/assetManifest";
import { NEARBY_DWARF_OBJECTS } from "./nearbyDwarfObjects";
import { STELLAR_OBJECTS } from "./stellarCatalog";
import { EXOPLANET_SURFACE_ASSETS } from "../solar/assetManifest";
import { resolveExoplanetAppearance } from "./exoplanetAppearancePolicy";
import {
  materializeGalacticCentreSystem,
  GALACTIC_CENTRE_SYSTEM_ID,
} from "../galactic-centre/galacticCentreSystems";
import { getEstimatedStellarRadiusSolar, getStellarSurfaceColor } from "./stellarCatalog";

import {
  blendGaiaUnresolvedFlux,
  DEFAULT_RESOLVED_STAR_EFFECTS,
  getGaiaCatalogueTransitionWeights,
  getConstellationStarTransitionWeights,
  getGalacticDensityHandoffWeight,
  getSpiculeHeightFactor,
  getStellarSurfaceDetail,
  getResolvedStarShaderProfile,
  getCatalogueStarRendererTier,
  getRichCatalogueBrightnessBin,
  getRichCatalogueDensityContribution,
  getRichCatalogueInstanceLod,
  hasResolvedStellarSurfaceDetail,
  isConstellationCatalogueStarVisible,
  LEGACY_SUN_SURFACE_COLORS,
  normalizeResolvedStarEffects,
  RICH_CATALOGUE_STAR_STYLE,
  shouldResolvedStarUseTransparentPass,
  shouldShowStellarSystemGlow,
  shouldUseResolvedStarRenderer,
  SUN_RESOLVED_STAR_APPEARANCE,
  SUN_SURFACE_COLORS,
} from "./stellarVisualPolicy";

describe("stellar visual contract", () => {
  it("uses the same approved Auto assets for every planetary host and exomoon in Atlas and Lab", () => {
    for (const { host, moons } of EXOMOON_SYSTEMS) {
      for (const body of [host, ...moons]) {
        const preview = EXOPLANET_AUTO_PREVIEW_PLANETS.find(({ id }) => id === body.id);
        expect(preview).toBe(body);
        const choice = getCataloguedExoplanetAppearance(body);
        expect(VISUAL_ASSETS_BY_ID.get(choice.assetId!)?.allowedModes).toEqual(["visual"]);
        expect(choice.density).toBeNull();
        expect(getCataloguedExoplanetAppearance(body, "scientific").assetId).toBeNull();
      }
    }
    const choices = [STORM_58, ...STORM_58_MOONS].map((body) =>
      getCataloguedExoplanetAppearance(body),
    );
    expect(choices[0]).toMatchObject({
      assetId: "sbs-lab-gaseous-05",
      scarletKelvin: STORM_58.temperatureKelvin,
    });
    expect(choices.slice(1).every((c) => c.scarletKelvin === undefined)).toBe(true);
    expect(getCataloguedExoplanetAppearance(STORM_58, "scientific").scarletKelvin).toBeUndefined();
    expect(choices.map((choice) => choice.family)).toEqual([
      "giant-style",
      "envelope-style",
      "envelope-style",
      "giant-style",
    ]);
    for (const choice of choices) {
      expect(choice.basis).toBe("radius");
      expect(choice.assetId).toMatch(/^sbs-lab-gaseous-(05|19)$/);
    }
  });

  it("adds a visible response at either pole crossing and restores intrinsic light between sweeps", () => {
    const angle = 0.17;
    for (const contact of [0, Math.PI, 2 * Math.PI]) {
      expect(visualXrayHeatingGain(contact - angle, angle)).toBeCloseTo(0);
      const peak = visualXrayHeatingGain(contact, angle);
      expect(peak).toBeGreaterThan(0);
      expect(visualXrayHeatingGain(contact + 0.5, angle)).toBeLessThan(peak);
      expect(visualXrayHeatingGain(contact + Math.PI / 2, angle)).toBe(0);
      expect(irradiatedDiskIntensity(peak, -1)).toBeCloseTo(1);
    }
  });
  it("keeps a cool-white neutron-star disk and restricts the NICER morphology to J0030", () => {
    const j0030 = createNeutronStarObject(getNeutronStarRecord("J0030+0451")!)!;
    const crab = createNeutronStarObject(getNeutronStarRecord("J0534+2200")!)!;
    for (const star of [crab, j0030]) {
      for (const visual of [true, false]) {
        expect(getStellarSurfaceColor(star, visual).getHexString()).toBe(
          NEUTRON_STAR_SURFACE_TINT.slice(1),
        );
      }
    }
    expect(getNeutronStarSurfaceStudy(crab.neutronStar!.name)).toBeUndefined();
    const model = getNeutronStarSurfaceStudy(j0030.neutronStar!.name)!;
    expect(j0030.displayRepresentation).toBe(model.description);
    for (const cap of [model.spot, model.crescent, model.cutout]) {
      expect(cap.colatitude - cap.radius).toBeGreaterThan(Math.PI / 2);
    }
    const { optical, xray } = NEUTRON_STAR_SURFACE_VIEWS;
    expect(optical.contrast).toBeLessThanOrEqual(xray.contrast / 8);
    expect(optical.edgeRadians).toBeGreaterThan(xray.edgeRadians);
    expect(model.spot.radius).toBeLessThan(model.crescent.radius);
  });

  it("uses Roche figures for overflow donors and keeps the supergiant wind donor spherical", () => {
    for (const name of ["V404 Cygni", "XTE J1118+480", "Cygnus X-1"]) {
      const system = materializeCompactBinarySystem(searchCompactBinarySystems(name)[0].id)!;
      const relation = system.massTransfers![0];
      const donor = system.stars.find((s) => s.id === relation.donorId)!;
      if (relation.mechanism === "roche-overflow") {
        expect(donor.rocheFigure?.massRatio).toBe(relation.donorToAccretorMassRatio);
        expect(donor.rocheFigure!.tipRadiusSolar).toBeGreaterThan(donor.radiusSolar!);
        expect(donor.radiusBasis).toContain("Modelled");
      } else expect(donor.rocheFigure).toBeUndefined();
      expect(system.stars.filter((s) => s.id !== donor.id).every((s) => !s.rocheFigure)).toBe(true);
    }
  });
  it("uses the selected asymmetric radio beam in Atlas Visual", () => {
    expect(ATLAS_VISUAL_BEAM_PROFILE).toBe("patchy");
    const map = createBeamMap(ATLAS_VISUAL_BEAM_PROFILE);
    const intensity = (x: number, y: number) => {
      const col = Math.floor(((1 + x) * BEAM_MAP_SIZE) / 2);
      const row = Math.floor(((1 + y) * BEAM_MAP_SIZE) / 2);
      return map[4 * (row * BEAM_MAP_SIZE + col)];
    };
    expect(intensity(0.58, 0.24)).toBeGreaterThan(intensity(-0.58, -0.24) * 2);
    expect(intensity(0.58, 0.24)).toBeGreaterThan(intensity(0, 0));
    expect(intensity(0.95, 0.95)).toBe(0);
  });
  it("keeps HZ Her's canonical surface and integrates the heated hemisphere into the distant marker", () => {
    const system = materializeCompactBinarySystem(searchCompactBinarySystems("HZ Herculis")[0].id)!;
    const donor = system.stars.find((star) => star.name === "HZ Herculis")!;
    const model = donor.irradiation!;
    expect(getStellarVisualModel(Boolean(donor.neutronStar))).toBe("photosphere-2d-limb");
    if (model.kind !== "pulsed-beam") throw new Error("Expected a pulsed irradiation model");
    const period = model.spinPeriodSeconds;
    const pulsePeak = period * 250;
    expect(incidentIntensityAt(model, pulsePeak, 0)).toBeCloseTo(
      model.incidentIntensity * 1.002,
      8,
    );
    expect(incidentIntensityAt(model, pulsePeak + period * 500, 0)).toBeLessThan(
      model.incidentIntensity,
    );
    expect(incidentIntensityAt(model, pulsePeak, period * 100)).toBeCloseTo(
      model.incidentIntensity,
      10,
    );
    const phase = (cosine: number) => irradiatedDiskIntensity(model.incidentIntensity, cosine);
    expect(phase(-1)).toBe(1);
    expect(phase(1)).toBeCloseTo(1 + (2 / 3) * model.incidentIntensity);
    expect(phase(0) - phase(-1)).toBeCloseTo((phase(1) - phase(-1)) / Math.PI);
  });
  it("renders the faint donor pulse and the orbitally heated companion with distinct responses", () => {
    const ultracompact = materializeCompactBinarySystem(
      searchCompactBinarySystems("KZ TrA")[0].id,
    )!;
    const whiteDwarf = ultracompact.stars.find((s) => s.irradiation)!;
    expect(whiteDwarf.irradiation).toMatchObject({
      kind: "pulsed-beam",
      spinPeriodSeconds: 7.67,
      visualPeriodFloor: 0,
      pulseFraction: 0.001,
    });
    expect(whiteDwarf.radiusSolar).toBeGreaterThan(0.01);
    expect(whiteDwarf.radiusSolar).toBeLessThan(0.1);
    const widow = materializeCataloguedStellarSystem("atnf:J1959+2048")!;
    const companion = widow.stars.find((s) => s.irradiation)!;
    const model = companion.irradiation!;
    expect(model).toMatchObject({ kind: "heated-face", sourceObjectId: "atnf:J1959+2048" });
    expect(widow.stars.find((s) => s.id === model.sourceObjectId)?.neutronStar?.bName).toBe(
      "B1957+20",
    );
    expect(incidentIntensityAt(model, 0, 0)).toBe(incidentIntensityAt(model, 12345, 987));
    expect(irradiatedDiskIntensity(model.incidentIntensity, 1)).toBeGreaterThan(
      3 * irradiatedDiskIntensity(model.incidentIntensity, -1),
    );
    expect(
      widow.topology.orbits.every(
        (o) => o.geometry.kind === "keplerian" && o.geometry.orbitalPeriodDays?.value === 9.17 / 24,
      ),
    ).toBe(true);
    for (const donor of [companion, whiteDwarf]) {
      expect(getStellarVisualModel(Boolean(donor.neutronStar))).toBe("photosphere-2d-limb");
    }
  });
  it("keeps S-star fit/population parameters and the canonical surface across both display modes", () => {
    const stars = materializeGalacticCentreSystem(GALACTIC_CENTRE_SYSTEM_ID)!.stars;
    const s2 = stars.find((s) => s.name === "S2")!;
    const s17 = stars.find((s) => s.name === "S17")!;
    const asset = PROCEDURAL_VISUAL_MODELS.find((m) => m.id === getStellarVisualModel(false))!;
    expect(asset.allowedModes).toEqual(["visual", "scientific"]);
    expect(asset.evidenceKind).toBe("modeled");
    for (const visual of [true, false]) {
      expect(getStellarSurfaceColor(s2, visual).b).toBeGreaterThan(
        getStellarSurfaceColor(s2, visual).r,
      );
      expect(getStellarSurfaceColor(s17, visual).r).toBeGreaterThan(
        getStellarSurfaceColor(s17, visual).b,
      );
      expect(getEstimatedStellarRadiusSolar(s2)).toBe(5.53);
      expect(getStellarVisualModel(false)).toBe("photosphere-2d-limb");
    }
  });

  it("assigns the approved banded surface only to explicit brown dwarfs in both display modes", () => {
    expect(VISUAL_ASSETS_BY_ID.get("brown-dwarf-banded-scarlet")).toBe(BROWN_DWARF_SURFACE_ASSET);
    expect(BROWN_DWARF_SURFACE_ASSET.allowedModes).toEqual(["visual", "scientific"]);
    expect(BROWN_DWARF_SURFACE_ASSET.localUrl).toBe("/assets/exoplanet-lab/gaseous-05.png");
    for (const object of [...NEARBY_DWARF_OBJECTS, ...STELLAR_OBJECTS]) {
      if (object.bodyKind === "brown-dwarf")
        expect(getStellarVisualModel(false, object.bodyKind)).toBe(BROWN_DWARF_SURFACE_ASSET.id);
      else expect(getStellarVisualModel(false, object.bodyKind)).toBe("photosphere-2d-limb");
    }
    expect(getStellarVisualModel(false, "white-dwarf")).toBe("photosphere-2d-limb");
    expect(getStellarVisualModel(true, "brown-dwarf")).toBe("neutron-star-illustrative");
  });
  it("keeps the approved exoplanet artistic exception Visual-only and away from fictional objects", () => {
    const choice = resolveExoplanetAppearance({ id: "trappist-1-e" });
    expect(EXOPLANET_SURFACE_ASSETS.some((asset) => asset.id === choice.assetId)).toBe(true);
    expect(
      resolveExoplanetAppearance({ id: "trappist-1-e" }, undefined, "scientific").assetId,
    ).toBeNull();
    expect(resolveExoplanetAppearance({ id: "kotika", fictional: true }).assetId).toBeNull();
  });
  it("uses the same documented compact-remnant model in both display modes", () => {
    expect(getStellarVisualModel(true)).toBe(NEUTRON_STAR_MODEL.id);
    expect(getStellarVisualModel(false)).toBe("photosphere-2d-limb");
    const model = PROCEDURAL_VISUAL_MODELS.find((m) => m.id === NEUTRON_STAR_MODEL.id)!;
    expect(model.allowedModes).toEqual(["visual", "scientific"]);
    expect(model.assumptions).toContain("12 km representative");
    expect(model.assumptions).toContain(
      `${NEUTRON_STAR_MODEL.representativeMassSolar} solar mass proxy`,
    );
    expect(model.evidenceKind).toBe("modeled");
  });
  it("never resolves a star as a textureless flat sphere", () => {
    expect(hasResolvedStellarSurfaceDetail("overview")).toBe(true);
    expect(hasResolvedStellarSurfaceDetail("true")).toBe(true);
  });

  it("keeps the approved stellar detail base stable across display modes", () => {
    expect(getStellarSurfaceDetail("overview")).toBe("photosphere-2d-limb");
    expect(getStellarSurfaceDetail("true")).toBe("photosphere-2d-limb");
  });

  it("keeps the selected Golden Sun profile and its legacy reference explicit", () => {
    expect(LEGACY_SUN_SURFACE_COLORS).toEqual({ overview: "#fff0c8", true: "#fff8ea" });
    expect(SUN_SURFACE_COLORS).toEqual({ overview: "#ffd27a", true: "#ffe6b0" });
    expect(SUN_RESOLVED_STAR_APPEARANCE).toEqual({
      emissionScale: 1.04,
      highlightWhiteningScale: 0.7,
      centerIntensityScale: 1.05,
      limbWhiteMix: 0.34,
      spiculeWhiteMix: 0.28,
      coronaWhiteMix: 0.22,
      distantGlowWhiteMix: 0.56,
    });
  });

  it("uses one layered shader profile for cool, solar and hot resolved stars", () => {
    const cool = getResolvedStarShaderProfile(2_600);
    const solar = getResolvedStarShaderProfile(5_772);
    const hot = getResolvedStarShaderProfile(18_000);

    for (const profile of [cool, solar, hot]) {
      expect(profile.coronaScale).toBeGreaterThan(2.5);
      expect(profile.animationSpeed).toBeLessThan(0.01);
    }
    expect(hot.centerIntensity).toBeGreaterThan(solar.centerIntensity);
    expect(solar.centerIntensity).toBeGreaterThan(cool.centerIntensity);
  });

  it("keeps 3D cones and the local-system glow in one bounded tuning contract", () => {
    expect(DEFAULT_RESOLVED_STAR_EFFECTS).toMatchObject({
      spiculeCount: 816,
      spiculeLength: 0.2,
      spiculeBaseRadius: 0.025,
      spiculeHeightUniformity: 0,
      spiculeOpacity: 0.07,
      spiculeTipOpacity: 0,
      systemGlowPixels: 70,
      systemGlowOpacity: 0.64,
    });
    expect(
      normalizeResolvedStarEffects({
        spiculeCount: 9_999,
        spiculeLength: -1,
        spiculeHeightUniformity: 200,
        spiculeTipOpacity: -1,
        systemGlowPixels: 9_999,
        systemGlowOpacity: -2,
      }),
    ).toMatchObject({
      spiculeCount: 1_600,
      spiculeLength: 0.005,
      spiculeHeightUniformity: 100,
      spiculeTipOpacity: 0,
      systemGlowPixels: 240,
      systemGlowOpacity: 0,
    });
  });

  it("maps cone height uniformity from fully random to one requested length", () => {
    expect(getSpiculeHeightFactor(0.23, 0)).toBeCloseTo(0.23);
    expect(getSpiculeHeightFactor(0.23, 50)).toBeCloseTo(0.615);
    expect(getSpiculeHeightFactor(0.23, 100)).toBe(1);
  });

  it("moves a substantially resolved disk into the depth-writing opaque pass", () => {
    expect(shouldResolvedStarUseTransparentPass(0.4)).toBe(true);
    expect(shouldResolvedStarUseTransparentPass(0.849)).toBe(true);
    expect(shouldResolvedStarUseTransparentPass(0.85)).toBe(false);
    expect(shouldResolvedStarUseTransparentPass(1)).toBe(false);
  });

  it("keeps catalogue-scale stars as points and resolves disks only in a local system", () => {
    expect(shouldUseResolvedStarRenderer("solar", true)).toBe(true);
    expect(shouldUseResolvedStarRenderer("stellar", true)).toBe(false);
    expect(shouldUseResolvedStarRenderer("stellar", true, 0.25)).toBe(true);
    expect(shouldUseResolvedStarRenderer("galactic", true)).toBe(false);
    expect(shouldUseResolvedStarRenderer("galactic", true, 0.25)).toBe(false);
    expect(shouldUseResolvedStarRenderer("solar", false)).toBe(false);
  });

  it("keeps the active host glow across L0–L2 and removes it at L3", () => {
    expect(shouldShowStellarSystemGlow("body", true, true)).toBe(true);
    expect(shouldShowStellarSystemGlow("planetary", true, true)).toBe(true);
    expect(shouldShowStellarSystemGlow("solar", true, true)).toBe(true);
    expect(shouldShowStellarSystemGlow("stellar", true, true)).toBe(false);
    expect(shouldShowStellarSystemGlow("body", false, true)).toBe(false);
    expect(shouldShowStellarSystemGlow("body", true, false)).toBe(false);
  });

  it("keeps curated and constellation stars rich while streamed Gaia stays compact", () => {
    expect(getCatalogueStarRendererTier("curated")).toBe("rich-core-halo");
    expect(getCatalogueStarRendererTier("constellation")).toBe("rich-core-halo");
    expect(getCatalogueStarRendererTier("streamed-gaia")).toBe("compact-point");
  });

  it("applies the star-layer toggle only to local L2 constellation markers", () => {
    expect(isConstellationCatalogueStarVisible("stellar", false)).toBe(true);
    expect(isConstellationCatalogueStarVisible("galactic", false)).toBe(true);
    expect(isConstellationCatalogueStarVisible("solar", false)).toBe(false);
    expect(isConstellationCatalogueStarVisible("solar", true)).toBe(true);
  });

  it("keeps the three rich-marker bins available to Atlas and Visual Lab", () => {
    expect(RICH_CATALOGUE_STAR_STYLE.visualCorePixels).toHaveLength(3);
    expect(RICH_CATALOGUE_STAR_STYLE.visualHaloPixels).toHaveLength(3);
    expect(RICH_CATALOGUE_STAR_STYLE.visualCoreOpacities).toHaveLength(3);
    expect(RICH_CATALOGUE_STAR_STYLE.visualHaloOpacities).toHaveLength(3);
  });

  it("cross-fades constellation light continuously across the entire L2/L3 blend", () => {
    for (let step = 0; step <= 100; step++) {
      const progress = step / 100;
      const weights = getConstellationStarTransitionWeights(progress, true);
      expect(weights.local).toBeCloseTo(1 - progress);
      expect(weights.catalogue).toBeCloseTo(progress);
      expect(weights.local + weights.catalogue).toBeCloseTo(1);
      expect(getConstellationStarTransitionWeights(progress, false)).toEqual({
        local: 0,
        catalogue: progress,
      });
    }
  });

  it("keeps rich-marker brightness independent of constellation membership", () => {
    for (const [magnitude, expectedBin] of [
      [2, 0],
      [7, 1],
      [10, 2],
    ] as const) {
      expect(getRichCatalogueBrightnessBin("curated", magnitude)).toBe(expectedBin);
      expect(getRichCatalogueBrightnessBin("constellation", magnitude)).toBe(expectedBin);
    }
  });

  it("keeps an isolated L3 rich star at its tuned appearance", () => {
    expect(getRichCatalogueInstanceLod(0, 5, 0)).toEqual({
      coreRadiusScale: 1,
      coreOpacityScale: 1,
      haloRadiusScale: 1,
      haloOpacityScale: 1,
    });
  });

  it("fades faint crowded halos before bright ones and before their cores", () => {
    const bright = getRichCatalogueInstanceLod(1.5, 2, 0);
    const faint = getRichCatalogueInstanceLod(1.5, 9, 0);
    expect(faint.haloOpacityScale).toBeLessThan(bright.haloOpacityScale);
    expect(faint.haloOpacityScale).toBeLessThan(faint.coreOpacityScale);
    expect(faint.coreOpacityScale).toBeGreaterThan(0.4);
    expect(getRichCatalogueDensityContribution(2)).toBeGreaterThan(
      getRichCatalogueDensityContribution(9),
    );
  });

  it("finishes the rich-core hand-off before the L4 background is fully established", () => {
    const earlyL4 = getRichCatalogueInstanceLod(2, 4, 0.2);
    const deepL4 = getRichCatalogueInstanceLod(2, 4, 1);
    expect(earlyL4.haloOpacityScale).toBeLessThan(earlyL4.coreOpacityScale);
    expect(deepL4.haloOpacityScale).toBe(0);
    expect(deepL4.coreOpacityScale).toBe(0);
    expect(deepL4.coreRadiusScale).toBeLessThan(earlyL4.coreRadiusScale);
  });

  it("cross-fades Gaia detail through overview and removes both layers at L4", () => {
    expect(getGaiaCatalogueTransitionWeights(0, 0)).toEqual({ detail: 1, overview: 0 });
    const midTransition = getGaiaCatalogueTransitionWeights(0.35, 0);
    expect(midTransition.detail).toBeCloseTo(0.65);
    expect(midTransition.overview).toBeCloseTo(0.2275);
    expect(getGaiaCatalogueTransitionWeights(1, 0)).toEqual({ detail: 0, overview: 0 });
    expect(getGaiaCatalogueTransitionWeights(0.35, 1)).toEqual({ detail: 0, overview: 0 });
  });

  it("keeps the legacy density points inside the L3/L4 transition only", () => {
    expect(getGalacticDensityHandoffWeight(0)).toBe(0);
    expect(getGalacticDensityHandoffWeight(0.5)).toBe(1);
    expect(getGalacticDensityHandoffWeight(1)).toBe(0);
  });

  it("interpolates unresolved Gaia flux across the same L3/L4 hand-off", () => {
    expect(blendGaiaUnresolvedFlux(0.1, 0.002, 0)).toBe(0.1);
    expect(blendGaiaUnresolvedFlux(0.1, 0.002, 0.5)).toBeCloseTo(0.051);
    expect(blendGaiaUnresolvedFlux(0.1, 0.002, 1)).toBeCloseTo(0.002);
  });
});

it("keeps the active system star visible at L2 in Visual while retaining catalogue marker sizes elsewhere", () => {
  expect(getStellarMarkerDiameter(2, "solar", "overview", true)).toBe(8);
  expect(getStellarMarkerDiameter(12, "solar", "overview", true)).toBe(12);
  expect(getStellarMarkerDiameter(2, "solar", "true", true)).toBe(2);
  expect(getStellarMarkerDiameter(2, "solar", "overview", false)).toBe(2);
  expect(getStellarMarkerDiameter(2, "planetary", "overview", true)).toBe(2);
});
