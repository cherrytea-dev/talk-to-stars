import type { NeutronStarRecord } from "../neutron-stars/neutronStarCatalog";
import { PULSAR_QUERY_DATASET_ID } from "./queryCapabilities";

export const PULSAR_CLASSIFICATION_POLICY = "atnf-pulsar-classes:1";
export const PULSAR_CLASSES = [
  "rotation-powered",
  "rrat",
  "magnetar",
  "thermal-isolated",
  "uncertain",
  "unclassified",
] as const;
export const PULSAR_DISTANCE_BASES = [
  "independent",
  "parallax",
  "association-bounds",
  "dispersion-model-ymw16",
  "unavailable",
] as const;
export interface PulsarQueryEvidence {
  classificationNote: string;
  rawTypeCodes: string;
  spinBasis: string;
  distanceNote: string;
  sourceFields: Record<string, string[]>;
  referenceCodes: string[];
  references?: { code: string; citation: string }[];
  sources: { label: string; url: string }[];
}
export interface PulsarQueryRow {
  id: string;
  name: string;
  aliases: string[];
  object_kind: "atnf-source";
  navigationId: string;
  navigable: boolean;
  is_pulsar: boolean | null;
  pulsar_class: (typeof PULSAR_CLASSES)[number];
  spin_period_s: number | null;
  spin_frequency_hz: number | null;
  distance_pc: number | null;
  distance_basis: (typeof PULSAR_DISTANCE_BASES)[number];
  evidence: PulsarQueryEvidence;
}
export interface PulsarQueryDataset {
  schemaVersion: 1;
  datasetId: typeof PULSAR_QUERY_DATASET_ID;
  snapshotId: string;
  sources: {
    atnf: string;
    catalogueRevision: string;
    sourceArchiveSha256: string;
    licenseUrl?: string;
    retrievedAt: string;
    contractVersion: 1;
    classificationPolicy: typeof PULSAR_CLASSIFICATION_POLICY;
    coverage: string;
  };
  references: Record<string, string>;
  pulsars: PulsarQueryRow[];
}

