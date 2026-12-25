import { Vector3 } from "three/webgpu";

import type { CatalogObject } from "../../catalog/types";
import {
  DWARF_PLANET_CANDIDATE_IDS,
  PLUTO_BARYCENTER_ID,
  PLUTO_SYSTEM_OBJECT_IDS,
  SIMPLIFIED_ORBITS,
} from "./minorOrbitCatalog";
import { DISPLAY_UNIT_KM, SOLAR_OBJECTS, SOLAR_OBJECTS_BY_ID } from "./solarCatalog";
import { SOLAR_VISUALS } from "./solarVisualCatalog";
import { isEarthOrbitingSpacecraftId } from "./spacecraftEphemeris";
import { isCatalogPointSatellite, isMajorSatellite, SATELLITE_ORBITS } from "./satelliteCatalog";
import { getSolarNavigationHostId, getSolarTopologyParentId } from "./solarSystemTopology";

export type SolarScaleMode = "overview" | "true";
export type PositionResolver = (id: string) => readonly [number, number, number] | undefined;

export interface DisplayOrbitGuide {
  centre: Vector3;
  centreId: string | undefined;
  points: Vector3[];
}

const VISUAL_ORBIT_GAP_FACTOR = 0.18;
const VISUAL_MOON_RADIUS_EXPONENT = 0.65;
const VISUAL_MAJOR_MOON_MIN_PARENT_RATIO = 0.04;
const VISUAL_MOON_MAX_PARENT_RATIO = 0.6;
export const VISUAL_PLANET_MINIMUM_DIAMETER_PX = 8;
export const VISUAL_DWARF_PLANET_MINIMUM_DIAMETER_PX = VISUAL_PLANET_MINIMUM_DIAMETER_PX / 2;
export const VISUAL_PLANET_TRAIL_MINIMUM_WIDTH_PX = 3.5;
export const VISUAL_EARTH_SPACECRAFT_ORBIT_SCALE = 32;

/**
 * Distant Visual bodies need a screen-space floor to remain legible, but using
 * one floor for every planet erases the size hierarchy at L2. Dwarf planets
 * and catalogued candidates keep half the ordinary planetary diameter once
 * that floor becomes dominant.
 */
export function getVisualMinimumDiameterPixels(object: Pick<CatalogObject, "id" | "type">) {
  return object.type === "dwarf-planet" || DWARF_PLANET_CANDIDATE_IDS.has(object.id)
    ? VISUAL_DWARF_PLANET_MINIMUM_DIAMETER_PX
    : VISUAL_PLANET_MINIMUM_DIAMETER_PX;
}

export function getVisualTrailMinimumWidthPixels(object: Pick<CatalogObject, "id" | "type">) {
  return (
    VISUAL_PLANET_TRAIL_MINIMUM_WIDTH_PX *
    (getVisualMinimumDiameterPixels(object) / VISUAL_PLANET_MINIMUM_DIAMETER_PX)
  );
}

export function getDisplayPosition(
  object: CatalogObject,
  mode: SolarScaleMode,
  resolvePosition?: PositionResolver,
): Vector3 {
  const physical = new Vector3().fromArray(
    resolvePosition?.(object.id) ?? object.physicalPositionKm,
  );

  if (mode === "overview" && PLUTO_SYSTEM_OBJECT_IDS.has(object.id)) {
    const barycentre = resolvePosition?.(PLUTO_BARYCENTER_ID);
    if (barycentre) {
      physical
        .sub(new Vector3().fromArray(barycentre))
        .multiplyScalar(getVisualSatelliteOrbitScale(object))
        .add(new Vector3().fromArray(barycentre));
    }
  } else if (mode === "overview" && isEarthOrbitingSpacecraftId(object.id)) {
    const earth = SOLAR_OBJECTS_BY_ID.get("earth");
    const earthPosition = resolvePosition?.("earth") ?? earth?.physicalPositionKm;
    if (earthPosition) {
      physical
        .sub(new Vector3().fromArray(earthPosition))
        .multiplyScalar(VISUAL_EARTH_SPACECRAFT_ORBIT_SCALE)
        .add(new Vector3().fromArray(earthPosition));
    }
  } else if (mode === "overview" && object.type === "moon") {
    const parentId = getSolarNavigationHostId(object.id);
    const parent = parentId ? SOLAR_OBJECTS_BY_ID.get(parentId) : undefined;
    if (parent) {
      const parentPhysical = new Vector3().fromArray(
        resolvePosition?.(parent.id) ?? parent.physicalPositionKm,
      );
      physical
        .sub(parentPhysical)
        .multiplyScalar(getVisualSatelliteOrbitScale(object))
        .add(parentPhysical);
    }
  }

  return scientificToRenderer(physical.divideScalar(DISPLAY_UNIT_KM));
}

export function getDisplayRadius(object: CatalogObject, mode: SolarScaleMode): number {
  if (mode === "true") return object.physicalRadiusKm / DISPLAY_UNIT_KM;
  if (object.type !== "moon") return object.overviewRadius;

  const parentId = getSolarNavigationHostId(object.id);
  const parent = parentId ? SOLAR_OBJECTS_BY_ID.get(parentId) : undefined;
  if (!parent || parent.physicalRadiusKm <= 0 || object.physicalRadiusKm <= 0) {
    return object.overviewRadius;
  }

  const physicalRatio = object.physicalRadiusKm / parent.physicalRadiusKm;
  const readableRatio = Math.pow(physicalRatio, VISUAL_MOON_RADIUS_EXPONENT);
  const minimumRatio = isMajorSatellite(object.id) ? VISUAL_MAJOR_MOON_MIN_PARENT_RATIO : 0;
  const relativeRadius = Math.min(
    VISUAL_MOON_MAX_PARENT_RATIO,
    Math.max(minimumRatio, readableRatio),
  );
  return getDisplayRadius(parent, "overview") * relativeRadius;
}

