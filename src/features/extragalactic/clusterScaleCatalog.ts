import {
  getClusterDistanceBasis,
  CLUSTER_DISTANCE_SOURCES_BY_ID,
  type ClusterDistanceMeasurement,
} from "./clusterDistances";
import type { GalaxyMorphology, GalaxyObject } from "../cosmos/localGroupCatalog";
import snapshotJson from "./data/clusterScaleCatalog.snapshot.json";

export type ClusterScaleId = "virgo-cluster" | "fornax-cluster";

export interface ClusterScaleCatalogueRecord {
  id: string;
  name: string;
  aliases: readonly string[];
  clusterId: ClusterScaleId;
  clusterName: string;
  astrometry: {
    frame: "ICRS";
    epoch: "J2000";
    raDegrees: number;
    decDegrees: number;
  };
  radialCoordinate: {
    kind: "cluster-mean-plane";
    distanceMpc: number;
    exactIndividualDepth: false;
    note: string;
  };
  membership: string;
  morphology: string | null;
  photometry: { apparentBMagnitude: number };
  kinematics: { heliocentricVelocityKmS: number | null };
  provenance: { catalogue: "J/AJ/90/1681/vcc" | "VII/180/p2tbl2" };
}

interface ClusterScaleSnapshot {
  schemaVersion: 1;
  snapshotId: string;
  generatedAt: string;
  scope: { frame: "heliocentric ICRS"; name: string; rule: string };
  clusters: Record<
    "virgo" | "fornax",
    {
      id: ClusterScaleId;
      name: string;
      meanDistanceMpc: number;
      catalogue: string;
      title: string;
      sourceUrl: string;
      catalogueDoi: string;
      publicationBibcode: string;
      magnitudeLimit: number;
      retrievedAt: string;
      sha256: string;
    }
  >;
  summary: { records: number; byCluster: Record<ClusterScaleId, number> };
  records: ClusterScaleCatalogueRecord[];
}

export interface ClusterScaleGalaxyObject extends GalaxyObject {
  atlasScope: "cluster-scale";
  clusterId: ClusterScaleId;
  membership: string;
  apparentBMagnitude: number;
  heliocentricVelocityKmS: number | null;
  radialCoordinateKind: "cluster-mean-plane" | "individual-distance";
  distanceMeasurement: ClusterDistanceMeasurement | null;
  distanceCandidates: readonly ClusterDistanceMeasurement[];
}

export interface ClusterScaleStructure {
  id: ClusterScaleId;
  name: string;
  aliases: readonly string[];
  structureType: "galaxy-cluster";
  color: string;
  memberCount: number;
  meanDistanceParsecs: number;
  centreRaDegrees: number;
  centreDecDegrees: number;
  memberFootprintRadiusParsecs: number;
  angularRadiusDegrees: number;
  summary: string;
  distanceNote: string;
  status: "Derived";
  representation: "catalogue-member-group";
  sources: readonly { label: string; url: string }[];
}

export const CLUSTER_SCALE_SNAPSHOT = snapshotJson as ClusterScaleSnapshot;
export const CLUSTER_SCALE_RECORDS: readonly ClusterScaleCatalogueRecord[] =
  CLUSTER_SCALE_SNAPSHOT.records;

const CLUSTER_COLORS: Record<ClusterScaleId, string> = {
  "virgo-cluster": "#f2bfd0",
  "fornax-cluster": "#c3dcf5",
};

