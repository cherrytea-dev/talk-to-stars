import { QUASAR_HOST } from "./quasarHost";
import { LOCAL_GROUP_CATALOGUE_RECORDS_BY_ID } from "./localGroupCatalogSnapshot";
import { isLocalGroupRuntimeGalaxyObject } from "./localGroupRuntimeGalaxyCatalog";
import { createGalaxyParameters, type ProceduralGalaxyParameters } from "./proceduralGalaxyModel";
import { isClusterScaleGalaxy, type ClusterScaleGalaxyObject } from "./clusterScaleCatalog";
import { Matrix4, Quaternion, Vector3 } from "three/webgpu";

import type { GalaxyObject } from "../cosmos/localGroupCatalog";
import { icrsDistanceToDisplayPosition } from "../stellar/coordinates";
import { LOCAL_VOLUME_CATALOGUE_RECORDS_BY_ID } from "./localVolumeCatalogSnapshot";
import { LOCAL_VOLUME_PILOT_OBJECTS } from "./localVolumePilotCatalog";

export interface GalaxyReconstructionProfile extends ProceduralGalaxyParameters {
  hostId: string;
  detailLevel?: "high";
  /** Display exposure relative to the generic reconstruction, shared by both LODs. */
  lightScale: number;
  extentScale: number;
  sizeBasis:
    "published-optical-diameter" | "published-half-light-radius" | "illustrative-size-proxy";
  geometryBasis: "disk-inclination" | "projected-ellipsoid";
  projectedShapeBasis: "published" | "assumed";
  diameterParsecs: number;
  inclinationDegrees: number;
  positionAngleDegrees: number;
  orientationBasis: "catalogue" | "assumed-position-angle";
}

