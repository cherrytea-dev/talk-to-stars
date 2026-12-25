import assert from "node:assert/strict";
import test from "node:test";

import { auditTwoMrsHeasarcStream, auditTwoMrsTsv } from "./audit-2mrs-source.mjs";

const fixture = `#
#INFO\trequest_date=2026-11-13T14:08:34\tQuery execution date
#INFO\trequest=https://example.invalid/2mrs\tFull request URL
#INFO\trights_uri=https://cds.unistra.fr/vizier-org/licences_vizier.html\tLicence URI
#Name: J/ApJS/199/26
#Name: J/ApJS/199/26/table3
recno\tID\tRAJ2000\tDEJ2000\tGLON\tGLAT\tKcmag\tcz\te_cz\tn_cz\tr_cz
 \t \tdeg\tdeg\tdeg\tdeg\tmag\tkm/s\tkm/s\t \t
--------\t----------------\t---------\t---------\t---------\t---------\t------\t-----\t---\t-\t-------------------
       1\tfixture-nearby\t010.68471\t+41.26875\t121.17430\t-21.57319\t0.797\t-300\t4\tN\tfixture-reference
       2\tfixture-distant\t219.96600\t-53.30376\t310.00000\t+08.00000\t11.754\t51864\t40\tN\tfixture-reference
       3\tfixture-missing\t098.86510\t+81.57174\t130.00000\t+20.00000\t11.754\t\t\t\t
`;

test("audits 2MRS observed coordinates and barycentric cz without deriving distance", () => {
  const report = auditTwoMrsTsv(fixture, {
    expectedRecordCount: 3,
    expectedRedshiftCount: 2,
  });

  assert.equal(report.source.table, "J/ApJS/199/26/table3");
  assert.equal(report.source.rightsUri, "https://cds.unistra.fr/vizier-org/licences_vizier.html");
  assert.equal(report.records.total, 3);
  assert.equal(report.records.withBarycentricCz, 2);
  assert.equal(report.records.withoutBarycentricCz, 1);
  assert.equal(report.records.minimumCzKmPerSecond, -300);
  assert.equal(report.records.maximumCzKmPerSecond, 51_864);
  assert.equal(report.schema.modelDerivedDistanceIncluded, false);
  assert.match(report.snapshot.sha256, /^[a-f0-9]{64}$/);
});

test("rejects duplicate stable catalogue IDs", () => {
  assert.throws(
    () => auditTwoMrsTsv(fixture.replace("fixture-distant", "fixture-nearby")),
    /Duplicate 2MRS ID: fixture-nearby/,
  );
});

test("audits the public NASA HEASARC stream as a reproducible redistribution source", () => {
  const heasarcFixture = `name|ra|dec|lii|bii|ks_mag_0|ks_mag_0_error|radial_velocity|radial_velocity_error|radial_velocity_source|ref_radial_velocity
2MASS J00000000+0000000|10.5|20.25|180|5|10.2|0.03|-300|4|N|fixture-reference
2MASS J00000001+0000001|120|-40|0|8|11.4|0.08||||
`;
  const report = auditTwoMrsHeasarcStream(heasarcFixture, {
    expectedRecordCount: 2,
    expectedRedshiftCount: 1,
    requestUrl: "https://heasarc.gsfc.nasa.gov/xamin/query?table=twomassrsc",
    retrievedAt: "2026-11-13T16:37:15Z",
  });

  assert.equal(report.source.table, "twomassrsc");
  assert.equal(report.source.redistributionVerified, true);
  assert.equal(report.source.rightsUri, "https://www.usa.gov/government-works");
  assert.equal(report.records.withoutBarycentricCz, 1);
});
