import { HZ_HER_RECORD_ID, companionIrradiation, irradiationStudyFor } from "./irradiationStudies";
import { binaryComponentOrbits, companionRocheRadiusSolar } from "./binaryComponentOrbits";
import { innerLagrangePoint, rocheVolumeRadius } from "./rocheGeometry";
import { AU_KM } from "../solar/solarUnits";
import { getCompactBinaryTransfer, TRANSFER_RECORD_IDS } from "./binaryMassTransfer";
import { BLACK_HOLES_BY_ID, getBlackHoleSystemId } from "../cosmos/blackHoleCatalog";
import { getNeutronStarRecord, createNeutronStarObject } from "../neutron-stars/neutronStarCatalog";
import type { NeutronStarRecord } from "../neutron-stars/neutronStarCatalog";
import type {
  CelestialSystemTopology,
  SystemTopologyValue,
} from "../celestial/celestialSystemTopology";
import type { StellarObject } from "../stellar/stellarCatalog";
import type {
  CataloguedStellarSystem,
  CataloguedStellarStructure,
  MaterializedCataloguedStellarSystem,
} from "../stellar/cataloguedStellarSystemTypes";
import { getCataloguedStellarAppearance } from "../stellar/cataloguedStellarAppearance";
import {
  COMPACT_BINARY_RECORDS,
  compactIdentity,
  compactSource,
  type CompactBinaryRecord,
} from "./compactBinarySnapshot";

