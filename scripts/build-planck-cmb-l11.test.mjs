import assert from "node:assert/strict";
import test from "node:test";

import { buildPlanckCmbL11, downsamplePlanckNestedRows } from "./build-planck-cmb-l11.mjs";
import { encodePlanckCmbL11BinaryPack } from "./planck-cmb-l11-binary-codec.mjs";

test("downsamples complete NESTED parents while preserving mask provenance", () => {
  const childrenPerParent = 4;
  const rows = Buffer.alloc(12 * childrenPerParent * 40);
  for (let parent = 0; parent < 12; parent += 1) {
    for (let child = 0; child < childrenPerParent; child += 1) {
      const offset = (parent * childrenPerParent + child) * 40;
      rows.writeFloatBE((child + 1) / 1_000_000, offset);
      rows.writeFloatBE(parent === 0 && child >= 2 ? 0 : 1, offset + 12);
      rows.writeFloatBE((child + 2) / 1_000_000, offset + 20);
    }
  }

  const pack = downsamplePlanckNestedRows(rows, { childrenPerParent });
  assert.equal(pack.observedTemperatureMicrokelvin[0], 2);
  assert.equal(pack.inpaintedTemperatureMicrokelvin[0], 4);
  assert.equal(pack.confidence[0], 128);
  assert.equal(pack.flags[0], 3);
  assert.equal(pack.confidence[1], 255);
});

test("encodes a deterministic schema-v1 runtime record", () => {
  const pixelCount = 12;
  const observedTemperatureMicrokelvin = new Int16Array(pixelCount).fill(12);
  const inpaintedTemperatureMicrokelvin = new Int16Array(pixelCount).fill(13);
  const confidence = new Uint8Array(pixelCount).fill(255);
  const flags = new Uint8Array(pixelCount).fill(3);
  const binary = encodePlanckCmbL11BinaryPack({
    sourceNside: 2,
    runtimeNside: 1,
    sourceSha256: "ab".repeat(32),
    observedTemperatureMicrokelvin,
    inpaintedTemperatureMicrokelvin,
    confidence,
    flags,
    summary: {
      observedPixels: pixelCount,
      inpaintedPixels: pixelCount,
      fullConfidencePixels: pixelCount,
      minimumObservedMicrokelvin: 12,
      maximumObservedMicrokelvin: 12,
      minimumInpaintedMicrokelvin: 13,
      maximumInpaintedMicrokelvin: 13,
    },
  });

  assert.equal(binary.subarray(0, 8).toString("ascii"), "ATL11CMB");
  assert.equal(binary.readUInt16LE(8), 1);
  assert.equal(binary.readUInt16LE(18), 1);
  assert.equal(binary.readUInt32LE(24), 12);
  assert.equal(binary.readInt16LE(128), 12);
  assert.equal(binary.readInt16LE(130), 13);
  assert.equal(binary.readUInt8(132), 255);
  assert.equal(binary.readUInt8(133), 3);
});

test("rejects a source before parsing when its byte size is not the pinned product", async () => {
  await assert.rejects(
    buildPlanckCmbL11(new URL("data/planck-pr3-smica-r3.00-header.txt", import.meta.url), {
      expectedSha256: null,
    }),
    /byte size mismatch/,
  );
});