/** Display-model parameters, deliberately separate from measured catalogue fields. */
export function getGalaxyReconstructionProfile(
  object: GalaxyObject,
): GalaxyReconstructionProfile | null {
  if (object.id === QUASAR_HOST.id) return {
    ...createGalaxyParameters("elliptical", 273, { minorAxisRatio: 0.6, depthAxisRatio: 0.75, bulgeRadius: 0.135 }),
    hostId: QUASAR_HOST.id,
    diameterParsecs: QUASAR_HOST.majorDiameterParsecs,
    lightScale: 0.065,
    extentScale: 1,
    sizeBasis: "published-optical-diameter",
    geometryBasis: "projected-ellipsoid",
    projectedShapeBasis: "published",
    inclinationDegrees: 0,
    positionAngleDegrees: 0,
    orientationBasis: "assumed-position-angle",
  };
  if (isClusterScaleGalaxy(object)) return getClusterGalaxyProfile(object);
  const recordId =
    "localVolumeCatalogueRecordId" in object ? String(object.localVolumeCatalogueRecordId) : null;
  const record = recordId ? LOCAL_VOLUME_CATALOGUE_RECORDS_BY_ID.get(recordId) : null;
  const anchor = [
    "andromeda-galaxy",
    "triangulum-galaxy",
    "large-magellanic-cloud",
    "small-magellanic-cloud",
  ].includes(object.id);
  const localGroupObject = isLocalGroupRuntimeGalaxyObject(object);
  if (!record && !anchor && !localGroupObject) return null;
  const localGroupRecord = localGroupObject
    ? LOCAL_GROUP_CATALOGUE_RECORDS_BY_ID.get(object.catalogueRecordId)
    : null;
  const pilot = LOCAL_VOLUME_PILOT_OBJECTS.find((entry) => entry.id === object.id);
  const t = record?.classification.tType;
  const dwarf = (
    localGroupRecord?.classification.morphology ??
    record?.classification.dwarfMorphology ??
    ""
  ).toLowerCase();
  const morphology =
    pilot?.kind === "elliptical" || (t != null && t <= -4) || /sph|d?e\b/.test(dwarf)
      ? "elliptical"
      : t != null && t < 1
        ? "lenticular"
        : pilot?.kind === "irregular" ||
            (t != null && t >= 9) ||
            /irr|im/.test(dwarf) ||
            object.morphology === "irregular"
          ? "irregular"
          : "spiral";
  const halfLightRadius = localGroupRecord?.morphology.halfLightRadiusParsecs;
  const hasOpticalDiameter = record ? record.morphology.linearMajorKpc != null : anchor;
  const sizeBasis: GalaxyReconstructionProfile["sizeBasis"] = hasOpticalDiameter
    ? "published-optical-diameter"
    : halfLightRadius != null && halfLightRadius > 0
      ? "published-half-light-radius"
      : "illustrative-size-proxy";
  // Missing extents get an explicitly illustrative Visual-only size, never a
  // value written into the measured catalogue or Scientific marker geometry.
  const diameterParsecs = hasOpticalDiameter
    ? object.majorDiameterParsecs
    : sizeBasis === "published-half-light-radius"
      ? 2 * halfLightRadius!
      : 1_000;
  const extentScale = sizeBasis === "published-half-light-radius" ? 3 : 1;
  const seed = hash(object.id);
  const measuredPa =
    pilot?.morphology?.positionAngleDegrees ??
    localGroupRecord?.morphology.positionAngleDegrees ??
    (anchor ? object.positionAngleDegrees : null);
  const inclination =
    pilot?.morphology?.inclinationDegrees ?? record?.morphology.inclinationDegrees;
  const axisRatio = Math.max(
    0.05,
    Math.min(
      1,
      localGroupRecord?.morphology.ellipticity != null
        ? 1 - localGroupRecord.morphology.ellipticity
        : (record?.morphology.axisRatio ??
            (object.majorDiameterParsecs > 0
              ? object.minorDiameterParsecs / object.majorDiameterParsecs
              : 0.7)),
    ),
  );
  // Pressure-supported dwarfs use the measured sky ellipse. Its unknown depth
  // is a statistical assumption, not the inclination of a fictional thin disk.
  const geometryBasis =
    localGroupObject || morphology === "elliptical" || (anchor && morphology === "irregular")
      ? "projected-ellipsoid"
      : "disk-inclination";
  return {
    hostId: object.id,
    lightScale: getSatelliteLightScale(object),
    diameterParsecs,
    extentScale,
    sizeBasis,
    geometryBasis,
    projectedShapeBasis:
      localGroupRecord?.morphology.ellipticity != null ||
      record?.morphology.axisRatio != null ||
      (anchor && object.minorDiameterParsecs > 0)
        ? "published"
        : "assumed",
    morphology,
    inclinationDegrees:
      geometryBasis === "projected-ellipsoid"
        ? 0
        : (inclination ?? (Math.acos(axisRatio) * 180) / Math.PI),
    positionAngleDegrees: measuredPa ?? seed % 180,
    orientationBasis: measuredPa == null ? "assumed-position-angle" : "catalogue",
    ...(geometryBasis === "projected-ellipsoid"
      ? { minorAxisRatio: axisRatio, depthAxisRatio: Math.sqrt(axisRatio) }
      : {}),
    ...(sizeBasis === "published-half-light-radius" && morphology === "elliptical"
      ? { bulgeRadius: 0.5 / (extentScale * Math.sqrt(2 * Math.log(2))) }
      : {}),
    bulgeFraction:
      morphology === "elliptical"
        ? 1
        : morphology === "lenticular"
          ? 0.55
          : morphology === "irregular"
            ? 0.025
            : Math.max(0.08, 0.42 - (t ?? 4) * 0.045),
    armCount: 2 + (seed % 2) * 2,
    pitchDegrees: 12 + Math.max(0, Math.min(8, t ?? 4)) * 2,
    // M31's prominent ~10 kpc dust/star-forming ring constrains the broad
    // morphology only. Width, clumps and depth remain a statistical model.
    // https://doi.org/10.1051/0004-6361/201424643
    ...(object.id === "andromeda-galaxy"
      ? {
          detailLevel: "high" as const,
          bulgeFraction: 0.3,
          armCount: 2,
          pitchDegrees: 12,
          dustStrength: 2.4,
          starFormingRing: { radius: 10_000 / diameterParsecs, width: 0.018, fraction: 0.72 },
        }
      : {}),
    seed,
  };
}

/** Source classifications constrain morphology; this snapshot has no measured
 * optical sizes, axis ratios or PA. Its existing magnitude-based marker size
 * is reused only as an explicitly illustrative Visual envelope.
 */
