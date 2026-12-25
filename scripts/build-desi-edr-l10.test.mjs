import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { gzipSync } from "node:zlib";

import { buildDesiEdrL10, serializeDesiEdrL10 } from "./build-desi-edr-l10.mjs";
import { decodeDesiEdrL10BinaryPack } from "./desi-edr-l10-binary-codec.mjs";

const fixture = `TARGETID,RA,DEC,REDSHIFT,ROSETTE,TRACER,X,Y,Z
39633123184479027,240,42.5,0.1,12,0,-0.5,-0.8,0.9
39633001079901037,218,36.1,0.8,7,1,-2.1,-1.6,1.7
39632991265229713,219,35.4,1.1,7,2,-2.4,-1.8,1.9
39633407856085404,193,61.6,0.2,12,3,-0.8,-0.2,1.5
`;

test("builds a deterministic DESI light-cone display LOD and rosette manifest", () => {
  const source = gzipSync(fixture);
  const expectedSha256 = createHash("sha256").update(source).digest("hex");
  const first = buildDesiEdrL10(source, {
    expectedSha256,
    expectedRecordCount: 4,
    sampleModulo: 1,
    generatedAt: "2026-11-13",
  });
  const second = buildDesiEdrL10(source, {
    expectedSha256,
    expectedRecordCount: 4,
    sampleModulo: 1,
    generatedAt: "2026-11-13",
  });

  assert.deepEqual(first, second);
  assert.equal(first.manifest.summary.sourceRecords, 4);
  assert.equal(first.manifest.summary.displayTracers, 4);
  assert.equal(first.manifest.summary.rosettes, 2);
  assert.deepEqual(first.manifest.summary.sourceCounts, { QSO: 1, ELG: 1, LRG: 1, BGS: 1 });
  assert.equal(first.manifest.selection.randomCatalogueIncluded, false);
  assert.ok(first.manifest.rosettes.every((rosette) => rosette.angularRadiusDegrees > 0));
  assert.ok(first.tracers.every((tracer) => tracer.lookbackTimeGyr > 0));
});

test("round-trips target identity, tracer class and derived lookback time", () => {
  const build = buildDesiEdrL10(Buffer.from(fixture), {
    expectedRecordCount: 4,
    sampleModulo: 1,
  });
  const serialized = serializeDesiEdrL10(build);
  const decoded = decodeDesiEdrL10BinaryPack(serialized.files["cosmological-survey.bin"]);

  assert.equal(decoded.header.sourceRecordCount, 4);
  assert.equal(decoded.header.tracerCount, 4);
  assert.equal(decoded.header.rosetteCount, 2);
  assert.deepEqual(
    decoded.tracers.map(({ targetId, tracer, rosette }) => ({ targetId, tracer, rosette })),
    build.tracers.map(({ targetId, tracer, rosette }) => ({ targetId, tracer, rosette })),
  );
  assert.ok(decoded.tracers[3].lookbackTimeGyr > decoded.tracers[0].lookbackTimeGyr);
});

test("bins the full source before sampling and preserves the ICRS centroid across RA zero", () => {
  const csv = Buffer.from(`TARGETID,RA,DEC,REDSHIFT,ROSETTE,TRACER,X,Y,Z
1,359.99,89,0.12,0,0,1,0,0
2,359.98,89,0.14,0,0,3,0,0
3,359.99,89,0.16,0,0,1,0,0
4,359.99,89,0.12,0,1,1,0,0
5,0.01,89,0.12,0,0,1,0,0
`);
  const detailed = buildDesiEdrL10(csv, { sampleModulo: 1 });
  const sparse = buildDesiEdrL10(csv, { sampleModulo: 65535 });
  assert.deepEqual(sparse.aggregate, detailed.aggregate);
  assert.equal(sparse.aggregate.cells.length, 4);
  const merged = sparse.aggregate.cells.find((row) => row[3] === 2);
  assert.equal(merged[0], "QSO");
  assert.equal(merged[2], 2);
  assert.ok(Math.abs(merged[4] - 359.9825) < 1e-6);
  assert.ok(Math.abs(merged[6] - 2) < 1e-7);
  assert.equal(
    sparse.aggregate.cells.reduce((sum, row) => sum + row[3], 0),
    5,
  );
});
