import { LOCAL_VOLUME_IDENTITY_REDIRECTS } from "./localVolumeIdentityLinks";
import type { GalaxyMorphology, GalaxyObject } from "../cosmos/localGroupCatalog";
import { LOCAL_GROUP_RUNTIME_CATALOGUE } from "./localGroupRuntimeCatalogue";
import {
  LOCAL_VOLUME_CATALOGUE_RECORDS,
  type LocalVolumeCatalogueRecord,
} from "./localVolumeCatalogSnapshot";
import {
  LOCAL_VOLUME_PILOT_OBJECTS,
  LOCAL_VOLUME_PILOT_SOURCES,
  type LocalVolumePilotObject,
} from "./localVolumePilotCatalog";
import { rankLocalVolumeBySkyCoverage } from "./localVolumeSpatialLod";

export type LocalVolumeGalaxyRepresentation =
  "observed-cutout" | "published-diameter-marker" | "catalogue-marker";

export interface LocalVolumeGalaxyObject extends GalaxyObject {
  atlasScope: "local-volume";
  localVolumeCatalogueRecordId: string;
  absoluteBMagnitude: number | null;
  familyLabel: string;
  distanceMethod: string;
  observationPath: string | null;
  observationFieldOfViewDegrees: number | null;
  representation: LocalVolumeGalaxyRepresentation;
  spatialLodRank: number;
}

type UnrankedLocalVolumeGalaxyObject = Omit<LocalVolumeGalaxyObject, "spatialLodRank">;

const UNGC_SOURCE = {
  label: "Updated Nearby Galaxy Catalog · J/AJ/145/101",
  url: "https://doi.org/10.26093/cds/vizier.51450101",
};

const localGroupIdentityKeys = new Set(
  LOCAL_GROUP_RUNTIME_CATALOGUE.flatMap((entry) => identityKeys(entry.name, entry.aliases)),
);

const observedPilotObjects = LOCAL_VOLUME_PILOT_OBJECTS.filter(
  (
    object,
  ): object is LocalVolumePilotObject &
    Required<Pick<LocalVolumePilotObject, "morphology" | "observation">> =>
    object.representation === "observed-cutout" &&
    object.morphology != null &&
    object.observation != null,
);
const observedPilotByIdentity = new Map(
  observedPilotObjects.flatMap((object) =>
    identityKeys(object.name, object.aliases).map((key) => [key, object] as const),
  ),
);

const pilotRecordIds = new Set<string>();
const observedGalaxies: UnrankedLocalVolumeGalaxyObject[] = [];
for (const record of LOCAL_VOLUME_CATALOGUE_RECORDS) {
  if (
    LOCAL_VOLUME_IDENTITY_REDIRECTS.has(record.id) ||
    matchesIdentity(record, localGroupIdentityKeys)
  )
    continue;
  const pilot = identityKeys(record.name, record.aliases)
    .map((key) => observedPilotByIdentity.get(key))
    .find((candidate) => candidate != null);
  if (!pilot) continue;
  pilotRecordIds.add(record.id);
  observedGalaxies.push(toObservedGalaxy(record, pilot));
}

const catalogueGalaxies = LOCAL_VOLUME_CATALOGUE_RECORDS.filter(
  (record) =>
    !LOCAL_VOLUME_IDENTITY_REDIRECTS.has(record.id) &&
    !pilotRecordIds.has(record.id) &&
    !matchesIdentity(record, localGroupIdentityKeys),
).map(toCatalogueGalaxy);

/**
 * Browser-ready L6 census. Local Group records are rendered by their more
 * specific McConnachie layer, while UNGC supplies the remaining <=8 Mpc field.
 */
const unrankedGalaxies = [...observedGalaxies, ...catalogueGalaxies].sort(
  (left, right) =>
    left.distanceParsecs - right.distanceParsecs || left.name.localeCompare(right.name),
);
const spatialLodRanks = rankLocalVolumeBySkyCoverage(unrankedGalaxies);

