import { describe, expect, it } from "vitest";
import { Vector3 } from "three/webgpu";

import {
  LOCAL_GROUP_RUNTIME_OBJECTS,
  LOCAL_GROUP_RUNTIME_GALAXIES_BY_ID,
} from "./localGroupRuntimeGalaxyCatalog";
import { LOCAL_GROUP_OBJECTS } from "../cosmos/localGroupCatalog";
import { icrsDistanceToDisplayPosition } from "../stellar/coordinates";
import { CLUSTER_SCALE_GALAXIES } from "./clusterScaleCatalog";
import { LOCAL_VOLUME_GALAXIES } from "./localVolumeRuntimeCatalog";
import {
  getGalaxyReconstructionBlend,
  getGalaxyReconstructionOrientation,
  getGalaxyReconstructionProfile,
  sampleGalaxyReconstruction,
} from "./galaxyReconstruction";

const m81 = LOCAL_VOLUME_GALAXIES.find((entry) => entry.id === "m81-pilot")!;

describe("catalogue-constrained galaxy reconstruction", () => {
  it("gives only Andromeda a high-detail, ring-constrained model without changing catalogue geometry", () => {
    const object = LOCAL_GROUP_OBJECTS.find((galaxy) => galaxy.id === "andromeda-galaxy")!;
    const original = JSON.stringify(object);
    const profile = getGalaxyReconstructionProfile(object)!;
    expect(profile).toMatchObject({
      detailLevel: "high",
      diameterParsecs: object.majorDiameterParsecs,
      positionAngleDegrees: object.positionAngleDegrees,
      geometryBasis: "disk-inclination",
      starFormingRing: { radius: 10_000 / object.majorDiameterParsecs },
    });
    const samples = sampleGalaxyReconstruction(profile);
    let young = 0,
      ring = 0,
      spokeCos = 0,
      spokeSin = 0;
    for (let index = 0; index < samples.components.length; index++) {
      if (samples.components[index] !== 2) continue;
      young++;
      const radius = Math.hypot(samples.positions[index * 3], samples.positions[index * 3 + 1]);
      if (Math.abs(radius - profile.starFormingRing!.radius) < 0.04) {
        ring++;
        const angle = Math.atan2(samples.positions[index * 3 + 1], samples.positions[index * 3]);
        spokeCos += Math.cos(7 * angle);
        spokeSin += Math.sin(7 * angle);
      }
    }
    expect(ring / young).toBeGreaterThan(0.7);
    // The old sin(7θ) azimuth warp folded the sampling distribution into
    // seven bright radial needles. Test the generated light, not just its budget.
    expect(Math.hypot(spokeCos, spokeSin) / ring).toBeLessThan(0.05);
    for (const other of [
      ...LOCAL_VOLUME_GALAXIES,
      ...LOCAL_GROUP_OBJECTS.filter((galaxy) => galaxy.id !== object.id),
    ])
      expect(getGalaxyReconstructionProfile(other)?.detailLevel).toBeUndefined();
    expect(JSON.stringify(object)).toBe(original);
  });
  it("keeps diffuse Sagittarius much fainter than the Clouds without shrinking its measured half-light radius", () => {
    const sgr = LOCAL_GROUP_RUNTIME_GALAXIES_BY_ID.get("mcconnachie-sagittarius-dsph")!;
    const profile = getGalaxyReconstructionProfile(sgr)!;
    expect(profile.diameterParsecs).toBe(5174);
    expect(profile.extentScale).toBe(3);
    expect(profile.lightScale).toBeGreaterThan(0);
    for (const id of ["large-magellanic-cloud", "small-magellanic-cloud"]) {
      const cloud = getGalaxyReconstructionProfile(LOCAL_GROUP_OBJECTS.find((g) => g.id === id)!)!;
      expect(cloud.lightScale).toBeGreaterThan(profile.lightScale * 8);
      expect(cloud.lightScale).toBeLessThan(0.35);
    }
    expect(getGalaxyReconstructionProfile(m81)!.lightScale).toBe(1);
  });

  it("covers every external galaxy in the Local Group, Local Volume and cluster censuses", () => {
    const objects = [
      ...LOCAL_VOLUME_GALAXIES,
      ...CLUSTER_SCALE_GALAXIES,
      ...LOCAL_GROUP_RUNTIME_OBJECTS,
      ...LOCAL_GROUP_OBJECTS.filter((galaxy) => galaxy.id !== "milky-way"),
    ];
    const unhandled = objects
      .filter((object) => getGalaxyReconstructionProfile(object) == null)
      .map((object) => object.id);
    expect(unhandled).toEqual([]);
    expect(objects).toHaveLength(689);
    expect(CLUSTER_SCALE_GALAXIES).toHaveLength(86);
    expect(LOCAL_VOLUME_GALAXIES).toHaveLength(502);
  });

  it("renders all cluster members without promoting marker sizes or assumed axes into measurements", () => {
    const original = JSON.stringify(CLUSTER_SCALE_GALAXIES);
    const profiles = CLUSTER_SCALE_GALAXIES.map((object) =>
      getGalaxyReconstructionProfile(object)!,
    );
    expect(new Set(profiles.map((profile) => profile.morphology))).toEqual(
      new Set(["elliptical", "lenticular", "spiral", "barred-spiral", "irregular"]),
    );
    for (const profile of profiles) {
      expect(profile).toHaveProperty("lightScale", 1);
      expect(profile.sizeBasis).toBe("illustrative-size-proxy");
      expect(profile.projectedShapeBasis).toBe("assumed");
      expect(profile.orientationBasis).toBe("assumed-position-angle");
      expect(profile.diameterParsecs).toBeGreaterThanOrEqual(18_000);
      const samples = sampleGalaxyReconstruction(profile, 128);
      expect([...samples.positions].every(Number.isFinite)).toBe(true);
    }
    expect(JSON.stringify(CLUSTER_SCALE_GALAXIES)).toBe(original);
  });

  it.each([
    ["E0", "elliptical"],
    ["E7 / S017", "elliptical"],
    ["S017 / E7", "lenticular"],
    ["RSB025", "lenticular"],
    ["SBbc(s)I", "barred-spiral"],
    ["Sa", "spiral"],
    ["Amorphu", "irregular"],
  ])("uses the primary catalogue class %s as %s", (classification, morphology) => {
    const object = CLUSTER_SCALE_GALAXIES.find(
      (entry) => entry.catalogueMorphology === classification,
    )!;
    const profile = getGalaxyReconstructionProfile(object)!;
    expect(profile.morphology).toBe(morphology);
    expect(profile.geometryBasis).toBe(
      ["elliptical", "irregular"].includes(morphology) ? "projected-ellipsoid" : "disk-inclination",
    );
    if (morphology === "barred-spiral" || classification === "RSB025")
      expect(profile.barFraction).toBeGreaterThan(0);
    if (morphology === "elliptical") expect(profile.bulgeFraction).toBe(1);
  });

  it.each(["mcconnachie-andromeda-i", "mcconnachie-sagittarius-dsph"])(
    "uses a 3D spheroid for %s, with measured sky shape and assumed depth",
    (id) => {
      const object = LOCAL_GROUP_RUNTIME_GALAXIES_BY_ID.get(id)!;
      const profile = getGalaxyReconstructionProfile(object)!;
      expect(profile).toMatchObject({
        morphology: "elliptical",
        geometryBasis: "projected-ellipsoid",
        sizeBasis: "published-half-light-radius",
        inclinationDegrees: 0,
        positionAngleDegrees: object.positionAngleDegrees,
      });
      const samples = sampleGalaxyReconstruction(profile, 4096);
      let xx = 0,
        yy = 0,
        zz = 0;
      for (let i = 0; i < samples.positions.length; i += 3) {
        xx += samples.positions[i] ** 2;
        yy += samples.positions[i + 1] ** 2;
        zz += samples.positions[i + 2] ** 2;
      }
      expect(Math.sqrt(yy / xx)).toBeCloseTo(
        object.minorDiameterParsecs / object.majorDiameterParsecs,
        1,
      );
      expect(zz / xx).toBeGreaterThan(0.2);
      expect(profile.extentScale).toBe(3);
      expect(object.majorDiameterParsecs).toBe(id.endsWith("andromeda-i") ? 1344 : 5174);
    },
  );

  it.each(["large-magellanic-cloud", "small-magellanic-cloud"])(
    "includes %s without fabricating catalogue stars",
    (id) => {
      const profile = getGalaxyReconstructionProfile(
        LOCAL_GROUP_OBJECTS.find((object) => object.id === id)!,
      )!;
      expect(profile).toMatchObject({
        morphology: "irregular",
        geometryBasis: "projected-ellipsoid",
        sizeBasis: "published-optical-diameter",
      });
      expect(profile.depthAxisRatio).toBeGreaterThan(0);
    },
  );

  it("uses distinct morphology and preserves measured fields", () => {
    const original = JSON.stringify(LOCAL_VOLUME_GALAXIES);
    const profiles = LOCAL_VOLUME_GALAXIES.map(getGalaxyReconstructionProfile);
    expect(profiles.filter(Boolean).length).toBeGreaterThan(480);
    expect(new Set(profiles.filter(Boolean).map((profile) => profile!.morphology)).size).toBe(4);
    expect(getGalaxyReconstructionProfile(m81)).toMatchObject({
      hostId: m81.id,
      diameterParsecs: m81.majorDiameterParsecs,
      morphology: "spiral",
      positionAngleDegrees: 157,
      inclinationDegrees: 62,
      orientationBasis: "catalogue",
    });
    const cenA = LOCAL_VOLUME_GALAXIES.find((entry) => entry.id === "centaurus-a-pilot")!;
    expect(getGalaxyReconstructionProfile(cenA)?.morphology).toBe("elliptical");
    expect(JSON.stringify(LOCAL_VOLUME_GALAXIES)).toBe(original);
  });

  it("discloses missing PA, skips missing extents, and scopes Local Group support", () => {
    const marker = LOCAL_VOLUME_GALAXIES.find(
      (entry) => entry.representation === "published-diameter-marker",
    )!;
    expect(getGalaxyReconstructionProfile(marker)?.orientationBasis).toBe("assumed-position-angle");
    const noExtent = LOCAL_VOLUME_GALAXIES.find(
      (entry) => entry.representation === "catalogue-marker",
    )!;
    expect(getGalaxyReconstructionProfile(noExtent)).toMatchObject({
      sizeBasis: "illustrative-size-proxy",
    });
    for (const galaxy of LOCAL_GROUP_OBJECTS) {
      expect(getGalaxyReconstructionProfile(galaxy) != null).toBe(galaxy.id !== "milky-way");
    }
  });

  it("generates repeatable, finite, bounded 3D light samples with a host-specific seed", () => {
    const profile = getGalaxyReconstructionProfile(m81)!;
    const first = sampleGalaxyReconstruction(profile, 2048);
    expect(sampleGalaxyReconstruction(profile, 2048)).toEqual(first);
    expect(
      sampleGalaxyReconstruction({ ...profile, seed: profile.seed + 1 }, 2048).positions,
    ).not.toEqual(first.positions);
    for (let i = 0; i < first.positions.length; i += 3) {
      expect(Math.hypot(...first.positions.slice(i, i + 3))).toBeLessThanOrEqual(0.500001);
    }
    expect(
      [...first.colors].every((value) => Number.isFinite(value) && value >= 0 && value <= 1),
    ).toBe(true);
    expect(Math.max(...first.positions.filter((_, index) => index % 3 === 2))).toBeGreaterThan(
      0.02,
    );
    expect(sampleGalaxyReconstruction(profile, 512).positions).toEqual(
      first.positions.slice(0, 512 * 3),
    );
  });

  it("keeps the measured major axis in the sky and inclines about it in a right-handed frame", () => {
    for (const object of [m81, { ...m81, decDegrees: 90 }, { ...m81, decDegrees: -90 }]) {
      const profile = getGalaxyReconstructionProfile(object)!;
      const rotation = getGalaxyReconstructionOrientation(object, profile);
      const radial = icrsDistanceToDisplayPosition(
        object.raDegrees,
        object.decDegrees,
        1,
      ).normalize();
      const major = new Vector3(1, 0, 0).applyQuaternion(rotation);
      const minor = new Vector3(0, 1, 0).applyQuaternion(rotation);
      const normal = new Vector3(0, 0, 1).applyQuaternion(rotation);
      expect(major.dot(radial)).toBeCloseTo(0, 8);
      expect(normal.dot(radial)).toBeCloseTo(Math.cos((62 * Math.PI) / 180), 8);
      expect(new Vector3().crossVectors(major, minor).dot(normal)).toBeCloseTo(1, 8);
    }
  });

  it("smoothly resolves physical extent and obeys reconstruction visibility", () => {
    expect(getGalaxyReconstructionBlend(10, true)).toBe(0);
    expect(getGalaxyReconstructionBlend(44, true)).toBeCloseTo(0.5);
    expect(getGalaxyReconstructionBlend(70, true)).toBe(1);
    expect(getGalaxyReconstructionBlend(1000, false)).toBe(0);
    expect(getGalaxyReconstructionBlend(69.99, true)).toBeGreaterThan(0.999);
  });
});
