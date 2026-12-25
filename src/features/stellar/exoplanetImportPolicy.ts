export const EXOPLANET_SNAPSHOT_SCHEMA_VERSION = 2;

export type ExoplanetValueBasis = "real" | "modelled" | "illustrative";

export type ExoplanetHostNature =
  "star" | "stellar-remnant" | "binary" | "multiple" | "free-floating" | "unknown";

export type ExoplanetOrbitCentreKind =
  | "host-object"
  | "stellar-component"
  | "system-barycentre"
  | "subsystem-barycentre"
  | "planet"
  | "unknown";

export interface ExoplanetImportSource {
  catalog: string;
  table: string;
  recordId: string;
  sourceUrl: string;
}

/**
 * A source-neutral record produced after an external row has been normalized
 * and cross-matched. Network and NASA-specific parsing deliberately live
 * outside this contract so a checked-in snapshot and a future API refresh use
 * exactly the same admission path.
 */
export interface ImportedExoplanetCandidate {
  externalId: string;
  name: string;
  confirmed: boolean;
  matchedHostObjectId: string | null;
  hostNature: ExoplanetHostNature;
  orbitCentre: {
    kind: ExoplanetOrbitCentreKind;
    objectId: string | null;
  };
  radiusEarth: number | null;
  massEarth: number | null;
  hostMassSolar: number | null;
  semimajorAxisAu: number | null;
  orbitalPeriodDays: number | null;
  eccentricity: number | null;
  source: ExoplanetImportSource;
}

export interface ExoplanetCatalogSnapshot {
  schemaVersion: typeof EXOPLANET_SNAPSHOT_SCHEMA_VERSION;
  retrievedAt: string;
  sourceRevision: string;
  candidates: readonly ImportedExoplanetCandidate[];
}

export interface VisualizableExoplanetHost {
  objectId: string;
  systemId: string;
  nature: ExoplanetHostNature;
}

export interface VisualizableOrbitCentre {
  objectId: string;
  systemId: string;
  kind: Exclude<ExoplanetOrbitCentreKind, "host-object" | "unknown">;
}

export interface ExoplanetAdmissionContext {
  existingExternalIds: ReadonlySet<string>;
  hostsByObjectId: ReadonlyMap<string, VisualizableExoplanetHost>;
  orbitCentresByObjectId: ReadonlyMap<string, VisualizableOrbitCentre>;
}

export interface AdmittedExoplanet {
  externalId: string;
  name: string;
  systemId: string;
  hostObjectId: string;
  hostNature: ExoplanetHostNature;
  orbitCentreId: string;
  orbitCentreKind: ExoplanetOrbitCentreKind;
  orbitCentreBasis: ExoplanetValueBasis;
  radiusEarth: number;
  radiusBasis: ExoplanetValueBasis;
  massEarth: number | null;
  semimajorAxisAu: number;
  semimajorAxisBasis: ExoplanetValueBasis;
  orbitalPeriodDays: number;
  orbitalPeriodBasis: ExoplanetValueBasis;
  eccentricity: number;
  eccentricityBasis: ExoplanetValueBasis;
  phaseRadians: number;
  phaseBasis: "illustrative";
  visualizationBasis: ExoplanetValueBasis;
  source: ExoplanetImportSource;
}

export type ExoplanetRejectionReason =
  | "already-present"
  | "duplicate-in-snapshot"
  | "not-confirmed"
  | "missing-host-crossmatch"
  | "host-not-admission-eligible"
  | "missing-orbit-centre"
  | "orbit-centre-not-visualizable"
  | "orbit-centre-system-mismatch"
  | "invalid-geometry";

export interface RejectedExoplanet {
  candidate: ImportedExoplanetCandidate;
  reasons: readonly ExoplanetRejectionReason[];
}

export interface ExoplanetAdmissionReport {
  additions: readonly AdmittedExoplanet[];
  rejected: readonly RejectedExoplanet[];
}

/**
 * Selects additions only. Removal or reclassification of an existing planet
 * always remains a reviewed operation, even when a future refresh button is
 * responsible for fetching the snapshot.
 */
