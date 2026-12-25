import { Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";
import {
  getGalacticCentrePosition,
  GALACTIC_CENTRE_RA_DEGREES,
  GALACTIC_CENTRE_DEC_DEGREES,
} from "../cosmos/galacticReference";
import { icrsDistanceToDisplayPosition } from "../stellar/coordinates";
import {
  GALACTIC_CENTRE_CATALOG,
  getSelectedGalacticCentreOrbit,
  getGalacticCentrePotential,
  getGalacticCentreOrbitAdmissionIssues,
} from "./galacticCentreCatalog";
import {
  createGalacticCentreOrbitProvider,
  galacticCentreJulianYearToTimeMs,
  galacticCentreSkyOffsetToWorld,
  orientGalacticCentreOrbitPoint,
} from "./galacticCentreOrbits";
import {
  GALACTIC_CENTRE_SYSTEM_ID,
  materializeGalacticCentreSystem,
} from "./galacticCentreSystems";
import { evaluateCataloguedTopologyOffsets } from "../stellar/cataloguedTopologyMotion";

const vector = (p: { xAu: number; yAu: number; zAu: number }) => new Vector3(p.xAu, p.yAu, p.zAu);
describe("Galactic-centre orbit coordinates and motion", () => {
  const potential = GALACTIC_CENTRE_CATALOG.potentials[0];
  const solution = getSelectedGalacticCentreOrbit(GALACTIC_CENTRE_CATALOG.stars[0])!;
  it("converts angular size with the solution's R0, and derives the expected S2 period", () => {
    const provider = createGalacticCentreOrbitProvider(solution, potential);
    expect(provider.semimajorAxisAu).toBeCloseTo(1034.21115, 7);
    expect(provider.orbitalPeriodDays / 365.25).toBeGreaterThan(16);
    expect(provider.orbitalPeriodDays / 365.25).toBeLessThan(16.1);
    expect(galacticCentreJulianYearToTimeMs(2000)).toBe(Date.UTC(2000, 0, 1, 12));
  });
  it("keeps east, north and line-of-sight signs in the renderer's ICRS conversion", () => {
    const east = vector(galacticCentreSkyOffsetToWorld(1, 0, 0));
    const north = vector(galacticCentreSkyOffsetToWorld(0, 1, 0));
    const away = vector(galacticCentreSkyOffsetToWorld(0, 0, 1));
    const derivative = (ra: number, dec: number) =>
      icrsDistanceToDisplayPosition(ra, dec, 1)
        .sub(
          icrsDistanceToDisplayPosition(GALACTIC_CENTRE_RA_DEGREES, GALACTIC_CENTRE_DEC_DEGREES, 1),
        )
        .normalize();
    expect(
      east.dot(derivative(GALACTIC_CENTRE_RA_DEGREES + 1e-5, GALACTIC_CENTRE_DEC_DEGREES)),
    ).toBeCloseTo(1, 10);
    expect(
      north.dot(derivative(GALACTIC_CENTRE_RA_DEGREES, GALACTIC_CENTRE_DEC_DEGREES + 1e-5)),
    ).toBeCloseTo(1, 10);
    expect(away.dot(getGalacticCentrePosition().normalize())).toBeCloseTo(1, 12);
    expect(east.clone().cross(north).dot(away)).toBeCloseTo(1, 12);
  });
  it("measures node PA from north to east and makes its ascending crossing recede", () => {
    const orientation = {
      ...solution,
      ascendingNodeDegrees: { ...solution.ascendingNodeDegrees!, value: 0 },
      inclinationDegrees: { ...solution.inclinationDegrees!, value: 90 },
      argumentPericentreDegrees: { ...solution.argumentPericentreDegrees!, value: 0 },
    };
    const node = vector(orientGalacticCentreOrbitPoint(orientation, 1, 0));
    const next = vector(orientGalacticCentreOrbitPoint(orientation, 1, 0.01));
    expect(node.distanceTo(vector(galacticCentreSkyOffsetToWorld(0, 1, 0)))).toBeLessThan(1e-12);
    expect(next.sub(node).dot(getGalacticCentrePosition().normalize())).toBeGreaterThan(0);
    const eastNode = vector(
      orientGalacticCentreOrbitPoint(
        {
          ...orientation,
          ascendingNodeDegrees: { ...orientation.ascendingNodeDegrees, value: 90 },
        },
        1,
        0,
      ),
    );
    expect(eastNode.distanceTo(vector(galacticCentreSkyOffsetToWorld(1, 0, 0)))).toBeLessThan(
      1e-12,
    );
  });
  it("reaches the published pericentre epochs, preserves size and returns after a full period", () => {
    for (const star of GALACTIC_CENTRE_CATALOG.stars) {
      const orbit = getSelectedGalacticCentreOrbit(star)!;
      const calibration = getGalacticCentrePotential(orbit)!;
      if (getGalacticCentreOrbitAdmissionIssues(orbit, calibration).length) continue;
      const provider = createGalacticCentreOrbitProvider(orbit, calibration);
      const epoch = galacticCentreJulianYearToTimeMs(orbit.pericentreJulianYear!.value);
      const start = vector(provider.evaluate(epoch));
      const end = vector(provider.evaluate(epoch + provider.orbitalPeriodDays * 86_400_000));
      const apo = vector(provider.evaluate(epoch + provider.orbitalPeriodDays * 43_200_000));
      expect(start.length()).toBeCloseTo(
        provider.semimajorAxisAu * (1 - orbit.eccentricity!.value),
        7,
      );
      expect(apo.length()).toBeCloseTo(
        provider.semimajorAxisAu * (1 + orbit.eccentricity!.value),
        7,
      );
      expect(start.distanceTo(end)).toBeLessThan(1e-7);
      expect(() => provider.evaluate(NaN)).toThrow();
    }
  });
  it("uses the same physical positions for runtime, picking and sampled orbit guides", () => {
    const system = materializeGalacticCentreSystem(GALACTIC_CENTRE_SYSTEM_ID)!;
    const epoch = galacticCentreJulianYearToTimeMs(solution.pericentreJulianYear!.value);
    const offsets = system.evaluateOffsets!(system.topology, epoch);
    const path = system.orbitPaths!.get("orbit-gc-s2")!;
    expect(vector(offsets.get("gc-s2")!).distanceTo(vector(path[0]))).toBeLessThan(1e-9);
    expect(vector(path[0]).distanceTo(vector(path.at(-1)!))).toBeLessThan(1e-9);
    expect(offsets.get(system.topology.rootNodeId)).toEqual({ xAu: 0, yAu: 0, zAu: 0 });
    expect(() => evaluateCataloguedTopologyOffsets(system.topology, epoch)).toThrow(
      "reference-frame-aware provider",
    );
  });
});
