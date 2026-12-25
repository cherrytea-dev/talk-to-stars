/// <reference types="node" />

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";

import { describe, expect, it } from "vitest";

interface ParticleLayer {
  id: string;
  url: string;
  count: number;
  coordinateScale: number;
  sha256: string;
}

interface ParticleManifest {
  schemaVersion: number;
  sourceRadius: number;
  layers: ParticleLayer[];
}

describe("Gaia Sky 2.2.0 Milky Way particle assets", () => {
  it("keeps all five compact position layers intact", async () => {
    const publicRoot = path.join(process.cwd(), "public");
    const manifest = JSON.parse(
      await readFile(path.join(publicRoot, "assets/gaia-sky-milky-way-2.2/manifest.json"), "utf8"),
    ) as ParticleManifest;

    expect(manifest.schemaVersion).toBe(1);
    expect(manifest.sourceRadius).toBeGreaterThan(0);
    expect(manifest.layers.map((layer) => layer.id)).toEqual([
      "stars",
      "bulge",
      "gas",
      "hii",
      "dust",
    ]);
    expect(manifest.layers.reduce((total, layer) => total + layer.count, 0)).toBe(734_400);

    for (const layer of manifest.layers) {
      const compressed = await readFile(path.join(publicRoot, layer.url));
      expect(createHash("sha256").update(compressed).digest("hex")).toBe(layer.sha256);
      expect(gunzipSync(compressed).byteLength).toBe(
        layer.count * 3 * Int16Array.BYTES_PER_ELEMENT,
      );
      expect(layer.coordinateScale).toBeGreaterThan(0);
    }
  });
});