export function evaluateExoplanetSnapshot(
  snapshot: ExoplanetCatalogSnapshot,
  context: ExoplanetAdmissionContext,
): ExoplanetAdmissionReport {
  const additions: AdmittedExoplanet[] = [];
  const rejected: RejectedExoplanet[] = [];
  const externalIdCounts = new Map<string, number>();
  for (const candidate of snapshot.candidates) {
    externalIdCounts.set(
      candidate.externalId,
      (externalIdCounts.get(candidate.externalId) ?? 0) + 1,
    );
  }
  const candidates = [...snapshot.candidates].sort(
    (left, right) =>
      left.externalId.localeCompare(right.externalId) || left.name.localeCompare(right.name),
  );

  for (const candidate of candidates) {
    const reasons = getRejectionReasons(candidate, context, externalIdCounts);
    if (reasons.length > 0) {
      rejected.push({ candidate, reasons });
      continue;
    }

    const host = context.hostsByObjectId.get(candidate.matchedHostObjectId!);
    const centre = resolveOrbitCentre(candidate, host!, context);
    const geometry = resolveGeometry(candidate);
    additions.push({
      externalId: candidate.externalId,
      name: candidate.name,
      systemId: centre.systemId,
      hostObjectId: host!.objectId,
      hostNature: candidate.hostNature,
      orbitCentreId: centre.objectId,
      orbitCentreKind: centre.kind,
      orbitCentreBasis: centre.basis,
      radiusEarth: geometry.radius.value,
      radiusBasis: geometry.radius.basis,
      massEarth: candidate.massEarth,
      semimajorAxisAu: geometry.semimajorAxis.value,
      semimajorAxisBasis: geometry.semimajorAxis.basis,
      orbitalPeriodDays: geometry.orbitalPeriod.value,
      orbitalPeriodBasis: geometry.orbitalPeriod.basis,
      eccentricity: geometry.eccentricity.value,
      eccentricityBasis: geometry.eccentricity.basis,
      phaseRadians: stableIllustrativePhase(candidate.externalId),
      phaseBasis: "illustrative",
      visualizationBasis: weakestBasis([
        centre.basis,
        geometry.radius.basis,
        geometry.semimajorAxis.basis,
        geometry.orbitalPeriod.basis,
        geometry.eccentricity.basis,
      ]),
      source: candidate.source,
    });
  }

  return { additions, rejected };
}

function getRejectionReasons(
  candidate: ImportedExoplanetCandidate,
  context: ExoplanetAdmissionContext,
  externalIdCounts: ReadonlyMap<string, number>,
) {
  const reasons: ExoplanetRejectionReason[] = [];
  if (context.existingExternalIds.has(candidate.externalId)) reasons.push("already-present");
  if ((externalIdCounts.get(candidate.externalId) ?? 0) > 1) reasons.push("duplicate-in-snapshot");
  if (!candidate.confirmed) reasons.push("not-confirmed");

  const hostId = candidate.matchedHostObjectId;
  const host = hostId ? context.hostsByObjectId.get(hostId) : undefined;
  if (!hostId) reasons.push("missing-host-crossmatch");
  else if (!host) reasons.push("host-not-admission-eligible");

  if (candidate.orbitCentre.kind !== "unknown" && candidate.orbitCentre.kind !== "host-object") {
    const centreId = candidate.orbitCentre.objectId;
    const centre = centreId ? context.orbitCentresByObjectId.get(centreId) : undefined;
    if (!centreId || !centre) reasons.push("orbit-centre-not-visualizable");
    else if (host && centre.systemId !== host.systemId) {
      reasons.push("orbit-centre-system-mismatch");
    }
  }

  if (!hasValidGeometry(candidate)) reasons.push("invalid-geometry");

  return reasons;
}

function resolveOrbitCentre(
  candidate: ImportedExoplanetCandidate,
  host: VisualizableExoplanetHost,
  context: ExoplanetAdmissionContext,
) {
  if (candidate.orbitCentre.kind === "host-object") {
    return {
      objectId: host.objectId,
      systemId: host.systemId,
      kind: "host-object" as const,
      basis: "real" as const,
    };
  }
  if (candidate.orbitCentre.kind === "unknown") {
    return {
      objectId: host.systemId,
      systemId: host.systemId,
      kind: "system-barycentre" as const,
      basis: "illustrative" as const,
    };
  }
  return {
    ...context.orbitCentresByObjectId.get(candidate.orbitCentre.objectId!)!,
    basis: "modelled" as const,
  };
}

