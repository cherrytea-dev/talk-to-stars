import parameters from "./data/stellarParameters.snapshot.json";
import type { StellarAppearanceModel } from "../stellar/stellarCatalog";
import type { GalacticCentreStarRecord } from "./galacticCentreCatalog";

export const GALACTIC_CENTRE_STELLAR_PARAMETERS = parameters;
const fits = new Map(parameters.stars.map((star) => [star.objectId, star]));
const s2 = fits.get("gc-s2")!;

/** Planck radiance at a fixed wavelength; common dimensional factors cancel in ratios. */
function radiance(temperature: number, wavelengthMetres: number) {
  return 1 / Math.expm1(0.01438776877 / (wavelengthMetres * temperature));
}

export function getGalacticCentreAppearance(
  record: GalacticCentreStarRecord,
  reference: GalacticCentreStarRecord,
): StellarAppearanceModel {
  const published = fits.get(record.objectId);
  const population = record.spectralPopulation?.value;
  const sources = [{ label: parameters.source.label, url: parameters.source.url }];
  const k = record.publishedPhotometry?.find((p) => p.band === "K");
  const referenceK = reference.publishedPhotometry?.find((p) => p.band === "K");
  if (k)
    sources.push({ label: "Gillessen et al. 2017 · K photometry & population", url: k.sourceUrl });
  // A population is a temperature prior, never a measured subtype or a random seed.
  const temperatureKelvin =
    published?.temperatureKelvin.value ??
    (population === "early-type" ? 18_000 : population === "late-type" ? 4_500 : undefined);
  if (temperatureKelvin === undefined || (!published && (!k || !referenceK)))
    return {
      basis: "neutral",
      population,
      radiusSolar: 1,
      description:
        "Individual temperature, radius and luminosity are unconstrained. Neutral illustrative colour, 1 R☉ size proxy and fixed exposure; not physical estimates. K photometry alone does not determine a stellar spectrum.",
      sources: k ? sources.slice(1) : [],
    };

  // Shared distance and extinction are assumed to cancel. Monochromatic 2.2 μm
  // blackbodies approximate the K-band flux ratio; no K→Gaia G conversion occurs.
  const radiusSolar =
    published?.radiusSolar.value ??
    s2.radiusSolar.value *
      Math.sqrt(
        10 ** (-0.4 * (k!.apparentMagnitude - referenceK!.apparentMagnitude)) *
          (radiance(s2.temperatureKelvin.value, 2.2e-6) / radiance(temperatureKelvin, 2.2e-6)),
      );
  const luminositySolar = published
    ? 10 ** published.logLuminositySolar.value
    : radiusSolar ** 2 * (temperatureKelvin / 5_772) ** 4;
  const relativeVisualSurfaceRadiance =
    radiance(temperatureKelvin, 550e-9) / radiance(s2.temperatureKelvin.value, 550e-9);
  const relativeVisualFlux =
    (radiusSolar / s2.radiusSolar.value) ** 2 * relativeVisualSurfaceRadiance;
  return {
    basis: published ? "published-atmosphere-fit" : "population-k-model",
    population,
    temperatureKelvin,
    radiusSolar,
    luminositySolar,
    relativeVisualFlux,
    relativeVisualSurfaceRadiance,
    displayMagnitude: 4 - 2.5 * Math.log10(relativeVisualFlux),
    published,
    sources,
    description: published
      ? `${parameters.source.label}, ${published.sourceRow}: individual temperature, radius and bolometric luminosity inferred with atmosphere/evolution fits, with published uncertainties; not direct disk measurements. Colour is a temperature-based illustration.`
      : `Illustrative ${population} model, not individual measured parameters: ${temperatureKelvin.toLocaleString("en-US")} K temperature prior; radius from the 2.2 μm blackbody K-flux ratio to S2, assuming equal distance and extinction and ignoring bandpass/atmosphere differences. Bolometric luminosity follows R²(T/5772 K)⁴.`,
  };
}
