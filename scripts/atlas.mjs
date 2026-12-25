import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isCommitId, parseVersion } from "./version-policy.mjs";

// Keep the established preview branch. Historical "main" is an old baseline.
const integration = "codex/m3-solar-time";
const owner = process.env.CODEX_THREAD_ID || process.env.ATLAS_WRITER;
const [command, action, ...args] = process.argv.slice(2);
const run = (cwd, bin, ...argv) =>
  execFileSync(bin, argv, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trimEnd();
const git = (cwd, ...argv) => run(cwd, "git", ...argv);
const here = git(".", "rev-parse", "--show-toplevel");
const common = git(here, "rev-parse", "--path-format=absolute", "--git-common-dir");
const head = (dir) => git(dir, "rev-parse", "HEAD");
const branch = (dir) => git(dir, "branch", "--show-current");
const dirty = (dir) => git(dir, "status", "--porcelain", "--untracked-files=all");
const pin = (name) => "refs/atlas/verified/" + name;
const read = (file) => (existsSync(file) ? readFileSync(file, "utf8") : "");
const lease = (dir) => join(git(dir, "rev-parse", "--absolute-git-dir"), "atlas-writer");
function check(value, message) {
  if (!value) throw new Error(message);
}
function trees() {
  return git(here, "worktree", "list", "--porcelain", "-z")
    .split("\0\0")
    .filter(Boolean)
    .map((block) => {
      const [path, ...info] = block.split("\0");
      const ref = info.find((field) => field.startsWith("branch "));
      return { dir: path.slice(9), ref: ref?.slice("branch refs/heads/".length) };
    });
}
const primary = trees()[0].dir;
const review = primary + "-atlas-review";
function base() {
  check(branch(primary) === integration, "Primary checkout must be on " + integration);
  return head(primary);
}
function clean(dir) {
  check(!dirty(dir), "Pending files in " + dir);
  const admin = git(dir, "rev-parse", "--absolute-git-dir");
  for (const name of [
    "MERGE_HEAD",
    "CHERRY_PICK_HEAD",
    "REVERT_HEAD",
    "rebase-merge",
    "rebase-apply",
    "sequencer",
    "BISECT_LOG",
  ]) {
    check(!existsSync(join(admin, name)), "Git operation in progress in " + dir);
  }
}
function requireOwner(dir) {
  check(read(lease(dir)) === owner, "Writer lease required in " + dir);
}
function acquire(dir, previous) {
  const file = lease(dir);
  const old = read(file);
  if (previous) {
    check(old === previous, "Writer changed. Inspect status again.");
    unlinkSync(file);
  } else if (old === owner) return;
  check(!existsSync(file), "Busy. Writer " + old);
  writeFileSync(file, owner, { flag: "wx" });
}
function taskName(name) {
  check(/^[a-z0-9][a-z0-9-]{0,62}$/.test(name || ""), "Expected a lowercase task slug");
  return name;
}
function refs(pattern) {
  return git(here, "for-each-ref", "--format=%(refname:strip=2)", "refs/heads/" + pattern)
    .split("\n")
    .filter(Boolean);
}
function status() {
  for (const { dir, ref } of trees()) {
    if (!existsSync(dir)) {
      console.log("Missing", dir);
      continue;
    }
    console.log(
      ref || "detached",
      head(dir).slice(0, 12),
      dirty(dir) ? "dirty" : "clean",
      read(lease(dir)) || "-",
      dir,
    );
  }
  console.log(
    "Unmerged:",
    git(here, "branch", "--no-merged", base(), "--format=%(refname:short)")
      .split("\n")
      .filter(Boolean)
      .join(" ") || "-",
  );
  console.log("Ready:", refs("ready/").join(" ") || "-");
}
function tested(dir, sha) {
  requireOwner(dir);
  check(head(dir) === sha, "Expected full tested HEAD SHA in " + dir);
  clean(dir);
}
function task(dir) {
  requireOwner(dir);
  check(dir !== primary && branch(dir).startsWith("wip/"), "Expected a WIP checkout");
  return taskName(branch(dir).slice(4));
}
function ready(name) {
  const ref = "ready/" + taskName(name);
  const dir = trees().find((t) => t.ref === ref)?.dir;
  check(dir && dir !== primary, "Missing ready checkout for " + name);
  clean(dir);
  const sha = head(dir);
  check(
    git(dir, "rev-parse", "--verify", pin(name)) === sha,
    "Ready SHA changed. Reopen and verify.",
  );
  check(!read(lease(dir)), "Ready checkout still has a writer");
  return { dir, sha };
}
function work() {
  const [name] = args;
  if (action === "park") {
    check(here === primary, "Park from primary");
    requireOwner(review);
    const dest = review + "-parked-" + Date.now();
    const source = branch(review);
    check(!source || source.startsWith("release/"), "Unexpected review branch");
    if (source) git(review, "branch", "-m", "parked/" + source + "-" + Date.now());
    git(primary, "worktree", "move", review, dest);
    unlinkSync(lease(dest));
    console.log("Preserved for inspection", dest);
  } else if (action === "start") {
    taskName(name);
    check(!refs("ready/").includes("ready/" + name), "Already ready");
    const dir = primary + "-atlas-task-" + name;
    git(primary, "worktree", "add", "-b", "wip/" + name, dir, base());
    acquire(dir);
    console.log(dir);
  } else if (action === "resume" || action === "recover") {
    check(
      here !== primary && (branch(here).startsWith("wip/") || here === review),
      "Resume inside the task or review checkout",
    );
    if (action === "recover")
      check(name && args[1] === "--confirmed-inactive", "Confirm the previous writer is inactive");
    else check(!args.length, "Use recover only after confirming the old writer stopped");
    acquire(here, name);
    console.log(here, head(here), dirty(here));
  } else if (action === "pause") {
    requireOwner(here);
    unlinkSync(lease(here));
  } else if (action === "ready") {
    const slug = task(here);
    tested(here, name);
    const start = base();
    check(git(here, "rev-list", "--count", start + "..HEAD") !== "0", "No new commits");
    check(
      !git(here, "rev-list", "--merges", start + "..HEAD"),
      "Review unexpected merge commits first",
    );
    for (const other of [...refs("wip/"), ...refs("ready/")]) {
      if (other === "wip/" + slug) continue;
      const shared = git(here, "merge-base", name, "refs/heads/" + other);
      check(
        git(here, "rev-list", "--count", start + ".." + shared) === "0",
        "Unintegrated commits shared with " + other,
      );
    }
    git(here, "diff", "--check", start + "..." + name);
    git(here, "update-ref", pin(slug), name);
    git(here, "branch", "-m", "ready/" + slug);
    unlinkSync(lease(here));
  } else if (action === "reopen") {
    check(here !== primary && branch(here).startsWith("ready/"), "Expected ready checkout");
    check(
      git(here, "rev-list", "--count", base() + "..HEAD") !== "0",
      "Already integrated. Retire this checkout.",
    );
    const slug = taskName(branch(here).slice(6));
    check(
      !existsSync(review) || read(reviewFile()).split(" ")[0] !== "ready/" + slug,
      "Integration in progress",
    );
    git(here, "branch", "-m", "wip/" + slug);
    acquire(here);
    git(here, "update-ref", "-d", pin(slug));
  } else
    throw new Error(
      "atlas:work status | start SLUG | resume | recover OLD_WRITER --confirmed-inactive | pause | ready SHA | reopen | park",
    );
}
function commit() {
  task(here);
  check(
    /^[a-z]+(\([^)]+\))?!?: .+/.test(action) && args[0] === "--" && args.length > 1,
    "atlas:commit MESSAGE -- FILE...",
  );
  check(!git(here, "diff", "--cached", "--name-only"), "Index already contains staged files");
  const files = args.slice(1);
  check(
    files.every((f) => f && !f.split("/").some((part) => ["", ".", ".."].includes(part))),
    "Use explicit relative filenames",
  );
  check(
    files.every((f) => !existsSync(join(here, f)) || !lstatSync(join(here, f)).isDirectory()),
    "Only individual files allowed",
  );
  const paths = ["--literal-pathspecs"];
  git(here, "diff", "--check");
  git(here, ...paths, "add", "--", ...files);
  const staged = git(here, "diff", "--cached", "--no-renames", "--name-only", "-z")
    .split("\0")
    .filter(Boolean);
  check(
    staged.length && staged.every((f) => files.includes(f)),
    "Only individual files allowed. Inspect the index.",
  );
  git(here, "diff", "--cached", "--check");
  git(here, ...paths, "commit", "--only", "-m", action, "--", ...files);
  console.log(head(here));
  console.log(run(here, process.execPath, "scripts/version-policy.mjs"));
}

