import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const base = "main";
function fixture(t, format = "sha1") {
  const sandbox = realpathSync(mkdtempSync(join(tmpdir(), "atlas-test-")));
  t.after(() => rmSync(sandbox, { recursive: true, force: true }));
  const root = join(sandbox, "repo with spaces");
  const review = root + "-atlas-review";
  const env = {
    ...process.env,
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "a@example.org",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "a@example.org",
  };
  for (const key of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR"])
    delete env[key];
  const git = (cwd, ...argv) =>
    execFileSync("git", argv, { cwd, encoding: "utf8", env, stdio: "pipe" }).trim();
  const head = (dir) => git(dir, "rev-parse", "HEAD");
  const as =
    (writer) =>
    (cwd, ...argv) =>
      execFileSync(process.execPath, [join(root, "scripts/atlas.mjs"), ...argv], {
        cwd,
        encoding: "utf8",
        env: { ...env, CODEX_THREAD_ID: writer },
        stdio: "pipe",
      }).trim();
  const cli = as("alice");
  const write = (dir, file, value) => writeFileSync(join(dir, file), value + "\n");
  mkdirSync(join(root, "scripts"), { recursive: true });
  mkdirSync(join(root, "project"));
  for (const file of ["atlas.mjs", "version-policy.mjs"])
    copyFileSync(new URL(file, import.meta.url), join(root, "scripts", file));
  write(root, "package.json", '{"version":"0.1.0"}');
  write(root, ".gitignore", ".env\nnode_modules/\ndist/");
  write(
    root,
    "firebase.json",
    JSON.stringify({ hosting: { site: "talk-to-stars", public: "dist" } }),
  );
  write(root, "README.md", "0.1.0");
  write(root, "project/PROJECT_STATUS.md", "0.1.0");
  write(root, "file", "old");
  git(root, "init", "--object-format=" + format, "-b", base);
  git(
    root,
    "add",
    "--",
    "firebase.json",
    "file",
    "README.md",
    "project",
    "scripts",
    "package.json",
    ".gitignore",
  );
  git(root, "commit", "-m", "chore: initial");
  git(root, "tag", "v0.1.0");
  const start = (name) => cli(root, "work", "start", name);
  function ready(name, file = name) {
    const dir = start(name);
    write(dir, file, name);
    cli(dir, "commit", "fix: " + name, "--", file);
    cli(dir, "work", "ready", head(dir));
    return dir;
  }
  function integrate(name) {
    cli(root, "integrate", "prepare", name);
    cli(root, "integrate", "finish", head(review));
  }
  return { sandbox, env, root, review, git, write, head, as, cli, start, ready, integrate };
}

test("leases follow worktrees across threads, preserve edits and reject stale recovery", (t) => {
  const { root, cli, start, as, git, write } = fixture(t);
  const one = start("one"),
    two = start("two");
  const bob = as("bob");
  write(one, "file", "edit");
  assert.throws(() => bob(one, "work", "resume"), /Busy/);
  assert.throws(() => bob(one, "commit", "fix: wrong", "--", "file"), /lease/);
  assert.throws(() => cli(root, "work", "resume"), /Resume inside/);
  cli(one, "work", "pause");
  assert.match(bob(one, "work", "resume"), /file/);
  assert.throws(
    () => cli(one, "work", "recover", "alice", "--confirmed-inactive"),
    /Writer changed/,
  );
  cli(one, "work", "recover", "bob", "--confirmed-inactive");
  assert.match(cli(root, "work", "status"), /wip\/one \w+ dirty alice/);
  assert.equal(git(two, "status", "--short"), "");
  write(root, ".git/atlas-command.lock", "another");
  assert.throws(() => cli(root, "work", "start", "three"), /EEXIST/);
});

test("explicit commits never absorb unrelated files and ready pins the tested SHA", (t) => {
  const { root, start, cli, git, write, head } = fixture(t);
  const dir = start("safe");
  const old = head(dir);
  write(dir, "file", "edit");
  write(dir, "other", "unrelated");
  git(dir, "add", "other");
  assert.throws(() => cli(dir, "commit", "fix: selected", "--", "file"), /Index/);
  git(dir, "restore", "--staged", "other");
  assert.throws(() => cli(dir, "commit", "fix: dir", "--", "scripts"), /individual/);
  cli(dir, "commit", "fix: selected", "--", "file");
  assert.equal(git(dir, "status", "--short"), "?? other");
  assert.throws(() => cli(dir, "work", "ready", old), /tested/);
  assert.throws(() => cli(dir, "work", "ready", head(dir)), /Pending/);
  cli(dir, "commit", "test: complete", "--", "other");
  cli(dir, "work", "ready", head(dir));
  git(dir, "commit", "--allow-empty", "-m", "fix: untested");
  assert.throws(() => cli(root, "integrate", "prepare", "safe"), /SHA changed/);
  cli(dir, "work", "reopen");
  assert.equal(git(dir, "branch", "--show-current"), "wip/safe");
});

test("serialized integration tests the exact merge and preserves unrelated changes", (t) => {
  const { root, review, cli, ready, head, git, write, as } = fixture(t);
  const dir = ready("first"),
    tip = head(dir),
    original = head(root);
  ready("second");
  cli(root, "integrate", "prepare", "first");
  assert.equal(head(root), original);
  assert.throws(() => cli(dir, "work", "reopen"), /progress/);
  assert.throws(() => cli(root, "integrate", "prepare", "second"), /occupied/);
  assert.throws(() => as("bob")(root, "integrate", "finish", head(review)), /lease/);
  assert.throws(() => cli(root, "integrate", "finish", tip), /tested/);
  write(root, "foreign", "keep");
  assert.throws(() => cli(root, "integrate", "finish", head(review)), /Pending/);
  assert.equal(readFileSync(join(root, "foreign"), "utf8"), "keep\n");
  assert.equal(head(root), original);
  git(root, "add", "foreign");
  git(root, "commit", "-m", "docs: concurrent");
  assert.throws(() => cli(root, "integrate", "finish", head(review)), /base changed/);
  cli(root, "work", "park");
  cli(root, "integrate", "prepare", "first");
  const merged = head(review);
  cli(root, "integrate", "finish", merged);
  assert.equal(head(root), merged);
  git(root, "merge-base", "--is-ancestor", tip, merged);
  assert.equal(existsSync(dir), false);
  assert.equal(existsSync(review), false);
});

test("conflicts leave the preview clean and other tasks can proceed", (t) => {
  const { root, review, cli, ready, integrate, head, git } = fixture(t);
  ready("one", "file");
  ready("two", "file");
  integrate("one");
  const before = head(root);
  assert.throws(() => cli(root, "integrate", "prepare", "two"), /CONFLICT/);
  assert.equal(head(root), before);
  assert.equal(existsSync(review), false);
  assert.equal(git(root, "status", "--short"), "");
  ready("three");
  integrate("three");
  assert.equal(git(root, "show", "HEAD:file"), "one");
});

test("release excludes WIP, requires all ready work at cut and tags only the checked commit", (t) => {
  const { sandbox, env, root, review, start, cli, git, write, head, ready, integrate } = fixture(t);
  const wip = start("wip");
  write(wip, "file", "unfinished");
  ready("fix");
  assert.throws(() => cli(root, "release", "prepare", head(root)), /Unintegrated/);
  integrate("fix");
  cli(root, "release", "prepare", head(root));
  ready("later");
  mkdirSync(join(review, "reports"));
  write(review, "reports/release-history.md", "Release 0.1.1");
  git(review, "add", "--", "reports/release-history.md");
  write(review, "README.md", "0.1.1");
  write(review, "project/PROJECT_STATUS.md", "0.1.1");
  git(
    review,
    "commit",
    "--only",
    "-m",
    "chore(release): v0.1.1",
    "--",
    "README.md",
    "project/PROJECT_STATUS.md",
    "reports/release-history.md",
    "package.json",
  );
  const sha = head(review);
  assert.throws(() => cli(root, "release", "finish", head(root)), /tested/);
  cli(root, "release", "finish", sha);
  assert.equal(head(root), sha);
  assert.equal(git(root, "rev-parse", "v0.1.1"), sha);
  assert.equal(git(root, "show", "HEAD:file"), "old");
  assert.match(cli(root, "work", "status"), /ready\/later/);
  assert.throws(() => cli(root, "deploy", "v0.1.1", "example"), /approval/);
  assert.throws(
    () => cli(root, "deploy", "v0.1.0", "example", "--authorized"),
    /Incorrect release/,
  );
  // Restrict PATH to test executables and Git. No network or real Firebase CLI.
  const gitPath = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
  const fake = (name, body) =>
    writeFileSync(join(sandbox, name), "#!/bin/sh\n" + body, { mode: 0o755 });
  fake("git", 'exec "' + gitPath + '" "$@"');
  fake(
    "pnpm",
    'if [ "$1" = "build" ]; then /bin/mkdir dist && git rev-parse HEAD > dist/index.html; fi',
  );
  fake("firebase", 'echo "$@" > ../published; /bin/cat dist/index.html >> ../published');
  env.PATH = sandbox;
  mkdirSync(join(root, "dist"));
  write(root, "dist/index.html", "foreign");
  cli(root, "deploy", "v0.1.1", "example", "--authorized");
  assert.equal(
    readFileSync(join(sandbox, "published"), "utf8"),
    "deploy --only hosting --project example --non-interactive\n" + sha + "\n",
  );
  assert.deepEqual(
    JSON.parse(
      readFileSync(join(root + "-atlas-deploy-v0.1.1", "dist/atlas-version.json"), "utf8"),
    ),
    { version: "0.1.1", sha },
  );
  assert.equal(readFileSync(join(root, "dist/index.html"), "utf8"), "foreign\n");
});

test("integrated tasks with ignored local data are preserved for inspection", (t) => {
  const { root, cli, ready, head, git, write, review } = fixture(t);
  const dir = ready("local");
  write(dir, ".env", "keep");
  cli(root, "integrate", "prepare", "local");
  const sha = head(review);
  cli(root, "integrate", "finish", sha);
  assert.equal(head(root), sha);
  assert.equal(readFileSync(join(dir, ".env"), "utf8"), "keep\n");
  assert.equal(git(dir, "branch", "--show-current"), "ready/local");
});
test("release refuses application changes bundled with metadata", (t) => {
  const { root, review, cli, head, ready, integrate, git, write } = fixture(t);
  ready("change");
  integrate("change");
  const start = head(root);
  cli(root, "release", "prepare", start);
  for (const path of ["README.md", "project/PROJECT_STATUS.md", "file"])
    write(review, path, "changed");
  git(
    review,
    "commit",
    "--only",
    "-m",
    "chore(release): v0.1.1",
    "--",
    "README.md",
    "project/PROJECT_STATUS.md",
    "file",
    "package.json",
  );
  assert.throws(() => cli(root, "release", "finish", head(review)), /metadata/);
  assert.equal(head(root), start);
  assert.equal(git(root, "tag", "--list", "v0.1.1"), "");
});

test("incoming tracked files never replace ignored preview data", (t) => {
  const { root, review, cli, write, start, head } = fixture(t);
  const before = head(root);
  write(root, ".env", "private");
  const dir = start("ignored");
  write(dir, ".gitignore", "node_modules/");
  write(dir, ".env", "fixture");
  cli(dir, "commit", "test: example", "--", ".gitignore", ".env");
  cli(dir, "work", "ready", head(dir));
  cli(root, "integrate", "prepare", "ignored");
  assert.throws(() => cli(root, "integrate", "finish", head(review)), /overwritten/);
  assert.equal(head(root), before);
  assert.equal(readFileSync(join(root, ".env"), "utf8"), "private\n");
});

test("review cleanup can park ignored data without blocking the next task", (t) => {
  const { root, review, cli, write, ready, head, integrate } = fixture(t);
  ready("a");
  cli(root, "integrate", "prepare", "a");
  write(review, ".env", "keep");
  cli(root, "integrate", "finish", head(review));
  const parked = cli(root, "work", "park").replace("Preserved for inspection ", "");
  assert.equal(readFileSync(join(parked, ".env"), "utf8"), "keep\n");
  ready("b");
  integrate("b");
});

function summaryFixture(t, format) {
  const repo = fixture(t, format);
  const { root, sandbox, env, cli, head, write, git } = repo;
  git(root, "update-ref", "refs/remotes/origin/main", head(root));
  write(
    sandbox,
    "site.mjs",
    `globalThis.fetch = async (url) => {
    if(url !== "https://stars.cherrytea.dev/atlas-version.json" || !process.env.TEST_SITE) throw new Error("offline");
    return new Response(process.env.TEST_SITE);
  };`,
  );
  env.NODE_OPTIONS = "--import=" + pathToFileURL(join(sandbox, "site.mjs")).href;
  env.TEST_SITE = JSON.stringify({ version: "0.1.0", sha: head(root) });
  return { ...repo, summary: (cwd = root) => cli(cwd, "summary") };
}

test("summary uses the integration tip from any checkout and counts only verified pending tasks", (t) => {
  const { root, head, git, summary, ready, start, integrate, write } = summaryFixture(t);
  const synced = "📦 Local Main v0.1.0 · Prod v0.1.0 · No deploy needed";
  assert.equal(summary(), "ℹ️ Worktrees 1 · WIP 0 · For Merge 0\n" + synced);
  const wip = start("pending");
  write(wip, "package.json", '{"version":"9.9.9"}');
  git(wip, "commit", "--only", "-m", "chore: unfinished", "--", "package.json");
  const task = ready("docs", "README.md");
  assert.equal(summary(wip), "ℹ️ Worktrees 3 · WIP 1 · For Merge 1 ❗\n" + synced);
  integrate("docs");
  assert.equal(existsSync(task), false);
  assert.equal(
    summary(wip),
    "ℹ️ Worktrees 2 · WIP 1 · For Merge 0\n📦 Local Main v0.1.0 +1 · Prod v0.1.0 · No deploy needed",
  );
  const other = ready("invalid");
  git(other, "commit", "--allow-empty", "-m", "fix: not verified");
  assert.match(summary(), /^ℹ️ Worktrees 3 · WIP 2 · For Merge 0\n/);
  git(root, "tag", "v0.1.1-rc.1", head(root));
  assert.match(summary(), /v0\.1\.0 \+1/);
});

test("summary compares net site inputs and ignores development-only changes", (t) => {
  const { summary, root, write, git, env, head } = summaryFixture(t);
  mkdirSync(join(root, "src"));
  write(root, "src/view.test.ts", "test");
  write(root, "package.json", '{"version":"0.1.0","scripts":{"atlas:summary":"local"}}');
  git(root, "add", "--", "src/view.test.ts", "package.json");
  git(root, "commit", "-m", "test: local");
  assert.match(summary(), /\+1 · Prod v0.1.0 · No deploy needed$/);
  write(root, "src/view.ts", "app");
  git(root, "add", "--", "src/view.ts");
  git(root, "commit", "-m", "chore: change runtime");
  assert.match(summary(), /\+2 · Prod v0.1.0 · Deploy needed ❗$/);
  git(root, "revert", "--no-edit", "HEAD");
  assert.match(summary(), /\+3 · Prod v0.1.0 · No deploy needed$/);
  write(root, "package.json", '{"version":"0.2.0"}');
  git(root, "commit", "--only", "-m", "chore(release): v0.2.0", "--", "package.json");
  git(root, "tag", "v0.2.0");
  assert.match(summary(), /Local Main v0.2.0 \+4 · Prod v0.1.0 · Deploy needed ❗$/);
  git(root, "update-ref", "refs/remotes/origin/main", head(root));
  assert.match(summary(), /Local Main v0.2.0 · Prod v0.1.0 · Deploy needed ❗$/);
  env.TEST_SITE = JSON.stringify({ version: "0.2.0", sha: head(root) });
  assert.match(summary(), /Local Main v0.2.0 · Prod v0.2.0 · No deploy needed$/);
});

test("summary reports an unknown push count without origin/main even with a tag", (t) => {
  const { root, git, summary } = summaryFixture(t);
  git(root, "update-ref", "refs/remotes/origin/master", git(root, "rev-parse", "HEAD"));
  git(root, "update-ref", "-d", "refs/remotes/origin/main");
  assert.match(summary(), /Local Main v0.1.0 \+\? · Prod v0.1.0 · No deploy needed$/);
});

test("summary never assumes a local release was deployed", (t) => {
  const { summary, env } = summaryFixture(t);
  for (const payload of [
    "",
    "<html>SPA</html>",
    '{"version":"0.1.0"}',
    JSON.stringify({ version: "0.1.0", sha: "f".repeat(40) }),
  ]) {
    env.TEST_SITE = payload;
    assert.equal(
      summary(),
      "ℹ️ Worktrees 1 · WIP 0 · For Merge 0\n📦 Local Main v0.1.0 · Prod ? · Unverified",
    );
  }
});

test("summary verifies a main deployment by committed version and ancestry without a release tag", (t) => {
  const { root, git, head, write, summary, env } = summaryFixture(t);
  write(root, "index.html", "new app");
  git(root, "add", "--", "index.html");
  git(root, "commit", "-m", "fix: app");
  const marker = { channel: "main", version: "0.1.0", sha: head(root), digest: "e".repeat(48) };
  env.TEST_SITE = JSON.stringify(marker);
  assert.match(summary(), /Prod v0\.1\.0 · No deploy needed$/);
  env.TEST_SITE = JSON.stringify({ ...marker, version: "0.1.1" });
  assert.match(summary(), /Prod \? · Unverified$/);
  env.TEST_SITE = JSON.stringify({ ...marker, digest: "" });
  assert.match(summary(), /Prod \? · Unverified$/);
});

test("summary verifies full SHA-256 identities and rejects abbreviated legacy master commits", (t) => {
  const { root, head, env, summary } = summaryFixture(t, "sha256");
  const marker = { channel: "master", version: "0.1.0", sha: head(root), digest: "e".repeat(48) };
  assert.equal(marker.sha.length, 64);
  env.TEST_SITE = JSON.stringify(marker);
  assert.match(summary(), /Prod v0\.1\.0 · No deploy needed$/);
  env.TEST_SITE = JSON.stringify({ ...marker, sha: marker.sha.slice(0, 40) });
  assert.match(summary(), /Unverified$/);
});

test("untagged snapshot counts fixes and features until the first release", (t) => {
  const { root, git, head, env } = fixture(t, "sha256");
  const policy = () =>
    JSON.parse(
      execFileSync(process.execPath, ["scripts/version-policy.mjs", "--json"], {
        cwd: root,
        env,
        encoding: "utf8",
      }),
    );
  git(root, "tag", "-d", "v0.1.0");
  const snapshot = head(root);
  git(root, "commit", "--allow-empty", "-m", "docs: help");
  assert.equal(policy().updateRequired, false);
  git(root, "commit", "--allow-empty", "-m", "fix: correct counts");
  assert.equal(policy().recommendedVersion, "0.1.1");
  git(root, "commit", "--allow-empty", "-m", "feat: display new objects");
  const state = policy();
  assert.equal(state.latestTag, null);
  assert.equal(state.baseline, snapshot);
  assert.equal(state.commitsSinceRelease, 3);
  assert.equal(state.releaseWorthyCommits, 2);
  assert.equal(state.recommendedVersion, "0.2.0");
  git(root, "tag", "v0.2.0");
  git(root, "commit", "--allow-empty", "-m", "fix: after release");
  assert.equal(policy().recommendedVersion, "0.2.1");
});

test("first stable candidate requires a distinct request and major approval", (t) => {
  const { root, review, cli, head, git } = fixture(t);
  git(root, "tag", "-d", "v0.1.0");
  git(root, "commit", "--allow-empty", "-m", "fix: app");
  assert.throws(() => cli(root, "release", "prepare", head(root), "--stable"), /explicit approval/);
  assert.equal(existsSync(review), false);
  cli(root, "release", "prepare", head(root), "--stable", "--allow-major");
  assert.equal(JSON.parse(readFileSync(join(review, "package.json"), "utf8")).version, "1.0.0");
  assert.equal(JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version, "0.1.0");
  assert.equal(git(root, "tag", "--list"), "");
});

test("only the exact live pre-migration marker can use the committed snapshot", (t) => {
  const { root, git, write, summary, env, head } = summaryFixture(t, "sha256");
  const marker = {
    channel: "master",
    sha: "f".repeat(64),
    version: "0.1.0",
    digest: "e".repeat(48),
  };
  const file = "scripts/hosting-baseline.json";
  write(
    root,
    file,
    JSON.stringify({ snapshot: head(root), published: marker.sha, digest: marker.digest }),
  );
  env.TEST_SITE = JSON.stringify(marker);
  assert.match(summary(), /Unverified$/);
  git(root, "add", "--", file);
  git(root, "commit", "-m", "chore: bind audited site");
  assert.match(summary(), /Prod v0\.1\.0 · No deploy needed$/);
  write(root, "index.html", "new app");
  git(root, "add", "--", "index.html");
  git(root, "commit", "-m", "fix: app");
  assert.match(summary(), /Prod v0\.1\.0 · Deploy needed ❗$/);
  for (const change of [
    { sha: "e".repeat(64) },
    { digest: "a".repeat(48) },
    { version: "0.1.1" },
    { channel: "other" },
  ]) {
    env.TEST_SITE = JSON.stringify({ ...marker, ...change });
    assert.match(summary(), /Unverified$/);
  }
  delete env.TEST_SITE;
  assert.match(summary(), /Unverified$/);
});
