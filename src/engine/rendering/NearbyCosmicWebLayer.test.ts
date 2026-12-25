import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";
import { BufferGeometry, Points, PointsMaterial, Vector3 } from "three/webgpu";

import { twoMrsTracerToAtlasPosition } from "../../features/cosmology/nearbyCosmicWebCoordinates";
import {
  decodeTwoMrsBinaryPack,
  type TwoMrsBinaryPack,
  type TwoMrsBinaryTracer,
} from "../../features/cosmology/twoMrsBinaryPack";
import {
  buildNearbyCosmicWebTracerBuffers,
  getNearbyCosmicWebTracerSize,
  NearbyCosmicWebLayer,
} from "./NearbyCosmicWebLayer";

describe("NearbyCosmicWebLayer", () => {
  it("projects the complete bundled 2MRS snapshot into one finite tracer buffer", () => {
    const asset = readFileSync(
      new URL("../../../public/assets/nearby-cosmic-web/nearby-cosmic-web.bin", import.meta.url),
    );
    const pack = decodeTwoMrsBinaryPack(asset);
    const buffers = buildNearbyCosmicWebTracerBuffers(pack);

    expect(buffers.visibleTracerCount + buffers.unpositionedTracerCount).toBe(44_599);
    expect(buffers.unpositionedTracerCount).toBeGreaterThanOrEqual(pack.header.tracersWithoutCz);
    expect(buffers.positions).toHaveLength(buffers.visibleTracerCount * 3);
    expect(buffers.colors).toHaveLength(buffers.visibleTracerCount * 3);
    expect([...buffers.positions].every(Number.isFinite)).toBe(true);
    expect([...buffers.colors].every(Number.isFinite)).toBe(true);
  });

  it("builds one physical tracer buffer and preserves unpositioned records", () => {
    const pack = createPack([
      createTracer({ czKmPerSecond: 5_000, extinctionCorrectedKsMagnitude: 8 }),
      createTracer({ czKmPerSecond: -300 }),
      createTracer({ czKmPerSecond: null }),
    ]);
    const buffers = buildNearbyCosmicWebTracerBuffers(pack);
    const expected = twoMrsTracerToAtlasPosition(pack.tracers[0]);

    expect(buffers.visibleTracerCount).toBe(1);
    expect(buffers.unpositionedTracerCount).toBe(2);
    expect([...buffers.positions]).toHaveLength(3);
    expect(buffers.positions[0] / expected!.position.x).toBeCloseTo(1, 6);
    expect(buffers.positions[1] / expected!.position.y).toBeCloseTo(1, 6);
    expect(buffers.positions[2] / expected!.position.z).toBeCloseTo(1, 6);
    expect([...buffers.colors]).toHaveLength(3);
  });

  it("loads lazily, applies the camera-relative origin and fades by transition weight", async () => {
    const pack = createPack([createTracer({ czKmPerSecond: 5_000 })]);
    const layer = new NearbyCosmicWebLayer(async () => pack);
    expect(layer.getLoadState()).toEqual({ status: "idle" });
    expect(layer.root.visible).toBe(false);

    const ready = layer.preload();
    expect(layer.getLoadState()).toEqual({ status: "loading" });
    await ready;
    expect(layer.getLoadState()).toMatchObject({
      status: "ready",
      catalogueTracerCount: 1,
      visibleTracerCount: 1,
      unpositionedTracerCount: 0,
    });

    layer.update({ weight: 0.5, originOffset: new Vector3(10, -20, 30), pointScale: 2 });
    expect(layer.root.visible).toBe(true);
    expect(layer.root.position.toArray()).toEqual([-10, 20, -30]);
    expect(layer.getVisibleSampleCount()).toBe(1);
    const points = layer.root.children[0];
    expect(points).toBeInstanceOf(Points);
    expect(points.name).toBe("2mrs-catalogued-tracers");
    const material = (points as Points<BufferGeometry, PointsMaterial>).material;
    expect(material.opacity).toBe(0.41);
    expect(material.size).toBe(getNearbyCosmicWebTracerSize(2));

    layer.update({ weight: 0, originOffset: new Vector3() });
    expect(layer.root.visible).toBe(false);
    expect(layer.getVisibleSampleCount()).toBe(0);
    layer.dispose();
  });

  it("keeps Atlas usable when the bundled pack fails to load", async () => {
    const layer = new NearbyCosmicWebLayer(async () => {
      throw new Error("fixture network failure");
    });
    await layer.preload();

    expect(layer.getLoadState()).toEqual({
      status: "failed",
      message: "fixture network failure",
    });
    layer.update({ weight: 1, originOffset: new Vector3() });
    expect(layer.root.visible).toBe(false);
    expect(layer.getVisibleSampleCount()).toBe(0);
  });

  it("clamps display-only point scale without changing catalogue positions", () => {
    expect(getNearbyCosmicWebTracerSize(0.1)).toBe(getNearbyCosmicWebTracerSize(0.5));
    expect(getNearbyCosmicWebTracerSize(20)).toBe(getNearbyCosmicWebTracerSize(4));
  });
});

function createPack(tracers: TwoMrsBinaryTracer[]): TwoMrsBinaryPack {
  return {
    header: {
      schemaVersion: 1,
      tracerCount: tracers.length,
      densityTileCount: 0,
      nside: 16,
      radialBinCount: 0,
      sourceSha256: "ab".repeat(32),
      minimumCzKmPerSecond: null,
      maximumCzKmPerSecond: null,
      tracersWithoutCz: tracers.filter((tracer) => tracer.czKmPerSecond === null).length,
    },
    tracers,
    densityTiles: [],
  };
}

function createTracer(overrides: Partial<TwoMrsBinaryTracer>): TwoMrsBinaryTracer {
  return {
    sourceId: "fixture-tracer",
    raDegrees: 12,
    decDegrees: -8,
    galacticLongitudeDegrees: 30,
    galacticLatitudeDegrees: 5,
    czKmPerSecond: 5_000,
    czUncertaintyKmPerSecond: 20,
    extinctionCorrectedKsMagnitude: 9.5,
    ksUncertaintyMagnitude: 0.03,
    ...overrides,
  };
}