export const LOCAL_VOLUME_GALAXIES: readonly LocalVolumeGalaxyObject[] = unrankedGalaxies.map(
  (galaxy) => ({
    ...galaxy,
    spatialLodRank: spatialLodRanks.get(galaxy.id) ?? Number.MAX_SAFE_INTEGER,
  }),
);

export const LOCAL_VOLUME_GALAXIES_BY_ID = new Map(
  LOCAL_VOLUME_GALAXIES.map((object) => [object.id, object]),
);

function toObservedGalaxy(
  record: LocalVolumeCatalogueRecord,
  pilot: LocalVolumePilotObject &
    Required<Pick<LocalVolumePilotObject, "morphology" | "observation">>,
): UnrankedLocalVolumeGalaxyObject {
  const sourcesById = new Map(
    LOCAL_VOLUME_PILOT_SOURCES.map((source) => [source.id, source] as const),
  );
  const majorDiameterParsecs = pilot.morphology.physicalMajorKpc * 1_000;
  return {
    ...toCatalogueBase(record),
    id: pilot.id,
    name: pilot.name,
    aliases: unique([...pilot.aliases, record.name, ...record.aliases]),
    morphology: pilot.kind === "irregular" ? "irregular" : "spiral",
    majorDiameterParsecs,
    minorDiameterParsecs: majorDiameterParsecs * pilot.morphology.axisRatio,
    positionAngleDegrees: pilot.morphology.positionAngleDegrees ?? 0,
    color: pilot.color,
    summary: `${pilot.name} uses a fixed J2000 DSS2 plate in Scientific and Catalogue only, at a distance and centre from UNGC. Visual uses a separately disclosed statistical 3D light-density reconstruction at every distance.`,
    sources: uniqueSources([
      UNGC_SOURCE,
      ...pilot.sourceIds.flatMap((sourceId) => {
        const source = sourcesById.get(sourceId);
        return source ? [{ label: source.title, url: source.url }] : [];
      }),
    ]),
    observationPath: pilot.observation.imagePath,
    observationFieldOfViewDegrees: pilot.observation.fieldOfViewDegrees,
    representation: "observed-cutout",
    extentDefinition: "DSS2 observed plate with UNGC/RC3 physical extent and orientation",
  };
}

function toCatalogueGalaxy(record: LocalVolumeCatalogueRecord): UnrankedLocalVolumeGalaxyObject {
  const physicalDiameterParsecs = (record.morphology.linearMajorKpc ?? 0.001) * 1_000;
  const hasPublishedDiameter = record.morphology.linearMajorKpc != null;
  const representation: LocalVolumeGalaxyRepresentation = hasPublishedDiameter
    ? "published-diameter-marker"
    : "catalogue-marker";
  return {
    ...toCatalogueBase(record),
    morphology: toRendererMorphology(record),
    majorDiameterParsecs: physicalDiameterParsecs,
    minorDiameterParsecs: physicalDiameterParsecs,
    positionAngleDegrees: 0,
    color: environmentColor(record),
    summary: hasPublishedDiameter
      ? `${record.name} is a UNGC catalogue galaxy. Its Scientific marker preserves the published A26 diameter and remains circular because this source does not publish a sky position angle. Visual uses a statistical 3D reconstruction at every distance, with an explicitly assumed sky orientation.`
      : `${record.name} has a measured catalogue direction and distance, but no published A26 extent in UNGC. Scientific uses a symbolic marker. Visual uses an explicitly illustrative 3D size, shape and orientation proxy.`,
    sources: [UNGC_SOURCE],
    observationPath: null,
    observationFieldOfViewDegrees: null,
    representation,
    scientificRepresentation: "catalogue-marker",
    extentDefinition: record.morphology.extentDefinition,
  };
}

