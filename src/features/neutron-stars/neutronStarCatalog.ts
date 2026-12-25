import { companionIrradiation, irradiationStudyFor } from "../compact-objects/irradiationStudies";
import {
  binaryComponentOrbits,
  companionRocheRadiusSolar,
} from "../compact-objects/binaryComponentOrbits";
import { getNeutronStarSurfaceStudy } from "./neutronStarSurface";
import snapshotJson from "./data/neutronStarCatalog.snapshot.json";
import { EXOPLANET_HOST_CATALOG } from "../stellar/exoplanetHostCatalog";
import type { StellarObject } from "../stellar/stellarCatalog";
import type {
  CataloguedStellarStructure,
  CataloguedStellarSystem,
  MaterializedCataloguedStellarSystem,
} from "../stellar/cataloguedStellarSystemTypes";

export interface NeutronStarRecord {
  /** Compact component mass from the binary catalogue, when supplied. */
  compactMassSolar?: number;
  /** Optional provenance for accretion-powered catalogues, independent of ATNF. */
  catalogue?: {
    label: string;
    url: string;
    distanceBasis: string;
    classLabel: string;
    radioBeams: boolean;
  };
  name: string;
  bName: string | null;
  raDegrees: number | null;
  decDegrees: number | null;
  positionBasis: string;
  positionEpochMjd: number | null;
  periodSeconds: number | null;
  periodDerivative: number | null;
  timingEpochMjd: number | null;
  distance: {
    parsecs: number | null;
    method: string;
    lowerBoundParsecs: number | null;
    upperBoundParsecs: number | null;
    parallaxMas: number | null;
    parallaxErrorMas: number | null;
  };
  typeCodes: string;
  binaryModel: string | null;
  association: string | null;
  characteristicAgeYears: number | null;
  dipoleFieldGauss: number | null;
  fields: Record<string, string[]>;
}

export const NEUTRON_STAR_SOURCE = snapshotJson.source;
// Avoid asking TypeScript to compare thousands of heterogeneous raw-field
// objects structurally. The deterministic importer and focused tests own schema validation.
export const NEUTRON_STAR_RECORDS = snapshotJson.records as unknown as readonly NeutronStarRecord[];
export const NEUTRON_STAR_REFERENCES = snapshotJson.references as Readonly<Record<string, string>>;
export const NEUTRON_STAR_MODEL = {
  id: "neutron-star-illustrative",
  representativeRadiusKm: 12,
  representativeMassSolar: 1.4,
  visualPeriodSeconds: 3,
  magneticObliquityDegrees: 35,
  beamHalfAngleDegrees: 10,
  beamLengthRadii: 12,
  surface: "procedural-compact-remnant",
} as const;

const FEATURED: Readonly<Record<string, readonly string[]>> = {
  "J0534+2200": ["Crab Pulsar", "Пульсар Крабовидной туманности"],
  "J0835-4510": ["Vela Pulsar", "Пульсар Парусов"],
  "J0633+1746": ["Geminga", "Геминга"],
  "J0437-4715": ["Nearby millisecond pulsar"],
  "J1748-2446ad": ["Terzan 5ad"],
  "J1300+1240": ["Lich", "Лич"],
  "J1959+2048": ["Black Widow Pulsar", "Black Widow", "Чёрная вдова", "Черная вдова"],
  "J1921+2153": ["First discovered pulsar"],
};
export const neutronIdentity = (value: string) =>
  value
    .toUpperCase()
    .replace(/^PSR\s*/, "")
    .replace(/\s+/g, "")
    .replace(/−/g, "-");
const byName = new Map(
  NEUTRON_STAR_RECORDS.flatMap((r) =>
    [r.name, r.bName, ...(FEATURED[r.name] ?? [])]
      .filter((n): n is string => n !== null)
      .map((n) => [neutronIdentity(n), r] as const),
  ),
);
const hostsByName = new Map(
  EXOPLANET_HOST_CATALOG.filter((h) => h.detectionFlags.pulsarTiming).flatMap((h) =>
    [h.name, ...h.aliases].map((n) => [neutronIdentity(n), h] as const),
  ),
);

