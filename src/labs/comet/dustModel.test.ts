import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { cometState, makeDustSnapshot, propagateDust } from "./dustModel";

describe("67P dust dynamics", () => {
  it("returns the original state at release and follows the nucleus for beta zero", () => {
    const emitted = cometState(-60);
    const initial = propagateDust(emitted, 0, 0);
    expect(initial.position.distanceTo(emitted.position)).toBe(0);
    const dust = propagateDust(emitted, 80, 0);
    const comet = cometState(20);
    expect(dust.position.distanceTo(comet.position)).toBeLessThan(1e-10);
    expect(dust.velocity.distanceTo(comet.velocity)).toBeLessThan(1e-11);
  });

  it("pushes dust outward and depends on emission age and radiation pressure", () => {
    const emitted = cometState(-60);
    const reference = propagateDust(emitted, 60, 0).position;
    const weak = propagateDust(emitted, 60, 0.1).position.sub(reference);
    const strong = propagateDust(emitted, 60, 0.5).position.sub(reference);
    const outward = cometState(0).position.normalize();
    expect(weak.dot(outward)).toBeGreaterThan(0);
    expect(strong.dot(outward)).toBeGreaterThan(weak.dot(outward));
    expect(propagateDust(emitted, 0, 0.5).position.distanceTo(emitted.position)).toBe(0);
  });

  it("matches the pinned upstream solver for a 60-day non-planar grain", () => {
    const scale = 86400 / 1.495978707e11;
    const result = propagateDust(
      { position: new Vector3(1.3, 0, 0), velocity: new Vector3(0, 35000 * scale, 120 * scale) },
      60,
      0.3,
    );
    expect(
      result.position.distanceTo(
        new Vector3(1.107143821700504, 1.1574653882778527, 0.003968452759809782),
      ),
    ).toBeLessThan(1e-11);
    expect(
      result.velocity.distanceTo(
        new Vector3(-0.005696163033250731, 0.01778028920203948, 0.000060960991549849645),
      ),
    ).toBeLessThan(1e-12);
  });

  it("agrees with an independent numerical integration for a representative dust grain", () => {
    const initial = cometState(-60);
    const beta = 0.3;
    const mu = ((1.32712440018e20 * 86400 ** 2) / 1.495978707e11 ** 3) * (1 - beta);
    const acceleration = (r: Vector3) => r.clone().multiplyScalar(-mu / r.length() ** 3);
    const position = initial.position.clone();
    const velocity = initial.velocity.clone();
    const step = 0.01;
    for (let i = 0; i < 6000; i++) {
      velocity.addScaledVector(acceleration(position), step / 2);
      position.addScaledVector(velocity, step);
      velocity.addScaledVector(acceleration(position), step / 2);
    }
    const predicted = propagateDust(initial, 60, beta);
    expect(predicted.position.distanceTo(position)).toBeLessThan(1e-8);
    expect(predicted.velocity.distanceTo(velocity)).toBeLessThan(1e-9);
  });

  it("produces a reproducible finite 3D snapshot that changes with epoch", () => {
    const atPerihelion = makeDustSnapshot(0, 400);
    expect(atPerihelion).toEqual(makeDustSnapshot(0, 400));
    expect(Array.from(atPerihelion).every(Number.isFinite)).toBe(true);
    expect(Array.from(atPerihelion).some((value, index) => index % 3 === 2 && value !== 0)).toBe(
      true,
    );
    expect(atPerihelion).not.toEqual(makeDustSnapshot(80, 400));
  });
});
