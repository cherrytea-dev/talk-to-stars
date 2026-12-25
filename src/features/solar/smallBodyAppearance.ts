import type { SatelliteCatalogRecord } from "./satelliteCatalog";

export type SmallBodyShapeArchetypeId =
  | "rounded-rubble"
  | "long-potato"
  | "flattened-shard"
  | "contact-binary"
  | "pear-fragment"
  | "diamond-rubble"
  | "tri-lobed"
  | "equatorial-bulge"
  | "curved-bean"
  | "blocky-fragment"
  | "tapered-wedge"
  | "multi-lobed";

export interface SmallBodyShapeArchetype {
  id: SmallBodyShapeArchetypeId;
  label: string;
  axes: readonly [number, number, number];
  deformation: number;
  craterDensity: number;
}

export type SmallBodyMaterialFamilyId =
  | "pale-ice"
  | "dusty-ice"
  | "neutral-regolith"
  | "dark-regolith"
  | "irradiated-brown"
  | "mixed-stone-ice";

export interface SmallBodyMaterialFamily {
  id: SmallBodyMaterialFamilyId;
  label: string;
  baseColor: string;
  detailColor: string;
  roughness: number;
}

export interface SmallBodyAppearanceProfile {
  objectId: string;
  shape: SmallBodyShapeArchetype;
  material: SmallBodyMaterialFamily;
  shapeSeed: number;
  surfaceSeed: number;
  variantId: string;
  radiusEvidence: "measured" | "unknown";
  appearanceEvidence: "illustrative";
}

/**
 * Twelve recognisably different silhouette families. The per-object seed adds
 * continuous axis, harmonic and crater variation inside each family, so two
 * bodies assigned to the same family are still not copies of one mesh.
 */
export const SMALL_BODY_SHAPE_ARCHETYPES: readonly SmallBodyShapeArchetype[] = [
  {
    id: "rounded-rubble",
    label: "rounded rubble pile",
    axes: [1, 0.92, 0.86],
    deformation: 0.11,
    craterDensity: 0.8,
  },
  {
    id: "long-potato",
    label: "elongated irregular body",
    axes: [1.42, 0.72, 0.65],
    deformation: 0.16,
    craterDensity: 0.55,
  },
  {
    id: "flattened-shard",
    label: "flattened fragment",
    axes: [1.28, 0.48, 0.96],
    deformation: 0.14,
    craterDensity: 0.35,
  },
  {
    id: "contact-binary",
    label: "bilobed contact-like body",
    axes: [1.34, 0.78, 0.74],
    deformation: 0.13,
    craterDensity: 0.4,
  },
  {
    id: "pear-fragment",
    label: "asymmetric pear-shaped body",
    axes: [1.2, 0.82, 0.76],
    deformation: 0.15,
    craterDensity: 0.5,
  },
  {
    id: "diamond-rubble",
    label: "faceted diamond-like rubble pile",
    axes: [1.02, 0.88, 0.92],
    deformation: 0.1,
    craterDensity: 0.3,
  },
  {
    id: "tri-lobed",
    label: "three-lobed fragment",
    axes: [1.16, 0.8, 0.8],
    deformation: 0.15,
    craterDensity: 0.45,
  },
  {
    id: "equatorial-bulge",
    label: "flattened equatorial body",
    axes: [1.18, 0.58, 1.12],
    deformation: 0.09,
    craterDensity: 0.6,
  },
  {
    id: "curved-bean",
    label: "curved bean-shaped fragment",
    axes: [1.3, 0.7, 0.72],
    deformation: 0.17,
    craterDensity: 0.35,
  },
  {
    id: "blocky-fragment",
    label: "blocky angular fragment",
    axes: [1.08, 0.82, 0.9],
    deformation: 0.12,
    craterDensity: 0.25,
  },
  {
    id: "tapered-wedge",
    label: "tapered wedge-shaped fragment",
    axes: [1.34, 0.66, 0.82],
    deformation: 0.14,
    craterDensity: 0.3,
  },
  {
    id: "multi-lobed",
    label: "multi-lobed rubble pile",
    axes: [1.12, 0.86, 0.8],
    deformation: 0.19,
    craterDensity: 0.5,
  },
];

export const SMALL_BODY_MATERIAL_FAMILIES: readonly SmallBodyMaterialFamily[] = [
  {
    id: "pale-ice",
    label: "pale ice",
    baseColor: "#bfc5c1",
    detailColor: "#747b7b",
    roughness: 0.91,
  },
  {
    id: "dusty-ice",
    label: "dusty ice",
    baseColor: "#aaa596",
    detailColor: "#625e55",
    roughness: 0.94,
  },
  {
    id: "neutral-regolith",
    label: "neutral grey regolith",
    baseColor: "#85837d",
    detailColor: "#3e3d3a",
    roughness: 0.97,
  },
  {
    id: "dark-regolith",
    label: "very dark regolith",
    baseColor: "#45443f",
    detailColor: "#191a19",
    roughness: 0.98,
  },
  {
    id: "irradiated-brown",
    label: "brown irradiated surface",
    baseColor: "#766454",
    detailColor: "#332a24",
    roughness: 0.96,
  },
  {
    id: "mixed-stone-ice",
    label: "mixed stone and ice",
    baseColor: "#92918b",
    detailColor: "#4c5050",
    roughness: 0.93,
  },
];

export function getSmallBodyAppearanceProfile(
  record: SatelliteCatalogRecord,
): SmallBodyAppearanceProfile {
  const shapeSeed = stableHash(`${record.id}:shape`);
  const surfaceSeed = stableHash(`${record.id}:surface`);
  const shape = SMALL_BODY_SHAPE_ARCHETYPES[shapeSeed % SMALL_BODY_SHAPE_ARCHETYPES.length];
  const material = SMALL_BODY_MATERIAL_FAMILIES[surfaceSeed % SMALL_BODY_MATERIAL_FAMILIES.length];

  return {
    objectId: record.id,
    shape,
    material,
    shapeSeed,
    surfaceSeed,
    variantId: `${shape.id}-${shapeSeed.toString(16).padStart(8, "0")}`,
    radiusEvidence: record.physicalRadiusKm == null ? "unknown" : "measured",
    appearanceEvidence: "illustrative",
  };
}

export function stableHash(key: string) {
  let hash = 2_166_136_261;
  for (const character of key) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0;
}
