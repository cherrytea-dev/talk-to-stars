import assert from "node:assert/strict";
import test from "node:test";
import { bumpVersion, classifyCommit, compareVersions, recommendBump } from "./version-policy.mjs";

test("classifies conventional commits that affect releases", () => {
  assert.equal(classifyCommit("feat(ui): add navigator"), "feature");
  assert.equal(classifyCommit("fix: restore flight"), "patch");
  assert.equal(classifyCommit("perf(rendering): reuse buffers"), "patch");
  assert.equal(classifyCommit("feat(api)!: replace snapshot format"), "breaking");
  assert.equal(classifyCommit("docs: explain controls"), "none");
});

test("uses pre-1.0 minor releases for features and breaking changes", () => {
  assert.equal(recommendBump(["fix: a", "feat: b"], "0.9.0"), "minor");
  assert.equal(recommendBump(["feat!: b"], "0.9.0"), "minor");
  assert.equal(bumpVersion("0.9.0", "minor"), "0.10.0");
});

test("uses patch releases when the delta contains only fixes", () => {
  assert.equal(recommendBump(["docs: a", "fix: b"], "0.9.0"), "patch");
  assert.equal(bumpVersion("0.9.0", "patch"), "0.9.1");
});

test("reserves post-1.0 major releases for breaking changes", () => {
  assert.equal(recommendBump(["fix!: replace behavior"], "1.4.2"), "major");
  assert.equal(bumpVersion("1.4.2", "major"), "2.0.0");
});

test("compares stable semantic versions numerically", () => {
  assert.equal(compareVersions("0.10.0", "0.9.9") > 0, true);
  assert.equal(compareVersions("1.0.0", "1.0.0"), 0);
});
