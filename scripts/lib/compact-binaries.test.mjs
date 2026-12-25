import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCompactBinaryVotable, normalizeCompactBinary } from "./compact-binaries.mjs";
test("preserves long Gaia identities, missing cells and explicit period units", () => {
  const xml =
    '<VOTABLE><FIELD name="Main_ID"/><FIELD name="Gaia_ID"/><FIELD name="Period" unit="hr"/><FIELD name="Mx"/><TABLEDATA><TR><TD>Example &amp; companion</TD><TD>4373465352415301632</TD><TD>24</TD><TD/></TR></TABLEDATA></VOTABLE>';
  const { rows, units } = parseCompactBinaryVotable(xml);
  const record = normalizeCompactBinary(rows[0], "fortin-lmxb", units);
  assert.equal(record.gaiaId, "4373465352415301632");
  assert.equal(record.periodDays, 1);
  assert.equal(record.compactMassSolar, null);
  assert.equal(record.compactKind, "unknown");
  assert.equal(
    normalizeCompactBinary({ ...rows[0], Period: "24" }, "fortin-hmxb", { Period: "d" }).periodDays,
    24,
  );
});