// A single isolated checkout serializes review and release across separate CLI calls.
// The short command lock below is never held while agents edit or run checks.
function reviewFile() {
  return join(git(review, "rev-parse", "--absolute-git-dir"), "atlas-source");
}
function openReview(source, sha, start) {
  check(!existsSync(review), "Review occupied. Inspect atlas:work status.");
  if (source.startsWith("release/")) git(primary, "worktree", "add", "-b", source, review, sha);
  else git(primary, "worktree", "add", "--detach", review, sha);
  acquire(review);
  writeFileSync(reviewFile(), source + " " + start, { flag: "wx" });
  console.log(review, sha);
}
function removeClean(dir) {
  clean(dir);
  const ignored = git(
    dir,
    "ls-files",
    "--others",
    "--ignored",
    "--exclude-standard",
    "--directory",
    "-z",
  )
    .split("\0")
    .filter(Boolean);
  check(
    ignored.every(
      (path) =>
        ["node_modules/", "dist/", "coverage/", "test-results/", "playwright-report/"].includes(
          path,
        ) || path.endsWith(".tsbuildinfo"),
    ),
    "Preserve ignored files before retiring " + dir,
  );
  git(primary, "worktree", "remove", dir);
}
function retire(name) {
  const { dir, sha } = ready(name);
  git(primary, "merge-base", "--is-ancestor", sha, base());
  removeClean(dir);
  git(primary, "update-ref", "-d", "refs/heads/ready/" + name, sha);
  git(primary, "update-ref", "-d", pin(name), sha);
}
function finish(sha, isRelease) {
  check(here === primary, "Finish from the primary checkout");
  tested(review, sha);
  const [source, start] = read(reviewFile()).split(" ");
  check(start === base(), "Integration base changed. Recheck the candidate.");
  const parents = git(review, "show", "-s", "--format=%P", sha);
  let tag;
  if (isRelease) {
    check(
      source.startsWith("release/") && branch(review) === source && parents === start,
      "Expected a single release commit from the pinned candidate",
    );
    const version = source.slice(8);
    tag = "v" + version;
    check(
      git(review, "show", "-s", "--format=%s", sha) === "chore(release): " + tag,
      "Wrong release subject",
    );
    check(!git(primary, "tag", "--list", tag), "Tag already exists");
    const files = git(review, "diff", "--name-only", start, sha).split("\n");
    const required = ["package.json", "README.md", "project/PROJECT_STATUS.md"];
    const allowed = [...required, "project/IMPLEMENTATION_PLAN.md", "project/PRODUCT_BACKLOG.md"];
    check(
      required.every((f) => files.includes(f)) && files.every((f) => allowed.includes(f)),
      "Only release metadata may change",
    );
    const pkg = JSON.parse(git(primary, "show", start + ":package.json"));
    check(
      JSON.stringify({ ...pkg, version }) ===
        JSON.stringify(JSON.parse(git(review, "show", sha + ":package.json"))),
      "Unexpected package changes",
    );
  } else {
    check(source.startsWith("ready/") && !branch(review), "Expected integration review");
    const task = ready(source.slice(6));
    check(parents === start + " " + task.sha, "Ready tip changed");
    verifyTree(start, task.sha, sha);
  }
  clean(primary);
  git(primary, "diff", "--check", start, sha);
  check(base() === start, "Integration base changed");
  git(primary, "merge", "--ff-only", "--no-overwrite-ignore", sha);
  if (tag) git(primary, "tag", tag, sha);
  console.log("Integrated", source, sha);
  // Post-merge cleanup cannot undo a successful fast-forward. Report it separately.
  try {
    removeClean(review);
  } catch (error) {
    console.warn(error.message, "Review retained. Run atlas:work park from primary.");
  }
  if (!tag) {
    try {
      retire(source.slice(6));
    } catch (error) {
      console.warn(
        error.message,
        "Task retained. Inspect before atlas:integrate retire",
        source.slice(6),
      );
    }
  }
}
function verifyTree(start, tip, sha) {
  const tree = git(primary, "merge-tree", "--write-tree", start, tip);
  if (sha) check(git(review, "show", "-s", "--format=%T", sha) === tree, "Review tree changed");
  return tree;
}
function integrate() {
  const [name] = args;
  if (action === "finish") return finish(name, false);
  if (action === "retire") return retire(name);
  check(action === "prepare", "atlas:integrate prepare SLUG | finish SHA | retire SLUG");
  check(here === primary, "Prepare integration from the primary checkout");
  const { sha } = ready(name);
  const start = base();
  check(git(primary, "rev-list", "--count", start + ".." + sha) !== "0", "Already integrated");
  const tree = verifyTree(start, sha);
  const merge = git(
    primary,
    "commit-tree",
    tree,
    "-p",
    start,
    "-p",
    sha,
    "-m",
    "Merge ready/" + name,
  );
  openReview("ready/" + name, merge, start);
}
function pendingTasks(tip) {
  return git(
    primary,
    "for-each-ref",
    "--no-merged=" + tip,
    "--format=%(refname:strip=3)",
    "refs/heads/ready/",
  )
    .split("\n")
    .filter(Boolean);
}
function release() {
  if (action === "finish") return finish(args[0], true);
  check(action === "prepare", "atlas:release prepare SHA [--stable] [--allow-major] | finish SHA");
  check(here === primary, "Prepare release from the primary checkout");
  const start = base();
  check(args[0] === start, "Review the full integration SHA first");
  const pending = pendingTasks(start);
  check(!pending.length, "Unintegrated ready branches: " + pending.join(", "));
  clean(primary);
  const flags = args.slice(1);
  check(
    flags.every((f) => f === "--stable" || f === "--allow-major"),
    "Unknown release option",
  );
  const policy = JSON.parse(
    run(primary, process.execPath, "scripts/version-policy.mjs", "--json", ...flags),
  );
  check(policy.updateRequired, "No version bump pending");
  const version = policy.recommendedVersion;
  parseVersion(version);
  const major = policy.recommendedBump === "major" || version === "1.0.0";
  check(!major || flags.includes("--allow-major"), "Major release requires explicit approval");
  openReview("release/" + version, start, start);
  console.log(run(review, process.execPath, "scripts/version-policy.mjs", "--apply", ...flags));
}
const productionFile = "atlas-version.json";

