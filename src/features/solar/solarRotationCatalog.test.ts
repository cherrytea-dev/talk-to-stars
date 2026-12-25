import { Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { equatorialToRendererEcliptic } from "./solarVisualCatalog";
import {
  hasSolarRotationAxis,
  solarRotationPole,
  SOLAR_ROTATIONS,
  synchronousRotation,
} from "./solarRotationCatalog";

describe("solar rotation models", () => {
  it("preserves measured poles and periods for the investigated bodies", () => {
    expect(SOLAR_ROTATIONS.haumea.periodHours).toBeCloseTo(3.91531);
    expect(
      solarRotationPole("haumea")?.distanceTo(equatorialToRendererEcliptic(282.9, -9.7)),
    ).toBeLessThan(1e-10);
    for (const id of [
      "vesta",
      "pallas",
      "hygiea",
      "phobos",
      "deimos",
      "io",
      "europa",
      "ganymede",
      "callisto",
      "enceladus",
      "rhea",
      "titan",
      "iapetus",
      "titania",
      "triton",
      "styx",
      "nix",
      "kerberos",
      "hydra",
    ]) {
      expect(SOLAR_ROTATIONS[id]?.periodHours).toBeGreaterThan(0);
      expect(hasSolarRotationAxis(id)).toBe(true);
    }
  });

  it("does not present an arbitrary pole as measured for period-only bodies", () => {
    for (const id of ["eris", "makemake", "quaoar"]) {
      expect(SOLAR_ROTATIONS[id].periodHours).toBeGreaterThan(0);
      expect(solarRotationPole(id)).toBeUndefined();
      expect(hasSolarRotationAxis(id)).toBe(false);
    }
    expect(hasSolarRotationAxis("earth")).toBe(true);
  });

  it("keeps the synchronous meridian facing the parent as it moves", () => {
    const pole = new Vector3(0, 1, 0);
    for (const direction of [
      new Vector3(1, 0.1, 0),
      new Vector3(0, -0.1, 1),
      new Vector3(-1, 0, 0),
    ]) {
      const orientation = synchronousRotation(pole, direction)!;
      expect(new Vector3(0, 1, 0).applyQuaternion(orientation).distanceTo(pole)).toBeLessThan(
        1e-10,
      );
      const projected = direction.clone().setY(0).normalize();
      expect(new Vector3(1, 0, 0).applyQuaternion(orientation).distanceTo(projected)).toBeLessThan(
        1e-10,
      );
    }
    expect(synchronousRotation(pole, pole)).toBeUndefined();
  });

  it("includes Triton's substantial pole precession", () => {
    const pole = solarRotationPole("triton", 0)!;
    expect(pole.distanceTo(equatorialToRendererEcliptic(299.36, 41.17))).toBeGreaterThan(0.2);
    expect(pole.distanceTo(solarRotationPole("triton", 36525)!)).toBeGreaterThan(0.1);
  });
});
