import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";
import { DataTexture, LineSegments, Points, PointsMaterial, Vector3 } from "three/webgpu";

import {
  decodePlanckCmbBinaryPack,
  type PlanckCmbBinaryPack,
} from "../../features/cosmology/planckCmbBinaryPack";
import { PARSEC_DISPLAY_UNITS } from "../../features/stellar/coordinates";
import {
  buildObservableUniverseCmbBuffers,
  buildObservableUniverseCmbSurfaceRaster,
  getObservableUniverseCmbPointSize,
  healpixNestedPixelToUnitVector,
  ObservableUniverseLayer,
} from "./ObservableUniverseLayer";

describe("ObservableUniverseLayer", () => {
  it("projects the bundled high-NSIDE observed map without changing source coverage", () => {
    const pack = decodePlanckCmbBinaryPack(
      readFileSync(
        new URL("../../../public/assets/observable-universe/cmb-temperature.bin", import.meta.url),
      ),
    );
    const buffers = buildObservableUniverseCmbBuffers(pack, "observed");

    expect(pack.header.runtimeNside).toBe(256);
    expect(buffers.sampleCount).toBe(pack.header.observedPixels);
    expect(buffers.positions).toHaveLength(pack.header.observedPixels * 3);
    expect(buffers.colors).toHaveLength(pack.header.observedPixels * 3);
    expect(buffers.pixelIndices[0]).toBeLessThan(
      buffers.pixelIndices[buffers.pixelIndices.length - 1],
    );
    for (let index = 0; index < buffers.sampleCount; index += 8192) {
      const offset = index * 3;
      expect(Number.isFinite(buffers.positions[offset])).toBe(true);
      expect(Number.isFinite(buffers.positions[offset + 1])).toBe(true);
      expect(Number.isFinite(buffers.positions[offset + 2])).toBe(true);
      expect(buffers.colors[offset]).toBeGreaterThanOrEqual(0);
      expect(buffers.colors[offset]).toBeLessThanOrEqual(1);
    }
    let maximumLuminance = 0;
    for (let index = 0; index < buffers.sampleCount; index += 1) {
      const offset = index * 3;
      const luminance =
        buffers.colors[offset] * 0.2126 +
        buffers.colors[offset + 1] * 0.7152 +
        buffers.colors[offset + 2] * 0.0722;
      maximumLuminance = Math.max(maximumLuminance, luminance);
    }
    expect(maximumLuminance).toBeLessThan(0.36);
  });

  it("maps the twelve base NESTED pixels to finite unit directions", () => {
    const directions = Array.from({ length: 12 }, (_, pixel) =>
      healpixNestedPixelToUnitVector(1, pixel),
    );
    expect(directions.every((direction) => Math.abs(direction.length() - 1) < 1e-12)).toBe(true);
    expect(directions.filter(({ z }) => z > 0.6)).toHaveLength(4);
    expect(directions.filter(({ z }) => Math.abs(z) < 1e-12)).toHaveLength(4);
    expect(directions.filter(({ z }) => z < -0.6)).toHaveLength(4);
    expect(() => healpixNestedPixelToUnitVector(3, 0)).toThrow(/power of two/);
    expect(() => healpixNestedPixelToUnitVector(1, 12)).toThrow(/outside/);
  });

  it("keeps observed and derived-inpainted samples in separate shell buffers", () => {
    const pack = createPack();
    const observed = buildObservableUniverseCmbBuffers(pack, "observed", 100);
    const inpainted = buildObservableUniverseCmbBuffers(pack, "inpainted", 100);
    const radiusDisplayUnits = 100 * 1_000_000 * PARSEC_DISPLAY_UNITS;

    expect(observed.sampleCount).toBe(10);
    expect(inpainted.sampleCount).toBe(12);
    expect([...observed.pixelIndices]).not.toContain(2);
    expect([...observed.pixelIndices]).not.toContain(7);
    expect(observed.positions).toHaveLength(30);
    expect(observed.colors).toHaveLength(30);
    expect(observed.confidence).toHaveLength(10);
    expect(Math.hypot(...observed.positions.slice(0, 3)) / radiusDisplayUnits).toBeCloseTo(1, 6);
    expect(inpainted.temperatureField).toBe("inpainted");
  });

  it("loads lazily with matter and CMB only, without reference-line geometry", async () => {
    const layer = new ObservableUniverseLayer(async () => createPack());
    expect(layer.getLoadState()).toEqual({ status: "idle" });
    await layer.preload();
    expect(layer.getLoadState()).toMatchObject({
      status: "ready",
      sourceNside: 1,
      runtimeNside: 1,
      observedSampleCount: 10,
      inpaintedSampleCount: 12,
      deepTimeSampleCount: expect.any(Number),
    });
    const bonusSurface = layer.createSurfaceTexture("observed");
    expect(bonusSurface).toBeInstanceOf(DataTexture);
    expect(bonusSurface?.image).toMatchObject({ width: 512, height: 256 });
    bonusSurface?.dispose();

    layer.update({ weight: 1, originOffset: new Vector3() });
    expect(layer.root.getObjectByName("cosmic-history-informational-guides")).toBeUndefined();
    expect(layer.root.getObjectByName("particle-horizon-informational-guide")).toBeUndefined();
    expect(layer.getVisibleDeepTimeSampleCount()).toBeGreaterThan(14_000);
    expect(layer.getVisibleSampleCount()).toBe(10);

    layer.update({
      weight: 0.5,
      originOffset: new Vector3(10, -20, 30),
      temperatureField: "observed",
    });
    expect(layer.root.visible).toBe(true);
    expect(layer.root.position.toArray()).toEqual([-10, 20, -30]);
    expect(layer.getVisibleSampleCount()).toBe(10);
    const cmbRoot = layer.root.getObjectByName("cmb-last-scattering-shell")!;
    const observed = cmbRoot.getObjectByName("planck-smica-observed-temperature") as Points;
    const inpainted = cmbRoot.getObjectByName(
      "planck-smica-derived-inpainted-temperature",
    ) as Points;
    expect(observed.visible).toBe(true);
    expect(inpainted.visible).toBe(false);
    expect(observed.userData.provenance).toBe("observed-component-separated");
    expect((observed.material as PointsMaterial).opacity).toBe(0.03);
    expect(observed.renderOrder).toBeLessThan(0);

    const deepTime = layer.root.getObjectByName("model-derived-deep-time-volume")!;
    expect(deepTime.children).toHaveLength(4);
    expect(layer.getVisibleDeepTimeSampleCount()).toBeGreaterThan(14_000);
    expect(deepTime.children.every((child) => child.userData.provenance === "model-derived")).toBe(
      true,
    );
    expect(deepTime.children.every((child) => child instanceof Points)).toBe(true);
    expect(deepTime.getObjectByName("deep-time-evolving-filaments")).toBeInstanceOf(Points);
    expect(deepTime.getObjectByName("deep-time-matter-walls")).toBeInstanceOf(Points);

    layer.root.traverse((object) => expect(object).not.toBeInstanceOf(LineSegments));

    layer.update({
      weight: 1,
      originOffset: new Vector3(),
      temperatureField: "inpainted",
    });
    expect(layer.getVisibleSampleCount()).toBe(12);
    expect(observed.visible).toBe(false);
    expect(inpainted.visible).toBe(true);
    layer.dispose();
  });

  it("rasterizes the selected Planck field for the exterior bonus sphere", () => {
    const pack = createPack();
    const observed = buildObservableUniverseCmbSurfaceRaster(pack, "observed", 64, 32);
    const inpainted = buildObservableUniverseCmbSurfaceRaster(pack, "inpainted", 64, 32);

    expect(observed.paintedSampleCount).toBe(pack.header.observedPixels);
    expect(inpainted.paintedSampleCount).toBe(pack.header.inpaintedPixels);
    expect(observed.pixels).toHaveLength(64 * 32 * 4);
    expect(Math.max(...observed.pixels)).toBe(255);
    for (const raster of [observed, inpainted]) {
      for (let offset = 0; offset < raster.pixels.length; offset += 4) {
        expect(Math.max(...raster.pixels.slice(offset, offset + 3))).toBeLessThan(112);
      }
    }
    expect(() => buildObservableUniverseCmbSurfaceRaster(pack, "observed", 0, 32)).toThrow(
      /positive integers/,
    );
  });

  it("clamps display-only point scale", () => {
    expect(getObservableUniverseCmbPointSize(100, 1, 0.1)).toBe(
      getObservableUniverseCmbPointSize(100, 1, 0.65),
    );
    expect(getObservableUniverseCmbPointSize(100, 1, 20)).toBe(
      getObservableUniverseCmbPointSize(100, 1, 2.5),
    );
  });

  it("keeps Atlas usable when the CMB pack fails to load", async () => {
    const layer = new ObservableUniverseLayer(async () => {
      throw new Error("fixture load failure");
    });
    await layer.preload();
    expect(layer.getLoadState()).toEqual({ status: "failed", message: "fixture load failure" });
    layer.update({ weight: 1, originOffset: new Vector3() });
    expect(layer.root.visible).toBe(false);
  });
});