// Firebase Hosting serves the SPA for missing files. Require a real release identity.
async function production(tip) {
  try {
    const response = await fetch("https://stars.cherrytea.dev/" + productionFile, {
      signal: AbortSignal.timeout(2500),
      redirect: "error",
      cache: "no-store",
    });
    if (!response.ok) return;
    const { version, sha: published, channel, digest } = await response.json();
    let sha = published;
    if (typeof version !== "string" || !isCommitId(sha)) return;
    parseVersion(version);
    // Only the audited pre-migration site maps to the clean snapshot.
    // Read the binding from the committed integration tip, never the working tree.
    const path = "scripts/hosting-baseline.json";
    if (channel === "master" && git(primary, "ls-tree", "--name-only", tip, "--", path)) {
      const binding = JSON.parse(git(primary, "show", tip + ":" + path));
      if (published === binding.published) {
        if (digest !== binding.digest || !isCommitId(binding.snapshot)) return;
        sha = binding.snapshot;
      }
    }
    if (git(primary, "rev-parse", "--verify", sha + "^{commit}") !== sha) return;
    if (channel === "master") {
      // A checked CI build need not coincide with a local release tag.
      if (typeof digest !== "string" || !/^[a-f0-9]{48}$/.test(digest)) return;
      if (JSON.parse(git(primary, "show", sha + ":package.json")).version !== version) return;
    } else if (
      git(primary, "rev-parse", "--verify", "refs/tags/v" + version + "^{commit}") !== sha
    ) {
      return;
    }
    git(primary, "merge-base", "--is-ancestor", sha, tip);
    return { version, sha };
  } catch {
    // Offline, missing metadata or a tag this clone cannot verify.
    return undefined;
  }
}

