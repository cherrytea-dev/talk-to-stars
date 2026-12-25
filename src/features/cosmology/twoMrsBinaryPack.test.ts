import { describe, expect, it } from "vitest";

import { decodeTwoMrsBinaryPack } from "./twoMrsBinaryPack";

describe("2MRS browser binary decoder", () => {
  it("decodes the v1 tracer, density tile and source identity", () => {
    const pack = decodeTwoMrsBinaryPack(createFixturePack());
    expect(pack.header).toMatchObject({
      schemaVersion: 1,
      tracerCount: 1,
      densityTileCount: 1,
      nside: 16,
      radialBinCount: 12,
      minimumCzKmPerSecond: -300,
      maximumCzKmPerSecond: 51_864,
      tracersWithoutCz: 0,
    });
    expect(pack.header.sourceSha256).toBe("ab".repeat(32));
    expect(pack.tracers[0]).toMatchObject({
      sourceId: "2MASS J00000000+0000000",
      galacticLongitudeDegrees: 30,
      galacticLatitudeDegrees: 5,
      czKmPerSecond: -300,
      czUncertaintyKmPerSecond: 4,
      extinctionCorrectedKsMagnitude: 9.5,
    });
    expect(pack.tracers[0].ksUncertaintyMagnitude).toBeCloseTo(0.03);
    expect(pack.densityTiles[0]).toMatchObject({
      pixel: 42,
      radialBin: 3,
      count: 17,
      meanCzKmPerSecond: 5_000,
      lowerCzKmPerSecond: 4_000,
      upperCzKmPerSecond: 6_000,
    });
  });

  it("rejects a pack with the wrong magic or a truncated section", () => {
    const wrongMagic = createFixturePack();
    wrongMagic[0] = 0;
    expect(() => decodeTwoMrsBinaryPack(wrongMagic)).toThrow("Invalid 2MRS binary magic");

    const truncated = createFixturePack().subarray(0, 150);
    expect(() => decodeTwoMrsBinaryPack(truncated)).toThrow("exceeds pack bounds");
  });
});

function createFixturePack() {
  const encoder = new TextEncoder();
  const id = encoder.encode("2MASS J00000000+0000000");
  const tracerOffset = 128;
  const densityOffset = tracerOffset + 40;
  const stringOffset = densityOffset + 40;
  const bytes = new Uint8Array(stringOffset + id.length);
  const view = new DataView(bytes.buffer);
  bytes.set([0x41, 0x54, 0x32, 0x4d, 0x52, 0x53, 0x31, 0x00]);
  view.setUint16(8, 1, true);
  view.setUint16(10, 128, true);
  view.setUint32(12, 1, true);
  view.setUint32(16, 1, true);
  view.setUint16(20, 40, true);
  view.setUint16(22, 40, true);
  view.setUint32(24, 1, true);
  view.setUint16(28, 16, true);
  view.setUint16(30, 12, true);
  view.setUint32(32, tracerOffset, true);
  view.setUint32(36, densityOffset, true);
  view.setUint32(40, stringOffset, true);
  view.setUint32(44, id.length, true);
  bytes.fill(0xab, 48, 80);
  view.setInt32(80, -300, true);
  view.setInt32(84, 51_864, true);
  view.setUint32(88, 0, true);

  view.setUint32(tracerOffset, 0, true);
  view.setUint16(tracerOffset + 4, id.length, true);
  view.setUint16(tracerOffset + 6, 0b111, true);
  view.setFloat32(tracerOffset + 8, 12, true);
  view.setFloat32(tracerOffset + 12, -8, true);
  view.setFloat32(tracerOffset + 16, 30, true);
  view.setFloat32(tracerOffset + 20, 5, true);
  view.setInt32(tracerOffset + 24, -300, true);
  view.setUint16(tracerOffset + 28, 4, true);
  view.setFloat32(tracerOffset + 32, 9.5, true);
  view.setFloat32(tracerOffset + 36, 0.03, true);

  view.setUint32(densityOffset, 42, true);
  view.setUint16(densityOffset + 4, 3, true);
  view.setUint32(densityOffset + 8, 17, true);
  view.setFloat32(densityOffset + 12, 5_000, true);
  view.setFloat32(densityOffset + 16, 10.2, true);
  view.setFloat32(densityOffset + 20, 45, true);
  view.setFloat32(densityOffset + 24, 20, true);
  view.setInt32(densityOffset + 28, 4_000, true);
  view.setInt32(densityOffset + 32, 6_000, true);
  bytes.set(id, stringOffset);
  return bytes;
}
