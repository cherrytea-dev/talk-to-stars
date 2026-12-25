import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { describe, expect, it } from "vitest";

const publicRoot = path.resolve(process.cwd(), "public");
const highRoot = path.join(publicRoot, "assets/gaia-sky-milky-way-3.9/volume/high");
const expectedByteLength = 798 * 80 * 800 * 4;

const assets = [
  {
    name: "galaxy_emissive_rgba.raw.gz",
    sha256: "fc686c43f3c1ed31e329e50a4c5b0f14d9212ffdccdc87343fe558cc57b9080d",
  },
  {
    name: "galaxy_occlusive_rgba.raw.gz",
    sha256: "76ce5a82815169f19ad04d8c0b1dbdf8d99ea30b699c89662b0feafb3f4f2914",
  },
] as const;

describe("Gaia Sky 3.9 high Milky Way volumes", () => {
  it.each(assets)("keeps $name intact and declares the expected raw size", async (asset) => {
    const compressed = await readFile(path.join(highRoot, asset.name));

    expect(compressed.subarray(0, 2)).toEqual(Buffer.from([0x1f, 0x8b]));
    expect(compressed.readUInt32LE(compressed.length - 4)).toBe(expectedByteLength);
    expect(createHash("sha256").update(compressed).digest("hex")).toBe(asset.sha256);
  });

  it("keeps the official high grid metadata alongside the binary volumes", async () => {
    const metadata = await readFile(path.join(highRoot, "galaxy_emissive_metadata.txt"), "utf8");

    expect(metadata).toContain("Grid size: 798x80x800");
    expect(metadata).toContain("Resolution: 800 voxels on the longest side of the box");
  });
});