export function getNeutronStarRecord(name: string) {
  return byName.get(neutronIdentity(name));
}
export const neutronObjectId = (r: NeutronStarRecord) => `atnf:${r.name}`;
export function neutronHost(r: NeutronStarRecord) {
  return (
    hostsByName.get(neutronIdentity(r.name)) ??
    (r.bName ? hostsByName.get(neutronIdentity(r.bName)) : undefined)
  );
}
export function hasNeutronStarPosition(r: NeutronStarRecord) {
  return (
    r.raDegrees !== null &&
    r.decDegrees !== null &&
    r.distance.parsecs !== null &&
    r.distance.parsecs > 0
  );
}
export function neutronGalaxyId(r: NeutronStarRecord) {
  if (/EXGAL:SMC\b/.test(r.association ?? "")) return "small-magellanic-cloud";
  if (/EXGAL:LMC\b/.test(r.association ?? "")) return "large-magellanic-cloud";
  return "milky-way";
}
export function neutronStarClass(r: NeutronStarRecord) {
  if (r.catalogue) return r.catalogue.classLabel;
  if (r.typeCodes.includes("AXP")) return "Magnetar / AXP";
  if (r.typeCodes.includes("XINS")) return "Thermal isolated neutron star";
  if (r.typeCodes.includes("RRAT")) return "Rotating radio transient";
  if (r.typeCodes.includes("NRAD")) return "Radio-quiet pulsar";
  return r.periodSeconds !== null && r.periodSeconds < 0.03 ? "Millisecond pulsar" : "Pulsar";
}
export function neutronDistanceBasis(r: NeutronStarRecord) {
  if (r.catalogue) return r.catalogue.distanceBasis;
  const labels: Record<string, string> = {
    independent: "Published independent distance adopted by ATNF",
    parallax: "Inverse positive parallax passing ATNF's >3σ gate",
    "association-bounds": "ATNF distance constrained by published association bounds",
    "dispersion-model-ymw16":
      "Estimated from dispersion measure using the YMW16 electron-density model",
    unavailable: "No usable distance; catalogue inspection only",
  };
  return labels[r.distance.method] ?? r.distance.method;
}

export function createNeutronStarObject(
  r: NeutronStarRecord,
  existing?: StellarObject,
): StellarObject | undefined {
  if (!hasNeutronStarPosition(r)) return undefined;
  const host = neutronHost(r);
  return {
    ...existing,
    id: existing?.id ?? host?.objectId ?? neutronObjectId(r),
    sourceId: `ATNF-${r.name}`,
    designation: `PSR ${r.name}${r.bName ? ` · PSR ${r.bName}` : ""}`,
    name: FEATURED[r.name]?.[0] ?? `PSR ${r.bName ?? r.name}`,
    aliases: [
      ...new Set([
        r.name,
        ...(r.bName ? [r.bName] : []),
        ...(FEATURED[r.name] ?? []),
        ...(existing?.aliases ?? []),
      ]),
    ],
    raDegrees: existing?.raDegrees ?? r.raDegrees!,
    decDegrees: existing?.decDegrees ?? r.decDegrees!,
    distanceParsecs: existing?.distanceParsecs ?? r.distance.parsecs!,
    // Representative size is exclusively a renderer policy, never measured radiusSolar.
    radiusSolar: undefined,
    parallaxMas: undefined,
    apparentMagnitudeG: undefined,
    bpRp: undefined,
    temperatureKelvin: undefined,
    photometry: undefined,
    neutronStar: r,
    displayRepresentation:
      getNeutronStarSurfaceStudy(r.name)?.description ??
      "Illustrative compact remnant and radio-beam geometry; radius proxy 12 km, no measured surface map, mass or radius implied.",
    radiusBasis: "Unknown object-specific radius; 12 km representative display model.",
    astrometryBasis: `${r.positionBasis}; position epoch MJD ${r.positionEpochMjd ?? "unavailable"}. ${neutronDistanceBasis(r)}. ${existing ? "Existing system anchor retained; ATNF distance remains separate evidence." : ""}`,
    catalogLabel: `ATNF ${NEUTRON_STAR_SOURCE.version}`,
    catalogUrl: NEUTRON_STAR_SOURCE.url,
    summary:
      irradiationStudyFor(neutronObjectId(r))?.summary ??
      `${neutronStarClass(r)} in the ATNF Pulsar Catalogue. ${r.binaryModel ? "Published binary timing model; companion geometry is not reconstructed here." : "No companion orbit reconstructed."}`,
  };
}

