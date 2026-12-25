import snapshotJson from "./data/localGroupCatalog.snapshot.json";

export type LocalGroupSubgroup = "milky-way" | "andromeda" | "rest";
export type LocalGroupAssociation =
  "milky-way" | "andromeda" | "local-group" | "nearby-neighbour" | "unspecified";

export interface LocalGroupCatalogueRecord {
  id: string;
  name: string;
  aliases: readonly string[];
  identifiers: {
    simbadName: string | null;
    pgc: number | null;
    nedPreferredName: string | null;
  };
  membership: {
    subgroup: LocalGroupSubgroup;
    association: LocalGroupAssociation;
    rawSubgroup: string | null;
    rawAssociationFlag: string | null;
  };
  classification: {
    morphology: string | null;
    hasSurroundingStream: boolean;
  };
  astrometry: {
    frame: "ICRS";
    epoch: "J2000";
    raDegrees: number;
    decDegrees: number;
    centreDefinition: string;
  };
  radialCoordinate: {
    kind: "direct-distance" | "missing";
    distanceParsecs: number | null;
    uncertaintyPlusParsecs: number | null;
    uncertaintyMinusParsecs: number | null;
    distanceModulus: number | null;
    distanceModulusErrorPlus: number | null;
    distanceModulusErrorMinus: number | null;
    qualityFlag: string | null;
    method: "published-catalogue-distance" | null;
    referenceCode: string | null;
  };
  kinematics: {
    heliocentricRadialVelocityKmS: number | null;
    heliocentricRadialVelocityErrorKmS: number | null;
    heliocentricRadialVelocityFlag: string | null;
    localGroupDistanceKpc: number | null;
    localGroupVelocityKmS: number | null;
  };
  morphology: {
    halfLightRadiusArcmin: number | null;
    halfLightRadiusParsecs: number | null;
    positionAngleDegrees: number | null;
    positionAngleErrorDegrees: number | null;
    ellipticity: number | null;
    ellipticityError: number | null;
  };
  photometry: {
    apparentVMagnitude: number | null;
    absoluteVMagnitude: number | null;
    centralSurfaceBrightnessVMagArcsec2: number | null;
    meanSurfaceBrightnessWithinHalfLightVMagArcsec2: number | null;
  };
  gas: {
    hiMassSolar: number | null;
    hiMassFlag: string | null;
    hiVelocityDispersionKmS: number | null;
    hiVelocityDispersionErrorKmS: number | null;
    hiRotationVelocityKmS: number | null;
    hiRotationVelocityErrorKmS: number | null;
  };
  stellarPopulation: {
    stellarMassSolar: number | null;
    meanMetallicityFeH: number | null;
    meanMetallicityError: number | null;
    metallicityMethod: string | null;
  };
  provenance: {
    catalogue: "J/AJ/144/4/catalog";
    sourceRecordNumber: number | null;
    referenceCodes: Record<string, string | null>;
    notes: Record<string, string | null>;
  };
}

interface LocalGroupCatalogueSnapshot {
  schemaVersion: 1;
  snapshotId: string;
  generatedAt: string | null;
  sources: {
    mcconnachie: {
      catalogue: string;
      title: string;
      sourceUrl: string;
      catalogueDoi: string;
      publicationBibcode: string;
      retrievedAt: string | null;
      sha256: string;
      coordinateFrame: "ICRS";
      coordinateEpoch: "J2000";
    };
  };
  radialCoordinatePolicy: {
    directDistance: string;
    missing: string;
    redshiftConversion: string;
  };
  summary: {
    records: number;
    radialCoordinate: Record<"direct-distance" | "missing", number>;
    subgroup: Record<LocalGroupSubgroup, number>;
    association: Record<LocalGroupAssociation, number>;
    withDistanceUncertainty: number;
    withPositionAngle: number;
    withEllipticity: number;
    withHiMass: number;
  };
  records: LocalGroupCatalogueRecord[];
}

export const LOCAL_GROUP_CATALOGUE_SNAPSHOT = snapshotJson as LocalGroupCatalogueSnapshot;
export const LOCAL_GROUP_CATALOGUE_RECORDS: readonly LocalGroupCatalogueRecord[] =
  LOCAL_GROUP_CATALOGUE_SNAPSHOT.records;
export const LOCAL_GROUP_CATALOGUE_RECORDS_BY_ID = new Map(
  LOCAL_GROUP_CATALOGUE_RECORDS.map((record) => [record.id, record]),
);
