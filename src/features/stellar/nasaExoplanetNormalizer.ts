import type {
  ExoplanetHostNature,
  ExoplanetImportSource,
  ExoplanetOrbitCentreKind,
  ImportedExoplanetCandidate,
} from "./exoplanetImportPolicy";

export interface NasaPsCompParsRow {
  pl_name?: unknown;
  hostname?: unknown;
  sy_snum?: unknown;
  cb_flag?: unknown;
  pl_rade?: unknown;
  pl_bmasse?: unknown;
  st_mass?: unknown;
  pl_orbsmax?: unknown;
  pl_orbper?: unknown;
  pl_orbeccen?: unknown;
}

export interface NasaNormalizationContext {
  matchedHostObjectId: string | null;
  matchedOrbitCentreId?: string | null;
  matchedOrbitCentreKind?: Exclude<ExoplanetOrbitCentreKind, "host-object" | "planet" | "unknown">;
  sourceUrl: string;
}

export function normalizeNasaPsCompParsRow(
  row: NasaPsCompParsRow,
  context: NasaNormalizationContext,
): ImportedExoplanetCandidate {
  const name = requiredText(row.pl_name, "pl_name");
  const stellarCount = optionalNumber(row.sy_snum);
  const circumbinary = optionalNumber(row.cb_flag) === 1;
  const hostNature = getHostNature(stellarCount);
  const orbitCentreKind =
    context.matchedOrbitCentreKind ?? getOrbitCentreKind(hostNature, circumbinary);
  const source: ExoplanetImportSource = {
    catalog: "NASA Exoplanet Archive",
    table: "pscomppars",
    recordId: name,
    sourceUrl: context.sourceUrl,
  };

  return {
    externalId: nasaExoplanetExternalId(name),
    name,
    confirmed: true,
    matchedHostObjectId: context.matchedHostObjectId,
    hostNature,
    orbitCentre: {
      kind: orbitCentreKind,
      objectId: orbitCentreKind === "host-object" ? null : (context.matchedOrbitCentreId ?? null),
    },
    radiusEarth: optionalNumber(row.pl_rade),
    massEarth: optionalNumber(row.pl_bmasse),
    hostMassSolar: optionalNumber(row.st_mass),
    semimajorAxisAu: optionalNumber(row.pl_orbsmax),
    orbitalPeriodDays: optionalNumber(row.pl_orbper),
    eccentricity: optionalNumber(row.pl_orbeccen),
    source,
  };
}

export function nasaExoplanetExternalId(name: string) {
  return `nea:pscomppars:${name.trim().toLocaleLowerCase("en-US")}`;
}

function getHostNature(stellarCount: number | null): ExoplanetHostNature {
  if (stellarCount === 1) return "star";
  if (stellarCount === 2) return "binary";
  if (stellarCount !== null && stellarCount > 2) return "multiple";
  return "unknown";
}

function getOrbitCentreKind(
  hostNature: ExoplanetHostNature,
  circumbinary: boolean,
): ExoplanetOrbitCentreKind {
  if (circumbinary) return "system-barycentre";
  if (hostNature === "star") return "host-object";
  // A multiple host does not tell us which component or barycentre is orbited.
  return "unknown";
}

function requiredText(value: unknown, column: string) {
  const text = optionalText(value);
  if (!text) throw new Error(`NASA PSCompPars row is missing ${column}`);
  return text;
}

function optionalText(value: unknown) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text === "" ? null : text;
}

function optionalNumber(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}