/** An explicit catalogue interpretation, not inference from a beam, radius or timing animation. */
export function classifyAtnfSource(
  raw: string,
): Pick<PulsarQueryRow, "is_pulsar" | "pulsar_class"> {
  const tokens = raw
    .replace(/\[[^\]]*\]/g, "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (tokens.some((s) => s.includes("?"))) return { is_pulsar: null, pulsar_class: "uncertain" };
  if (tokens.some((s) => !["AXP", "XINS", "HE", "NRAD", "RRAT"].includes(s)))
    return { is_pulsar: null, pulsar_class: "unclassified" };
  if (tokens.includes("AXP")) return { is_pulsar: false, pulsar_class: "magnetar" };
  if (tokens.includes("XINS")) return { is_pulsar: false, pulsar_class: "thermal-isolated" };
  return { is_pulsar: true, pulsar_class: tokens.includes("RRAT") ? "rrat" : "rotation-powered" };
}
const distanceNotes: Record<string, string> = {
  independent:
    "Published independent distance adopted by ATNF; not necessarily a geometric measurement.",
  parallax: "Inverse positive parallax passing the importer's ATNF >3-sigma gate.",
  "association-bounds": "ATNF estimate constrained by published association bounds.",
  "dispersion-model-ymw16":
    "Distance estimated from dispersion measure using the YMW16 electron-density model; not a geometric measurement.",
  unavailable: "No usable positive distance in the source; spatial navigation is unavailable.",
};
interface Source {
  version: string;
  archiveSha256: string;
  licenseUrl?: string;
  retrievedOn: string;
  url: string;
}
interface Identity {
  name: string;
  aliases: readonly string[];
  navigationId: string;
  navigable: boolean;
}
export function createPulsarQueryDataset(
  records: readonly NeutronStarRecord[],
  source: Source,
  identities: ReadonlyMap<string, Identity> = new Map(),
  references: Readonly<Record<string, string>> = {},
): PulsarQueryDataset {
  const pulsars = records
    .map((r): PulsarQueryRow => {
      const identity = identities.get(r.name);
      const period =
        r.periodSeconds !== null && Number.isFinite(r.periodSeconds) && r.periodSeconds > 0
          ? r.periodSeconds
          : null;
      const sourceFields = Object.fromEntries(
        ["P0", "F0", "PEPOCH", "TYPE", "DIST_A", "PX", "DIST_AMN", "DIST_AMX", "DIST_DM"]
          .filter((key) => r.fields[key])
          .map((key) => [key, [...r.fields[key]]]),
      );
      const codes = new Set(
        Object.values(sourceFields)
          .flatMap((values) =>
            values.flatMap((value) =>
              [...value.matchAll(/\[([^\]]+)\]/g)].flatMap((match) => match[1].split(",")),
            ),
          )
          .concat(
            Object.values(sourceFields).flatMap((values) =>
              values.filter((value) => Object.hasOwn(references, value)),
            ),
          ),
      );
      return {
        id: `atnf:${r.name}`,
        name: identity?.name ?? `PSR ${r.bName ?? r.name}`,
        aliases: [
          ...new Set([
            r.name,
            `PSR ${r.name}`,
            ...(r.bName ? [r.bName, `PSR ${r.bName}`] : []),
            ...(identity?.aliases ?? []),
          ]),
        ],
        object_kind: "atnf-source",
        navigationId: identity?.navigationId ?? `atnf:${r.name}`,
        navigable:
          identity?.navigable ??
          (r.raDegrees !== null &&
            r.decDegrees !== null &&
            r.distance.parsecs !== null &&
            r.distance.parsecs > 0),
        ...classifyAtnfSource(r.typeCodes),
        spin_period_s: period,
        spin_frequency_hz: period === null ? null : 1 / period,
        distance_pc:
          r.distance.parsecs !== null &&
          Number.isFinite(r.distance.parsecs) &&
          r.distance.parsecs > 0
            ? r.distance.parsecs
            : null,
        distance_basis: r.distance.method as PulsarQueryRow["distance_basis"],
        evidence: {
          classificationNote:
            "Policy: rotation-powered/HE/NRAD and RRAT included; AXP/XINS excluded; uncertain/unknown unresolved.",
          rawTypeCodes: r.typeCodes,
          spinBasis:
            period === null
              ? "No usable spin period."
              : r.fields.P0
                ? "Source P0 spin period; frequency=1/P. Raw timing fields follow."
                : "Period derived from source F0; frequency=1/P. Raw timing fields follow.",
          distanceNote: distanceNotes[r.distance.method] ?? "Unrecognized distance policy.",
          sourceFields,
          referenceCodes: [...codes].sort().filter((code) => references[code]),
          sources: [
            { label: `ATNF ${source.version}`, url: source.url },
            {
              label: "ATNF parameter definitions (HEASARC)",
              url: "https://heasarc.gsfc.nasa.gov/W3Browse/all/atnfpulsar.html",
            },
          ],
        },
      };
    })
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const data: PulsarQueryDataset = {
    schemaVersion: 1,
    datasetId: PULSAR_QUERY_DATASET_ID,
    snapshotId: "pending",
    sources: {
      atnf: source.version,
      catalogueRevision: "pending",
      sourceArchiveSha256: source.archiveSha256,
      licenseUrl: source.licenseUrl,
      retrievedAt: `${source.retrievedOn}T00:00:00Z`,
      contractVersion: 1,
      classificationPolicy: PULSAR_CLASSIFICATION_POLICY,
      coverage:
        "Pinned local ATNF records, not a census of all neutron stars. Broad pulsars use the versioned classification policy. No physical system membership, radio-only guarantee, measured radius or mass is provided.",
    },
    references: Object.fromEntries(
      [...new Set(pulsars.flatMap((row) => row.evidence.referenceCodes))]
        .sort()
        .map((code) => [code, references[code]]),
    ),
    pulsars,
  };
  validatePulsarQueryDataset(data);
  return data;
}
export function validatePulsarQueryDataset(value: unknown): asserts value is PulsarQueryDataset {
  if (!value || typeof value !== "object") throw new Error("Invalid ATNF query catalogue.");
  const data = value as PulsarQueryDataset;
  if (
    data.schemaVersion !== 1 ||
    data.datasetId !== PULSAR_QUERY_DATASET_ID ||
    typeof data.snapshotId !== "string" ||
    !data.snapshotId ||
    !Array.isArray(data.pulsars) ||
    data.pulsars.length > 100_000 ||
    !data.sources ||
    data.sources.contractVersion !== 1 ||
    data.sources.classificationPolicy !== PULSAR_CLASSIFICATION_POLICY ||
    !/^[a-f0-9]{64}$/.test(data.sources.sourceArchiveSha256) ||
    !Number.isFinite(Date.parse(data.sources.retrievedAt)) ||
    !data.sources.atnf ||
    !data.sources.coverage ||
    !data.sources.catalogueRevision ||
    !data.references ||
    typeof data.references !== "object" ||
    Array.isArray(data.references) ||
    Object.values(data.references).some((text) => typeof text !== "string" || !text)
  )
    throw new Error("Unsupported ATNF query catalogue schema or policy.");
  const ids = new Set<string>();
  for (const row of data.pulsars) {
    const evidence = row?.evidence;
    if (
      !row ||
      !row.id?.startsWith("atnf:") ||
      ids.has(row.id) ||
      typeof row.name !== "string" ||
      !row.name ||
      typeof row.navigationId !== "string" ||
      !row.navigationId ||
      typeof row.navigable !== "boolean" ||
      row.object_kind !== "atnf-source" ||
      !Array.isArray(row.aliases) ||
      row.aliases.some((s) => typeof s !== "string") ||
      !PULSAR_CLASSES.includes(row.pulsar_class) ||
      !PULSAR_DISTANCE_BASES.includes(row.distance_basis) ||
      ![null, true, false].includes(row.is_pulsar) ||
      ![row.spin_period_s, row.spin_frequency_hz, row.distance_pc].every(
        (n) => n === null || (typeof n === "number" && Number.isFinite(n) && n > 0),
      ) ||
      (row.spin_period_s === null
        ? row.spin_frequency_hz !== null
        : row.spin_frequency_hz !== 1 / row.spin_period_s) ||
      (row.navigable && row.distance_pc === null) ||
      !evidence ||
      typeof evidence.rawTypeCodes !== "string" ||
      !evidence.classificationNote ||
      !evidence.spinBasis ||
      !evidence.distanceNote ||
      !Array.isArray(evidence.sources) ||
      !evidence.sources.length ||
      evidence.sources.some((s) => !s.label || !/^https:\/\//.test(s.url)) ||
      !evidence.sourceFields ||
      Object.values(evidence.sourceFields).some(
        (values) => !Array.isArray(values) || values.some((s) => typeof s !== "string"),
      ) ||
      !Array.isArray(evidence.referenceCodes) ||
      evidence.referenceCodes.some(
        (code) => typeof code !== "string" || !Object.hasOwn(data.references, code),
      )
    )
      throw new Error("Invalid ATNF query row or evidence.");
    const classification = classifyAtnfSource(evidence.rawTypeCodes);
    if (
      classification.is_pulsar !== row.is_pulsar ||
      classification.pulsar_class !== row.pulsar_class
    )
      throw new Error("ATNF classification does not match its source evidence.");
    ids.add(row.id);
  }
}