function createPack(): PlanckCmbBinaryPack {
  const observedTemperatureMicrokelvin = Int16Array.from(
    { length: 12 },
    (_, index) => index * 40 - 220,
  );
  const inpaintedTemperatureMicrokelvin = Int16Array.from(
    { length: 12 },
    (_, index) => index * 38 - 210,
  );
  const flags = new Uint8Array(12).fill(3);
  flags[2] = 2;
  flags[7] = 2;
  const confidence = new Uint8Array(12).fill(255);
  confidence[2] = 0;
  confidence[7] = 0;
  return {
    header: {
      schemaVersion: 1,
      sourceNside: 1,
      runtimeNside: 1,
      pixelCount: 12,
      ordering: "NESTED",
      frame: "Galactic",
      sourceSha256: "ab".repeat(32),
      temperatureQuantumMicrokelvin: 1,
      minimumObservedMicrokelvin: -220,
      maximumObservedMicrokelvin: 220,
      minimumInpaintedMicrokelvin: -210,
      maximumInpaintedMicrokelvin: 208,
      observedPixels: 10,
      inpaintedPixels: 12,
      fullConfidencePixels: 10,
    },
    observedTemperatureMicrokelvin,
    inpaintedTemperatureMicrokelvin,
    confidence,
    flags,
  };
}
