import { describe, expect, it } from "vitest";
import { Vector3 } from "three/webgpu";

import type { CatalogObject } from "../../catalog/types";
import { calculateOrbitOffsetsById, calculateSolarPositions } from "./jplApproximate";
import { SOLAR_OBJECTS_BY_ID } from "./solarCatalog";
import {
  getDisplayOrbitGuide,
  getDisplayOrbitRadius,
  getDisplayPosition,
  getDisplayRadius,
  getReadableRadius,
  getVisualMinimumDiameterPixels,
  getVisualSatelliteOrbitScale,
  getVisualTrailMinimumWidthPixels,
  VISUAL_DWARF_PLANET_MINIMUM_DIAMETER_PX,
  VISUAL_EARTH_SPACECRAFT_ORBIT_SCALE,
  VISUAL_PLANET_MINIMUM_DIAMETER_PX,
  VISUAL_PLANET_TRAIL_MINIMUM_WIDTH_PX,
} from "./solarScale";

describe("solar display scales", () => {
  const earth = SOLAR_OBJECTS_BY_ID.get("earth")!;
  const moon = SOLAR_OBJECTS_BY_ID.get("moon")!;
  const sun = SOLAR_OBJECTS_BY_ID.get("sun")!;

  it("preserves physical proportions in true scale", () => {
    const earthDistance = getDisplayPosition(earth, "true").distanceTo(
      getDisplayPosition(sun, "true"),
    );

    expect(earthDistance).toBeCloseTo(149.5978707, 6);
    expect(getDisplayRadius(earth, "true")).toBeCloseTo(0.006371, 6);
    expect(getDisplayRadius(sun, "true")).toBeCloseTo(0.69634, 6);
  });

  it("changes only body sizes in readable mode", () => {
    const physicalBefore = [...earth.physicalPositionKm];
    const readablePosition = getDisplayPosition(earth, "overview");
    const truePosition = getDisplayPosition(earth, "true");

    expect(readablePosition.distanceTo(truePosition)).toBeLessThan(1e-12);
    expect(earth.physicalPositionKm).toEqual(physicalBefore);
    expect(getDisplayRadius(earth, "overview")).toBe(earth.overviewRadius);
    expect(getDisplayRadius(earth, "overview")).toBeGreaterThan(getDisplayRadius(earth, "true"));
  });

  it("keeps Visual moon sizes readable without breaking their parent hierarchy", () => {
    const eris = SOLAR_OBJECTS_BY_ID.get("eris")!;
    const dysnomia = SOLAR_OBJECTS_BY_ID.get("dysnomia")!;
    const pluto = SOLAR_OBJECTS_BY_ID.get("pluto")!;
    const charon = SOLAR_OBJECTS_BY_ID.get("charon")!;
    const saturn = SOLAR_OBJECTS_BY_ID.get("saturn")!;
    const titan = SOLAR_OBJECTS_BY_ID.get("titan")!;
    const mimas = SOLAR_OBJECTS_BY_ID.get("mimas")!;

    const visualRatio = (moon: CatalogObject, parent: CatalogObject) =>
      getDisplayRadius(moon, "overview") / getDisplayRadius(parent, "overview");

    expect(visualRatio(dysnomia, eris)).toBeCloseTo(0.459, 2);
    expect(visualRatio(charon, pluto)).toBeCloseTo(0.6, 6);
    expect(visualRatio(titan, saturn)).toBeCloseTo(0.132, 2);
    expect(visualRatio(mimas, saturn)).toBeCloseTo(0.04, 6);

    expect(getDisplayRadius(dysnomia, "true") / getDisplayRadius(eris, "true")).toBeCloseTo(
      dysnomia.physicalRadiusKm / eris.physicalRadiusKm,
      12,
    );
  });

  it("keeps the physical Earth-Moon centre distance in both modes", () => {
    const earthPosition = getDisplayPosition(earth, "overview");
    const moonPosition = getDisplayPosition(moon, "overview");
    const trueEarthPosition = getDisplayPosition(earth, "true");
    const trueMoonPosition = getDisplayPosition(moon, "true");

    expect(earthPosition.distanceTo(moonPosition)).toBeCloseTo(0.3844, 6);
    expect(trueEarthPosition.distanceTo(trueMoonPosition)).toBeCloseTo(0.3844, 6);
  });

  it("expands low Earth spacecraft orbits only in Visual mode", () => {
    const date = new Date("2026-11-14T00:00:00Z");
    const positions = calculateSolarPositions(date);
    const iss = SOLAR_OBJECTS_BY_ID.get("iss")!;
    const resolve = (id: string) => positions.get(id);
    const earthPosition = getDisplayPosition(earth, "true", resolve);
    const trueDistance = getDisplayPosition(iss, "true", resolve).distanceTo(earthPosition);
    const visualDistance = getDisplayPosition(iss, "overview", resolve).distanceTo(earthPosition);

    expect(trueDistance).toBeGreaterThan(0);
    expect(visualDistance).toBeCloseTo(trueDistance * VISUAL_EARTH_SPACECRAFT_ORBIT_SCALE, 9);
  });

  it("keeps orbit centres and paths unchanged between size modes", () => {
    const date = new Date("2026-01-01T00:00:00Z");
    const positions = calculateSolarPositions(date);
    const offsets = calculateOrbitOffsetsById("moon", date, 128);
    const readableGuide = getDisplayOrbitGuide(moon, "overview", offsets, (id) =>
      positions.get(id),
    );
    const trueGuide = getDisplayOrbitGuide(moon, "true", offsets, (id) => positions.get(id));

    expect(readableGuide.centre.distanceTo(trueGuide.centre)).toBeLessThan(1e-12);
    readableGuide.points.forEach((point, index) => {
      expect(point.distanceTo(trueGuide.points[index])).toBeLessThan(1e-12);
    });
  });

  it("gives distant readable planets a minimum projected diameter without shrinking nearby ones", () => {
    const enlarged = getReadableRadius(0.15, 4_500, 62, 800, 8);
    const unchanged = getReadableRadius(0.15, 1, 62, 800, 8);

    expect(enlarged).toBeGreaterThan(20);
    expect(unchanged).toBe(0.15);
  });

  it("keeps distant Visual dwarf planets and candidates at half the planetary size", () => {
    const pluto = SOLAR_OBJECTS_BY_ID.get("pluto")!;
    const sedna = SOLAR_OBJECTS_BY_ID.get("sedna")!;
    const jupiter = SOLAR_OBJECTS_BY_ID.get("jupiter")!;
    const distance = 4_500;
    const fieldOfView = 62;
    const viewportHeight = 800;
    const dwarfRadius = getReadableRadius(
      getDisplayRadius(pluto, "overview"),
      distance,
      fieldOfView,
      viewportHeight,
      getVisualMinimumDiameterPixels(pluto),
    );
    const planetRadius = getReadableRadius(
      getDisplayRadius(jupiter, "overview"),
      distance,
      fieldOfView,
      viewportHeight,
      getVisualMinimumDiameterPixels(jupiter),
    );
    const candidateRadius = getReadableRadius(
      getDisplayRadius(sedna, "overview"),
      distance,
      fieldOfView,
      viewportHeight,
      getVisualMinimumDiameterPixels(sedna),
    );

    expect(VISUAL_DWARF_PLANET_MINIMUM_DIAMETER_PX).toBe(VISUAL_PLANET_MINIMUM_DIAMETER_PX / 2);
    expect(dwarfRadius).toBeCloseTo(planetRadius / 2, 12);
    expect(candidateRadius).toBeCloseTo(planetRadius / 2, 12);
    expect(getVisualTrailMinimumWidthPixels(pluto)).toBe(VISUAL_PLANET_TRAIL_MINIMUM_WIDTH_PX / 2);
    expect(getVisualTrailMinimumWidthPixels(sedna)).toBe(VISUAL_PLANET_TRAIL_MINIMUM_WIDTH_PX / 2);
    expect(getVisualTrailMinimumWidthPixels(jupiter)).toBe(VISUAL_PLANET_TRAIL_MINIMUM_WIDTH_PX);
    expect(getDisplayRadius(pluto, "true")).toBeCloseTo(pluto.physicalRadiusKm / 1_000_000, 12);
  });

  it("moves the Moon orbit guide with its Earth anchor", () => {
    const january = new Date("2026-01-01T00:00:00Z");
    const july = new Date("2026-07-01T00:00:00Z");
    const januaryPositions = calculateSolarPositions(january);
    const julyPositions = calculateSolarPositions(july);
    const januaryGuide = getDisplayOrbitGuide(
      moon,
      "overview",
      calculateOrbitOffsetsById("moon", january, 128),
      (id) => januaryPositions.get(id),
    );
    const julyGuide = getDisplayOrbitGuide(
      moon,
      "overview",
      calculateOrbitOffsetsById("moon", july, 128),
      (id) => julyPositions.get(id),
    );
    const januaryEarth = getDisplayPosition(earth, "overview", (id) => januaryPositions.get(id));
    const julyEarth = getDisplayPosition(earth, "overview", (id) => julyPositions.get(id));

    expect(januaryGuide.centre.distanceTo(januaryEarth)).toBeLessThan(1e-10);
    expect(julyGuide.centre.distanceTo(julyEarth)).toBeLessThan(1e-10);
    expect(januaryGuide.centre.distanceTo(julyGuide.centre)).toBeGreaterThan(250);
    expect(centroid(januaryGuide.points).length()).toBeLessThan(1e-10);
    expect(centroid(julyGuide.points).length()).toBeLessThan(1e-10);
  });

  it("expands each Visual satellite system with one safe shared scale", () => {
    const date = new Date("2026-10-26T00:00:00Z");
    const positions = calculateSolarPositions(date);
    const mars = SOLAR_OBJECTS_BY_ID.get("mars")!;
    const phobos = SOLAR_OBJECTS_BY_ID.get("phobos")!;
    const deimos = SOLAR_OBJECTS_BY_ID.get("deimos")!;
    const saturn = SOLAR_OBJECTS_BY_ID.get("saturn")!;
    const rhea = SOLAR_OBJECTS_BY_ID.get("rhea")!;
    const resolve = (id: string) => positions.get(id);

    expect(getVisualSatelliteOrbitScale(phobos)).toBe(getVisualSatelliteOrbitScale(deimos));
    expect(getVisualSatelliteOrbitScale(phobos)).toBeGreaterThan(1);
    expect(
      getDisplayPosition(mars, "overview", resolve).distanceTo(
        getDisplayPosition(phobos, "overview", resolve),
      ),
    ).toBeGreaterThan(getDisplayRadius(mars, "overview") + getDisplayRadius(phobos, "overview"));
    expect(
      getDisplayPosition(mars, "overview", resolve).distanceTo(
        getDisplayPosition(deimos, "overview", resolve),
      ),
    ).toBeGreaterThan(getDisplayRadius(mars, "overview") + getDisplayRadius(deimos, "overview"));
    expect(
      getDisplayPosition(saturn, "overview", resolve).distanceTo(
        getDisplayPosition(rhea, "overview", resolve),
      ),
    ).toBeGreaterThan(
      getDisplayRadius(saturn, "overview") * 2.15 + getDisplayRadius(rhea, "overview"),
    );
    expect(getDisplayOrbitRadius(phobos, "overview")).toBeGreaterThan(
      getDisplayOrbitRadius(phobos, "true"),
    );
  });

  it("keeps eccentric Visual moon orbits clear of their enlarged parent", () => {
    const date = new Date("2026-11-12T12:42:23Z");
    const positions = calculateSolarPositions(date);
    const gonggong = SOLAR_OBJECTS_BY_ID.get("gonggong")!;
    const xiangliu = SOLAR_OBJECTS_BY_ID.get("xiangliu")!;
    const guide = getDisplayOrbitGuide(
      xiangliu,
      "overview",
      calculateOrbitOffsetsById("xiangliu", date, 2_048),
      (id) => positions.get(id),
    );
    const minimumOrbitRadius = Math.min(...guide.points.map((point) => point.length()));

    expect(minimumOrbitRadius).toBeGreaterThan(
      getDisplayRadius(gonggong, "overview") + getDisplayRadius(xiangliu, "overview"),
    );
  });

  it("expands the whole Pluto system around its barycentre without overlap", () => {
    const date = new Date("2026-10-26T00:00:00Z");
    const positions = calculateSolarPositions(date);
    const pluto = SOLAR_OBJECTS_BY_ID.get("pluto")!;
    const charon = SOLAR_OBJECTS_BY_ID.get("charon")!;
    const resolve = (id: string) => positions.get(id);
    const scientificDistance = getDisplayPosition(pluto, "true", resolve).distanceTo(
      getDisplayPosition(charon, "true", resolve),
    );
    const visualDistance = getDisplayPosition(pluto, "overview", resolve).distanceTo(
      getDisplayPosition(charon, "overview", resolve),
    );

    expect(scientificDistance).toBeCloseTo(0.0196, 6);
    expect(getVisualSatelliteOrbitScale(pluto)).toBe(getVisualSatelliteOrbitScale(charon));
    expect(visualDistance).toBeCloseTo(scientificDistance * getVisualSatelliteOrbitScale(pluto), 6);
    expect(visualDistance).toBeGreaterThan(
      getDisplayRadius(pluto, "overview") + getDisplayRadius(charon, "overview"),
    );
    expect(getDisplayOrbitRadius(pluto, "overview")).toBe(getDisplayOrbitRadius(pluto, "true"));

    const scientificGuide = getDisplayOrbitGuide(
      pluto,
      "true",
      calculateOrbitOffsetsById("pluto", date, 64),
      resolve,
    );
    const visualGuide = getDisplayOrbitGuide(
      pluto,
      "overview",
      calculateOrbitOffsetsById("pluto", date, 64),
      resolve,
    );
    visualGuide.points.forEach((point, index) => {
      expect(point.distanceTo(scientificGuide.points[index])).toBeLessThan(1e-9);
    });
  });
});

function centroid(points: Vector3[]) {
  const result = new Vector3();
  for (const point of points.slice(0, -1)) result.add(point);
  return result.divideScalar(points.length - 1);
}
