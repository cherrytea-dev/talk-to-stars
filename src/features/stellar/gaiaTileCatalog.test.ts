import { describe, expect, it, vi } from "vitest";

import {
  GAIA_MAX_VISIBLE_SOURCES,
  GaiaTileStream,
  createSpatialPhotometricOrder,
  flattenGaiaLeaves,
  getGaiaRuntimeTileRecordLimit,
  getNestedLodGradeCounts,
  mergeGaiaResidentRecords,
  mirrorGaiaNodeZ,
  mirrorGaiaRecordZ,
  parseGaiaSkyBinaryTile,
  selectGaiaTiles,
  selectPhotometricRecords,
  type GaiaTileManifest,
  type GaiaTileRecord,
} from "./gaiaTileCatalog";

const manifest = {
  root: {
    id: "r",
    bounds: [-10, -10, -10, 10, 10, 10],
    count: 2,
    brightestG: 1,
    children: [
      { id: "front", bounds: [-1, -1, -10, 1, 1, -8], count: 1, brightestG: 1, url: "/front" },
      { id: "back", bounds: [-1, -1, 8, 1, 1, 10], count: 1, brightestG: 2, url: "/back" },
    ],
  },
} as GaiaTileManifest;

describe("Gaia tile selection", () => {
  it("uses the bundled catalogue when a static host serves HTML for the optional pack", async () => {
    const bundled = { ...manifest, coordinateFrame: "right-handed", overviewUrl: "/overview" };
    const fetchResource = vi
      .fn()
      .mockResolvedValueOnce(
        new Response("<html></html>", { headers: { "content-type": "text/html" } }),
      )
      .mockResolvedValueOnce(Response.json(bundled))
      .mockResolvedValueOnce(Response.json([]));
    vi.stubGlobal("fetch", fetchResource);
    vi.stubGlobal(
      "Worker",
      class {
        addEventListener() {}
      },
    );
    try {
      expect(await new GaiaTileStream(() => {}).initialize()).toEqual(bundled);
      expect(fetchResource.mock.calls.map(([url]) => url)).toEqual([
        "/catalog/gaia-dr3-pack/manifest.json",
        "/catalog/gaia-dr3/manifest.json",
        "/overview",
      ]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("flattens octree leaves", () => {
    expect(flattenGaiaLeaves(manifest.root).map((node) => node.id)).toEqual(["front", "back"]);
  });

  it("loads only nodes intersecting the camera cone", () => {
    const selected = selectGaiaTiles(manifest, {
      position: [0, 0, 0],
      forward: [0, 0, -1],
      verticalFovDegrees: 60,
      aspect: 1,
    });
    expect(selected.map((node) => node.id)).toEqual(["front"]);
  });

  it("prefers the deepest containing nodes over huge ancestors", () => {
    const nestedManifest = {
      root: {
        id: "root",
        bounds: [-100, -100, -100, 100, 100, 100],
        count: 120_000,
        brightestG: 1,
        url: "/root",
        children: [
          {
            id: "local",
            bounds: [-10, -10, -10, 10, 10, 10],
            count: 20_000,
            brightestG: 2,
            url: "/local",
          },
        ],
      },
    } as GaiaTileManifest;

    const selected = selectGaiaTiles(
      nestedManifest,
      {
        position: [0, 0, 0],
        forward: [0, 0, -1],
        verticalFovDegrees: 60,
        aspect: 1,
      },
      2,
    );

    expect(selected.map((node) => node.id)).toEqual(["local", "root"]);
  });

  it("caps each decoded runtime tile before it reaches the main thread", () => {
    expect(
      getGaiaRuntimeTileRecordLimit({
        id: "dense",
        bounds: [0, 0, 0, 1, 1, 1],
        count: 120_000,
        brightestG: 1,
        lodGradeCounts: [600, 1_200, 2_400, 4_800, 9_600, 19_200, 33_600, 52_800, 81_600, 120_000],
      }),
    ).toBe(1_024);
  });
});

describe("photometric Gaia LOD", () => {
  const record = (
    id: string,
    magnitude: number,
    position: readonly [number, number, number] = [0, 0, 0],
  ): GaiaTileRecord => [
    id,
    ...position,
    0,
    0,
    10,
    0.1,
    null,
    null,
    null,
    magnitude,
    1,
    5_000,
    0,
    0,
    1,
  ];

  it("keeps bright sources independently of input/tile order", () => {
    const selected = selectPhotometricRecords(
      [record("faint", 15), record("bright-b", 4), record("bright-a", 4)],
      2,
    );
    expect(selected.records.map((item) => item[0])).toEqual(["bright-a", "bright-b"]);
    expect(selected.unresolvedFluxFraction).toBeGreaterThan(0);
  });

  it("excludes curated duplicates before applying the point budget", () => {
    const selected = selectPhotometricRecords(
      [record("curated", 1), record("kept", 7)],
      1,
      new Set(["curated"]),
    );
    expect(selected.records.map((item) => item[0])).toEqual(["kept"]);
  });

  it("keeps all cached tiles in one photometric pool at view boundaries", () => {
    const overview = new Map([["overview", record("overview", 2)]]);
    const merged = mergeGaiaResidentRecords(overview, [
      [record("left-tile", 8)],
      [record("right-tile", 9)],
    ]);

    expect(merged.map((item) => item[0]).sort()).toEqual(["left-tile", "overview", "right-tile"]);
  });

  it("builds ten cumulative grades ending at the complete tile", () => {
    const counts = getNestedLodGradeCounts(10_000);

    expect(counts).toEqual([50, 100, 200, 400, 800, 1_600, 2_800, 4_400, 6_800, 10_000]);
    expect(counts).toHaveLength(10);
    expect(counts.every((count, index) => index === 0 || count >= counts[index - 1])).toBe(true);
  });

  it("keeps spatial representatives without displacing the brightest source", () => {
    const dense = Array.from({ length: 8 }, (_, index) =>
      record(`dense-${index}`, 1 + index * 0.01, [index * 0.001, 0, 0]),
    );
    const sparse = record("sparse", 2, [1_000, 1_000, 1_000]);
    const order = createSpatialPhotometricOrder([...dense, sparse]);

    expect(order[0][0]).toBe("dense-0");
    expect(order.slice(0, 3).map((item) => item[0])).toContain("sparse");
  });

  it("never exceeds the global rendered-source budget", () => {
    const records = Array.from({ length: GAIA_MAX_VISIBLE_SOURCES + 25 }, (_, index) =>
      record(String(index), 5 + index / 10_000, [index, 0, 0]),
    );

    expect(selectPhotometricRecords(records, Number.POSITIVE_INFINITY).records).toHaveLength(
      GAIA_MAX_VISIBLE_SOURCES,
    );
  });

  it("reads Gaia Sky binary v2 and rotates ICRS axes into renderer space", () => {
    const parsecDisplayUnits = 30_856_775.814_913_67;
    const buffer = new ArrayBuffer(92);
    const view = new DataView(buffer);
    let offset = 0;
    view.setInt32(offset, -1, false);
    view.setInt32((offset += 4), 2, false);
    view.setInt32((offset += 4), 1, false);
    offset += 4;
    view.setFloat64(offset, 0, false);
    view.setFloat64(offset + 8, 0, false);
    view.setFloat64(offset + 16, parsecDisplayUnits, false);
    offset += 24;
    [0, 0, 0, 1, 2, 3, 4, 5, 1.2, 6].forEach((value) => {
      view.setFloat32(offset, value, false);
      offset += 4;
    });
    view.setInt32(offset, -1, false);
    view.setBigInt64((offset += 4), 123n, false);
    view.setInt32((offset += 8), 0, false);

    const [parsed] = parseGaiaSkyBinaryTile(buffer);

    expect(parsed[0]).toBe("123");
    expect(parsed.slice(1, 4)).toEqual([parsecDisplayUnits, 0, 0]);
    expect(parsed[4]).toBe(0);
    expect(parsed[5]).toBe(0);
    expect(parsed[6]).toBeCloseTo(1_000);
    expect(parsed[8]).toBe(1);
    expect(parsed[9]).toBe(2);
    expect(parsed[10]).toBe(3);
    expect(parsed[11]).toBe(4);
    expect(parsed[12]).toBeCloseTo(1.2);
  });

  it("migrates legacy mirrored JSON records and octree bounds together", () => {
    const legacy = record("legacy", 4, [1, 2, 3]);
    expect(mirrorGaiaRecordZ(legacy).slice(1, 4)).toEqual([1, 2, -3]);

    const mirrored = mirrorGaiaNodeZ({
      id: "legacy-node",
      bounds: [-5, -4, -10, 6, 7, 3],
      count: 1,
      brightestG: 4,
    });
    expect(mirrored.bounds).toEqual([-5, -4, -3, 6, 7, 10]);
  });
});