export const CLUSTER_SCALE_GALAXIES: readonly ClusterScaleGalaxyObject[] =
  CLUSTER_SCALE_RECORDS.map((record) => {
    const distance = getClusterDistanceBasis(record.id, record.radialCoordinate.distanceMpc);
    const distanceSources = [...new Set(distance.candidates.map((row) => row.sourceId))].map((id) =>
      CLUSTER_DISTANCE_SOURCES_BY_ID.get(id)!,
    );
    return {
      id: record.id,
      name: record.name,
      aliases: record.aliases,
      morphology: rendererMorphology(record.morphology),
      raDegrees: record.astrometry.raDegrees,
      decDegrees: record.astrometry.decDegrees,
      distanceParsecs: distance.distanceMpc * 1_000_000,
      majorDiameterParsecs: markerDiameterParsecs(record.photometry.apparentBMagnitude),
      minorDiameterParsecs: markerDiameterParsecs(record.photometry.apparentBMagnitude),
      positionAngleDegrees: 0,
      color: CLUSTER_COLORS[record.clusterId],
      summary: distance.measurement
        ? `${record.name} is a bright ${record.clusterName} catalogue member placed at its published individual SBF distance, with measurement uncertainty. Visual uses a statistical 3D light reconstruction guided by catalogue morphology; size, shape and orientation are illustrative. Scientific retains a symbolic marker.`
        : `${record.name} is a bright ${record.clusterName} catalogue member placed at the cluster mean because no accepted individual SBF estimate is available. Its line-of-sight depth remains unresolved. Visual uses a statistical 3D model with illustrative size and orientation; Scientific retains a symbolic marker.`,
      distanceNote: distance.note,
      ...(distance.measurement
        ? {
            distanceUncertaintyParsecs: {
              plus: distance.measurement.uncertaintyMpc * 1_000_000,
              minus: distance.measurement.uncertaintyMpc * 1_000_000,
            },
          }
        : {}),
      status: "Observed",
      sources: [
        sourceFor(record.clusterId),
        ...distanceSources.map((source) => ({ label: source.title, url: source.url })),
      ],
      catalogueMorphology: record.morphology ?? "unclassified",
      scientificRepresentation: "catalogue-marker",
      extentDefinition: "symbolic cluster-member marker; no physical diameter asserted",
      groupMembership: record.clusterName,
      atlasScope: "cluster-scale",
      clusterId: record.clusterId,
      membership: record.membership,
      apparentBMagnitude: record.photometry.apparentBMagnitude,
      heliocentricVelocityKmS: record.kinematics.heliocentricVelocityKmS,
      radialCoordinateKind: distance.kind,
      distanceMeasurement: distance.measurement,
      distanceCandidates: distance.candidates,
    };
  });

export const CLUSTER_SCALE_GALAXIES_BY_ID = new Map(
  CLUSTER_SCALE_GALAXIES.map((galaxy) => [galaxy.id, galaxy]),
);

export const CLUSTER_SCALE_STRUCTURES: readonly ClusterScaleStructure[] = [
  createClusterStructure("virgo-cluster"),
  createClusterStructure("fornax-cluster"),
];

export const CLUSTER_SCALE_STRUCTURES_BY_ID: ReadonlyMap<string, ClusterScaleStructure> = new Map(
  CLUSTER_SCALE_STRUCTURES.map((structure) => [structure.id, structure]),
);

export function isClusterScaleGalaxy(object: GalaxyObject): object is ClusterScaleGalaxyObject {
  return "atlasScope" in object && object.atlasScope === "cluster-scale";
}

function sourceFor(clusterId: ClusterScaleId) {
  const source = clusterMetadata(clusterId);
  return { label: source.title, url: source.sourceUrl };
}

