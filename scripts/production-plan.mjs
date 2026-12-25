import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isCommitId } from "./version-policy.mjs";

const localFiles = new Set([
  "AGENTS.md",
  "README.md",
  "CONTRIBUTING.md",
  "VISUAL_CONTRACT.md",
  "scripts/atlas.mjs",
  "scripts/atlas.test.mjs",
  "scripts/supervise-dev-server.sh",
  "scripts/supervise-dev-server.test.mjs",
]);

function localOnly(path) {
  return (
    localFiles.has(path) ||
    path.startsWith(".codex/") ||
    path.startsWith(".agents/skills/") ||
    /^(project|knowledge|reports|ai)\/.+\.md$/.test(path)
  );
}

function changedFiles(before, after) {
  // A shallow checkout can lack the previous tip. Fall back to the full run.
  execFileSync("git", ["merge-base", "--is-ancestor", before, after], { stdio: "pipe" });
  return execFileSync("git", ["diff", "--no-renames", "--name-only", "-z", before, after, "--"], {
    encoding: "utf8",
    stdio: "pipe",
  })
    .split("\0")
    .filter(Boolean);
}

async function previousRun(before) {
  const url = new URL(
    "https://api.github.com/repos/" +
      process.env.GITHUB_REPOSITORY +
      "/actions/workflows/production.yml/runs",
  );
  url.search = new URLSearchParams({
    event: "push",
    branch: "master",
    head_sha: before,
    per_page: "5",
  });
  const result = await fetch(url, {
    headers: { authorization: "Bearer " + process.env.GH_TOKEN },
    signal: AbortSignal.timeout(10000),
    redirect: "error",
  });
  if (!result.ok) throw new Error("Cannot verify previous run, HTTP " + result.status);
  const runs = (await result.json()).workflow_runs;
  return runs.find((run) => run.run_number === Number(process.env.GITHUB_RUN_NUMBER) - 1);
}

export async function canSkip(event, diff = changedFiles, lookup = previousRun) {
  const { before, after } = event;
  if (
    event.created ||
    event.forced ||
    event.deleted ||
    event.ref !== "refs/heads/master" ||
    !isCommitId(before) ||
    !isCommitId(after) ||
    /^0+$/.test(before) ||
    before === after
  )
    return false;
  try {
    const paths = diff(before, after);
    if (!paths.length || !paths.every(localOnly)) return false;
    const run = await lookup(before);
    return (
      run?.head_sha === before &&
      run.event === "push" &&
      run.head_branch === "master" &&
      run.status === "completed" &&
      run.conclusion === "success"
    );
  } catch {
    console.warn("Previous production run or push range unavailable. Running full verification.");
    return false;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
  const skip = event.after === process.env.GITHUB_SHA && (await canSkip(event));
  appendFileSync(process.env.GITHUB_OUTPUT, "skip=" + skip + "\n");
  const reason = skip
    ? "Only docs or local tools changed since the successful previous run. Skipping build and deployment."
    : "Full production verification required.";
  console.log(reason);
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, reason + "\n");
}
