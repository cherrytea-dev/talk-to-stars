import { describe, expect, it } from "vitest";

import { AU_KM } from "./solarCatalog";
import {
  CHARON_GM_KM3_S2,
  PLUTO_BARYCENTER_ID,
  PLUTO_CHARON_SEPARATION_KM,
  PLUTO_GM_KM3_S2,
} from "./minorOrbitCatalog";
import {
  calculateOrbitOffsetsById,
  calculatePlanetPositionById,
  calculateSolarPositions,
  toJulianDate,
} from "./jplApproximate";

describe("JPL approximate planetary model", () => {
  it("uses the J2000 Julian epoch", () => {
    expect(toJulianDate(new Date("2000-01-01T12:00:00.000Z"))).toBe(2_451_545);
  });

  it("returns deterministic heliocentric positions in plausible orbital ranges", () => {
    const date = new Date("2026-01-01T00:00:00.000Z");
    const first = calculateSolarPositions(date);
    const second = calculateSolarPositions(date);
    const earth = first.get("earth")!;
    const neptune = first.get("neptune")!;

    expect(first).toEqual(second);
    expect(length(earth) / AU_KM).toBeGreaterThan(0.98);
    expect(length(earth) / AU_KM).toBeLessThan(1.02);
    expect(length(neptune) / AU_KM).toBeGreaterThan(29);
    expect(length(neptune) / AU_KM).toBeLessThan(31);
  });

  it("moves Earth reproducibly between dates", () => {
    const january = calculatePlanetPositionById("earth", new Date("2026-01-01T00:00:00Z"))!;
    const july = calculatePlanetPositionById("earth", new Date("2026-07-01T00:00:00Z"))!;

    expect(distance(january, july) / AU_KM).toBeGreaterThan(1.9);
  });

  it("matches a JPL Horizons Earth-Moon barycentre control point within the published scale", () => {
    // Horizons DE441, Sun-centred Ecliptic J2000 vector at 2000-01-01 00:00 TDB.
    const horizons = [-25_214_788.19505877, 144_924_980.5618538, -172.2419584468007];
    const approximate = calculatePlanetPositionById("earth", new Date("2000-01-01T00:00:00.000Z"))!;

    expect(distance(approximate, horizons)).toBeLessThan(10_000);
  });

  it("builds a closed, inclined and non-circular orbit from the same elements", () => {
    const path = calculateOrbitOffsetsById("mercury", new Date("2026-01-01T00:00:00Z"), 256);
    const radii = path.map(length);

    expect(path).toHaveLength(257);
    expect(distance(path[0], path.at(-1)!)).toBeLessThan(0.001);
    expect((Math.max(...radii) - Math.min(...radii)) / AU_KM).toBeGreaterThan(0.15);
    expect(Math.max(...path.map((point) => Math.abs(point[2])))).toBeGreaterThan(1_000_000);
  });

  it("keeps the calculated planet position on its generated orbit guide", () => {
    const date = new Date("2026-10-26T00:00:00Z");
    const mars = calculatePlanetPositionById("mars", date)!;
    const path = calculateOrbitOffsetsById("mars", date, 360);
    const distanceToGuide = Math.min(
      ...path
        .slice(0, -1)
        .map((start, index) => pointToSegmentDistance(mars, start, path[index + 1])),
    );

    expect(distanceToGuide).toBeLessThan(20_000);
  });

  it("keeps the Moon orbit explicitly local to Earth", () => {
    const path = calculateOrbitOffsetsById("moon", new Date("2026-10-26T00:00:00Z"), 128);
    const centroid = [0, 1, 2].map(
      (axis) => path.slice(0, -1).reduce((sum, point) => sum + point[axis], 0) / 128,
    );

    expect(Math.hypot(...centroid)).toBeLessThan(0.001);
    for (const offset of path) expect(length(offset)).toBeCloseTo(384_400, 5);
  });

  it("propagates key moons around their parent bodies", () => {
    const date = new Date("2026-10-26T00:00:00Z");
    const positions = calculateSolarPositions(date);
    const jupiter = positions.get("jupiter")!;
    const ganymede = positions.get("ganymede")!;
    const neptune = positions.get("neptune")!;
    const triton = positions.get("triton")!;

    expect(distance(jupiter, ganymede)).toBeGreaterThan(1_060_000);
    expect(distance(jupiter, ganymede)).toBeLessThan(1_080_000);
    expect(distance(neptune, triton)).toBeCloseTo(354_800, -1);
  });

  it("keeps Titan prograde and Triton retrograde", () => {
    const date = new Date("2026-10-26T00:00:00Z");
    const titanPath = calculateOrbitOffsetsById("titan", date, 128);
    const tritonPath = calculateOrbitOffsetsById("triton", date, 128);
    const angularMomentumZ = (path: readonly (readonly number[])[]) =>
      path[0][0] * path[1][1] - path[0][1] * path[1][0];

    expect(angularMomentumZ(titanPath)).toBeGreaterThan(0);
    expect(angularMomentumZ(tritonPath)).toBeLessThan(0);
  });

  it("uses the JPL local reference plane instead of the legacy ecliptic placeholder", () => {
    const titanPath = calculateOrbitOffsetsById("titan", new Date("2000-01-01T12:00:00Z"), 128);
    const normal = normalizedCross(titanPath[0], titanPath[32]);

    // Saturn's Laplace plane is tilted by about 27 degrees to the ecliptic.
    // The legacy placeholder incorrectly put Titan almost in the ecliptic itself.
    expect(Math.abs(normal[2])).toBeGreaterThan(0.87);
    expect(Math.abs(normal[2])).toBeLessThan(0.9);
  });

  it("keeps compact small-body positions on their generated guides", () => {
    const date = new Date("2026-10-26T00:00:00Z");
    const ceres = calculateSolarPositions(date).get("ceres")!;
    const path = calculateOrbitOffsetsById("ceres", date, 720);
    const distanceToGuide = Math.min(
      ...path
        .slice(0, -1)
        .map((start, index) => pointToSegmentDistance(ceres, start, path[index + 1])),
    );

    expect(path).toHaveLength(721);
    expect(distanceToGuide).toBeLessThan(5_000);
  });

  it("anchors Sedna's highly eccentric guide at its propagated position", () => {
    const date = new Date("2026-11-09T00:00:00Z");
    const sedna = calculateSolarPositions(date).get("sedna")!;
    const path = calculateOrbitOffsetsById("sedna", date, 2_048);

    expect(distance(sedna, path[0])).toBeLessThan(0.001);
    expect(distance(path[0], path.at(-1)!)).toBeLessThan(0.001);

    const incoming = path[0].map((value, axis) => value - path.at(-2)![axis]);
    const outgoing = path[1].map((value, axis) => value - path[0][axis]);
    expect(cosineSimilarity(incoming, outgoing)).toBeGreaterThan(0.9999);
  });

  it("models Pluto and Charon around their common external barycentre", () => {
    const positions = calculateSolarPositions(new Date("2026-10-26T00:00:00Z"));
    const barycentre = positions.get(PLUTO_BARYCENTER_ID)!;
    const pluto = positions.get("pluto")!;
    const charon = positions.get("charon")!;

    expect(distance(pluto, charon)).toBeCloseTo(PLUTO_CHARON_SEPARATION_KM, 5);
    expect(distance(pluto, barycentre)).toBeGreaterThan(1_188.3);
    for (let axis = 0; axis < 3; axis += 1) {
      const weightedOffset =
        (pluto[axis] - barycentre[axis]) * PLUTO_GM_KM3_S2 +
        (charon[axis] - barycentre[axis]) * CHARON_GM_KM3_S2;
      expect(Math.abs(weightedOffset)).toBeLessThan(0.001);
    }
    expect(length(barycentre) / AU_KM).toBeGreaterThan(29);
    expect(length(barycentre) / AU_KM).toBeLessThan(50);
  });

  it("places all four small Pluto moons around the system barycentre", () => {
    const positions = calculateSolarPositions(new Date("2026-10-26T00:00:00Z"));
    const barycentre = positions.get(PLUTO_BARYCENTER_ID)!;

    for (const [id, expectedRadius] of [
      ["styx", 43_200],
      ["nix", 49_300],
      ["kerberos", 58_300],
      ["hydra", 65_200],
    ] as const) {
      const radius = distance(positions.get(id)!, barycentre);
      expect(radius).toBeGreaterThan(expectedRadius * 0.96);
      expect(radius).toBeLessThan(expectedRadius * 1.04);
    }
  });
});

function length(vector: readonly number[]) {
  return Math.hypot(...vector);
}

function distance(a: readonly number[], b: readonly number[]) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function cosineSimilarity(a: readonly number[], b: readonly number[]) {
  return a.reduce((sum, value, index) => sum + value * b[index], 0) / (length(a) * length(b));
}

function normalizedCross(a: readonly number[], b: readonly number[]) {
  const cross = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const magnitude = length(cross);
  return cross.map((value) => value / magnitude);
}

function pointToSegmentDistance(
  point: readonly number[],
  start: readonly number[],
  end: readonly number[],
) {
  const segment = end.map((value, index) => value - start[index]);
  const fromStart = point.map((value, index) => value - start[index]);
  const segmentLengthSquared = segment.reduce((sum, value) => sum + value * value, 0);
  const projection = Math.min(
    1,
    Math.max(
      0,
      fromStart.reduce((sum, value, index) => sum + value * segment[index], 0) /
        segmentLengthSquared,
    ),
  );
  const closest = start.map((value, index) => value + segment[index] * projection);
  return distance(point, closest);
}