// Compare the net hosting changes, not commit subjects or the number of commits.
// Function deployments are separate from the website.
function hostingChanged(from, to) {
  const paths = git(
    primary,
    "diff",
    "--no-renames",
    "--name-only",
    "-z",
    from,
    to,
    "--",
    "src",
    "public",
    "index.html",
    "firebase.json",
    "vite.config.ts",
    "pnpm-lock.yaml",
    "package.json",
  )
    .split("\0")
    .filter(Boolean);
  if (paths.includes("package.json")) {
    const inputs = (ref) => {
      const pkg = JSON.parse(git(primary, "show", ref + ":package.json"));
      return JSON.stringify([
        pkg.version,
        pkg.dependencies,
        pkg.scripts?.build,
        pkg.devDependencies?.vite,
        pkg.devDependencies?.["@vitejs/plugin-react"],
      ]);
    };
    if (inputs(from) !== inputs(to)) return true;
  }
  return paths.some(
    (path) =>
      path !== "package.json" && !/^src\/.*(?:\.(?:test|spec)\.[^/]+$|__tests__\/)/.test(path),
  );
}

function unpushedSuffix(tip) {
  // Use Git's last known origin/master without fetching or changing refs at handoff.
  try {
    const range = "refs/remotes/origin/master.." + tip;
    const count = git(primary, "rev-list", "--count", "--no-merges", range);
    return count === "0" ? "" : " +" + count;
  } catch {
    return " +?";
  }
}

