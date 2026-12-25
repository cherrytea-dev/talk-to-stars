import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SEMVER_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const RELEASE_TAG_PATTERN = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export function isCommitId(value) {
  return typeof value === "string" && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value);
}

export function parseVersion(value) {
  const match = SEMVER_PATTERN.exec(value);
  if (!match) throw new Error(`Expected a stable SemVer version, received: ${value}`);
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
}

export function compareVersions(left, right) {
  const a = parseVersion(left);
  const b = parseVersion(right);
  return a.major - b.major || a.minor - b.minor || a.patch - b.patch;
}

export function bumpVersion(version, bump) {
  const current = parseVersion(version);

  if (bump === "major") return `${current.major + 1}.0.0`;
  if (bump === "minor") return `${current.major}.${current.minor + 1}.0`;
  if (bump === "patch") return `${current.major}.${current.minor}.${current.patch + 1}`;
  if (bump === null) return version;

  throw new Error(`Unsupported version bump: ${bump}`);
}

export function classifyCommit(message) {
  if (/^BREAKING[ -]CHANGE:/im.test(message) || /^[a-z]+(?:\([^)]+\))?!:/m.test(message)) {
    return "breaking";
  }
  if (/^feat(?:\([^)]+\))?:/m.test(message)) return "feature";
  if (/^(?:fix|perf|revert)(?:\([^)]+\))?:/m.test(message)) return "patch";
  return "none";
}

export function recommendBump(messages, baseVersion) {
  const categories = messages.map(classifyCommit);
  const base = parseVersion(baseVersion);

  if (categories.includes("breaking")) return base.major === 0 ? "minor" : "major";
  if (categories.includes("feature")) return "minor";
  if (categories.includes("patch")) return "patch";
  return null;
}

function runGit(args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

export function latestReleaseTag(ref = "HEAD") {
  const releaseTags = runGit([
    "tag",
    "--merged",
    ref,
    "--list",
    "v[0-9]*.[0-9]*.[0-9]*",
    "--sort=-version:refname",
  ])
    .split("\n")
    .filter((tag) => RELEASE_TAG_PATTERN.test(tag));

  return releaseTags[0] ?? null;
}

function readRepositoryState() {
  const packagePath = fileURLToPath(new URL("../package.json", import.meta.url));
  const packageJson = JSON.parse(readFileSync(packagePath, "utf8"));
  const currentVersion = packageJson.version;
  parseVersion(currentVersion);

  const latestTag = latestReleaseTag();
  // The clean snapshot carries the existing package version until the first reachable tag.
  if (!latestTag && runGit(["rev-parse", "--is-shallow-repository"]) === "true")
    throw new Error("Cannot establish a release baseline from shallow history without a tag.");
  const baseline = latestTag ?? runGit(["rev-list", "--max-parents=0", "--first-parent", "HEAD"]);
  const baseVersion = latestTag
    ? latestTag.slice(1)
    : JSON.parse(runGit(["show", baseline + ":package.json"])).version;
  const rawLog = runGit(["log", "--no-merges", "--format=%B%x00", `${baseline}..HEAD`]);
  const messages = rawLog
    ? rawLog
        .split("\0")
        .map((message) => message.trim())
        .filter(Boolean)
    : [];
  const categories = messages.map(classifyCommit);
  const bump = recommendBump(messages, baseVersion);
  const computedRecommendation = bump ? bumpVersion(baseVersion, bump) : baseVersion;
  const recommendedVersion =
    compareVersions(currentVersion, computedRecommendation) > 0
      ? currentVersion
      : computedRecommendation;

  return {
    packagePath,
    packageJson,
    currentVersion,
    latestTag,
    baseline,
    commitsSinceRelease: messages.length,
    releaseWorthyCommits: categories.filter((category) => category !== "none").length,
    bump,
    recommendedVersion,
    categories: {
      breaking: categories.filter((category) => category === "breaking").length,
      feature: categories.filter((category) => category === "feature").length,
      patch: categories.filter((category) => category === "patch").length,
    },
  };
}

function printSummary(state, asJson) {
  const summary = {
    currentVersion: state.currentVersion,
    latestTag: state.latestTag,
    baseline: state.baseline,
    commitsSinceRelease: state.commitsSinceRelease,
    releaseWorthyCommits: state.releaseWorthyCommits,
    categories: state.categories,
    recommendedBump: state.bump,
    recommendedVersion: state.recommendedVersion,
    updateRequired: state.currentVersion !== state.recommendedVersion,
  };

  if (asJson) {
    process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
    return;
  }

  const tagLabel = state.latestTag ?? "none (snapshot " + state.baseline.slice(0, 12) + ")";
  process.stdout.write(
    [
      `Current package version: ${state.currentVersion}`,
      `Latest release tag: ${tagLabel}`,
      `Commits since release: ${state.commitsSinceRelease} (${state.releaseWorthyCommits} release-worthy)`,
      `Commit mix: ${state.categories.feature} feature, ${state.categories.patch} patch, ${state.categories.breaking} breaking`,
      `Recommendation: ${state.bump ?? "none"} -> ${state.recommendedVersion}`,
    ].join("\n") + "\n",
  );
}

function main() {
  const args = new Set(process.argv.slice(2));
  const state = readRepositoryState();
  if (args.has("--stable")) {
    if (parseVersion(state.currentVersion).major !== 0)
      throw new Error("--stable is only for the first 1.0.0 release.");
    state.bump = "major";
    state.recommendedVersion = "1.0.0";
  }

  if (args.has("--apply")) {
    if (state.bump === "major" && !args.has("--allow-major")) {
      throw new Error(
        "Refusing an automatic major release; rerun with --allow-major after approval.",
      );
    }
    if (state.currentVersion !== state.recommendedVersion) {
      state.packageJson.version = state.recommendedVersion;
      writeFileSync(state.packagePath, `${JSON.stringify(state.packageJson, null, 2)}\n`);
      state.currentVersion = state.recommendedVersion;
    }
  }

  printSummary(state, args.has("--json"));
}

const entryPath = process.argv[1] ? fileURLToPath(new URL(`file://${process.argv[1]}`)) : null;
if (entryPath && fileURLToPath(import.meta.url) === entryPath) main();
