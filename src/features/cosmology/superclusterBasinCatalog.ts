import snapshotJson from "./data/laniakeaCf4.snapshot.json";

export interface SuperclusterSource {
  title: string;
  url: string;
  role: string;
}

export interface SuperclusterBasinEntity {
  id: "laniakea";
  name: "Laniakea";
  aliases: readonly string[];
  entityType: "supercluster-basin";
  color: string;
  status: "Inferred";
  representation: "velocity-field-watershed";
  summary: string;
  distanceNote: string;
  volumeMpcH3: number;
  sources: readonly SuperclusterSource[];
}

export interface SuperclusterAttractorEntity {
  id: "great-attractor";
  name: "Great Attractor";
  aliases: readonly string[];
  entityType: "flow-attractor";
  color: string;
  status: "Inferred";
  representation: "reconstructed-flow-attractor";
  summary: string;
  distanceNote: string;
  supergalacticMpcH: readonly [number, number, number];
  sources: readonly SuperclusterSource[];
}

export interface LaniakeaSnapshot {
  schemaVersion: 1;
  snapshotId: string;
  generatedAt: string;
  basin: {
    id: "laniakea";
    label: 1;
    name: "Laniakea";
    representation: "inferred-watershed";
    volumeMpcH3: number;
  };
  frame: {
    name: "supergalactic";
    spatialAxisOrder: ["SGZ", "SGY", "SGX"];
    vectorComponentOrder: ["SGZ", "SGY", "SGX"];
    cubeSideMpcH: number;
    watershedResolution: [number, number, number];
    fieldResolution: [number, number, number];
    hubbleParameterH: number;
  };
  attractor: {
    id: "great-attractor";
    name: "Great Attractor";
    supergalacticMpcH: [number, number, number];
    status: "inferred";
  };
  display: {
    pointCount: number;
    sourceVoxelCount: number;
    displayExtentMpcH: number;
    milkyWay: [number, number, number];
    densityLow: number;
    densityHigh: number;
    boundaryResolution: number;
    boundaryScale: number;
    boundaryOffset: number;
    flowPointCount: number;
    flowPositionBytes: number;
    flowOffsets: number[];
    flowSpeedLowKmS: number;
    flowSpeedHighKmS: number;
    densityPositionBytes: number;
  };
  assets: Record<"boundary" | "density" | "velocity", { url: string; sha256: string }>;
  rights: {
    status: "source-site-citation-request";
    note: string;
    sourceTermsUrl: string;
  };
  sources: SuperclusterSource[];
}

export const LANIAKEA_CF4_SNAPSHOT = snapshotJson as LaniakeaSnapshot;

/** 60k temporary CPU vertices: enough for the 44,856-vertex CF4 shell. */
export const LANIAKEA_BOUNDARY_POLYGON_CAPACITY = 20_000;

export const LANIAKEA: SuperclusterBasinEntity = Object.freeze({
  id: "laniakea",
  name: "Laniakea",
  aliases: ["Laniakea Supercluster", "Laniakea basin"],
  entityType: "supercluster-basin",
  color: "#80d9bf",
  status: "Inferred",
  representation: "velocity-field-watershed",
  summary:
    "Laniakea is shown as basin label 1 in the ungrouped Cosmicflows-4 peculiar-velocity reconstruction, not as a solid or gravitationally bound object.",
  distanceNote:
    "Heliocentric supergalactic frame; coordinates are h^-1 Mpc and use the snapshot h value. The navigation pivot is the density-weighted centre of the displayed CF4 basin: a viewing anchor, not a physical centre.",
  volumeMpcH3: LANIAKEA_CF4_SNAPSHOT.basin.volumeMpcH3,
  sources: LANIAKEA_CF4_SNAPSHOT.sources,
});

export const GREAT_ATTRACTOR: SuperclusterAttractorEntity = Object.freeze({
  id: "great-attractor",
  name: "Great Attractor",
  aliases: ["Laniakea attractor"],
  entityType: "flow-attractor",
  color: "#ff9a52",
  status: "Inferred",
  representation: "reconstructed-flow-attractor",
  summary:
    "The Great Attractor marker is the central attractor reported for the CF4 Laniakea watershed; it is a reconstructed flow feature, not a single celestial body.",
  distanceNote: "Published CF4 attractor coordinate: SGX −62, SGY −8, SGZ 39 h^-1 Mpc.",
  supergalacticMpcH: LANIAKEA_CF4_SNAPSHOT.attractor.supergalacticMpcH,
  sources: LANIAKEA_CF4_SNAPSHOT.sources,
});

export const SUPERCLUSTER_BASIN_ENTITIES = [LANIAKEA, GREAT_ATTRACTOR] as const;
export const SUPERCLUSTER_BASIN_ENTITIES_BY_ID: ReadonlyMap<
  string,
  SuperclusterBasinNavigatorEntity
> = new Map(SUPERCLUSTER_BASIN_ENTITIES.map((entity) => [entity.id, entity]));

export type SuperclusterBasinNavigatorEntity = (typeof SUPERCLUSTER_BASIN_ENTITIES)[number];