export function getReadableRadius(
  baseRadius: number,
  distance: number,
  verticalFieldOfViewDegrees: number,
  viewportHeightPixels: number,
  minimumDiameterPixels = 8,
) {
  if (viewportHeightPixels <= 0 || distance <= 0) return baseRadius;

  const halfFieldOfViewRadians = (verticalFieldOfViewDegrees * Math.PI) / 360;
  const minimumRadius =
    (distance * Math.tan(halfFieldOfViewRadians) * minimumDiameterPixels) / viewportHeightPixels;

  return Math.max(baseRadius, minimumRadius);
}

export function getDisplayOrbitGuide(
  object: CatalogObject,
  mode: SolarScaleMode,
  scientificOffsets: readonly (readonly [number, number, number])[],
  resolvePosition: PositionResolver,
): DisplayOrbitGuide {
  const centreId = getOrbitCentreId(object);
  const parent = centreId ? SOLAR_OBJECTS_BY_ID.get(centreId) : undefined;
  const centrePhysicalPosition = centreId
    ? (resolvePosition(centreId) ?? parent?.physicalPositionKm ?? [0, 0, 0])
    : ([0, 0, 0] as const);
  const centre = scientificToRenderer(
    new Vector3().fromArray(centrePhysicalPosition).divideScalar(DISPLAY_UNIT_KM),
  );
  const orbitScale =
    mode === "overview" && (object.type === "moon" || centreId === PLUTO_BARYCENTER_ID)
      ? getVisualSatelliteOrbitScale(object)
      : 1;
  const points = scientificOffsets.map((offset) => {
    const physicalPosition: readonly [number, number, number] = [
      centrePhysicalPosition[0] + offset[0] * orbitScale,
      centrePhysicalPosition[1] + offset[1] * orbitScale,
      centrePhysicalPosition[2] + offset[2] * orbitScale,
    ];
    return scientificToRenderer(
      new Vector3().fromArray(physicalPosition).divideScalar(DISPLAY_UNIT_KM),
    ).sub(centre);
  });

  return { centre, centreId, points };
}

export function getDisplayOrbitRadius(object: CatalogObject, mode: SolarScaleMode) {
  const radiusKm = object.meanOrbitRadiusKm ?? 0;
  const orbitScale =
    mode === "overview" && object.type === "moon" ? getVisualSatelliteOrbitScale(object) : 1;
  return (radiusKm / DISPLAY_UNIT_KM) * orbitScale;
}

// Only catalogue dimensions and orbital elements enter this calculation.
// Cache the shared scale, never a time-dependent position or orbit guide.
const satelliteScaleByParent = new Map<string, number>();

/**
 * Visual mode expands a whole satellite system by one shared factor. This keeps
 * every moon on the orbit produced by its scientific model while preventing
 * enlarged planets, atmospheres and rings from swallowing their inner moons.
 */
export function getVisualSatelliteOrbitScale(object: CatalogObject) {
  const isPlutoSystem = PLUTO_SYSTEM_OBJECT_IDS.has(object.id);
  if (object.type !== "moon" && !isPlutoSystem) return 1;
  const parentId = isPlutoSystem ? "pluto" : getSolarNavigationHostId(object.id);
  if (!parentId) return 1;
  const cached = satelliteScaleByParent.get(parentId);
  if (cached !== undefined) return cached;

  const parent = SOLAR_OBJECTS_BY_ID.get(parentId);
  if (!parent) return 1;

  const parentRadius = getDisplayRadius(parent, "overview");
  const parentExtent = parentRadius * (SOLAR_VISUALS[parent.id]?.rings?.outerRadius ?? 1.1);
  const gap = parentRadius * VISUAL_ORBIT_GAP_FACTOR;
  const siblings = SOLAR_OBJECTS.filter(
    (candidate) =>
      candidate.type === "moon" &&
      getSolarNavigationHostId(candidate.id) === parent.id &&
      !isCatalogPointSatellite(candidate.id),
  );

  const scale = siblings.reduce((systemScale, moon) => {
    const eccentricity = SATELLITE_ORBITS[moon.id]?.eccentricity ?? 0;
    // Size the shared Visual expansion against periapsis, while retaining the
    // existing five-percent clearance margin for nearly circular orbits.
    const minimumRadiusFactor = Math.min(0.95, Math.max(0, 1 - eccentricity));
    const orbitRadius = ((moon.meanOrbitRadiusKm ?? 0) / DISPLAY_UNIT_KM) * minimumRadiusFactor;
    if (orbitRadius <= 0) return systemScale;

    const requiredRadius = parentExtent + getDisplayRadius(moon, "overview") + gap;
    return Math.max(systemScale, requiredRadius / orbitRadius);
  }, 1);
  satelliteScaleByParent.set(parentId, scale);
  return scale;
}

export function getOrbitCentreId(object: CatalogObject) {
  // The current Pluto guide propagates the system barycentre's heliocentric
  // elements under Pluto's legacy object ID. Keep that ephemeris adapter until
  // the motion provider exposes the two trajectories separately.
  if (object.id === "pluto") return SIMPLIFIED_ORBITS.pluto.parentId;
  return (
    getSolarTopologyParentId(object.id) ??
    SIMPLIFIED_ORBITS[object.id]?.parentId ??
    SATELLITE_ORBITS[object.id]?.parentId
  );
}

function scientificToRenderer(position: Vector3) {
  return new Vector3(position.x, position.z, -position.y);
}