function getClusterGalaxyProfile(
  object: ClusterScaleGalaxyObject,
): GalaxyReconstructionProfile & { lightScale: number } {
  const seed = hash(object.id);
  const type = (object.catalogueMorphology ?? "")
    .toLowerCase()
    .replace(/\s+/g, "")
    .split("/")[0]
    .replace(/^r/, "");
  const morphology = /^e/.test(type)
    ? "elliptical"
    : /^sb?[0o]/.test(type)
      ? "lenticular"
      : /^sb[abcd]/.test(type)
        ? "barred-spiral"
        : /^s[abcd]/.test(type)
          ? "spiral"
          : "irregular";
  const ellipticityClass = type.match(/^e([0-7])/);
  const axisRatio = ellipticityClass
    ? 1 - Number(ellipticityClass[1]) / 10
    : 0.35 + ((seed >>> 8) % 501) / 1000;
  const ellipsoid = morphology === "elliptical" || morphology === "irregular";
  const earlySpiral = /^sb?a/.test(type),
    lateSpiral = /^sb?[cd]/.test(type);
  return {
    ...createGalaxyParameters(morphology, seed, {
      ...(morphology === "spiral" || morphology === "barred-spiral"
        ? {
            bulgeFraction: earlySpiral ? 0.32 : lateSpiral ? 0.12 : 0.2,
            pitchDegrees: earlySpiral ? 14 : lateSpiral ? 26 : 20,
          }
        : {}),
      ...(type.startsWith("sb") && morphology === "lenticular" ? { barFraction: 0.1 } : {}),
      barAngleDegrees: (seed >>> 16) % 180,
      ...(ellipsoid ? { minorAxisRatio: axisRatio, depthAxisRatio: Math.sqrt(axisRatio) } : {}),
    }),
    hostId: object.id,
    lightScale: 1,
    diameterParsecs: object.majorDiameterParsecs,
    extentScale: 1,
    sizeBasis: "illustrative-size-proxy",
    geometryBasis: ellipsoid ? "projected-ellipsoid" : "disk-inclination",
    projectedShapeBasis: "assumed",
    inclinationDegrees: ellipsoid ? 0 : (Math.acos(axisRatio) * 180) / Math.PI,
    positionAngleDegrees: seed % 180,
    orientationBasis: "assumed-position-angle",
  };
}

/** Surface brightness controls extended light, not total luminosity or camera
 * distance. Keep the approved Milky Way and other galaxy exposures unchanged.
 * Square-root compression keeps faint satellites discoverable in Visual; this
 * is a display exposure, not calibrated photometry or a change to their extent.
 */
function getSatelliteLightScale(object: GalaxyObject) {
  const recordId =
    object.id === "large-magellanic-cloud"
      ? "mcconnachie-lmc"
      : object.id === "small-magellanic-cloud"
        ? "mcconnachie-smc"
        : object.id === "mcconnachie-sagittarius-dsph"
          ? object.id
          : null;
  if (!recordId) return 1;
  const photometry = LOCAL_GROUP_CATALOGUE_RECORDS_BY_ID.get(recordId)!.photometry;
  // Where no surface brightness is published (the Clouds), estimate mean
  // optical brightness from M_V and projected ellipse area in square parsecs.
  const area = (Math.PI * object.majorDiameterParsecs * object.minorDiameterParsecs) / 4;
  const surfaceBrightness =
    photometry.meanSurfaceBrightnessWithinHalfLightVMagArcsec2 ??
    photometry.centralSurfaceBrightnessVMagArcsec2 ??
    photometry.absoluteVMagnitude! + 21.572 + 2.5 * Math.log10(area);
  return Math.min(0.35, 0.2 * 10 ** (-0.2 * (surfaceBrightness - 21)));
}

/** Right-handed host frame: X major axis, XY disk, Z disk normal.
 * Future catalogue populations can use the same frame, without synthetic IDs.
 * The near-side ambiguity of inclination remains a model assumption.
 */
export function getGalaxyReconstructionOrientation(
  object: GalaxyObject,
  profile: GalaxyReconstructionProfile,
) {
  const radial = icrsDistanceToDisplayPosition(object.raDegrees, object.decDegrees, 1).normalize();
  const east = icrsDistanceToDisplayPosition(object.raDegrees + 90, 0, 1).normalize();
  const north = new Vector3().crossVectors(radial, east).normalize();
  const pa = (profile.positionAngleDegrees * Math.PI) / 180;
  const major = north.clone().multiplyScalar(Math.cos(pa)).addScaledVector(east, Math.sin(pa));
  const minor = new Vector3().crossVectors(radial, major).normalize();
  return new Quaternion()
    .setFromRotationMatrix(new Matrix4().makeBasis(major, minor, radial))
    .multiply(
      new Quaternion().setFromAxisAngle(
        new Vector3(1, 0, 0),
        (profile.inclinationDegrees * Math.PI) / 180,
      ),
    );
}

export { sampleProceduralGalaxy as sampleGalaxyReconstruction } from "./proceduralGalaxyModel";

export function getGalaxyReconstructionBlend(projectedDiameterPixels: number, enabled: boolean) {
  if (!enabled) return 0;
  const t = Math.min(1, Math.max(0, (projectedDiameterPixels - 18) / 52));
  return t * t * (3 - 2 * t);
}

/** Bounded Visual readability aid; already physical-sized before near LOD starts. */
export function getGalaxyImpostorScale(projectedDiameterPixels: number) {
  return Math.min(3.2, Math.max(1, 12 / Math.max(projectedDiameterPixels, 1e-12)));
}

function hash(key: string) {
  let seed = 2_166_136_261;
  for (const character of key) seed = Math.imul(seed ^ character.charCodeAt(0), 16_777_619);
  return seed >>> 0;
}
