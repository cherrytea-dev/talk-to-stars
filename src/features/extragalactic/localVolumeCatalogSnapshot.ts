import snapshotJson from "./data/localVolumeCatalog.snapshot.json";

export type LocalVolumeEnvironmentKind = "dominant-neighbour-association" | "field" | "unknown";

export interface LocalVolumeCatalogueRecord {
  id: string;
  name: string;
  aliases: readonly string[];
  astrometry: {
    frame: "ICRS";
    epoch: "J2000";
    raDegrees: number;
    decDegrees: number;
    centreDefinition: string;
  };
  radialCoordinate: {
    kind: "direct-distance";
    distanceParsecs: number;
    distanceMpc: number;
    method: string | null;
    distanceModulus: number | null;
    distanceModulusError: number | null;
    uncertaintyPlusParsecs: number | null;
    uncertaintyMinusParsecs: number | null;
    referenceCode: string | null;
  };
  environment: {
    kind: LocalVolumeEnvironmentKind;
    mainDisturber: string | null;
    tidalIndexTheta1: number | null;
    tidalIndexTheta5: number | null;
    densityIndexThetaJ: number | null;
    basis: string;
  };
  classification: {
    tType: number | null;
    dwarfMorphology: string | null;
    dwarfSurfaceBrightnessClass: string | null;
  };
  morphology: {
    angularMajorArcminutes: number | null;
    axisRatio: number | null;
    linearMajorKpc: number | null;
    inclinationDegrees: number | null;
    positionAngleDegrees: null;
    extentDefinition: string;
  };
  photometry: {
    apparentBMagnitude: number | null;
    absoluteBMagnitude: number | null;
    meanBSurfaceBrightnessMagArcsec2: number | null;
  };
  gas: {
    hiLineMagnitude: number | null;
    hiLineWidthKmS: number | null;
    logHiMassSolar: number | null;
  };
  kinematics: {
    heliocentricRadialVelocityKmS: number | null;
    localGroupRadialVelocityKmS: number | null;
    rotationAmplitudeKmS: number | null;
  };
  provenance: {
    catalogue: "J/AJ/145/101/catalog";
    sourceRecordNumber: number | null;
    distanceCatalogue: "J/AJ/145/101/table6" | null;
  };
}

interface LocalVolumeCatalogueSnapshot {
  schemaVersion: 1;
  snapshotId: string;
  generatedAt: string | null;
  boundary: {
    frame: "heliocentric ICRS";
    maximumDistanceMpc: 8;
    rule: string;
  };
  sources: Record<
    "catalogue" | "distances",
    {
      catalogue: string;
      title: string;
      sourceUrl: string;
      retrievedAt: string | null;
      sha256: string;
      catalogueDoi?: string;
      publicationBibcode?: string;
    }
  >;
  environmentPolicy: Record<"groupMember" | "field" | "unknown", string>;
  summary: {
    records: number;
    minimumDistanceMpc: number;
    maximumDistanceMpc: number;
    withDistanceUncertainty: number;
    environment: Record<LocalVolumeEnvironmentKind, number>;
    distanceMethod: Record<string, number>;
    withLinearDiameter: number;
    withAbsoluteBMagnitude: number;
  };
  records: LocalVolumeCatalogueRecord[];
}

export const LOCAL_VOLUME_CATALOGUE_SNAPSHOT = snapshotJson as LocalVolumeCatalogueSnapshot;
export const LOCAL_VOLUME_CATALOGUE_RECORDS: readonly LocalVolumeCatalogueRecord[] =
  LOCAL_VOLUME_CATALOGUE_SNAPSHOT.records;
export const LOCAL_VOLUME_CATALOGUE_RECORDS_BY_ID = new Map(
  LOCAL_VOLUME_CATALOGUE_RECORDS.map((record) => [record.id, record]),
);
