import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";

import {
  assertNonProductionOutputDirectory,
  buildTwoMrsNearbyCosmicWeb,
  healpixRingIndex,
  serializeTwoMrsNearbyCosmicWeb,
} from "./build-2mrs-nearby-cosmic-web.mjs";
import { decodeTwoMrsBinaryPack } from "./two-mrs-binary-codec.mjs";

const fixture = `#
#INFO\trequest_date=2026-11-13T14:08:52\tQuery execution date
#INFO\trequest=https://example.invalid/2mrs\tFull request URL
#INFO\trights_uri=https://cds.unistra.fr/vizier-org/licences_vizier.html\tLicence URI
#Name: J/ApJS/199/26
#Name: J/ApJS/199/26/table3
recno\tID\tRAJ2000\tDEJ2000\tGLON\tGLAT\tKcmag\te_Kcmag\tcz\te_cz\tn_cz\tr_cz
 \t \tdeg\tdeg\tdeg\tdeg\tmag\tmag\tkm/s\tkm/s\t \t
--------\t----------------\t---------\t---------\t---------\t---------\t------\t------\t-----\t---\t-\t-------------------
       1\tfixture-nearby\t010.68471\t+41.26875\t180.00000\t+05.00000\t0.797\t0.016\t-300\t4\tN\tfixture-reference
       2\tfixture-distant\t219.96600\t-53.30376\t000.00000\t+08.00000\t11.754\t0.030\t51864\t40\tN\tfixture-reference
       3\tfixture-missing\t098.86510\t+81.57174\t120.00000\t+20.00000\t11.754\t0.030\t\t\t\t
       4\tfixture-longitude-edge\t120.00000\t+10.00000\t030.00000\t+05.00000\t10.000\t0.020\t5000\t30\tN\tfixture-reference
`;

const heasarcFixture = `name|ra|dec|lii|bii|ks_mag_0|ks_mag_0_error|radial_velocity|radial_velocity_error|radial_velocity_source|ref_radial_velocity
2MASS J00000000+0000000|10.5|20.25|180|5|10.2|0.03|-300|4|N|fixture-reference
2MASS J00000001+0000001|120|-40|0|8|11.4|0.08||||
`;

test("builds deterministic observed tracers, cz aggregates and an explicit survey mask", () => {
  const build = buildTwoMrsNearbyCosmicWeb(fixture, {
    expectedRecordCount: 4,
    expectedRedshiftCount: 3,
    nside: 4,
  });
  const serialized = serializeTwoMrsNearbyCosmicWeb(build);
  const decoded = decodeTwoMrsBinaryPack(serialized.files["nearby-cosmic-web.bin"]);

  assert.equal(build.tracers.length, 4);
  assert.equal(
    build.densityTiles.reduce((total, tile) => total + tile.count, 0),
    3,
  );
  assert.equal(build.surveyMask.syntheticFillInsideZoneOfAvoidance, false);
  assert.equal(
    build.tracers.every((tracer) => tracer.survey.insideFootprint),
    true,
  );
  assert.equal(
    build.tracers.every((tracer) => tracer.derived.comovingDistanceMpc === null),
    true,
  );
  assert.equal(build.manifest.publishable, false);
  assert.deepEqual(build.manifest.blockedBy, ["bundled-redistribution-rights"]);
  assert.deepEqual(Object.keys(serialized.files).sort(), [
    "manifest.json",
    "nearby-cosmic-web.bin",
    "survey-mask.json",
  ]);
  assert.equal(decoded.header.tracerCount, 4);
  assert.equal(decoded.header.densityTileCount, 3);
  assert.equal(decoded.header.tracersWithoutCz, 1);
  assert.equal(decoded.tracers[0].sourceId, build.tracers[0].sourceId);
  assert.equal(
    decoded.tracers.find((tracer) => tracer.sourceId === "fixture-nearby").radialCoordinate
      .czKmPerSecond,
    -300,
  );
  assert.equal(
    decoded.tracers.find((tracer) => tracer.sourceId === "fixture-missing").radialCoordinate
      .czKmPerSecond,
    null,
  );
  for (const asset of Object.values(serialized.manifest.assets)) {
    assert.match(asset.sha256, /^[a-f0-9]{64}$/);
  }
});

test("uses standard HEALPix RING indices and stable aggregate IDs", () => {
  assert.equal(healpixRingIndex(0, 0, 1), 4);
  assert.equal(healpixRingIndex(90, 0, 1), 5);
  assert.equal(healpixRingIndex(180, 0, 1), 6);
  assert.equal(healpixRingIndex(270, 0, 1), 7);

  const build = buildTwoMrsNearbyCosmicWeb(fixture, {
    expectedRecordCount: 4,
    expectedRedshiftCount: 3,
    nside: 4,
  });
  assert.equal(
    build.densityTiles.every((tile) => /^2mrs-hp-ring-n4-p\d+-cz\d+$/.test(tile.id)),
    true,
  );
});

test("opens the production gate for the public NASA HEASARC snapshot", () => {
  const build = buildTwoMrsNearbyCosmicWeb(heasarcFixture, {
    expectedRecordCount: 2,
    expectedRedshiftCount: 1,
    nside: 4,
    sourceFormat: "heasarc-stream",
    requestUrl: "https://heasarc.gsfc.nasa.gov/xamin/query?table=twomassrsc",
    retrievedAt: "2026-11-13T16:37:15Z",
  });

  assert.equal(build.manifest.publishable, true);
  assert.deepEqual(build.manifest.blockedBy, []);
  assert.equal(build.manifest.source.accessLevel, "public");
  assert.equal(build.tracers[0].sourceId, "2MASS J00000000+0000000");
});

test("keeps rights-blocked pilot output away from repository runtime assets", () => {
  assert.doesNotThrow(() =>
    assertNonProductionOutputDirectory(path.resolve(".data-cache/2mrs-pilot")),
  );
  assert.doesNotThrow(() => assertNonProductionOutputDirectory("/private/tmp/2mrs-pilot"));
  assert.throws(
    () => assertNonProductionOutputDirectory(path.resolve("public/assets/2mrs")),
    /rights gate is open/,
  );
  assert.throws(
    () => assertNonProductionOutputDirectory(path.resolve("src/features/cosmology/data/2mrs")),
    /rights gate is open/,
  );
});