const JUPITER_RADIUS_EARTH = 11.209;
const JUPITER_SEMIMAJOR_AXIS_AU = 5.2044;
const JUPITER_ORBITAL_PERIOD_DAYS = 4_332.59;
const EARTH_ORBITAL_PERIOD_DAYS = 365.2568983;

function resolveGeometry(candidate: ImportedExoplanetCandidate) {
  const knownHostMassSolar = validPositive(candidate.hostMassSolar);
  const hostMassSolar = knownHostMassSolar ?? 1;
  let semimajorAxis = candidate.semimajorAxisAu;
  let semimajorAxisBasis: ExoplanetValueBasis = "real";
  let orbitalPeriod = candidate.orbitalPeriodDays;
  let orbitalPeriodBasis: ExoplanetValueBasis = "real";

  if (semimajorAxis === null && orbitalPeriod !== null && knownHostMassSolar !== null) {
    const periodYears = orbitalPeriod / EARTH_ORBITAL_PERIOD_DAYS;
    semimajorAxis = Math.cbrt(periodYears * periodYears * hostMassSolar);
    semimajorAxisBasis = "modelled";
  }
  if (orbitalPeriod === null && semimajorAxis !== null && knownHostMassSolar !== null) {
    orbitalPeriod =
      Math.sqrt((semimajorAxis * semimajorAxis * semimajorAxis) / hostMassSolar) *
      EARTH_ORBITAL_PERIOD_DAYS;
    orbitalPeriodBasis = "modelled";
  }
  if (semimajorAxis === null) {
    semimajorAxis = JUPITER_SEMIMAJOR_AXIS_AU;
    semimajorAxisBasis = "illustrative";
  }
  if (orbitalPeriod === null) {
    orbitalPeriod =
      semimajorAxisBasis === "illustrative"
        ? JUPITER_ORBITAL_PERIOD_DAYS
        : Math.sqrt((semimajorAxis * semimajorAxis * semimajorAxis) / hostMassSolar) *
          EARTH_ORBITAL_PERIOD_DAYS;
    orbitalPeriodBasis = semimajorAxisBasis === "illustrative" ? "illustrative" : "modelled";
  }

  return {
    radius: {
      value: candidate.radiusEarth ?? JUPITER_RADIUS_EARTH,
      basis: (candidate.radiusEarth === null ? "illustrative" : "real") as ExoplanetValueBasis,
    },
    semimajorAxis: { value: semimajorAxis, basis: semimajorAxisBasis },
    orbitalPeriod: { value: orbitalPeriod, basis: orbitalPeriodBasis },
    eccentricity: {
      value: candidate.eccentricity ?? 0,
      basis: (candidate.eccentricity === null ? "illustrative" : "real") as ExoplanetValueBasis,
    },
  };
}

function validPositive(value: number | null) {
  return value !== null && Number.isFinite(value) && value > 0 ? value : null;
}

function weakestBasis(values: readonly ExoplanetValueBasis[]): ExoplanetValueBasis {
  if (values.includes("illustrative")) return "illustrative";
  if (values.includes("modelled")) return "modelled";
  return "real";
}

function hasValidGeometry(candidate: ImportedExoplanetCandidate) {
  const radius = candidate.radiusEarth;
  const semimajor = candidate.semimajorAxisAu;
  const period = candidate.orbitalPeriodDays;
  const eccentricity = candidate.eccentricity;
  return (
    (radius === null || (Number.isFinite(radius) && radius > 0)) &&
    (semimajor === null || (Number.isFinite(semimajor) && semimajor > 0)) &&
    (period === null || (Number.isFinite(period) && period > 0)) &&
    (eccentricity === null ||
      (Number.isFinite(eccentricity) && eccentricity >= 0 && eccentricity < 1))
  );
}

function stableIllustrativePhase(externalId: string) {
  let hash = 2_166_136_261;
  for (let index = 0; index < externalId.length; index += 1) {
    hash ^= externalId.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return ((hash >>> 0) / 0x1_0000_0000) * Math.PI * 2;
}
