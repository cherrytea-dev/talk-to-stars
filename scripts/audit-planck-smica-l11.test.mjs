import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { auditPlanckSmicaHeader, parseFitsHeaderSections } from "./audit-planck-smica-l11.mjs";

const header = readFileSync(
  new URL("./data/planck-pr3-smica-r3.00-header.txt", import.meta.url),
  "utf8",
);
const fixtureSha256 = "a".repeat(64);

test("audits the PR3 SMICA temperature, mask and embedded effective beam", () => {
  const report = auditPlanckSmicaHeader(header, {
    sourceSha256: fixtureSha256,
    sourceByteSize: 2_013_312_960,
  });

  assert.equal(report.publishable, true);
  assert.deepEqual(report.blockedBy, []);
  assert.equal(report.source.release, "PR3 (2018)");
  assert.equal(report.source.usageTerms, "IRSA public data; no usage restrictions");
  assert.equal(report.product.healpix.nside, 2048);
  assert.equal(report.product.healpix.pixelCount, 12 * 2048 ** 2);
  assert.equal(report.product.temperature.observedComponentSeparatedField, "I_STOKES");
  assert.equal(report.product.temperature.confidenceMaskField, "TMASK");
  assert.equal(report.product.temperature.inpaintedField, "I_STOKES_INP");
  assert.equal(report.product.effectiveIntensityBeam.maximumMultipole, 4096);
  assert.equal(report.admission.runtimeAssetBuilt, false);
});

test("rejects a header whose scientific frame or map identity drifts", () => {
  assert.throws(
    () =>
      auditPlanckSmicaHeader(header.replace("COORDSYS= 'GALACTIC'", "COORDSYS= 'EQUATORIAL'"), {
        sourceSha256: fixtureSha256,
      }),
    /Unexpected Planck SMICA map card COORDSYS/,
  );
});

test("parses the primary, component-map and beam FITS header sections", () => {
  const sections = parseFitsHeaderSections(header);
  assert.equal(sections.length, 3);
  assert.equal(sections[1]["EXT-NAME"], "COMP-MAP");
  assert.equal(sections[2].TTYPE1, "INT_BEAM");
});
