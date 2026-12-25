import type { GalaxyMorphology, GalaxyObject } from "../cosmos/localGroupCatalog";
import {
  LOCAL_GROUP_CATALOGUE_MARKERS,
  LOCAL_GROUP_ORIENTED_MODELS,
  type LocalGroupRuntimeCatalogueEntry,
} from "./localGroupRuntimeCatalogue";

export interface LocalGroupRuntimeGalaxyObject extends GalaxyObject {
  atlasScope: "local-group-catalogue";
  catalogueRecordId: string;
  catalogueMorphology: string;
  scientificRepresentation: "published-half-light-model" | "catalogue-marker";
  extentDefinition: "2 × published projected half-light radius" | "no published display ellipse";
  groupMembership: string;
}

const MCCONNACHIE_SOURCE = {
  label: "McConnachie 2012 · Local Group dwarf galaxies",
  url: "https://doi.org/10.1088/0004-6256/144/1/4",
};

export const LOCAL_GROUP_RUNTIME_GALAXIES: readonly LocalGroupRuntimeGalaxyObject[] =
  LOCAL_GROUP_ORIENTED_MODELS.map(toGalaxyObject);

export const LOCAL_GROUP_RUNTIME_MARKERS: readonly LocalGroupRuntimeGalaxyObject[] =
  LOCAL_GROUP_CATALOGUE_MARKERS.map(toMarkerObject);

export const LOCAL_GROUP_RUNTIME_OBJECTS: readonly LocalGroupRuntimeGalaxyObject[] = [
  ...LOCAL_GROUP_RUNTIME_GALAXIES,
  ...LOCAL_GROUP_RUNTIME_MARKERS,
];

export const LOCAL_GROUP_RUNTIME_GALAXIES_BY_ID = new Map(
  LOCAL_GROUP_RUNTIME_OBJECTS.map((object) => [object.id, object]),
);

function toGalaxyObject(entry: LocalGroupRuntimeCatalogueEntry): LocalGroupRuntimeGalaxyObject {
  if (!entry.model || entry.radialCoordinate.distanceParsecs == null) {
    throw new Error(`Runtime galaxy ${entry.id} has no publishable 3D half-light model`);
  }
  const plus = entry.radialCoordinate.uncertaintyPlusParsecs;
  const minus = entry.radialCoordinate.uncertaintyMinusParsecs;
  const uncertainty =
    plus == null || minus == null
      ? "uncertainty not published"
      : `+${formatKpc(plus)}/−${formatKpc(minus)} kpc`;
  return {
    id: entry.id,
    name: entry.name,
    aliases: entry.aliases,
    morphology: toRendererMorphology(entry.morphologyFamily),
    raDegrees: entry.astrometry.raDegrees,
    decDegrees: entry.astrometry.decDegrees,
    distanceParsecs: entry.radialCoordinate.distanceParsecs,
    majorDiameterParsecs: entry.model.majorDiameterParsecs,
    minorDiameterParsecs: entry.model.minorDiameterParsecs,
    positionAngleDegrees: entry.model.positionAngleDegrees,
    color: entry.color,
    summary: `${entry.name} uses a statistical 3D light-density reconstruction in Visual, constrained by its published McConnachie half-light ellipse (${entry.catalogueMorphology ?? "unclassified"}). Line-of-sight depth is assumed. Scientific retains the projected ellipse; this is not an observed image.`,
    distanceNote: `${formatKpc(entry.radialCoordinate.distanceParsecs)} kpc · ${uncertainty}`,
    status: "Derived",
    sources: [MCCONNACHIE_SOURCE],
    catalogueMorphology: entry.catalogueMorphology ?? "unclassified",
    scientificRepresentation: "published-half-light-model",
    extentDefinition: "2 × published projected half-light radius",
    groupMembership: `${entry.subgroup} · ${entry.association}`,
    distanceUncertaintyParsecs: { plus, minus },
    atlasScope: "local-group-catalogue",
    catalogueRecordId: entry.catalogueRecordId,
  };
}

function toMarkerObject(entry: LocalGroupRuntimeCatalogueEntry): LocalGroupRuntimeGalaxyObject {
  if (entry.radialCoordinate.distanceParsecs == null) {
    throw new Error(`Catalogue marker ${entry.id} has no radial coordinate`);
  }
  const plus = entry.radialCoordinate.uncertaintyPlusParsecs;
  const minus = entry.radialCoordinate.uncertaintyMinusParsecs;
  return {
    id: entry.id,
    name: entry.name,
    aliases: entry.aliases,
    morphology: toRendererMorphology(entry.morphologyFamily),
    raDegrees: entry.astrometry.raDegrees,
    decDegrees: entry.astrometry.decDegrees,
    distanceParsecs: entry.radialCoordinate.distanceParsecs,
    majorDiameterParsecs: 0,
    minorDiameterParsecs: 0,
    positionAngleDegrees: 0,
    color: entry.color,
    summary: `${entry.name} has a measured catalogue direction and distance, but no complete published half-light ellipse in this source. Scientific uses a symbolic marker. Visual uses a disclosed statistical 3D reconstruction with assumed shape/depth and an illustrative size proxy wherever the source lacks a measured extent.`,
    distanceNote: `${formatKpc(entry.radialCoordinate.distanceParsecs)} kpc · structural geometry incomplete`,
    status: "Observed",
    sources: [MCCONNACHIE_SOURCE],
    catalogueMorphology: entry.catalogueMorphology ?? "unclassified",
    scientificRepresentation: "catalogue-marker",
    extentDefinition: "no published display ellipse",
    groupMembership: `${entry.subgroup} · ${entry.association}`,
    distanceUncertaintyParsecs: { plus, minus },
    atlasScope: "local-group-catalogue",
    catalogueRecordId: entry.catalogueRecordId,
  };
}

export function isLocalGroupRuntimeGalaxyObject(
  object: GalaxyObject,
): object is LocalGroupRuntimeGalaxyObject {
  return "atlasScope" in object && object.atlasScope === "local-group-catalogue";
}

function toRendererMorphology(
  family: LocalGroupRuntimeCatalogueEntry["morphologyFamily"],
): GalaxyMorphology {
  return family === "spiral" ? "spiral" : "irregular";
}

function formatKpc(parsecs: number) {
  return Number((parsecs / 1_000).toPrecision(4));
}
