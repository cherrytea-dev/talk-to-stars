import type { AssetDisplayMode } from "../solar/assetManifest";
import type {
  AppearanceMeasurement,
  ExoplanetAppearanceEvidence,
} from "./exoplanetAppearanceEvidence";
import type { ExoplanetObject } from "./stellarSystemCatalog";

export type ExoplanetAppearanceFamily =
  "rocky-style" | "envelope-style" | "giant-style" | "uncertain";
export interface ExoplanetAppearanceChoice {
  assetId: string | null;
  scarletKelvin?: number;
  family: ExoplanetAppearanceFamily;
  basis: "mass-radius" | "radius" | "mass" | "insufficient";
  reason: string;
  notes: readonly string[];
  density: { value: number; lower: number; upper: number } | null;
}

/**
 * Conservative ART DIRECTION gates, not a calibrated composition classifier.
 * Size boundaries follow broad catalogue classes; density gates only choose
 * artwork. They must never enter the scientific query core as measured types.
 */
export const EXOPLANET_APPEARANCE_GATES = {
  smallRadiusEarth: 1.5,
  envelopeRadiusEarth: 2,
  giantRadiusEarth: 6,
  giantMassEarth: 50,
  denseRockyRadiusEarth: 2.5,
  lowDensityGcm3: 3,
  denseGcm3: 4,
  coolEquilibriumK: 250,
  hotEquilibriumK: 700,
} as const;

