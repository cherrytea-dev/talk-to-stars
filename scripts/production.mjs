import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, lstatSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { isCommitId, parseVersion } from "./version-policy.mjs";

const project = "talk-to-stars";
const origin = "https://stars.cherrytea.dev";
const marker = "atlas-version.json";
const services = [
  ["ai-chat", "aiChat"],
  ["gaia-source", "gaiaSource"],
];
const flags = ["--project=" + project, "--region=europe-west1", "--quiet"];
const json = (file) => JSON.parse(readFileSync(file, "utf8"));

function requireState(ok, message) {
  if (!ok) throw new Error(message);
}

// Hash paths and file content only. Timestamps, commit IDs and CI run IDs
// must not turn a retry or documentation change into a new deployment.
function digest(root, files) {
  const aggregate = createHash("sha256");
  function visit(path) {
    const file = join(root, path);
    const stat = lstatSync(file);
    if (stat.isDirectory()) {
      for (const entry of readdirSync(file).sort()) visit(join(path, entry));
      return;
    }
    requireState(stat.isFile(), "Unsupported deployment input: " + path);
    const hash = createHash("sha256").update(readFileSync(file)).digest("hex");
    aggregate.update(JSON.stringify([path, hash]));
  }
  files.forEach(visit);
  // A Google Cloud label value is limited to 63 characters.
  return aggregate.digest("hex").slice(0, 48);
}

export function outputs(root = ".") {
  const { version } = json(join(root, "package.json"));
  parseVersion(version);
  const { hosting } = json(join(root, "firebase.json"));
  requireState(
    hosting?.site === project && hosting.public === "dist",
    "Unexpected Firebase target",
  );
  requireState(lstatSync(join(root, "dist/index.html")).isFile(), "Missing website");
  requireState(!readdirSync(join(root, "dist")).includes(marker), "Expected a fresh build");
  const functions = services.map(([name, entry]) => {
    const source = "functions/" + name;
    const dir = join(root, source);
    requireState(
      lstatSync(join(dir, "dist", entry + ".js")).isFile(),
      "Missing bundle for " + name,
    );
    return {
      name,
      entry,
      source,
      digest: digest(dir, ["package.json", "pnpm-lock.yaml", ".gcloudignore", "dist"]),
    };
  });
  return { version, functions, hosting: digest(root, ["firebase.json", "dist"]) };
}

function describe(name) {
  return JSON.parse(
    execFileSync(
      "gcloud",
      ["functions", "describe", name, "--v2", ...flags, "--format=json(state,labels)"],
      { encoding: "utf8" },
    ),
  );
}

async function live(path) {
  return fetch(origin + path, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
}

async function readSite() {
  const response = await live("/" + marker);
  // Before the first CI release Hosting may serve the SPA for a missing marker.
  if (
    response.status === 404 ||
    (response.ok && response.headers.get("content-type")?.startsWith("text/html"))
  )
    return null;
  requireState(response.ok, "Cannot read production metadata: HTTP " + response.status);
  const site = await response.json();
  requireState(
    typeof site.version === "string" && isCommitId(site.sha),
    "Invalid production metadata",
  );
  return site;
}

const transientReads = new Set([
  "UND_ERR_SOCKET",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
  "ECONNRESET",
  "ETIMEDOUT",
  "EAI_AGAIN",
]);

export async function checkMaster(sha, request = fetch, wait = sleep) {
  const url =
    "https://api.github.com/repos/" + process.env.GITHUB_REPOSITORY + "/git/ref/heads/master";
  for (let attempt = 1; ; attempt++) {
    try {
      // Synchronous cloud deployments can leave a pooled GitHub socket idle for minutes.
      const response = await request(url, {
        headers: { authorization: "Bearer " + process.env.GH_TOKEN, connection: "close" },
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      requireState(response.ok, "Cannot verify GitHub master: HTTP " + response.status);
      const tip = (await response.json()).object?.sha;
      requireState(isCommitId(tip), "Invalid GitHub master response");
      requireState(tip === sha, "Run superseded: GitHub master changed");
      return;
    } catch (error) {
      const code = error.cause?.code ?? error.code;
      if (error.name !== "TimeoutError" && !transientReads.has(code)) throw error;
      const reason = error.name === "TimeoutError" ? error.name : code;
      if (attempt === 3) {
        throw new Error("Cannot verify GitHub master after 3 attempts: " + reason, {
          cause: error,
        });
      }
      console.warn("Retrying GitHub master check after " + reason);
      await wait(attempt * 1000);
    }
  }
}

async function checkRoutes(expected) {
  const site = await readSite();
  requireState(
    site &&
      site.sha === expected.sha &&
      site.digest === expected.digest &&
      site.version === expected.version,
    "Published hosting version mismatch",
  );
  const chat = await live("/api/ai/status");
  requireState(chat.ok && (await chat.json()).configured === true, "AI service is not configured");
  const gaia = await live("/api/gaia/source/invalid");
  requireState(
    gaia.status === 400 && typeof (await gaia.json()).error === "string",
    "Gaia route check failed",
  );
}

async function retry(check) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await check();
    } catch (error) {
      if (attempt === 5) throw error;
      await sleep(5000);
    }
  }
}