function toCatalogueBase(
  record: LocalVolumeCatalogueRecord,
): Omit<
  LocalVolumeGalaxyObject,
  | "id"
  | "name"
  | "aliases"
  | "morphology"
  | "majorDiameterParsecs"
  | "minorDiameterParsecs"
  | "positionAngleDegrees"
  | "color"
  | "summary"
  | "sources"
  | "observationPath"
  | "observationFieldOfViewDegrees"
  | "representation"
  | "spatialLodRank"
> &
  Pick<LocalVolumeGalaxyObject, "id" | "name" | "aliases"> {
  const uncertainty = record.radialCoordinate.uncertaintyPlusParsecs;
  const method = record.radialCoordinate.method ?? "method not published";
  const familyLabel = environmentLabel(record);
  return {
    id: record.id,
    name: record.name,
    aliases: record.aliases,
    raDegrees: record.astrometry.raDegrees,
    decDegrees: record.astrometry.decDegrees,
    distanceParsecs: record.radialCoordinate.distanceParsecs,
    distanceNote: `${formatMpc(record.radialCoordinate.distanceParsecs)} Mpc · ${method}${
      uncertainty == null ? " · uncertainty unavailable" : ` · ±${formatMpc(uncertainty)} Mpc`
    }`,
    status: "Observed",
    atlasScope: "local-volume",
    localVolumeCatalogueRecordId: record.id,
    absoluteBMagnitude: record.photometry.absoluteBMagnitude,
    familyLabel,
    groupMembership: familyLabel,
    distanceMethod: method,
    distanceUncertaintyParsecs: {
      plus: record.radialCoordinate.uncertaintyPlusParsecs,
      minus: record.radialCoordinate.uncertaintyMinusParsecs,
    },
    catalogueMorphology:
      record.classification.dwarfMorphology ??
      (record.classification.tType == null ? "unclassified" : `T=${record.classification.tType}`),
  };
}

function matchesIdentity(record: LocalVolumeCatalogueRecord, knownKeys: ReadonlySet<string>) {
  return identityKeys(record.name, record.aliases).some((key) => knownKeys.has(key));
}

function identityKeys(name: string, aliases: readonly string[]) {
  return unique([name, ...aliases].flatMap(canonicalIdentityKeys).filter(Boolean));
}

function canonicalIdentityKeys(value: string) {
  const compact = value.toUpperCase().replace(/[^A-Z0-9]+/g, "");
  const keys = [compact];
  const messier = compact.match(/^(?:MESSIER|M)0*(\d+)$/);
  if (messier) keys.push(`M${Number(messier[1])}`);
  const numberedCatalogue = compact.match(/^(NGC|UGC|IC|DDO|KKH|KK|KDG|ESO)0*(\d+)(.*)$/);
  if (numberedCatalogue) {
    keys.push(`${numberedCatalogue[1]}${Number(numberedCatalogue[2])}${numberedCatalogue[3]}`);
  }
  return keys;
}

function environmentLabel(record: LocalVolumeCatalogueRecord) {
  if (
    record.environment.kind === "dominant-neighbour-association" &&
    record.environment.mainDisturber
  ) {
    return `${record.environment.mainDisturber} association`;
  }
  return record.environment.kind === "field" ? "Field / isolated" : "Environment unknown";
}

function environmentColor(record: LocalVolumeCatalogueRecord) {
  if (record.environment.kind === "field") return "#a9c9ff";
  return "#d7e7ff";
}

function toRendererMorphology(record: LocalVolumeCatalogueRecord): GalaxyMorphology {
  const dwarf = record.classification.dwarfMorphology?.toLowerCase() ?? "";
  if (dwarf || (record.classification.tType ?? 0) >= 9) return "irregular";
  return "spiral";
}

function formatMpc(parsecs: number) {
  return Number((parsecs / 1_000_000).toPrecision(3));
}

function unique(values: readonly string[]) {
  return [...new Set(values)];
}

function uniqueSources(sources: readonly { label: string; url: string }[]) {
  return [...new Map(sources.map((source) => [source.url, source])).values()];
}
