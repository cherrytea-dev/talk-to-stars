import rawSnapshot from "./data/galacticCentreCatalog.snapshot.json";

export const GALACTIC_CENTRE_SYSTEM_ID = "sgr-a-star-system";

export interface GalacticCentreMeasurement {
  value: number;
  uncertainty: number;
  unit: string;
  sourceRow: string;
}

export interface GalacticCentreOrbitSolution {
  id: string;
  sourceId: string;
  potentialId: string;
  frame: string;
  nodeConvention: string;
  timeConvention: string;
  timeScale: string;
  fittedModel: string;
  displayModel: string;
  osculatingEpochJulianYear: number | null;
  publishedPeriodYears?: GalacticCentreMeasurement | null;
  semimajorAxisArcsec: GalacticCentreMeasurement | null;
  eccentricity: GalacticCentreMeasurement | null;
  inclinationDegrees: GalacticCentreMeasurement | null;
  ascendingNodeDegrees: GalacticCentreMeasurement | null;
  argumentPericentreDegrees: GalacticCentreMeasurement | null;
  pericentreJulianYear: GalacticCentreMeasurement | null;
}

export interface GalacticCentreStarRecord {
  objectId: string;
  name: string;
  aliases: readonly string[];
  photometry: { band: string; apparentMagnitude: number; sourceUrl: string } | null;
  radiusSolar: number | null;
  temperatureKelvin: number | null;
  /** Infrared source evidence, independent of optical display brightness. */
  publishedPhotometry?: readonly {
    band: string;
    apparentMagnitude: number;
    sourceId: string;
    sourceRow: string;
    sourceUrl: string;
  }[];
  spectralPopulation?: { value: string; sourceId: string; sourceRow: string } | null;
  selectedSolutionId: string;
  solutions: readonly GalacticCentreOrbitSolution[];
}

export interface GalacticCentrePotential {
  id: string;
  sourceId: string;
  centralObjectId: string;
  massSolar: GalacticCentreMeasurement;
  distanceParsecs: GalacticCentreMeasurement;
  assumption: string;
  periodConvention: string;
}

export interface GalacticCentreCatalogSnapshot {
  schemaVersion: number;
  sources: readonly {
    id: string;
    label: string;
    url: string;
    doi: string;
    table: string;
    sourceSha256: string;
    fullResponseSha256: string;
    excerpt: string;
    retrievedOn: string;
    datasetDoi?: string;
    additionalExcerpts?: readonly {
      path: string;
      sha256: string;
      sourceUrl: string;
      fullResponseSha256: string;
    }[];
  }[];
  potentials: readonly GalacticCentrePotential[];
  stars: readonly GalacticCentreStarRecord[];
}

export const GALACTIC_CENTRE_CATALOG: GalacticCentreCatalogSnapshot = rawSnapshot;
const catalogIssues = validateGalacticCentreCatalog(GALACTIC_CENTRE_CATALOG);
if (catalogIssues.length)
  throw new Error(`Invalid Galactic-centre catalogue: ${catalogIssues.join(", ")}`);
export const GALACTIC_CENTRE_STARS_BY_ID = new Map(
  GALACTIC_CENTRE_CATALOG.stars.map((star) => [star.objectId, star]),
);

