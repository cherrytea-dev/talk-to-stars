import { describe, expect, it } from "vitest";

import { calculatePlanetPositionById } from "./jplApproximate";
import {
  ORBITAL_OBSERVATORY_OBJECTS,
  ORBITAL_OBSERVATORY_SNAPSHOT_ISO,
} from "./orbitalObservatoryCatalog";
import { getSpacecraftState, type SpacecraftId } from "./spacecraftEphemeris";

describe("orbital observatory catalog", () => {
  it("adds ISS, Hubble, and Webb as sourced human-made objects", () => {
    expect(ORBITAL_OBSERVATORY_OBJECTS.map(({ id }) => id)).toEqual(["iss", "hubble", "jwst"]);

    for (const object of ORBITAL_OBSERVATORY_OBJECTS) {
      expect(object.type).toBe("spacecraft");
      expect(object.sources.some(({ url }) => url.includes("ssd.jpl.nasa.gov"))).toBe(true);
      expect(object.sources.some(({ url }) => url.includes("nasa.gov"))).toBe(true);
    }
  });

  it("keeps the three observatories compact and ordered by their broad physical span", () => {
    expect(
      Object.fromEntries(
        ORBITAL_OBSERVATORY_OBJECTS.map(({ id, overviewRadius }) => [id, overviewRadius]),
      ),
    ).toEqual({ iss: 0.008, hubble: 0.004, jwst: 0.006 });
  });

  it("anchors every catalog snapshot to the bundled ephemeris", () => {
    const timeMs = Date.parse(ORBITAL_OBSERVATORY_SNAPSHOT_ISO);
    for (const object of ORBITAL_OBSERVATORY_OBJECTS) {
      expect(object.physicalPositionKm).toEqual(
        getSpacecraftState(object.id as SpacecraftId, timeMs)?.positionKm,
      );
    }
  });

  it("keeps Webb near the Sun-Earth L2 distance while ISS and Hubble stay near Earth", () => {
    const snapshot = new Date(ORBITAL_OBSERVATORY_SNAPSHOT_ISO);
    const earth = calculatePlanetPositionById("earth", snapshot)!;
    const earthDistance = (object: (typeof ORBITAL_OBSERVATORY_OBJECTS)[number]) =>
      Math.hypot(
        object.physicalPositionKm[0] - earth[0],
        object.physicalPositionKm[1] - earth[1],
        object.physicalPositionKm[2] - earth[2],
      );

    expect(earthDistance(ORBITAL_OBSERVATORY_OBJECTS[0])).toBeGreaterThan(6_600);
    expect(earthDistance(ORBITAL_OBSERVATORY_OBJECTS[0])).toBeLessThan(7_000);
    expect(earthDistance(ORBITAL_OBSERVATORY_OBJECTS[1])).toBeGreaterThan(6_600);
    expect(earthDistance(ORBITAL_OBSERVATORY_OBJECTS[1])).toBeLessThan(7_200);
    expect(earthDistance(ORBITAL_OBSERVATORY_OBJECTS[2])).toBeGreaterThan(1_000_000);
    expect(earthDistance(ORBITAL_OBSERVATORY_OBJECTS[2])).toBeLessThan(2_000_000);
  });

  it("keeps Webb at the L2 radial distance with a transverse halo-orbit offset", () => {
    const snapshot = new Date(ORBITAL_OBSERVATORY_SNAPSHOT_ISO);
    const earth = calculatePlanetPositionById("earth", snapshot)!;
    const webb = ORBITAL_OBSERVATORY_OBJECTS[2].physicalPositionKm;
    const earthToWebb = webb.map((coordinate, axis) => coordinate - earth[axis]);
    const dot = earth.reduce((sum, coordinate, axis) => sum + coordinate * earthToWebb[axis], 0);
    const radialDistance = dot / Math.hypot(...earth);
    const transverseDistance = Math.sqrt(Math.hypot(...earthToWebb) ** 2 - radialDistance ** 2);

    expect(radialDistance).toBeGreaterThan(1_300_000);
    expect(radialDistance).toBeLessThan(1_700_000);
    expect(transverseDistance).toBeGreaterThan(300_000);
    expect(transverseDistance).toBeLessThan(900_000);
  });
});
