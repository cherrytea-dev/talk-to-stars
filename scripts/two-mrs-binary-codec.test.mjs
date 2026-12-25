import assert from "node:assert/strict";
import test from "node:test";

import {
  decodeTwoMrsBinaryPack,
  encodeTwoMrsBinaryPack,
  TWO_MRS_BINARY_SCHEMA,
} from "./two-mrs-binary-codec.mjs";

const SOURCE_SHA256 = "ab".repeat(32);

function fixtureBuild() {
  return {
    manifest: {
      source: { revision: `sha256:${SOURCE_SHA256}` },
      tiling: { nside: 1, radialBinEdgesKmS: [-1_000, 0, 2_000] },
    },
    tracers: [tracer("nearby", -300, 4, 0.797, 0.016), tracer("missing", null, null, 11.754, null)],
    densityTiles: [
      {
        id: "2mrs-hp-ring-n1-p4-cz0",
        healpix: { order: "RING", nside: 1, pixel: 4 },
        radialCoordinate: {
          kind: "observed-barycentric-cz-bin",
          lowerInclusiveKmPerSecond: -1_000,
          upperExclusiveKmPerSecond: 0,
        },
        count: 1,
        meanCzKmPerSecond: -300,
        meanExtinctionCorrectedKsMagnitude: 0.797,
        centroidGalacticDegrees: { longitude: 180, latitude: 5 },
      },
    ],
  };
}

function tracer(sourceId, cz, czUncertainty, magnitude, magnitudeUncertainty) {
  return {
    id: `2mrs:${sourceId}`,
    sourceId,
    astrometry: {
      raDegrees: 10.68471,
      decDegrees: 41.26875,
      galacticLongitudeDegrees: 180,
      galacticLatitudeDegrees: 5,
    },
    radialCoordinate: {
      kind: "observed-barycentric-cz",
      czKmPerSecond: cz,
      uncertaintyKmPerSecond: czUncertainty,
    },
    photometry: {
      extinctionCorrectedKsIsophotalMagnitude: magnitude,
      uncertaintyMagnitude: magnitudeUncertainty,
    },
  };
}

test("round-trips observed tracer and aggregate fields through binary schema v1", () => {
  const encoded = encodeTwoMrsBinaryPack(fixtureBuild());
  assert.deepEqual(encoded, encodeTwoMrsBinaryPack(fixtureBuild()));
  const decoded = decodeTwoMrsBinaryPack(encoded);

  assert.equal(TWO_MRS_BINARY_SCHEMA.version, 1);
  assert.equal(encoded.byteLength, 128 + 2 * 40 + 40 + "nearby".length + "missing".length);
  assert.deepEqual(decoded.header, {
    schemaVersion: 1,
    byteOrder: "little-endian",
    tracerCount: 2,
    densityTileCount: 1,
    nside: 1,
    radialBinCount: 2,
    sourceSha256: SOURCE_SHA256,
    minimumCzKmPerSecond: -300,
    maximumCzKmPerSecond: -300,
    tracersWithoutCz: 1,
  });
  assert.equal(decoded.tracers[0].radialCoordinate.czKmPerSecond, -300);
  assert.equal(decoded.tracers[1].radialCoordinate.czKmPerSecond, null);
  assert.equal(decoded.tracers[1].photometry.uncertaintyMagnitude, null);
  assert.ok(
    Math.abs(decoded.tracers[0].photometry.extinctionCorrectedKsIsophotalMagnitude - 0.797) < 1e-6,
  );
  assert.equal(decoded.densityTiles[0].id, "2mrs-hp-ring-n1-p4-cz0");
  assert.equal(decoded.densityTiles[0].radialCoordinate.lowerInclusiveKmPerSecond, -1_000);
});

test("rejects corrupted headers and truncated sections", () => {
  const encoded = encodeTwoMrsBinaryPack(fixtureBuild());
  const invalidMagic = encoded.slice();
  invalidMagic[0] = 0;
  assert.throws(() => decodeTwoMrsBinaryPack(invalidMagic), /Invalid 2MRS binary magic/);
  assert.throws(
    () => decodeTwoMrsBinaryPack(encoded.subarray(0, encoded.byteLength - 1)),
    /string table section exceeds pack bounds/,
  );
});

test("rejects uncertainty values that cannot fit the documented sentinel encoding", () => {
  const build = fixtureBuild();
  build.tracers[0].radialCoordinate.uncertaintyKmPerSecond = 65_535;
  assert.throws(() => encodeTwoMrsBinaryPack(build), /Invalid binary uint16/);
});