async function summary() {
  const tip = git(primary, "rev-parse", "--verify", "refs/heads/" + integration);
  const prod = await production(tip);
  const local = JSON.parse(git(primary, "show", tip + ":package.json")).version;
  let wip = refs("wip/").length;
  let queued = 0;
  for (const name of pendingTasks(tip)) {
    try {
      ready(name);
      queued++;
    } catch {
      // A stale pin, missing checkout or further edits require rechecking.
      wip++;
    }
  }
  let site = "? · Unverified";
  if (prod) {
    const state = hostingChanged(prod.sha, tip) ? "Deploy needed ❗" : "No deploy needed";
    site = "v" + prod.version + " · " + state;
  }
  console.log(
    `ℹ️ Worktrees ${trees().length} · WIP ${wip} · For Merge ${queued}${queued ? " ❗" : ""}`,
  );
  console.log(`📦 Local Master v${local}${unpushedSuffix(tip)} · Prod ${site}`);
}

function deploy() {
  const [project, approval] = args;
  check(
    action?.startsWith("v") &&
      /^[a-z][a-z0-9-]+$/.test(project || "") &&
      approval === "--authorized",
    "atlas:deploy vX.Y.Z PROJECT_ID --authorized requires explicit user approval",
  );
  const version = action.slice(1);
  parseVersion(version);
  const sha = git(primary, "rev-parse", "--verify", "refs/tags/" + action + "^{commit}");
  git(primary, "merge-base", "--is-ancestor", sha, base());
  check(
    git(primary, "show", "-s", "--format=%s", sha) === "chore(release): " + action &&
      JSON.parse(git(primary, "show", sha + ":package.json")).version === version,
    "Incorrect release tag",
  );
  const dir = primary + "-atlas-deploy-" + action;
  git(primary, "worktree", "add", "--detach", dir, sha);
  console.log("Building", sha, dir);
  const invoke = (bin, ...argv) => execFileSync(bin, argv, { cwd: dir, stdio: "inherit" });
  invoke("pnpm", "install", "--frozen-lockfile");
  check(!existsSync(join(dir, "dist")), "Expected no preexisting build");
  invoke("pnpm", "build");
  clean(dir);
  check(
    head(dir) === sha && git(dir, "rev-parse", "refs/tags/" + action + "^{commit}") === sha,
    "Release moved",
  );
  const { hosting } = JSON.parse(read(join(dir, "firebase.json")));
  check(existsSync(join(dir, "dist", "index.html")), "Missing production build");
  check(
    !!hosting && hosting.public === "dist" && hosting.site === "talk-to-stars",
    "Unexpected hosting target",
  );
  writeFileSync(join(dir, "dist", productionFile), JSON.stringify({ version, sha }) + "\n", {
    flag: "wx",
  });
  invoke("firebase", "deploy", "--only", "hosting", "--project", project, "--non-interactive");
  console.log("Deployed", sha, "Inspect and retire the deployment checkout", dir);
}

function main() {
  if (command === "work" && action === "status") return status();
  check(owner && /^[a-zA-Z0-9_-]+$/.test(owner), "Set a unique ATLAS_WRITER outside Codex");
  const dispatch = { work, commit, integrate, release, deploy };
  check(Object.hasOwn(dispatch, command), "Unknown Atlas command");
  const lock = join(common, command === "deploy" ? "atlas-deploy.lock" : "atlas-command.lock");
  writeFileSync(lock, owner + " " + process.pid, { flag: "wx" });
  try {
    dispatch[command]();
  } finally {
    unlinkSync(lock);
  }
}
try {
  if (command === "summary") await summary();
  else main();
} catch (error) {
  console.error([error.stdout, error.stderr].filter(Boolean).join("\n").trim() || error.message);
  process.exitCode = 1;
}
