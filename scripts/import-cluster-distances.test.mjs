import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  parseNgvsDistances,
  parseAcsDistances,
  validateClusterDistances,
} from "./import-cluster-distances.mjs";

const keys = "VCC\tAName\tNGVS\tRAJ2000\tDEJ2000\tdRef\te_dRef\t(m-M)\te_(m-M)\tQ";
const ngvs = `${keys}\nunits\n-----\n1316\tNGC4486\tNGVSJ12:30:49.42+12:23:28.0\t187.7059365\t12.3911224\t16.72\t0.67\t31.116\t0.087\tq1\n66\tNGC4178\tNGVSJ12:12:46.57+10:51:59.8\t183.1940241\t10.8666242\t19.10\t7.17\t31.405\t0.814\tq3\n`;

test("reads preferred NGVS distance/error and retains low-quality records", () => {
  const rows = parseNgvsDistances(ngvs);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].catalogueId, "vcc-1316");
  assert.equal(rows[0].distanceMpc, 16.72);
  assert.equal(rows[0].uncertaintyMpc, 0.67);
  assert.equal(rows[1].quality, "q3");
  assert.equal(rows[1].distanceMpc, 19.1);
  assert.throws(() => parseNgvsDistances(ngvs.replace("16.72", "")), /Missing\/invalid/);
  assert.throws(() => parseNgvsDistances("#INFO\tError=not found"), /VizieR/);
});

test("limits ACS parsing to the two source tables and excludes TeX annotations", () => {
  const pair = (a, b) =>
    `${a}<math><mo>±</mo><annotation encoding="application/x-tex">\\pm</annotation></math>${b}`;
  const row = (id, d, mu) =>
    `<tr>${[id, pair(1.4, 0.01), pair(29.6, 0.02), pair(mu, 0.076), pair(d, 0.6), "10.1", "NGC4486, M87"].map((v) => `<td>${v}</td>`).join("")}</tr>`;
  const html =
    row("VCC9999", 99, 99) +
    `<figure id="S6.T1">${row("FCC213", 20.9, 31.596)}</figure><figure id="S6.T2">${row("VCC1316", 16.7, 31.111)}</figure>`;
  const rows = parseAcsDistances(html);
  assert.deepEqual(
    rows.map((r) => r.catalogueId),
    ["fcc-213", "vcc-1316"],
  );
  assert.equal(rows[1].distanceModulus, 31.111);
  assert.equal(rows[1].uncertaintyMpc, 0.6);
  assert.throws(() => parseAcsDistances(""), /not found/);
});

test("validates the full pinned 278+134 census and rejects mismatched distances", () => {
  const snapshot = JSON.parse(
    readFileSync(
      new URL("../src/features/extragalactic/data/clusterDistances.snapshot.json", import.meta.url),
    ),
  );
  validateClusterDistances(snapshot);
  assert.equal(snapshot.measurements.length, 412);
  const invalid = structuredClone(snapshot);
  invalid.measurements[0].distanceMpc = 100;
  assert.throws(() => validateClusterDistances(invalid), /mismatch/);
  const duplicate = structuredClone(snapshot);
  duplicate.measurements.push(duplicate.measurements[0]);
  assert.throws(() => validateClusterDistances(duplicate), /Duplicate/);
});