/** Membership and orbit admission are independent. Missing data never acquires a random phase. */
export function getGalacticCentreOrbitAdmissionIssues(
  solution: GalacticCentreOrbitSolution,
  potential: GalacticCentrePotential,
): readonly string[] {
  const issues: string[] = [];
  if (
    !solution.id ||
    !solution.sourceId ||
    solution.sourceId !== potential.sourceId ||
    solution.potentialId !== potential.id
  )
    issues.push("incompatible-potential");
  if (
    solution.frame !== "sky-north-east-toward-observer" ||
    solution.nodeConvention !== "north-through-east-receding-node"
  )
    issues.push("unsupported-reference-frame");
  if (
    solution.timeConvention !== "julian-year-J2000" ||
    solution.timeScale !== "unspecified-in-source" ||
    (solution.fittedModel === "relativistic-osculating" &&
      !Number.isFinite(solution.osculatingEpochJulianYear))
  )
    issues.push("unsupported-time-convention");
  if (solution.displayModel !== "keplerian-approximation") issues.push("unsupported-motion-model");
  if (!["relativistic-osculating", "keplerian"].includes(solution.fittedModel))
    issues.push("unsupported-fitted-model");
  if (
    solution.publishedPeriodYears &&
    (!Number.isFinite(solution.publishedPeriodYears.value) ||
      solution.publishedPeriodYears.value <= 0 ||
      !Number.isFinite(solution.publishedPeriodYears.uncertainty) ||
      solution.publishedPeriodYears.uncertainty < 0 ||
      solution.publishedPeriodYears.unit !== "yr" ||
      !solution.publishedPeriodYears.sourceRow)
  )
    issues.push("invalid-published-period");
  const fields = {
    semimajorAxisArcsec: "arcsec",
    eccentricity: "dimensionless",
    inclinationDegrees: "deg",
    ascendingNodeDegrees: "deg",
    argumentPericentreDegrees: "deg",
    pericentreJulianYear: "yr",
  } as const;
  for (const field of Object.keys(fields) as (keyof typeof fields)[]) {
    const measurement = solution[field];
    if (
      !measurement ||
      !Number.isFinite(measurement.value) ||
      !Number.isFinite(measurement.uncertainty) ||
      measurement.uncertainty < 0 ||
      !measurement.sourceRow ||
      measurement.unit !== fields[field]
    )
      issues.push(`invalid-${field}`);
  }
  if (solution.semimajorAxisArcsec && solution.semimajorAxisArcsec.value <= 0)
    issues.push("nonpositive-semimajor-axis");
  if (
    solution.eccentricity &&
    (solution.eccentricity.value < 0 || solution.eccentricity.value >= 1)
  )
    issues.push("nonelliptic-orbit");
  if (
    solution.inclinationDegrees &&
    (solution.inclinationDegrees.value < 0 || solution.inclinationDegrees.value > 180)
  )
    issues.push("invalid-inclination");
  for (const field of ["massSolar", "distanceParsecs"] as const) {
    const measurement = potential[field];
    if (
      !measurement ||
      !Number.isFinite(measurement.value) ||
      measurement.value <= 0 ||
      !Number.isFinite(measurement.uncertainty) ||
      measurement.uncertainty < 0 ||
      !measurement.sourceRow
    )
      issues.push(`invalid-${field}`);
    if (measurement?.unit !== (field === "massSolar" ? "solar-mass" : "pc"))
      issues.push(`invalid-${field}-unit`);
  }
  if (potential.centralObjectId !== "sagittarius-a-star") issues.push("unsupported-orbit-centre");
  return issues;
}

export function getSelectedGalacticCentreOrbit(star: GalacticCentreStarRecord) {
  return star.solutions.find(({ id }) => id === star.selectedSolutionId);
}

export function validateGalacticCentreCatalog(catalog: GalacticCentreCatalogSnapshot) {
  const issues: string[] = [];
  if (catalog.schemaVersion !== 1) issues.push("unsupported-schema");
  if (!catalog.sources.length || !catalog.potentials.length)
    issues.push("missing-source-or-potential");
  const sourceIds = new Set<string>();
  for (const source of catalog.sources) {
    if (sourceIds.has(source.id)) issues.push(`duplicate-source:${source.id}`);
    sourceIds.add(source.id);
  }
  const potentialIds = new Set<string>();
  for (const potential of catalog.potentials) {
    if (potentialIds.has(potential.id)) issues.push(`duplicate-potential:${potential.id}`);
    potentialIds.add(potential.id);
    if (!sourceIds.has(potential.sourceId)) issues.push(`missing-potential-source:${potential.id}`);
  }
  const ids = new Set<string>();
  const solutions = new Set<string>();
  for (const star of catalog.stars) {
    if (ids.has(star.objectId)) issues.push(`duplicate-object:${star.objectId}`);
    ids.add(star.objectId);
    if (!getSelectedGalacticCentreOrbit(star))
      issues.push(`missing-selected-solution:${star.objectId}`);
    for (const solution of star.solutions) {
      if (solutions.has(solution.id)) issues.push(`duplicate-solution:${solution.id}`);
      solutions.add(solution.id);
      if (!sourceIds.has(solution.sourceId)) issues.push(`missing-solution-source:${solution.id}`);
      if (!potentialIds.has(solution.potentialId))
        issues.push(`missing-solution-potential:${solution.id}`);
    }
  }
  return issues;
}

export function getGalacticCentrePotential(
  solution: GalacticCentreOrbitSolution,
  catalog = GALACTIC_CENTRE_CATALOG,
) {
  return catalog.potentials.find(({ id }) => id === solution.potentialId);
}