export function resolveExoplanetAppearance(
  planet: Pick<ExoplanetObject, "id" | "fictional" | "radiusBasis" | "massBasis"> & {
    cloudTreatment?: "scarlet";
    temperatureKelvin?: number;
  },
  evidence?: ExoplanetAppearanceEvidence,
  mode: AssetDisplayMode = "visual",
): ExoplanetAppearanceChoice {
  const notes = [
    "Illustrative artwork; surface composition, clouds, snow and methane are not established by this choice.",
  ];
  const unknown = (reason: string): ExoplanetAppearanceChoice => ({
    assetId: planet.fictional || mode === "scientific" ? null : "sbs-lab-barren-01",
    family: "uncertain",
    basis: "insufficient",
    reason,
    notes,
    density: null,
  });
  if (planet.fictional) return unknown("Fictional objects retain their dedicated appearance.");
  if (!evidence)
    return unknown(
      "No supplementary physical evidence is available; using a neutral artistic fallback.",
    );

  const fittedRadius = evidence.radius.origin === "published-fit";
  if (fittedRadius)
    notes.push(
      "Only the radius interval from the published model guides the artwork. It cannot establish density or composition.",
    );
  const radius =
    planet.radiusBasis !== "illustrative" &&
    (evidence.radius.origin === "published" || fittedRadius)
      ? interval(evidence.radius)
      : null;
  const massKind = evidence.massProvenance;
  const trueMass = massKind === "mass" || massKind === "inclination-corrected";
  const mass =
    !fittedRadius &&
    planet.massBasis !== "illustrative" &&
    evidence.mass.origin === "published" &&
    (trueMass || massKind === "minimum-mass")
      ? interval(evidence.mass)
      : null;
  if (!radius)
    notes.push(
      "Radius is missing, limited, calculated or a display placeholder; it is not used as a measured size.",
    );
  if (massKind === "minimum-mass")
    notes.push("Mass is M·sin(i), a lower bound: no density is derived from it.");
  else if (massKind === "mass-radius")
    notes.push("Mass comes from a mass–radius relation: it is not independent evidence.");
  else if (!mass && !fittedRadius) notes.push("Usable independent mass evidence is unavailable.");
  if (radius && !radius.hasErrors)
    notes.push("Radius uncertainty is unavailable; size-based selection is tentative.");
  if (mass && !mass.hasErrors)
    notes.push("Mass uncertainty is unavailable; mass-based selection is tentative.");

  const coherent =
    evidence.radius.referenceUrl && evidence.radius.referenceUrl === evidence.mass.referenceUrl;
  const density =
    radius && mass && trueMass && radius.hasErrors && mass.hasErrors && coherent
      ? {
          value: (5.514 * mass.value) / radius.value ** 3,
          lower: (5.514 * mass.lower) / radius.upper ** 3,
          upper: (5.514 * mass.upper) / radius.lower ** 3,
        }
      : null;
  if (radius && mass && trueMass && !density) {
    notes.push(
      "Density is omitted unless mass and radius share a reference and both have usable uncertainties.",
    );
  }

  const gates = EXOPLANET_APPEARANCE_GATES;
  let family: ExoplanetAppearanceFamily = "uncertain";
  let basis: ExoplanetAppearanceChoice["basis"] = "insufficient";
  let reason =
    "Available bounds do not support a distinct appearance family; using a neutral artistic fallback.";
  if (
    (radius && radius.lower >= gates.giantRadiusEarth) ||
    (mass && mass.lower >= gates.giantMassEarth)
  ) {
    family = "giant-style";
    basis = radius && radius.lower >= gates.giantRadiusEarth ? "radius" : "mass";
    reason =
      basis === "radius"
        ? "The radius range supports a giant-scale, banded atmosphere illustration."
        : "The mass range (or minimum-mass bound) supports a giant-scale illustration; no surface composition is inferred.";
  } else if (density && density.upper < gates.lowDensityGcm3) {
    family = "envelope-style";
    basis = "mass-radius";
    reason =
      "The low bulk-density range favours an envelope-style illustration; atmospheric chemistry remains unknown.";
  } else if (
    radius &&
    ((density && density.lower >= gates.denseGcm3 && radius.upper <= gates.denseRockyRadiusEarth) ||
      radius.upper <= gates.smallRadiusEarth)
  ) {
    const dense = density && density.lower >= gates.denseGcm3;
    family = "rocky-style";
    basis = dense ? "mass-radius" : "radius";
    reason = dense
      ? "Small size and a dense mass–radius range support a rocky-style illustration."
      : "Small published radius supports a tentative rocky-style illustration; composition is unconstrained.";
  } else if (radius && radius.lower >= gates.envelopeRadiusEarth) {
    family = "envelope-style";
    basis = "radius";
    reason =
      "The published radius range supports a sub-Neptune/envelope-style illustration, without establishing its composition.";
  }

  if (fittedRadius && basis === "radius") {
    reason =
      "The fitted radius range guides the choice of artwork. The appearance is hypothetical.";
  }
  const temperature = interval(evidence.equilibriumTemperature);
  let rocky = ["arid-02", "barren-01", "martian-03", "methane-03"];
  if (family === "rocky-style" && temperature) {
    if (temperature.upper <= gates.coolEquilibriumK) rocky = ["snowy-02", "barren-01"];
    else if (temperature.lower >= gates.hotEquilibriumK) rocky = ["arid-02", "martian-03"];
    notes.push(
      "Equilibrium temperature only guides the artistic pattern; it is not measured surface temperature or evidence of ice/lava.",
    );
  }
  if (
    mode === "visual" &&
    family === "giant-style" &&
    planet.cloudTreatment === "scarlet" &&
    planet.temperatureKelvin
  ) {
    return {
      assetId: "sbs-lab-gaseous-05",
      scarletKelvin: planet.temperatureKelvin,
      family,
      basis,
      density,
      reason: reason + " Scarlet cloud wisps are an artistic treatment.",
      notes: [
        ...notes,
        "Temperature grades the illustrative emission. The wisps do not represent measured clouds or lava.",
      ],
    };
  }
  const candidates =
    family === "rocky-style"
      ? rocky
      : family === "uncertain"
        ? ["barren-01"]
        : ["gaseous-05", "gaseous-19"];
  return {
    assetId:
      mode === "scientific"
        ? null
        : `sbs-lab-${candidates[stableIndex(planet.id, candidates.length)]}`,
    family,
    basis,
    reason,
    notes,
    density,
  };
}

function interval(measurement: AppearanceMeasurement) {
  const value = measurement.value;
  if (value === null || !Number.isFinite(value) || value <= 0 || measurement.limit !== 0)
    return null;
  const plus = measurement.errorPlus;
  const minus = measurement.errorMinus;
  const hasErrors =
    plus !== null &&
    minus !== null &&
    Number.isFinite(plus) &&
    Number.isFinite(minus) &&
    plus >= 0 &&
    minus <= 0 &&
    value + minus > 0;
  // Invalid provided bounds are not silently treated as exact measurements.
  if ((plus !== null || minus !== null) && !hasErrors) return null;
  return {
    value,
    lower: value + (hasErrors ? minus! : 0),
    upper: value + (hasErrors ? plus! : 0),
    hasErrors,
  };
}

function stableIndex(id: string, length: number) {
  let hash = 2166136261;
  for (const character of id) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0;
  return hash % length;
}
