import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { isCommitId } from "./version-policy.mjs";

const repo = "cherrytea-dev/talk-to-stars";
const routeStep = "Deploy changed components and verify the live routes";

function keychainToken() {
  try {
    const token = execFileSync(
      "/usr/bin/security",
      ["find-generic-password", "-a", "cherrytea-dev", "-s", "codex-talk-to-stars-actions", "-w"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    ).trim();
    if (/^[\w-]+$/.test(token)) return token;
  } catch {
    // Do not surface command output or credential details.
  }
  throw new Error("Actions credential unavailable. See project/PRODUCTION.md.");
}

export async function inspectRun(sha, token, request = fetch) {
  if (!isCommitId(sha)) throw new Error("Expected a full commit SHA");
  const api = async (path, redirect = "error") => {
    const response = await request("https://api.github.com/repos/" + repo + "/actions/" + path, {
      headers: { authorization: "Bearer " + token },
      redirect,
      signal: AbortSignal.timeout(15000),
    });
    if (redirect === "manual" && response.status === 302) return response;
    if (!response.ok) throw new Error("GitHub Actions HTTP " + response.status);
    return response.json();
  };
  const query = "workflows/production.yml/runs?branch=main&event=push&head_sha=" + sha;
  const { workflow_runs: runs } = await api(query);
  const run = runs.find(
    (r) => r.head_sha === sha && r.head_branch === "main" && r.event === "push",
  );
  if (!run) return { pending: true, missing: true, message: "No production run found yet" };
  if (!Number.isSafeInteger(run.id)) throw new Error("Invalid workflow run ID");
  const link = "https://github.com/" + repo + "/actions/runs/" + run.id;
  if (run.status !== "completed") return { pending: true, message: run.status + " " + link };

  const { jobs } = await api("runs/" + run.id + "/jobs?filter=latest");
  const verify = jobs.find((j) => j.name === "verify" && j.head_sha === sha);
  const deploy = jobs.find((j) => j.name === "deploy" && j.head_sha === sha);
  const details = jobs.map((job) => {
    const failure = job.steps?.find((step) => step.conclusion === "failure");
    return job.name + " " + job.conclusion + (failure ? " (" + failure.name + ")" : "");
  });
  const result = [run.conclusion + " " + link, ...details];
  const skipped = deploy?.conclusion === "skipped";
  const checked =
    deploy?.conclusion === "success" &&
    deploy.run_attempt === run.run_attempt &&
    deploy.steps?.some((step) => step.name === routeStep && step.conclusion === "success");
  const ok =
    run.conclusion === "success" && verify?.conclusion === "success" && (skipped || checked);
  if (ok && checked && Number.isSafeInteger(deploy.id)) {
    try {
      const redirect = await api("jobs/" + deploy.id + "/logs", "manual");
      const url = new URL(redirect.headers.get("location"));
      if (url.protocol !== "https:") throw new Error();
      // The signed log URL is temporary. Never print it or forward the GitHub token.
      const log = await request(url, { redirect: "error", signal: AbortSignal.timeout(15000) });
      if (!log.ok) throw new Error();
      const lines = (await log.text()).match(
        /(?:ai-chat|gaia-source|Hosting) (?:unchanged|deployed at [a-f0-9]+)|Production routes verified/g,
      );
      result.push(...(lines ?? ["No component report"]));
    } catch {
      result.push("Component log unavailable");
    }
  }
  if (!ok) result.push("Production verification incomplete");
  return { ok, message: result.join("\n") };
}

async function main(args) {
  const wait = args.includes("--wait");
  const ids = args.filter((arg) => arg !== "--wait");
  const sha =
    ids[0] ??
    execFileSync("git", ["rev-parse", "--verify", "refs/remotes/origin/main"], {
      encoding: "utf8",
    }).trim();
  if (ids.length > 1 || !isCommitId(sha))
    throw new Error("Usage: pnpm atlas:actions [FULL_SHA] [--wait]");
  const token = keychainToken();
  const start = Date.now();
  let last;
  for (;;) {
    const state = await inspectRun(sha, token);
    if (state.message !== last) console.log(sha.slice(0, 12), state.message);
    last = state.message;
    if (!state.pending || !wait) {
      process.exitCode = state.ok ? 0 : state.pending ? 2 : 1;
      return;
    }
    const limit = state.missing ? 2 : 105;
    if (Date.now() - start > limit * 60000) throw new Error("Timed out waiting for Actions");
    await sleep(15000);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
