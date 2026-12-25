import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  getGalacticCentreAppearance,
  GALACTIC_CENTRE_STELLAR_PARAMETERS,
} from "./galacticCentreAppearance";
import { GALACTIC_CENTRE_CATALOG } from "./galacticCentreCatalog";
import {
  GALACTIC_CENTRE_SYSTEM_ID,
  materializeGalacticCentreSystem,
} from "./galacticCentreSystems";
import {
  getEstimatedStellarRadiusSolar,
  getStellarColor,
  getStellarDisplayExposure,
  getStellarDisplayTemperature,
  getStellarSurfaceEmissionScale,
} from "../stellar/stellarCatalog";
import { StellarAppearanceFacts } from "../stellar/StellarAppearanceFacts";
import { buildStellarObjectDataSections } from "../../labs/objectDataSources";

const records = GALACTIC_CENTRE_CATALOG.stars;
const reference = records.find((star) => star.name === "S2")!;
const system = materializeGalacticCentreSystem(GALACTIC_CENTRE_SYSTEM_ID)!;
const star = (name: string) => system.stars.find((star) => star.name === name)!;

describe("S-star appearance evidence", () => {
  it("pins final individual fits and asymmetric uncertainties without changing orbital fits", () => {
    expect(GALACTIC_CENTRE_STELLAR_PARAMETERS.stars.map((s) => s.objectId).sort()).toEqual(
      ["gc-s1", "gc-s2", "gc-s4", "gc-s6", "gc-s7", "gc-s8", "gc-s9", "gc-s12"].sort(),
    );
    expect(star("S2").stellarAppearance).toMatchObject({
      basis: "published-atmosphere-fit",
      radiusSolar: 5.53,
      temperatureKelvin: 28_513,
      published: {
        sourceRow: "Table2:S2",
        temperatureKelvin: { value: 28_513, plus: 2_388, minus: 2_923 },
        radiusSolar: { value: 5.53, plus: 1.77, minus: 0.79 },
        logLuminositySolar: { value: 4.35, plus: 0.18, minus: 0.19 },
      },
    });
    expect(star("S2").stellarAppearance!.luminositySolar).toBeCloseTo(22_387.21, 2);
    // S7 has an atmosphere fit but no admitted orbital catalogue entry.
    // Keep the source row without manufacturing an orbit or new scene member.
    expect(
      GALACTIC_CENTRE_STELLAR_PARAMETERS.stars
        .filter((fit) => !records.some((record) => record.objectId === fit.objectId))
        .map((fit) => fit.objectId),
    ).toEqual(["gc-s7"]);
    expect(system.stars.filter((member) => member.stellarAppearance?.published)).toHaveLength(7);
    for (const fit of GALACTIC_CENTRE_STELLAR_PARAMETERS.stars) {
      for (const value of [fit.temperatureKelvin, fit.radiusSolar, fit.logLuminositySolar]) {
        expect(value.value).toBeGreaterThan(value.minus);
        expect(value.plus).toBeGreaterThan(0);
        expect(value.minus).toBeGreaterThan(0);
      }
    }
    const changedK = {
      ...reference,
      publishedPhotometry: reference.publishedPhotometry!.map((p) => ({
        ...p,
        apparentMagnitude: 20,
      })),
    };
    expect(getGalacticCentreAppearance(changedK, reference).radiusSolar).toBe(5.53);
    expect(reference.selectedSolutionId).toBe("gravity-2022-four-star-fit-s2");
  });

  it("uses population priors and K flux ratios without claiming individual measurements", () => {
    const late = star("S17");
    expect(late.stellarAppearance!.basis).toBe("population-k-model");
    expect(getStellarDisplayTemperature(late)).toBe(4_500);
    expect(getEstimatedStellarRadiusSolar(late)).toBeGreaterThan(star("S2").radiusSolar!);
    expect(late.temperatureKelvin).toBeUndefined();
    expect(late.radiusSolar).toBeUndefined();
    expect(late.bpRp).toBeUndefined();
    expect(late.apparentMagnitudeG).toBeUndefined();
    const record = records.find((r) => r.name === "S17")!;
    const fainter = getGalacticCentreAppearance(
      {
        ...record,
        publishedPhotometry: record.publishedPhotometry!.map((p) => ({
          ...p,
          apparentMagnitude: p.apparentMagnitude + 5,
        })),
      },
      reference,
    );
    // Five K magnitudes means 1/100 flux, 1/10 radius at the same temperature.
    expect(fainter.radiusSolar).toBeCloseTo(late.stellarAppearance!.radiusSolar / 10);
    expect(fainter.luminositySolar).toBeCloseTo(late.stellarAppearance!.luminositySolar! / 100);
    expect(fainter.temperatureKelvin).toBe(4_500);
    expect(star("S29").stellarAppearance!.temperatureKelvin).toBe(18_000);
  });

  it("preserves uncertainty for unclassified sources, even with K photometry", () => {
    for (const record of records.filter((r) => r.spectralPopulation === null)) {
      const appearance = getGalacticCentreAppearance(record, reference);
      expect(appearance.basis).toBe("neutral");
      expect(appearance.temperatureKelvin).toBeUndefined();
      expect(appearance.luminositySolar).toBeUndefined();
      expect(appearance.relativeVisualFlux).toBeUndefined();
      expect(getStellarColor(star(record.name)).getHexString()).toBe("eef4ff");
    }
  });

  it("feeds distinct colour, size and bounded exposure into the shared renderer", () => {
    const hot = star("S2");
    const cool = star("S17");
    expect(getStellarColor(hot).b).toBeGreaterThan(getStellarColor(hot).r);
    expect(getStellarColor(cool).r).toBeGreaterThan(getStellarColor(cool).b);
    expect(getStellarColor(hot).getHexString()).not.toBe(
      getStellarColor(star("S12")).getHexString(),
    );
    expect(getStellarDisplayExposure(hot)).toBe(1);
    expect(getStellarDisplayExposure(cool)).toBeLessThan(1);
    expect(getStellarSurfaceEmissionScale(cool)).toBeLessThan(getStellarSurfaceEmissionScale(hot));
    expect(new Set(system.stars.map(getEstimatedStellarRadiusSolar)).size).toBeGreaterThan(20);
    for (const member of system.stars) {
      expect(getStellarDisplayExposure(member)).toBeGreaterThanOrEqual(0.12);
      expect(getStellarDisplayExposure(member)).toBeLessThanOrEqual(1.25);
      expect(Number.isFinite(getEstimatedStellarRadiusSolar(member))).toBe(true);
    }
  });

  it("shows fitted uncertainties, labelled models and parameter sources in the object card", () => {
    const fitted = renderToStaticMarkup(
      createElement(StellarAppearanceFacts, { model: star("S2").stellarAppearance! }),
    );
    expect(fitted).toContain("PUBLISHED ATMOSPHERE / EVOLUTION FIT");
    expect(fitted).toContain("28513 (+2388/−2923) K");
    expect(fitted).toContain("5.53 (+1.77/−0.79) R☉");
    expect(fitted).toContain("4.35 (+0.18/−0.19) dex");
    const modelled = renderToStaticMarkup(
      createElement(StellarAppearanceFacts, { model: star("S17").stellarAppearance! }),
    );
    expect(modelled).toContain("ILLUSTRATIVE POPULATION MODEL");
    expect(modelled).toContain("equal distance and extinction");
    const sections = buildStellarObjectDataSections(star("S2"));
    expect(sections.find((s) => s.id === "stellar-appearance")!.sources[0].url).toBe(
      GALACTIC_CENTRE_STELLAR_PARAMETERS.source.url,
    );
  });
});