/** Cheap catalogue markers; these records allocate no per-object scene geometry. */
export const NEUTRON_STAR_SPATIAL_OBJECTS: readonly StellarObject[] = NEUTRON_STAR_RECORDS.flatMap(
  (r) => {
    const star = createNeutronStarObject(r);
    return star ? [star] : [];
  },
);
export const NEUTRON_STAR_SPATIAL_OBJECTS_BY_ID = new Map(
  NEUTRON_STAR_SPATIAL_OBJECTS.map((s) => [s.id, s]),
);

export const NEUTRON_STAR_SYSTEMS: readonly CataloguedStellarSystem[] = NEUTRON_STAR_RECORDS.map(
  (r) => {
    const study = irradiationStudyFor(neutronObjectId(r));
    return {
      id: neutronHost(r)?.systemId ?? neutronObjectId(r),
      name: FEATURED[r.name]?.[0] ?? `PSR ${r.bName ?? r.name}`,
      aliases: [
        r.name,
        `PSR ${r.name}`,
        ...(r.bName ? [r.bName, `PSR ${r.bName}`] : []),
        ...(FEATURED[r.name] ?? []),
        "neutron star",
        "pulsar",
        "нейтронная звезда",
        "пульсар",
        neutronStarClass(r),
      ],
      sourceLabel: `ATNF ${NEUTRON_STAR_SOURCE.version}`,
      sourceUrl: NEUTRON_STAR_SOURCE.url,
      summary:
        study?.summary ??
        `${neutronStarClass(r)}. ${neutronDistanceBasis(r)}. Companion membership is not inferred from the timing model.`,
      cataloguedStarCount: study?.companionOrbit ? 2 : 1,
      cataloguedPlanetCount: 0,
      topologySource: "atnf",
      representation:
        study?.response.description ??
        "One catalogue neutron star; partial system membership, not a planet census.",
      sourceObjectIds: study?.companionOrbit
        ? [neutronObjectId(r), study.companionId]
        : [neutronObjectId(r)],
      capabilities: {
        spatialNavigation: hasNeutronStarPosition(r),
        topology: "partial",
        reasons: hasNeutronStarPosition(r) ? [] : ["missing-positive-distance"],
      },
    };
  },
);
export const NEUTRON_STAR_SYSTEMS_BY_ID = new Map(NEUTRON_STAR_SYSTEMS.map((s) => [s.id, s]));
export const NEUTRON_STAR_SYSTEM_ID_BY_OBJECT_ID = new Map(
  NEUTRON_STAR_RECORDS.flatMap((r, i) => [
    ...(NEUTRON_STAR_SYSTEMS[i].sourceObjectIds ?? []).map(
      (id) => [id, NEUTRON_STAR_SYSTEMS[i].id] as const,
    ),
    [neutronHost(r)?.objectId ?? neutronObjectId(r), NEUTRON_STAR_SYSTEMS[i].id] as const,
  ]),
);
const recordsBySystemId = new Map(
  NEUTRON_STAR_RECORDS.map((r, i) => [NEUTRON_STAR_SYSTEMS[i].id, r]),
);
export function searchNeutronStarSystems(query: string, limit = 40) {
  const q = query.trim().toLocaleLowerCase();
  if (q.length < 2 || limit <= 0) return [];
  return NEUTRON_STAR_SYSTEMS.filter((s) =>
    [s.name, ...s.aliases].some((n) => n.toLocaleLowerCase().includes(q)),
  ).slice(0, limit);
}
export function getNeutronStarStructure(systemId: string): CataloguedStellarStructure | undefined {
  const r = recordsBySystemId.get(systemId);
  const descriptor = NEUTRON_STAR_SYSTEMS_BY_ID.get(systemId);
  if (!r || !descriptor) return undefined;
  const pair = irradiationStudyFor(systemId)?.companionOrbit
    ? materializeNeutronStarSystem(systemId)
    : undefined;
  return {
    descriptor,
    topology: pair?.topology,
    components: pair
      ? pair.topology.nodes.flatMap((node) =>
          node.kind === "body" && node.objectId
            ? [{ id: node.objectId, name: node.name, label: node.bodyKind, kind: "body" as const }]
            : [],
        )
      : [
          {
            id: neutronObjectId(r),
            name: descriptor.name,
            label: neutronStarClass(r),
            kind: "body",
          },
        ],
    relations:
      pair?.topology.orbits.map((o) => ({
        parent: o.centreId,
        primary: o.centreId,
        secondary: o.orbiterId,
      })) ?? [],
    facts: [
      { label: "ATNF identity", value: `PSR ${r.name}` },
      {
        label: "Spin period",
        value: r.periodSeconds === null ? "Unknown" : `${r.periodSeconds} s`,
      },
      {
        label: "Distance",
        value:
          r.distance.parsecs === null
            ? "Unknown — spatial navigation unavailable"
            : `${r.distance.parsecs} pc · ${neutronDistanceBasis(r)}`,
      },
      { label: "Scope", value: NEUTRON_STAR_SOURCE.scope },
    ],
  };
}
export function materializeNeutronStarSystem(
  systemId: string,
): MaterializedCataloguedStellarSystem | undefined {
  const r = recordsBySystemId.get(systemId);
  const descriptor = NEUTRON_STAR_SYSTEMS_BY_ID.get(systemId);
  if (!r || !descriptor) return undefined;
  const star = createNeutronStarObject(r);
  if (!star) return undefined;
  const study = irradiationStudyFor(systemId);
  const orbit = study?.companionOrbit;
  const companion: StellarObject | undefined =
    study && orbit
      ? {
          id: study.companionId,
          name: star.name + " companion",
          designation: star.designation + " companion",
          aliases: [],
          sourceId: orbit.sourceId,
          raDegrees: star.raDegrees,
          decDegrees: star.decDegrees,
          distanceParsecs: star.distanceParsecs,
          astrometryKind: "system-anchor",
          astrometryBasis: "Shared ATNF binary anchor with a modelled barycentric orbit.",
          catalogLabel: study.response.sources[0].label,
          catalogUrl: study.response.sources[0].url,
          temperatureKelvin: orbit.nightTemperatureKelvin,
          photometryBasis:
            "Representative night-side temperature from optical light-curve modelling.",
          radiusSolar: companionRocheRadiusSolar(
            orbit.pulsarMassSolar,
            orbit.companionMassSolar,
            orbit.periodDays,
            orbit.filling,
          ),
          radiusBasis:
            "Volume-equivalent Roche radius scaled by the adopted filling factor. Component masses and filling factor are model inputs.",
          irradiation: companionIrradiation(study),
          summary: study.summary,
        }
      : undefined;
  const rootNodeId = companion ? "inner-barycentre" : "pulsar";
  return {
    descriptor,
    stars: companion ? [star, companion] : [star],
    preservePhysicalLayout: Boolean(companion),
    planets: [],
    anchorPosition: {
      raDegrees: star.raDegrees,
      decDegrees: star.decDegrees,
      distanceParsecs: star.distanceParsecs!,
    },
    topology: {
      schemaVersion: 1,
      id: systemId,
      name: descriptor.name,
      rootNodeId,
      spatialAnchor: { address: { systemId, nodeId: rootNodeId }, basis: "real", sourceId: "atnf" },
      completeness: "partial",
      nodes: [
        ...(companion
          ? [
              {
                id: rootNodeId,
                kind: "barycentre" as const,
                name: star.name + " pair barycentre",
                role: "system" as const,
              },
              {
                id: "donor",
                kind: "body" as const,
                bodyKind: "star" as const,
                objectId: companion.id,
                name: companion.name,
              },
            ]
          : []),
        {
          id: "pulsar",
          kind: "body",
          bodyKind: "neutron-star",
          objectId: star.id,
          name: star.name,
        },
      ],
      orbits: orbit
        ? binaryComponentOrbits({
            compactMass: orbit.pulsarMassSolar,
            companionMass: orbit.companionMassSolar,
            periodDays: orbit.periodDays,
            sourceId: orbit.sourceId,
            compactNodeId: "pulsar",
          })
        : [],
    },
  };
}

/** Exact catalogue aliases only; preserve existing planet host IDs and spatial anchors. */
export function enrichNeutronStarSystem(system: MaterializedCataloguedStellarSystem) {
  return {
    ...system,
    stars: system.stars.map((star) => {
      const record = [star.name, star.designation, ...star.aliases]
        .map(getNeutronStarRecord)
        .find(Boolean);
      return record ? (createNeutronStarObject(record, star) ?? star) : star;
    }),
  };
}
