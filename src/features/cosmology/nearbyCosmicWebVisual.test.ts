import { describe, expect, it } from "vitest";

import {
  COSMIC_WEB_INNER_RADIUS,
  COSMIC_WEB_OUTER_RADIUS,
  buildCosmicWebDensityStructure,
  createSyntheticNearbyCosmicWebPack,
  getCosmicWebBranchRadius,
  getCosmicWebDensityKernelRadius,
  getCosmicWebLodWeights,
  getCosmicWebMarkerSizes,
  getGalacticRedshiftPosition,
  mapCzToRedshiftRadius,
} from "./nearbyCosmicWebVisual";

describe("L9 redshift-space visual mapping", () => {
  it("keeps missing cz out of 3D and places negative cz at the observer boundary", () => {
    expect(mapCzToRedshiftRadius(null, "linear")).toBeNull();
    expect(mapCzToRedshiftRadius(-300, "linear")).toBe(COSMIC_WEB_INNER_RADIUS);
    expect(mapCzToRedshiftRadius(51_864, "linear")).toBe(COSMIC_WEB_OUTER_RADIUS);
  });

  it("offers a monotonic logarithmic view without relabelling cz as distance", () => {
    const nearby = mapCzToRedshiftRadius(2_000, "logarithmic")!;
    const middle = mapCzToRedshiftRadius(10_000, "logarithmic")!;
    const distant = mapCzToRedshiftRadius(40_000, "logarithmic")!;
    expect(nearby).toBeGreaterThan(COSMIC_WEB_INNER_RADIUS);
    expect(middle).toBeGreaterThan(nearby);
    expect(distant).toBeGreaterThan(middle);
    expect(distant).toBeLessThan(COSMIC_WEB_OUTER_RADIUS);
  });

  it("maps Galactic longitude and latitude onto the display sphere", () => {
    const position = getGalacticRedshiftPosition(90, 0, 51_864, "linear");
    expect(position).not.toBeNull();
    expect(position!.x).toBeCloseTo(0, 8);
    expect(position!.y).toBeCloseTo(0, 8);
    expect(position!.z).toBeCloseTo(COSMIC_WEB_OUTER_RADIUS, 8);
  });

  it("turns the point-size control into a visible world-space marker range", () => {
    expect(getCosmicWebMarkerSizes(0.5)).toEqual({
      normalizedScale: 0.5,
      tracerWorldSize: 0.06,
      densityWorldSize: 0.21,
    });
    expect(getCosmicWebMarkerSizes(4)).toEqual({
      normalizedScale: 4,
      tracerWorldSize: 0.48,
      densityWorldSize: 1.68,
    });
    expect(getCosmicWebMarkerSizes(20).normalizedScale).toBe(4);
  });

  it("scales inferred branch thickness without changing its topology", () => {
    expect(getCosmicWebBranchRadius(0, 1)).toBeCloseTo(0.035);
    expect(getCosmicWebBranchRadius(1, 1)).toBeCloseTo(0.11);
    expect(getCosmicWebBranchRadius(1, 2)).toBeCloseTo(0.22);
    expect(getCosmicWebBranchRadius(1, 15)).toBeCloseTo(1.65);
    expect(getCosmicWebBranchRadius(1, 99)).toBeCloseTo(1.65);
  });

  it("derives soft-field kernels from angular and radial tile coverage", () => {
    const kernel = getCosmicWebDensityKernelRadius(
      {
        meanCzKmPerSecond: 10_000,
        lowerCzKmPerSecond: 8_000,
        upperCzKmPerSecond: 12_000,
      },
      16,
      "linear",
    );
    expect(kernel).toBeGreaterThanOrEqual(0.5);
    expect(kernel).toBeLessThanOrEqual(4.5);
  });

  it("builds a stable density-gradient forest within the chosen reach", () => {
    const tile = (
      pixel: number,
      count: number,
      cz: number,
    ): ReturnType<typeof createSyntheticNearbyCosmicWebPack>["densityTiles"][number] => ({
      pixel,
      radialBin: pixel,
      count,
      meanCzKmPerSecond: cz,
      meanExtinctionCorrectedKsMagnitude: 9,
      galacticLongitudeDegrees: 45,
      galacticLatitudeDegrees: 10,
      lowerCzKmPerSecond: cz - 250,
      upperCzKmPerSecond: cz + 250,
    });
    const structure = buildCosmicWebDensityStructure(
      [tile(1, 10, 10_000), tile(2, 8, 11_000), tile(3, 2, 11_200), tile(4, 6, 30_000)],
      "linear",
      { minimumTileCount: 5, maximumLinkDistance: 3 },
    );

    expect(structure.nodes.map((node) => node.count)).toEqual([10, 8, 6]);
    expect(structure.branches).toHaveLength(1);
    expect(structure.branches[0].from.count).toBe(8);
    expect(structure.branches[0].to.count).toBe(10);
    expect(structure.branches[0].length).toBeLessThan(3);
  });

  it("crossfades automatically from distant volume to nearby tracers", () => {
    expect(getCosmicWebLodWeights(100)).toEqual({ tracers: 0, volume: 1 });
    expect(getCosmicWebLodWeights(57)).toEqual({ tracers: 0.5, volume: 0.5 });
    expect(getCosmicWebLodWeights(20)).toEqual({ tracers: 1, volume: 0 });
  });

  it("builds a deterministic, explicitly synthetic first render inside the survey footprint", () => {
    const first = createSyntheticNearbyCosmicWebPack();
    const second = createSyntheticNearbyCosmicWebPack();
    expect(first.header.sourceSha256).toBe("synthetic-preview");
    expect(first.header.tracerCount).toBe(4_800);
    expect(first.densityTiles.length).toBeGreaterThan(100);
    expect(first.tracers.slice(0, 20)).toEqual(second.tracers.slice(0, 20));
  });
});