function createClusterStructure(clusterId: ClusterScaleId): ClusterScaleStructure {
  const metadata = clusterMetadata(clusterId);
  const records = CLUSTER_SCALE_RECORDS.filter((record) => record.clusterId === clusterId);
  const footprint = catalogueFootprint(records, metadata.meanDistanceMpc * 1_000_000);
  return {
    id: clusterId,
    name: metadata.name,
    aliases:
      clusterId === "virgo-cluster"
        ? ["Virgo", "Virgo galaxy cluster"]
        : ["Fornax", "Fornax galaxy cluster"],
    structureType: "galaxy-cluster",
    color: CLUSTER_COLORS[clusterId],
    memberCount: records.length,
    meanDistanceParsecs: metadata.meanDistanceMpc * 1_000_000,
    centreRaDegrees: footprint.raDegrees,
    centreDecDegrees: footprint.decDegrees,
    memberFootprintRadiusParsecs: footprint.radiusParsecs,
    angularRadiusDegrees: footprint.angularRadiusDegrees,
    summary: `${metadata.name} groups ${records.length} bright catalogue members. Individual galaxies carry the rendered light; the cluster has no glowing area or physical boundary.`,
    distanceNote: `${metadata.meanDistanceMpc.toFixed(1)} Mpc cluster reference centre; ${CLUSTER_SCALE_GALAXIES.filter((galaxy) => galaxy.clusterId === clusterId && galaxy.distanceMeasurement).length}/${records.length} bright members use individual SBF distances with uncertainties; remaining members use the cluster mean`,
    status: "Derived",
    representation: "catalogue-member-group",
    sources: [
      sourceFor(clusterId),
      ...[
        ...new Set(
          CLUSTER_SCALE_GALAXIES.filter(
            (galaxy) => galaxy.clusterId === clusterId && galaxy.distanceMeasurement,
          ).map((galaxy) => galaxy.distanceMeasurement!.sourceId),
        ),
      ].map((id) => {
        const source = CLUSTER_DISTANCE_SOURCES_BY_ID.get(id)!;
        return { label: source.title, url: source.url };
      }),
    ],
  };
}

function clusterMetadata(clusterId: ClusterScaleId) {
  return clusterId === "virgo-cluster"
    ? CLUSTER_SCALE_SNAPSHOT.clusters.virgo
    : CLUSTER_SCALE_SNAPSHOT.clusters.fornax;
}

function catalogueFootprint(
  records: readonly ClusterScaleCatalogueRecord[],
  distanceParsecs: number,
) {
  const directions = records.map((record) => {
    const ra = degreesToRadians(record.astrometry.raDegrees);
    const dec = degreesToRadians(record.astrometry.decDegrees);
    const cosDec = Math.cos(dec);
    return [cosDec * Math.cos(ra), cosDec * Math.sin(ra), Math.sin(dec)] as const;
  });
  const sum = directions.reduce(
    (total, direction) => [
      total[0] + direction[0],
      total[1] + direction[1],
      total[2] + direction[2],
    ],
    [0, 0, 0] as [number, number, number],
  );
  const length = Math.hypot(...sum) || 1;
  const centre = sum.map((component) => component / length) as [number, number, number];
  const raDegrees = (radiansToDegrees(Math.atan2(centre[1], centre[0])) + 360) % 360;
  const decDegrees = radiansToDegrees(Math.asin(centre[2]));
  const angularRadiusRadians = directions.reduce(
    (maximum, direction) =>
      Math.max(
        maximum,
        Math.acos(
          Math.min(
            1,
            Math.max(
              -1,
              direction[0] * centre[0] + direction[1] * centre[1] + direction[2] * centre[2],
            ),
          ),
        ),
      ),
    0,
  );
  return {
    raDegrees,
    decDegrees,
    angularRadiusDegrees: radiansToDegrees(angularRadiusRadians),
    radiusParsecs: 2 * distanceParsecs * Math.sin(angularRadiusRadians / 2),
  };
}

function degreesToRadians(value: number) {
  return (value * Math.PI) / 180;
}

function radiansToDegrees(value: number) {
  return (value * 180) / Math.PI;
}

function markerDiameterParsecs(apparentBMagnitude: number) {
  return 18_000 + Math.max(0, 13 - apparentBMagnitude) * 6_000;
}

function rendererMorphology(value: string | null): GalaxyMorphology {
  const morphology = value?.toLowerCase() ?? "";
  if (morphology.includes("i") && !morphology.includes("e")) return "irregular";
  if (morphology.includes("sb")) return "barred-spiral";
  return morphology.includes("s") ? "spiral" : "irregular";
}
