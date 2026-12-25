import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("67P lab shape model", () => {
  it("ships a self-contained mesh-only glTF with the NAVCAM model identity", () => {
    const buffer = readFileSync("public/assets/comet-67p/67p-navcam.glb");
    expect(buffer.toString("ascii", 0, 4)).toBe("glTF");
    expect(buffer.readUInt32LE(4)).toBe(2);
    expect(buffer.readUInt32LE(8)).toBe(buffer.length);
    const jsonLength = buffer.readUInt32LE(12);
    const gltf = JSON.parse(buffer.toString("utf8", 20, 20 + jsonLength));
    expect(gltf.nodes[0].name).toBe("CSHP_DV_257_01_______00343");
    expect(gltf.meshes[0].primitives.length).toBeGreaterThan(0);
    expect(
      gltf.meshes[0].primitives.every(
        (primitive: { attributes: { POSITION?: number; NORMAL?: number }; indices?: number }) =>
          primitive.attributes.POSITION !== undefined &&
          primitive.attributes.NORMAL !== undefined &&
          primitive.indices !== undefined,
      ),
    ).toBe(true);
    expect(gltf.images).toBeUndefined();
    expect(gltf.buffers).toHaveLength(1);
    expect(gltf.buffers[0].uri).toBeUndefined();
  });
});