function report(line) {
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, "- " + line + "\n");
}

const cloud = {
  describe,
  readSite,
  checkMaster,
  checkRoutes,
  retry,
  report,
  run(bin, args) {
    const target = bin === "gcloud" ? args[2] : "Hosting";
    const start = performance.now();
    try {
      execFileSync(bin, args, { stdio: "inherit" });
    } finally {
      report(
        target + " deploy command took " + ((performance.now() - start) / 1000).toFixed(1) + " s",
      );
    }
  },
  writeSite: (site) =>
    writeFileSync(join("dist", marker), JSON.stringify(site) + "\n", { flag: "wx" }),
};

export async function publish(build, sha, api) {
  requireState(isCommitId(sha), "Invalid release commit");
  await api.checkMaster(sha);
  const previous = await api.readSite();
  const status = build.functions.map(({ name }) => {
    const current = api.describe(name);
    requireState(current.state === "ACTIVE", name + " is not active");
    return current.labels?.atlas_digest;
  });
  for (const [i, fn] of build.functions.entries()) {
    if (status[i] === fn.digest) {
      api.report(fn.name + " unchanged");
      continue;
    }
    await api.checkMaster(sha);
    api.run("gcloud", [
      "functions",
      "deploy",
      fn.name,
      ...flags,
      "--gen2",
      "--runtime=nodejs24",
      `--build-service-account=projects/${project}/serviceAccounts/atlas-functions-build@${project}.iam.gserviceaccount.com`,
      "--trigger-http",
      "--entry-point=" + fn.entry,
      "--source=" + fn.source,
      // Split long object IDs to keep each label within the 63-character limit.
      "--update-labels=atlas_digest=" +
        fn.digest +
        ",atlas_sha=" +
        sha.slice(0, 40) +
        (sha.length === 64 ? ",atlas_sha_tail=" + sha.slice(40) : ""),
    ]);
    await api.retry(() => {
      const latest = api.describe(fn.name);
      requireState(
        latest.state === "ACTIVE" && latest.labels?.atlas_digest === fn.digest,
        "Function deployment not verified: " + fn.name,
      );
    });
    api.report(fn.name + " deployed at " + sha);
  }
  let site = previous;
  if (previous?.digest !== build.hosting || previous?.version !== build.version) {
    await api.checkMaster(sha);
    site = { version: build.version, sha, digest: build.hosting, channel: "master" };
    api.writeSite(site);
    api.run("firebase", ["deploy", "--only", "hosting", "--project", project, "--non-interactive"]);
    api.report("Hosting deployed at " + sha);
  } else api.report("Hosting unchanged");
  await api.retry(() => api.checkRoutes(site));
  api.report("Production routes verified");
}

async function main() {
  const { GITHUB_ACTIONS, GITHUB_EVENT_NAME, GITHUB_REF, GITHUB_SHA, GH_TOKEN } = process.env;
  requireState(
    GITHUB_ACTIONS === "true" &&
      GITHUB_EVENT_NAME === "push" &&
      GITHUB_REF === "refs/heads/master" &&
      GH_TOKEN,
    "Requires a push to master in GitHub Actions",
  );
  const head = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  requireState(GITHUB_SHA === head, "Unexpected checkout");
  await publish(outputs(), head, cloud);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) await main();
