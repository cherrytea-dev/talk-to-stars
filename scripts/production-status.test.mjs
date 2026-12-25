import assert from "node:assert/strict";
import test from "node:test";
import { inspectRun } from "./production-status.mjs";

const sha = "7".repeat(64);
const run = {
  id: 12,
  event: "push",
  head_branch: "main",
  head_sha: sha,
  status: "completed",
  conclusion: "success",
  run_attempt: 1,
};
const verify = { name: "verify", head_sha: sha, conclusion: "success" };
const step = {
  name: "Deploy changed components and verify the live routes",
  conclusion: "success",
};
const deploy = {
  id: 34,
  name: "deploy",
  head_sha: sha,
  conclusion: "success",
  steps: [step],
  run_attempt: 1,
};
const root = "https://api.github.com/repos/cherrytea-dev/talk-to-stars/actions/";
const responses =
  (...replies) =>
  async () =>
    Response.json(replies.shift());

test("production status checks the exact main push and never sends auth to the log host", async () => {
  const calls = [];
  const replies = [
    Response.json({ workflow_runs: [run] }),
    Response.json({ jobs: [verify, deploy] }),
    Response.redirect("https://logs.example.com/signed", 302),
    new Response("private data\nHosting unchanged\nProduction routes verified\n"),
  ];
  const state = await inspectRun(sha, "test", async (url, opts) => {
    calls.push([String(url), opts.redirect, opts.headers?.authorization]);
    return replies.shift();
  });
  assert.deepEqual(calls, [
    [
      root + "workflows/production.yml/runs?branch=main&event=push&head_sha=" + sha,
      "error",
      "Bearer test",
    ],
    [root + "runs/12/jobs?filter=latest", "error", "Bearer test"],
    [root + "jobs/34/logs", "manual", "Bearer test"],
    ["https://logs.example.com/signed", "error", undefined],
  ]);
  assert.equal(state.ok, true);
  assert.match(state.message, /Hosting unchanged\nProduction routes verified/);
  assert.doesNotMatch(state.message, /private|signed|Bearer/);
});

test("unrelated and pending runs cannot confirm a deployment", async () => {
  for (const change of [
    { head_sha: "8".repeat(64) },
    { head_branch: "master" },
    { event: "pull_request" },
    { status: "in_progress" },
  ]) {
    const state = await inspectRun(
      sha,
      "test",
      responses({ workflow_runs: [{ ...run, ...change }] }),
    );
    assert.equal(state.pending, true);
    assert.ok(!state.ok);
  }
  await assert.rejects(inspectRun("bad", "test"), /full commit/);
  await assert.rejects(
    inspectRun(sha, "test", async () => new Response("private", { status: 403 })),
    /^Error: GitHub Actions HTTP 403$/,
  );
});

test("a skipped deployment is distinct from a failed, stale or incomplete route check", async () => {
  const read = (job, result = run) =>
    inspectRun(sha, "test", responses({ workflow_runs: [result] }, { jobs: [verify, job] }));
  const skipped = await read({ ...deploy, conclusion: "skipped", steps: [] });
  assert.equal(skipped.ok, true);
  assert.match(skipped.message, /deploy skipped/);
  for (const change of [
    { steps: [] },
    { head_sha: "8".repeat(40) },
    { run_attempt: 0 },
    { conclusion: "cancelled" },
  ]) {
    assert.equal((await read({ ...deploy, ...change })).ok, false);
  }
  const failed = await read(
    { ...deploy, conclusion: "failure", steps: [{ name: "Auth", conclusion: "failure" }] },
    { ...run, conclusion: "failure" },
  );
  assert.equal(failed.ok, false);
  assert.match(failed.message, /deploy failure \(Auth\)/);
  assert.match((await read(deploy)).message, /Component log unavailable/);
});
