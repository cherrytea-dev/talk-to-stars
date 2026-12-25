import { describe, expect, it } from "vitest";
import { Vector3 } from "three/webgpu";
import {
  alignFormationRemnant,
  formationPlanetBlend,
  formationSeparationView,
  formationSurfaceBlend,
  placeMercuryInAtlas,
} from "./atlasMercuryImpactScene";
import { alignImpactDensityBody } from "./mercuryImpactDensityMesh";

describe("Atlas formation epilogue", () => {
  const sun = new Vector3(1, 0, 3);
  const from = new Vector3(101, 2, 3);
  const orbit = new Vector3(-49, -1, 3);

  it("joins the outgoing remnant to the current Atlas position exactly", () => {
    const position = new Vector3();
    expect(placeMercuryInAtlas(from, orbit, sun, 0, position)).toEqual(from);
    expect(placeMercuryInAtlas(from, orbit, sun, 1, position)).toEqual(orbit);
  });

  it("keeps the remnant in the solar disk while transitioning around the Sun", () => {
    const position = placeMercuryInAtlas(from, orbit, sun, 0.5, new Vector3());
    expect(Math.hypot(position.x - sun.x, position.z - sun.z)).toBeCloseTo(75);
    expect(position.y).toBeCloseTo(0.5);
    expect(Math.abs(position.z - sun.z)).toBeCloseTo(75);
  });

  it("widens the view to 2.5× as the remnants separate, retaining Mercury follow", () => {
    expect(formationSeparationView(0.37, "venus", 2, 4)).toEqual({ pair: 0, extent: 2 });
    expect(formationSeparationView(0.57, "venus", 2, 4)).toEqual({ pair: 1, extent: 5 });
    expect(formationSeparationView(0.69, "venus", 2, 20)).toEqual({ pair: 0, extent: 5 });
    expect(formationSeparationView(0.69, "mercury", 2, 20)).toEqual({ pair: 0, extent: 5 });
  });

  it("keeps the two moving Mercury surfaces and the follow target on the same centre", () => {
    const solverCore = new Vector3(15, 1, -3);
    const displacement = new Vector3(2, 0, 1);
    const remnantCenter = new Vector3(17.2, 1.1, -2.05);
    for (const blend of [0, 0.1, 0.5, 0.9, 1]) {
      const core = solverCore.clone();
      const drift = displacement.clone();
      const remnantOffset = new Vector3();
      alignFormationRemnant(core, remnantCenter, drift, blend, remnantOffset);
      const expected = solverCore.clone().add(displacement).lerp(remnantCenter, blend);
      expect(core.distanceTo(expected)).toBeLessThan(1e-10);
      expect(solverCore.clone().add(drift).distanceTo(core)).toBeLessThan(1e-10);
      expect(remnantCenter.clone().add(remnantOffset).distanceTo(core)).toBeLessThan(1e-10);
    }
  });

  it("dissolves to the Atlas planets after rounding and before orbital transfer", () => {
    expect(formationPlanetBlend(0.35)).toBe(0);
    expect(formationPlanetBlend(0.5)).toBeCloseTo(0.5);
    expect(formationPlanetBlend(0.65)).toBe(1);
    expect(formationPlanetBlend(0.68)).toBe(1);
  });

  it("retains the approach surfaces at the first solver frame, then eases the overlap", () => {
    expect(formationSurfaceBlend(0, 0).approach).toBe(0);
    expect(formationSurfaceBlend(0.0425, 0).approach).toBeCloseTo(0.5);
    expect(formationSurfaceBlend(0.085, 0).approach).toBe(1);
  });

  it("continues the hot surface while the remnant takes over and grows a crust", () => {
    expect(formationSurfaceBlend(0.64665, 0.045)).toEqual({ approach: 1, remnant: 0, crust: 0 });
    const overlap = formationSurfaceBlend(0.68, 0.1425);
    expect(overlap.remnant).toBeCloseTo(0.5);
    expect(overlap.crust).toBeLessThan(0.03);
    const aftermath = formationSurfaceBlend(0.72, 0.24);
    expect(aftermath.remnant).toBe(1);
    expect(aftermath.crust).toBeGreaterThan(overlap.crust);
    expect(formationSurfaceBlend(0.87, 0.64).crust).toBe(1);
  });

  it("keeps a translating molten surface on its core when a mesh is late or replaced", () => {
    const liveCore = new Vector3(15, -3, 5);
    const localSurface = new Vector3(0.7, 0, 0.2);
    const velocity = new Vector3(6, -2, 1);
    for (const [sampleCore, cappedAge] of [
      [new Vector3(12, -2, 4), 0.1],
      [new Vector3(14.8, -2.9, 5), 0.02],
    ] as const) {
      const offset = alignImpactDensityBody(liveCore, sampleCore, velocity, cappedAge, new Vector3());
      const surface = sampleCore.clone().add(localSurface).addScaledVector(velocity, cappedAge).add(offset);
      expect(surface.distanceTo(liveCore.clone().add(localSurface))).toBeLessThan(1e-10);
    }
  });
});
