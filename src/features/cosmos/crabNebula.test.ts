import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Matrix4, Vector3 } from "three/webgpu";

import {
  buildCrabNebulaModel,
  CRAB_FIELD_PARSECS,
  CRAB_NEBULA,
  CRAB_SITELLE,
  decodeCrabGasSamples,
  getNebulaLod,
} from "./crabNebula";
import { GALACTIC_LANDMARKS_BY_ID, getGalacticLandmarkArrivalDistance } from "./galacticLandmarks";
import { PARSEC_DISPLAY_UNITS, icrsDistanceToDisplayPosition } from "../stellar/coordinates";
import { getCrabNebulaOrientation } from "../../engine/rendering/crabNebulaVisual";
import { CRAB_IMAGE_REGISTRATION } from "./crabImageRegistration";

describe("Crab Nebula", () => {
  it("pins the licensed observed image, sky field and an arrival outside the remnant", () => {
    const manifest = JSON.parse(
      readFileSync("public/assets/supernova-remnants/manifest.json", "utf8"),
    );
    const image = readFileSync(`public${CRAB_NEBULA.imageUrl}`);
    expect(createHash("sha256").update(image).digest("hex")).toBe(manifest.sha256);
    expect(manifest.credit).toBe(CRAB_NEBULA.credit);
    expect(manifest.evidenceKind).toBe("observation");
    expect(CRAB_IMAGE_REGISTRATION.sourceImageSha256).toBe(manifest.sha256);
    expect(CRAB_IMAGE_REGISTRATION.sourceGasSha256).toBe(CRAB_SITELLE.sha256);
    expect(CRAB_FIELD_PARSECS).toBeCloseTo(3.729, 2);
    const object = GALACTIC_LANDMARKS_BY_ID.get(CRAB_NEBULA.id)!;
    expect(object.landmarkType).toBe("supernova-remnant");
    expect(getGalacticLandmarkArrivalDistance(object)).toBeGreaterThan(
      CRAB_FIELD_PARSECS * PARSEC_DISPLAY_UNITS,
    );
  });

  it("keeps the sky image north up and east left when viewed from Earth", () => {
    const rotation = new Matrix4().makeRotationFromQuaternion(getCrabNebulaOrientation());
    const centre = icrsDistanceToDisplayPosition(CRAB_NEBULA.raDegrees, CRAB_NEBULA.decDegrees, 1);
    const north = icrsDistanceToDisplayPosition(
      CRAB_NEBULA.raDegrees,
      CRAB_NEBULA.decDegrees + 0.01,
      1,
    )
      .sub(centre)
      .normalize();
    const east = icrsDistanceToDisplayPosition(
      CRAB_NEBULA.raDegrees + 0.01,
      CRAB_NEBULA.decDegrees,
      1,
    )
      .sub(centre)
      .normalize();
    expect(new Vector3(0, 1, 0).transformDirection(rotation).dot(north)).toBeGreaterThan(0.999);
    expect(new Vector3(-1, 0, 0).transformDirection(rotation).dot(east)).toBeGreaterThan(0.999);
    expect(
      new Vector3(0, 0, 1).transformDirection(rotation).dot(centre.normalize().negate()),
    ).toBeGreaterThan(0.999);
  });

  it("hands the image to a volume continuously and never shows a photograph from behind", () => {
    expect(getNebulaLod(10, 1).imageOpacity).toBe(1);
    for (const height of [600, 900, 1546]) {
      expect(getNebulaLod(height * 0.1, 1, height).imageOpacity).toBe(1);
      expect(getNebulaLod(height * 0.15, 1, height).imageOpacity).toBeCloseTo(0.5);
      expect(getNebulaLod(height * 0.2, 1, height).imageOpacity).toBe(0);
      expect(getNebulaLod(height * 0.24, 1, height)).toMatchObject({
        imageOpacity: 0,
        volumeOpacity: 1,
      });
    }
    expect(getNebulaLod(1600, 1).imageOpacity).toBe(0);
    expect(getNebulaLod(10, -1).imageOpacity).toBe(0);
    for (let pixels = 0; pixels <= 1600; pixels += 1) {
      const current = getNebulaLod(pixels, 1);
      const next = getNebulaLod(pixels + 1, 1);
      expect(current.imageOpacity + current.volumeOpacity).toBeCloseTo(1);
      expect(Math.abs(next.imageOpacity - current.imageOpacity)).toBeLessThan(0.02);
    }
  });

  it("pins the source and retains original observed gas samples without generated positions", () => {
    const source = readFileSync("scripts/data/crab-sitelle/3dmap_XYZflux.fits");
    const packed = readFileSync(`public${CRAB_SITELLE.dataUrl}`);
    expect(createHash("sha256").update(source).digest("hex")).toBe(CRAB_SITELLE.sourceSha256);
    expect(createHash("sha256").update(packed).digest("hex")).toBe(CRAB_SITELLE.sha256);
    const gas = decodeCrabGasSamples(Uint8Array.from(packed).buffer);
    expect(gas.fluxes.length).toBe(108025);
    expect(CRAB_SITELLE).toMatchObject(
      JSON.parse(
        readFileSync("public/assets/supernova-remnants/crab-sitelle-manifest.json", "utf8"),
      ),
    );
    expect(new Set(gas.sourceIndices).size).toBe(gas.fluxes.length);
    let allOriginal = true;
    for (let i = 0; i < gas.fluxes.length; i++) {
      const offset = 2880 + gas.sourceIndices[i] * 16;
      for (let channel = 0; channel < 3; channel++)
        allOriginal &&= gas.positions[i * 3 + channel] === source.readFloatBE(offset + channel * 4);
      allOriginal &&= gas.fluxes[i] === source.readFloatBE(offset + 12);
    }
    expect(allOriginal).toBe(true);
    const image = { width: 16, height: 16, data: new Uint8ClampedArray(16 * 16 * 4).fill(160) };
    const model = buildCrabNebulaModel(image, gas, 32);
    expect(model.sizes.length).toBe(gas.fluxes.length);
    expect(model.sourceIndices).toEqual(gas.sourceIndices);
    let exactDepth = true;
    for (let i = 0; i < gas.fluxes.length; i++)
      exactDepth &&=
        Math.abs(model.positions[i * 3 + 2] + gas.positions[i * 3 + 2] / CRAB_FIELD_PARSECS) < 1e-7;
    expect(exactDepth).toBe(true);
    const first = new Vector3().fromArray(model.positions, 0);
    const last = new Vector3().fromArray(model.positions, model.positions.length - 3);
    const sourceFirst = new Vector3().fromArray(gas.positions, 0);
    const sourceLast = new Vector3().fromArray(gas.positions, gas.positions.length - 3);
    expect(first.distanceTo(last) * CRAB_FIELD_PARSECS).toBeCloseTo(
      sourceFirst.distanceTo(sourceLast),
      6,
    );
    expect(model.positions.every(Number.isFinite)).toBe(true);
    expect(model.emissive.some((value) => value > 0)).toBe(true);
  });

  it("never creates a gas structure from a foreground star in the photograph", () => {
    const pack = Uint8Array.from(readFileSync(`public${CRAB_SITELLE.dataUrl}`)).buffer;
    const gas = decodeCrabGasSamples(pack);
    const small = {
      positions: gas.positions.slice(0, 96),
      fluxes: gas.fluxes.slice(0, 32),
      sourceIndices: gas.sourceIndices.slice(0, 32),
    };
    const data = new Uint8ClampedArray(16 * 16 * 4);
    const blank = buildCrabNebulaModel({ width: 16, height: 16, data }, small, 16);
    data.set([255, 255, 255, 255], (8 * 16 + 8) * 4);
    const star = buildCrabNebulaModel({ width: 16, height: 16, data }, small, 16);
    expect(star.positions).toEqual(blank.positions);
    expect(star.positions.length).toBe(32 * 3);
    expect(() => decodeCrabGasSamples(pack.slice(0, 31))).toThrow();
    const corrupted = pack.slice(0);
    new DataView(corrupted).setFloat32(16, NaN, true);
    expect(() => decodeCrabGasSamples(corrupted)).toThrow();
  });
});
