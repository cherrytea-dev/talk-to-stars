import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  getLocalVolumePilotPosition,
  LOCAL_VOLUME_PILOT_OBJECTS,
  LOCAL_VOLUME_PILOT_SOURCES,
} from "./localVolumePilotCatalog";

describe("local volume pilot catalogue", () => {
  it("keeps the first runtime slice compact and source-backed", () => {
    expect(LOCAL_VOLUME_PILOT_OBJECTS).toHaveLength(17);
    expect(new Set(LOCAL_VOLUME_PILOT_OBJECTS.map((object) => object.id)).size).toBe(17);
    expect(LOCAL_VOLUME_PILOT_OBJECTS.every((object) => object.sourceIds.length > 0)).toBe(true);
    expect(LOCAL_VOLUME_PILOT_SOURCES.map((source) => source.id)).toEqual([
      "ungc",
      "rc3",
      "skyview",
      "ned",
      "virgo-sbf",
      "fornax-sbf",
    ]);
  });

  it("preserves catalogue radial distances in the J2000 Cartesian projection", () => {
    for (const object of LOCAL_VOLUME_PILOT_OBJECTS) {
      const [x, y, z] = getLocalVolumePilotPosition(object);
      expect(Math.hypot(x, y, z)).toBeCloseTo(object.distanceMpc, 8);
    }
  });

  it("contains both nearby-galaxy context and explicit L6 gateways", () => {
    expect(LOCAL_VOLUME_PILOT_OBJECTS.filter((object) => object.kind !== "cluster").length).toBe(
      15,
    );
    expect(
      LOCAL_VOLUME_PILOT_OBJECTS.filter((object) => object.kind === "cluster").map(
        (object) => object.name,
      ),
    ).toEqual(["Virgo Cluster", "Fornax Cluster"]);
  });

  it("uses measured morphology and reproducible survey plates for external galaxies", () => {
    const observed = LOCAL_VOLUME_PILOT_OBJECTS.filter(
      (object) => object.representation === "observed-cutout",
    );
    expect(observed).toHaveLength(14);
    expect(new Set(observed.map((object) => object.observation?.imagePath)).size).toBe(14);
    for (const object of observed) {
      expect(object.morphology?.physicalMajorKpc).toBeGreaterThan(0);
      expect(object.morphology?.axisRatio).toBeGreaterThan(0);
      expect(object.morphology?.axisRatio).toBeLessThanOrEqual(1);
      expect(object.morphology?.positionAngleDegrees).toBeGreaterThanOrEqual(0);
      expect(object.observation?.fieldOfViewDegrees).toBeCloseTo(
        ((object.morphology?.angularMajorArcminutes ?? 0) / 60) * 1.35,
        8,
      );
      expect(existsSync(resolve("public", object.observation!.imagePath.slice(1)))).toBe(true);
    }

    const manifest = JSON.parse(
      readFileSync(resolve("public/assets/local-volume-pilot/manifest.json"), "utf8"),
    ) as { assets: Array<{ id: string; sha256: string }> };
    expect(manifest.assets.map((asset) => asset.id)).toEqual(observed.map((object) => object.id));
    expect(manifest.assets.every((asset) => /^[a-f0-9]{64}$/.test(asset.sha256))).toBe(true);
  });

  it("does not mislabel the Milky Way or cluster gateways as external photographs", () => {
    const milkyWay = LOCAL_VOLUME_PILOT_OBJECTS.find((object) => object.name === "Milky Way");
    expect(milkyWay?.representation).toBe("derived-model");
    expect(milkyWay?.observation).toBeUndefined();
    expect(
      LOCAL_VOLUME_PILOT_OBJECTS.filter((object) => object.kind === "cluster").every(
        (object) => object.representation === "cluster-gateway" && object.observation == null,
      ),
    ).toBe(true);
  });
});
