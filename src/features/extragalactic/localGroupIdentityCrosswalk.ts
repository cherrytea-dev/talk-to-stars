import crosswalkJson from "./data/localGroupIdentityCrosswalk.snapshot.json";

export type LocalGroupIdentityReviewState = "accepted" | "accepted-extended-object-centre-offset";

export interface LocalGroupIdentityCrosswalkEntry {
  atlasId: string;
  localGroupRecordId: string;
  identifiers: {
    pgc: number;
    nedPreferredName: string;
    simbadName: string;
  };
  aliases: readonly string[];
  match: {
    method: "curated-pgc-with-position-validation";
    reviewState: LocalGroupIdentityReviewState;
    mcconnachieToNedArcsec: number;
    cosmicflowsToNedArcsec: number;
    largestCentreOffsetArcsec: number;
    nameOnlyMatchAllowed: false;
  };
}

interface LocalGroupIdentityCrosswalkSnapshot {
  schemaVersion: 1;
  snapshotId: string;
  generatedAt: string;
  sources: {
    normalizedCatalogueSnapshotId: string;
    sourceAudit: string;
    sourceAuditSchemaVersion: number;
    identityAuthorities: readonly string[];
  };
  policy: {
    automaticJoin: string;
    nameOnlyJoin: "forbidden";
    extendedObjectCentreOffset: string;
  };
  summary: {
    accepted: number;
    acceptedWithCentreOffset: number;
    forbiddenNameOnlyMatches: number;
  };
  entries: LocalGroupIdentityCrosswalkEntry[];
}

export const LOCAL_GROUP_IDENTITY_CROSSWALK_SNAPSHOT =
  crosswalkJson as LocalGroupIdentityCrosswalkSnapshot;
export const LOCAL_GROUP_IDENTITY_CROSSWALK: readonly LocalGroupIdentityCrosswalkEntry[] =
  LOCAL_GROUP_IDENTITY_CROSSWALK_SNAPSHOT.entries;
export const LOCAL_GROUP_IDENTITY_BY_ATLAS_ID = new Map(
  LOCAL_GROUP_IDENTITY_CROSSWALK.map((entry) => [entry.atlasId, entry]),
);
export const LOCAL_GROUP_IDENTITY_BY_RECORD_ID = new Map(
  LOCAL_GROUP_IDENTITY_CROSSWALK.map((entry) => [entry.localGroupRecordId, entry]),
);
