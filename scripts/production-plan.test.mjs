import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { canSkip } from "./production-plan.mjs";

const push = { ref: "refs/heads/main", before: "a".repeat(64), after: "b".repeat(64) };
const previous = {
  head_branch: "main",
  head_sha: push.before,
  event: "push",
  status: "completed",
  conclusion: "success",
};
const docs = () => ["project/README.md", "scripts/atlas.mjs", ".agents/skills/atlas-work/SKILL.md"];

test("only known local paths following a successful previous main push can skip", async () => {
  assert.equal(await canSkip(push, docs, () => previous), true);
  for (const result of [
    undefined,
    { ...previous, conclusion: "failure" },
    { ...previous, conclusion: "cancelled" },
    { ...previous, status: "in_progress" },
    { ...previous, head_sha: push.after },
    { ...previous, head_branch: "staging" },
    { ...previous, head_branch: "master" },
    { ...previous, event: "pull_request" },
  ]) {
    assert.equal(await canSkip(push, docs, () => result), false);
  }
  const offline = () => {
    throw new Error("offline");
  };
  assert.equal(await canSkip(push, docs, offline), false);
  assert.equal(await canSkip(push, offline, () => previous), false);
});

test("unknown ranges, runtime, public docs and CI inputs always get full verification", async () => {
  for (const event of [
    { ref: "refs/heads/master" },
    { forced: true },
    { created: true },
    { before: "0".repeat(64) },
    { after: "bad" },
  ]) {
    assert.equal(await canSkip({ ...push, ...event }, docs, () => previous), false);
  }
  for (const path of [
    "src/main.ts",
    "public/assets/ATTRIBUTION.md",
    "package.json",
    "pnpm-lock.yaml",
    ".github/workflows/production.yml",
    "scripts/production.mjs",
    "scripts/verify-production.sh",
    "scripts/version-policy.mjs",
    "functions/ai-chat/package.json",
    "unknown",
  ]) {
    assert.equal(
      await canSkip(
        push,
        () => [...docs(), path],
        () => previous,
      ),
      false,
    );
  }
});

function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), "atlas-plan-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("the planner checks the whole push and catches moves out of production paths", async (t) => {
  const cwd = scratch(t);
  const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.org");
  writeFileSync(join(cwd, "index.html"), "site");
  git("add", "index.html");
  git("commit", "-qm", "initial");
  const before = git("rev-parse", "HEAD");
  git("mv", "index.html", "README.md");
  git("commit", "-qm", "move");
  const docsBase = git("rev-parse", "HEAD");
  writeFileSync(join(cwd, "AGENTS.md"), "docs");
  git("add", "AGENTS.md");
  git("commit", "-qm", "docs");
  const after = git("rev-parse", "HEAD");
  const orig = process.cwd();
  try {
    process.chdir(cwd);
    const lookup = (head_sha) => ({ ...previous, head_sha });
    assert.equal(await canSkip({ ...push, before, after }, undefined, lookup), false);
    assert.equal(await canSkip({ ...push, before: docsBase, after }, undefined, lookup), true);
  } finally {
    process.chdir(orig);
  }
});

test("verification measures failed stages, excludes local tools and stops on failure", (t) => {
  const dir = scratch(t);
  const report = join(dir, "report");
  // Simulate every command. This test must never launch a real build or browser.
  for (const bin of ["node", "pnpm"]) {
    writeFileSync(
      join(dir, bin),
      '#!/bin/sh\necho "$@"\nif [ "$1" = "$FAIL_ON" ]; then exit 7; fi\n',
      { mode: 0o755 },
    );
  }
  const run = (fail) =>
    spawnSync("bash", ["scripts/verify-production.sh"], {
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: dir + ":" + process.env.PATH,
        GITHUB_STEP_SUMMARY: report,
        FAIL_ON: fail,
      },
    });
  const result = run("test");
  assert.equal(result.status, 7);
  assert.match(result.stdout, /production\.test\.mjs/);
  assert.doesNotMatch(result.stdout, /atlas\.test|supervise-dev-server|build:ai-function/);
  assert.match(readFileSync(report, "utf8"), /Vitest \| \d+ \| failed/);
  const all = run("never");
  assert.equal(all.status, 0);
  assert.match(all.stdout, /check-production-build\.mjs/);
  assert.match(readFileSync(report, "utf8"), /Compiled smoke tests \| \d+ \| passed/);
});
