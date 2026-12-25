import { LOCAL_VOLUME_MERGED_ALIASES } from "./localVolumeIdentityLinks";
import {
  LOCAL_GROUP_CATALOGUE_RECORDS,
  type LocalGroupAssociation,
  type LocalGroupCatalogueRecord,
  type LocalGroupSubgroup,
} from "./localGroupCatalogSnapshot";
import { LOCAL_GROUP_IDENTITY_BY_RECORD_ID } from "./localGroupIdentityCrosswalk";

export type LocalGroupRuntimeDisplayKind =
  "host-override" | "existing-anchor" | "oriented-half-light-model" | "catalogue-marker";

export type LocalGroupRuntimeMorphologyFamily =
  | "spiral"
  | "elliptical"
  | "dwarf-spheroidal"
  | "dwarf-irregular"
  | "dwarf-transition"
  | "irregular"
  | "unknown";

export interface LocalGroupRuntimeModel {
  definition: "published-half-light-ellipse";
  majorDiameterParsecs: number;
  minorDiameterParsecs: number;
  positionAngleDegrees: number;
  textureBasis: "derived-generic-stellar-density";
}

export interface LocalGroupRuntimeCatalogueEntry {
  id: string;
  catalogueRecordId: string;
  identityStatus: "verified-crosswalk" | "host-override" | "catalogue-local";
  name: string;
  aliases: readonly string[];
  subgroup: LocalGroupSubgroup;
  association: LocalGroupAssociation;
  morphologyFamily: LocalGroupRuntimeMorphologyFamily;
  catalogueMorphology: string | null;
  color: string;
  displayKind: LocalGroupRuntimeDisplayKind;
  astrometry: LocalGroupCatalogueRecord["astrometry"];
  radialCoordinate: LocalGroupCatalogueRecord["radialCoordinate"];
  model: LocalGroupRuntimeModel | null;
  provenance: {
    catalogue: "J/AJ/144/4/catalog";
    sourceRecordNumber: number | null;
    crosswalkVerified: boolean;
  };
}

const EXISTING_ANCHOR_RECORD_IDS = new Set([
  "mcconnachie-andromeda",
  "mcconnachie-triangulum",
  "mcconnachie-lmc",
  "mcconnachie-smc",
]);

export const LOCAL_GROUP_RUNTIME_CATALOGUE: readonly LocalGroupRuntimeCatalogueEntry[] =
  LOCAL_GROUP_CATALOGUE_RECORDS.map(toRuntimeEntry);

export const LOCAL_GROUP_RUNTIME_CATALOGUE_BY_ID = new Map(
  LOCAL_GROUP_RUNTIME_CATALOGUE.map((entry) => [entry.id, entry]),
);

export const LOCAL_GROUP_ORIENTED_MODELS = LOCAL_GROUP_RUNTIME_CATALOGUE.filter(
  (entry) => entry.displayKind === "oriented-half-light-model",
);

export const LOCAL_GROUP_CATALOGUE_MARKERS = LOCAL_GROUP_RUNTIME_CATALOGUE.filter(
  (entry) => entry.displayKind === "catalogue-marker",
);

function toRuntimeEntry(record: LocalGroupCatalogueRecord): LocalGroupRuntimeCatalogueEntry {
  const identity = LOCAL_GROUP_IDENTITY_BY_RECORD_ID.get(record.id);
  const hostOverride = record.id === "mcconnachie-the-galaxy";
  const existingAnchor = EXISTING_ANCHOR_RECORD_IDS.has(record.id);
  const model = buildPublishedHalfLightModel(record);
  const displayKind: LocalGroupRuntimeDisplayKind = hostOverride
    ? "host-override"
    : existingAnchor
      ? "existing-anchor"
      : model
        ? "oriented-half-light-model"
        : "catalogue-marker";

  return {
    id: identity?.atlasId ?? (hostOverride ? "milky-way" : record.id),
    catalogueRecordId: record.id,
    identityStatus: identity
      ? "verified-crosswalk"
      : hostOverride
        ? "host-override"
        : "catalogue-local",
    name: record.name === "The Galaxy" ? "Milky Way" : record.name,
    aliases: [
      ...new Set([...record.aliases, ...(LOCAL_VOLUME_MERGED_ALIASES.get(record.id) ?? [])]),
    ],
    subgroup: record.membership.subgroup,
    association: record.membership.association,
    morphologyFamily: classifyMorphology(record.classification.morphology),
    catalogueMorphology: record.classification.morphology,
    color: getMorphologyColor(classifyMorphology(record.classification.morphology)),
    displayKind,
    astrometry: record.astrometry,
    radialCoordinate: record.radialCoordinate,
    model,
    provenance: {
      catalogue: record.provenance.catalogue,
      sourceRecordNumber: record.provenance.sourceRecordNumber,
      crosswalkVerified: identity != null,
    },
  };
}

export function isLocalGroupRuntimeCatalogueEntry(value: {
  id: string;
}): value is LocalGroupRuntimeCatalogueEntry {
  return "catalogueRecordId" in value;
}

function buildPublishedHalfLightModel(
  record: LocalGroupCatalogueRecord,
): LocalGroupRuntimeModel | null {
  const radius = record.morphology.halfLightRadiusParsecs;
  const ellipticity = record.morphology.ellipticity;
  const positionAngle = record.morphology.positionAngleDegrees;
  if (
    record.radialCoordinate.kind !== "direct-distance" ||
    radius == null ||
    radius <= 0 ||
    ellipticity == null ||
    ellipticity < 0 ||
    ellipticity >= 1 ||
    positionAngle == null
  ) {
    return null;
  }
  const majorDiameterParsecs = radius * 2;
  return {
    definition: "published-half-light-ellipse",
    majorDiameterParsecs,
    minorDiameterParsecs: majorDiameterParsecs * (1 - ellipticity),
    positionAngleDegrees: normalizePositionAngle(positionAngle),
    textureBasis: "derived-generic-stellar-density",
  };
}

function classifyMorphology(value: string | null): LocalGroupRuntimeMorphologyFamily {
  const morphology = value?.toLocaleLowerCase() ?? "";
  if (morphology.includes("dirr/dsph")) return "dwarf-transition";
  if (morphology.includes("dsph")) return "dwarf-spheroidal";
  if (morphology.includes("dirr")) return "dwarf-irregular";
  if (morphology === "irr" || morphology.includes("(d)irr")) return "irregular";
  if (morphology.includes("de") || morphology === "ce") return "elliptical";
  if (morphology.startsWith("s")) return "spiral";
  return "unknown";
}

function normalizePositionAngle(value: number) {
  return ((value % 180) + 180) % 180;
}

function getMorphologyColor(family: LocalGroupRuntimeMorphologyFamily) {
  if (family === "spiral") return "#f4ddc6";
  if (family === "dwarf-irregular" || family === "irregular") return "#a9d6ff";
  if (family === "dwarf-transition") return "#c5d7ff";
  if (family === "elliptical" || family === "dwarf-spheroidal") return "#e3d8c8";
  return "#b8c8dc";
}