const names = (r: CompactBinaryRecord) => [
  r.id,
  r.name,
  ...r.aliases,
  ...(r.id === HZ_HER_RECORD_ID ? ["Hercules X-1", "HZ Herculis"] : []),
];
const holesByAlias = new Map(
  [...BLACK_HOLES_BY_ID.values()].flatMap((h) =>
    [h.id, h.name, ...h.aliases].map((n) => [compactIdentity(n), h] as const),
  ),
);
const neutronFor = (r: CompactBinaryRecord) => names(r).map(getNeutronStarRecord).find(Boolean);
function holeFor(r: CompactBinaryRecord) {
  return names(r)
    .map((n) => holesByAlias.get(compactIdentity(n)))
    .find(Boolean);
}
function identity(r: CompactBinaryRecord) {
  const hole = holeFor(r);
  const neutron = r.compactKind === "neutron-star" ? neutronFor(r) : undefined;
  const existing = neutron ? createNeutronStarObject(neutron) : undefined;
  const compactId = hole?.id ?? existing?.id ?? `${r.id}:compact`;
  return {
    hole,
    neutron,
    compactId,
    systemId: hole ? getBlackHoleSystemId(hole.id) : (existing?.id ?? `${r.id}:system`),
  };
}
function anchor(r: CompactBinaryRecord) {
  const h = holeFor(r);
  return {
    raDegrees: h?.raDegrees ?? r.raDegrees,
    decDegrees: h?.decDegrees ?? r.decDegrees,
    distanceParsecs: h?.distanceParsecs ?? r.distanceParsecs,
  };
}
function descriptorFor(r: CompactBinaryRecord): CataloguedStellarSystem {
  const { hole, compactId, systemId } = identity(r);
  const a = anchor(r);
  const source = compactSource(r.sourceId);
  const secure = Boolean(hole) || r.confidence === "secure";
  const spatial =
    secure &&
    r.compactKind !== "unknown" &&
    a.raDegrees !== null &&
    a.decDegrees !== null &&
    (a.distanceParsecs ?? 0) > 0 &&
    (r.compactKind !== "black-hole" || Boolean(hole));
  return {
    id: systemId,
    name: `${hole?.name ?? r.name} system`,
    aliases: [...new Set([...names(r), compactId, ...(r.gaiaId ? [`Gaia DR3 ${r.gaiaId}`] : [])])],
    sourceLabel: source.label,
    sourceUrl: source.url,
    topologySource: "compact-binary",
    cataloguedStarCount: (r.compactKind === "neutron-star" ? 2 : 1) + (r.tertiary ? 1 : 0),
    cataloguedPlanetCount: 0,
    sourceObjectIds: [compactId, `${r.id}:donor`, ...(r.tertiary ? [`${r.id}:tertiary`] : [])],
    summary:
      r.astrometricOrbit && hole
        ? hole.summary
        : `${hole?.name ?? r.name}: ${r.compactKind}; ${hole && !hole.blackHole.candidate ? "secure" : r.confidence} catalogue classification. ${r.tertiary ? "Hierarchical triple with a distant stellar companion." : "Catalogue compact object and donor."} Membership does not imply a complete orbit or a known donor type.`,
    representation: r.astrometricOrbit
      ? "The visible companion follows the published astrometric solution. Relative orbital sizes are derived from masses and period. The dark lens assumes a black hole."
      : "Published catalogue membership. Relative orbital sizes are derived from component masses and periods; missing eccentricity, plane and phase are illustrative. Projected separations remain static and are not claimed as full orbits. Unknown geometry stays catalogue-only. No planets imported; this is not evidence of their absence.",
    capabilities: {
      spatialNavigation: spatial,
      topology: "partial",
      reasons: spatial
        ? []
        : [secure ? "missing-positive-distance" : "uncertain-compact-classification"],
    },
  };
}
const entries = COMPACT_BINARY_RECORDS.map((r) => ({ record: r, descriptor: descriptorFor(r) }));
/** Stable catalogue identities shared by selection and the Visual Lab study list. */
export const COMPACT_BINARY_TRANSFER_STUDIES = TRANSFER_RECORD_IDS.flatMap((recordId) => {
  const entry = entries.find((e) => e.record.id === recordId);
  if (!entry?.descriptor.capabilities?.spatialNavigation) return [];
  const relation = getCompactBinaryTransfer(recordId, topologyFor(entry.record, entry.descriptor));
  if (!relation) return [];
  return [
    {
      id: entry.descriptor.id,
      name: holeFor(entry.record)?.name ?? entry.record.name,
      mechanism: relation.mechanism,
    },
  ];
});
export const COMPACT_BINARY_SYSTEMS = entries.map((e) => e.descriptor);
const bySystem = new Map(entries.map((e) => [e.descriptor.id, e]));
const byObject = new Map(
  entries.flatMap((e) =>
    [e.descriptor.id, ...(e.descriptor.sourceObjectIds ?? [])].map((id) => [id, e] as const),
  ),
);
export function getCompactBinaryDescriptor(id: string) {
  const system = bySystem.get(id);
  if (system) return system.descriptor;
  const owner = byObject.get(id);
  if (!owner) return undefined;
  const materialized = materializeCompactBinarySystem(owner.descriptor.id);
  if (
    materialized?.stars.some((body) => body.id === id) ||
    materialized?.landmarks?.some((body) => body.id === id)
  )
    return undefined;
  return getCompactBinaryStructure(id)?.descriptor;
}
export const getCompactBinaryForObject = (id: string) => byObject.get(id)?.descriptor;
export function searchCompactBinarySystems(query: string, limit = 40) {
  const q = query.trim().toLowerCase();
  if (q.length < 2 || limit <= 0) return [];
  return COMPACT_BINARY_SYSTEMS.filter((s) =>
    [s.name, ...s.aliases].some((n) => n.toLowerCase().includes(q)),
  ).slice(0, limit);
}
function topologyFor(
  r: CompactBinaryRecord,
  descriptor: CataloguedStellarSystem,
): CelestialSystemTopology {
  const { compactId } = identity(r);
  const root = "inner-barycentre";
  const sourceId = r.literatureEvidence?.sourceId ?? r.sourceId;
  const measured = (value: number): SystemTopologyValue<number> => ({
    value,
    basis: "real",
    sourceId,
  });
  const orbits = binaryComponentOrbits({
    compactMass: holeFor(r)?.massSolar ?? r.compactMassSolar,
    companionMass: r.companionMassSolar,
    periodDays: r.periodDays,
    eccentricity: r.eccentricity,
    sourceId,
    modelledPeriod: Boolean(r.evidence.Period_flag && r.evidence.Period_flag !== "0"),
    modelledEccentricity: Boolean(
      r.evidence.Eccentricity_flag && r.evidence.Eccentricity_flag !== "0",
    ),
  });
  if (r.astrometricOrbit) {
    const fit = r.astrometricOrbit;
    for (const orbit of orbits) {
      const g = orbit.geometry;
      if (g.kind !== "keplerian") continue;
      g.referenceFrame = "observer-sky";
      g.skyAnchor = { raDegrees: r.raDegrees!, decDegrees: r.decDegrees! };
      g.inclinationDegrees = measured(fit.inclination);
      g.longitudeAscendingNodeDegrees = measured(fit.node);
      g.argumentPeriapsisDegrees = measured(
        (fit.argument + (orbit.orbiterId === "compact" ? 180 : 0)) % 360,
      );
      g.meanAnomalyAtEpochDegrees = measured(0);
      g.epochJulianDate = measured(fit.periastronJD);
    }
  }
  if (r.tertiary) {
    orbits.push({
      id: "inner-placement",
      orbiterId: root,
      centreId: "system-root",
      binding: "bound",
      basis: "real",
      sourceId,
      geometry: { kind: "unknown" },
    });
    orbits.push({
      id: "tertiary-placement",
      orbiterId: "tertiary",
      centreId: "system-root",
      binding: "bound",
      basis: "real",
      sourceId,
      geometry: {
        kind: "projected-separation",
        separationAu: measured(r.tertiary.projectedSeparationAu),
      },
    });
  }
  return {
    schemaVersion: 1,
    id: descriptor.id,
    name: descriptor.name,
    rootNodeId: r.tertiary ? "system-root" : root,
    spatialAnchor: {
      address: { systemId: descriptor.id, nodeId: root },
      basis: "real",
      sourceId: r.sourceId,
    },
    completeness: "partial",
    nodes: [
      ...(r.tertiary
        ? [
            {
              id: "system-root",
              kind: "barycentre" as const,
              name: `${descriptor.name} system reference`,
              role: "system" as const,
            },
          ]
        : []),
      {
        id: root,
        kind: "barycentre",
        name: `${descriptor.name} inner pair barycentre`,
        role: r.tertiary ? "subsystem" : "system",
      },
      {
        id: "compact",
        kind: "body",
        bodyKind: r.compactKind,
        objectId: compactId,
        name: holeFor(r)?.name ?? `${r.name} compact object`,
      },
      {
        id: "donor",
        kind: "body",
        bodyKind: r.companionKind,
        objectId: `${r.id}:donor`,
        name: r.astrometricOrbit
          ? r.name + " " + (r.spectralType ?? "companion")
          : r.id === HZ_HER_RECORD_ID
            ? "HZ Herculis"
            : `${descriptor.name} donor`,
      },
      ...(r.tertiary
        ? [
            {
              id: "tertiary",
              kind: "body" as const,
              bodyKind: "star" as const,
              objectId: `${r.id}:tertiary`,
              name: r.tertiary.name,
            },
          ]
        : []),
    ],
    orbits,
  };
}
export function getCompactBinaryStructure(id: string): CataloguedStellarStructure | undefined {
  const e = bySystem.get(id) ?? byObject.get(id);
  if (!e) return undefined;
  const topology = topologyFor(e.record, e.descriptor);
  if (!bySystem.has(id)) {
    const node = topology.nodes.find((n) => n.kind === "body" && n.objectId === id);
    if (!node || node.kind !== "body") return undefined;
    return {
      descriptor: {
        ...e.descriptor,
        id,
        name: node.name,
        sourceObjectIds: [],
        capabilities: {
          spatialNavigation: false,
          topology: "partial",
          reasons: ["insufficient-spatial-geometry"],
        },
      },
      components: [{ id, name: node.name, label: node.bodyKind, kind: "body" }],
      relations: [],
    };
  }
  return {
    descriptor: e.descriptor,
    topology,
    components: topology.nodes
      .filter((n) => n.kind === "body")
      .map((n) => ({
        id: n.kind === "body" ? n.objectId! : n.id,
        name: n.name,
        label: n.kind === "body" ? n.bodyKind : n.kind,
        kind: "body",
      })),
    relations: topology.orbits.map((o) => ({
      parent: o.centreId,
      primary: o.centreId,
      secondary: o.orbiterId,
    })),
    facts: [
      { label: "Catalogue source row", value: e.record.sourceRow },
      {
        label: "Classification reliability",
        value: `${e.record.confidence}; ${e.record.evidence.Compact_flag ?? "no numeric flag"}`,
      },
      {
        label: "Gaia counterpart association flag",
        value: e.record.gaiaAssociationFlag ?? "not supplied",
      },
    ],
  };
}
export function materializeCompactBinarySystem(
  id: string,
): MaterializedCataloguedStellarSystem | undefined {
  const e = bySystem.get(id);
  if (!e || !e.descriptor.capabilities?.spatialNavigation) return undefined;
  const { record: r, descriptor } = e;
  const { hole, neutron, compactId } = identity(r);
  const a = anchor(r);
  const source = compactSource(r.sourceId);
  const topology = topologyFor(r, descriptor);
  const stars: StellarObject[] = [];
  const makeStar = (
    nodeId: string,
    properties: {
      spectralType?: string | null;
      massSolar?: number | null;
      radiusSolar?: number;
      temperatureKelvin?: number;
    },
  ): StellarObject => {
    const node = topology.nodes.find((n) => n.id === nodeId)!;
    const propertySource = compactSource(r.literatureEvidence?.sourceId ?? r.sourceId);
    const appearance = getCataloguedStellarAppearance(
      {
        nodeId,
        spectralType: properties.spectralType ?? undefined,
        massSolar: properties.massSolar ?? undefined,
      },
      "star",
    );
    return {
      id: node.kind === "body" ? node.objectId! : nodeId,
      name: node.name,
      aliases: [],
      sourceId: `${r.sourceId}:${r.sourceRow}:${nodeId}`,
      designation: node.name,
      raDegrees: a.raDegrees!,
      decDegrees: a.decDegrees!,
      distanceParsecs: a.distanceParsecs!,
      astrometryKind: "system-anchor",
      catalogLabel: nodeId === "tertiary" ? propertySource.label : source.label,
      catalogUrl: nodeId === "tertiary" ? propertySource.url : source.url,
      astrometryBasis: `Shared binary anchor; internal displacement comes from catalogue system geometry. ${r.distanceBasis}`,
      temperatureKelvin: properties.temperatureKelvin ?? appearance.temperatureKelvin,
      bpRp: appearance.bpRp,
      radiusSolar: properties.radiusSolar,
      radiusBasis: properties.radiusSolar
        ? `Published reference radius; ${propertySource.label}, ${r.literatureEvidence?.sourceRow ?? r.sourceRow}.`
        : "Object-specific radius unavailable; existing illustrative stellar size proxy.",
      photometryBasis: `No optical magnitude invented. ${properties.temperatureKelvin ? "Published temperature" : "Spectral-type/mass display colour model"}; no measured surface image.`,
      displayRepresentation: descriptor.representation,
      summary: `${node.name}; catalogue component of ${descriptor.name}. ${descriptor.representation}`,
    };
  };
  const transfer = getCompactBinaryTransfer(r.id, topology);
  const hasBinaryGeometry = topology.orbits[0].geometry.kind === "keplerian";
  const study = irradiationStudyFor(descriptor.id);
  if (
    hasBinaryGeometry &&
    (r.companionKind === "star" ||
      (r.companionKind === "white-dwarf" && (study || r.astrometricOrbit)))
  ) {
    const donor = makeStar("donor", {
      spectralType: r.spectralType,
      massSolar: r.companionMassSolar,
      radiusSolar: r.radiusSolar,
      temperatureKelvin: r.temperatureKelvin,
    });
    if (r.astrometricOrbit && r.companionKind === "white-dwarf") donor.bodyKind = "white-dwarf";
    if (r.astrometricOrbit && r.evidence.bpRp) {
      donor.bpRp = Number(r.evidence.bpRp);
      donor.temperatureKelvin = undefined;
      donor.photometryBasis =
        "Gaia DR4 unresolved BP−RP colour, attributed to the visible companion.";
    }
    if (r.id === HZ_HER_RECORD_ID) donor.aliases = ["HZ Her", "V* HZ Her"];
    if (study) {
      donor.summary = study.summary;
      donor.irradiation = companionIrradiation(study, r.spinPeriodSeconds);
      if (study.rocheFill && r.compactMassSolar && r.companionMassSolar && r.periodDays) {
        donor.radiusSolar = companionRocheRadiusSolar(
          r.compactMassSolar,
          r.companionMassSolar,
          r.periodDays,
          study.rocheFill,
        );
        donor.radiusBasis =
          "Volume-equivalent Roche radius modelled from the catalogue masses and orbital period.";
      }
      if (r.companionKind === "white-dwarf") {
        donor.bpRp = undefined;
        donor.temperatureKelvin = undefined;
        donor.photometryBasis =
          "Neutral illustrative surface. The unresolved system photometry includes the accretion disk.";
      }
    }
    if (transfer?.mechanism === "roche-overflow") {
      const q = transfer.donorToAccretorMassRatio;
      const separationSolar = (transfer.separationAu * AU_KM) / 695700;
      donor.radiusSolar = rocheVolumeRadius(q) * separationSolar;
      donor.radiusBasis =
        "Modelled volume-equivalent Roche-lobe radius from the adopted masses and binary separation.";
      donor.rocheFigure = { massRatio: q, tipRadiusSolar: innerLagrangePoint(q) * separationSolar };
    }
    stars.push(donor);
  }
  if (r.tertiary) stars.push(makeStar("tertiary", { massSolar: r.tertiary.massSolar }));
  if (r.compactKind === "neutron-star") {
    const record: NeutronStarRecord = neutron ?? {
      name: r.name,
      bName: null,
      raDegrees: a.raDegrees!,
      decDegrees: a.decDegrees!,
      positionBasis: "Published X-ray binary system anchor",
      positionEpochMjd: null,
      periodSeconds: r.spinPeriodSeconds ?? null,
      periodDerivative: null,
      timingEpochMjd: null,
      distance: {
        parsecs: a.distanceParsecs!,
        method: "xrb-catalogue",
        lowerBoundParsecs: null,
        upperBoundParsecs: null,
        parallaxMas: null,
        parallaxErrorMas: null,
      },
      typeCodes: "",
      binaryModel: null,
      association: null,
      characteristicAgeYears: null,
      dipoleFieldGauss: null,
      fields: {},
      catalogue: {
        label: source.label,
        url: source.url,
        distanceBasis: r.distanceBasis,
        classLabel: "Accreting neutron star",
        radioBeams: false,
      },
    };
    const star = neutron ? createNeutronStarObject(neutron) : undefined;
    stars.push({
      ...makeStar("compact", {}),
      ...star,
      id: compactId,
      neutronStar:
        r.compactMassSolar != null ? { ...record, compactMassSolar: r.compactMassSolar } : record,
      bpRp: undefined,
      photometry: undefined,
      photometryBasis: "No optical photometry inferred from accretion-powered X-ray timing.",
      radiusBasis:
        "Unknown object-specific radius; approved 12 km representative compact-remnant display model.",
      radiusSolar: undefined,
      temperatureKelvin: undefined,
      summary: `${r.name} accreting neutron star; ${source.label}. Radio beam geometry is not inferred from X-ray pulsations.`,
    });
  }
  const renderedIds = new Set([...stars.map((s) => s.id), ...(hole ? [hole.id] : [])]);
  const catalogueOnlyMembers = topology.nodes.flatMap((n) =>
    n.kind === "body" && n.objectId && !renderedIds.has(n.objectId)
      ? [
          {
            descriptor: {
              ...descriptor,
              id: n.objectId,
              name: n.name,
              sourceObjectIds: [],
              capabilities: {
                spatialNavigation: false,
                topology: "partial" as const,
                reasons: ["insufficient-spatial-geometry"],
              },
            },
            components: [
              { id: n.objectId, name: n.name, label: n.bodyKind, kind: "body" as const },
            ],
            relations: [],
          },
        ]
      : [],
  );
  return {
    descriptor,
    topology,
    stars,
    planets: [],
    landmarks: hole ? [hole] : [],
    anchorPosition: {
      raDegrees: a.raDegrees!,
      decDegrees: a.decDegrees!,
      distanceParsecs: a.distanceParsecs!,
    },
    catalogueOnlyMembers,
    preservePhysicalLayout: true,
    massTransfers:
      transfer && renderedIds.has(transfer.donorId) && renderedIds.has(transfer.accretorId)
        ? [transfer]
        : undefined,
    sourceBindings:
      r.gaiaId && (!r.gaiaAssociationFlag || r.gaiaAssociationFlag === "0")
        ? [
            {
              objectId: `gaia-catalog-${r.gaiaId}`,
              nodeId: "inner-barycentre",
              kind: "unresolved-subsystem",
            },
          ]
        : [],
  };
}
