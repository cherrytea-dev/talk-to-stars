import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { checkMaster, outputs, publish } from "./production.mjs";

const sha = "a".repeat(40);

function fixture(t, expectedSha = sha) {
  const root = mkdtempSync(join(tmpdir(), "atlas-build-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function put(path, data = "fixture") {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, data);
  }
  put("firebase.json", JSON.stringify({ hosting: { site: "talk-to-stars", public: "dist" } }));
  put("package.json", '{"version":"0.37.0"}');
  put("dist/index.html");
  for (const [name, entry] of [
    ["ai-chat", "aiChat"],
    ["gaia-source", "gaiaSource"],
  ]) {
    for (const file of ["package.json", "pnpm-lock.yaml", ".gcloudignore", "dist/" + entry + ".js"])
      put("functions/" + name + "/" + file);
  }
  const deployed = new Map();
  const calls = [];
  let site = null;
  let staged;
  const api = {
    checkMaster: async (ref) => assert.equal(ref, expectedSha),
    readSite: async () => site,
    describe: (name) => ({ state: "ACTIVE", labels: { atlas_digest: deployed.get(name) } }),
    writeSite: (metadata) => {
      staged = metadata;
    },
    retry: (fn) => fn(),
    checkRoutes: async (expected) => assert.deepEqual(site, expected),
    report: () => {},
    run: (bin, args) => {
      if (bin === "firebase") {
        assert.deepEqual(args, [
          "deploy",
          "--only",
          "hosting",
          "--project",
          "talk-to-stars",
          "--non-interactive",
        ]);
        site = staged;
        calls.push("hosting");
        return;
      }
      assert.equal(bin, "gcloud");
      assert.deepEqual(args.slice(0, 2), ["functions", "deploy"]);
      const service = args[2];
      assert.ok(args.includes("--source=functions/" + service));
      assert.ok(args.includes("--runtime=nodejs24") && args.includes("--gen2"));
      assert.ok(args.includes("--region=europe-west1"));
      assert.deepEqual(
        args.filter((arg) => arg.includes("service-account")),
        [
          "--build-service-account=projects/talk-to-stars/serviceAccounts/atlas-functions-build@talk-to-stars.iam.gserviceaccount.com",
        ],
      );
      assert.ok(args.every((arg) => !/secret|unauthenticated|env-vars/.test(arg)));
      const label = args.find((arg) => arg.startsWith("--update-labels="));
      const labels = Object.fromEntries(
        label
          .slice("--update-labels=".length)
          .split(",")
          .map((pair) => pair.split("=")),
      );
      assert.ok(Object.values(labels).every((value) => value.length <= 63));
      assert.equal(labels.atlas_sha + (labels.atlas_sha_tail ?? ""), expectedSha);
      deployed.set(service, label.match(/atlas_digest=([a-f0-9]{48}),/)[1]);
      calls.push(service);
    },
  };
  return { api, put, calls, build: () => outputs(root), site: () => site };
}

test("first master release deploys functions before Hosting, then compares each built payload independently", async (t) => {
  const { api, put, calls, build, site } = fixture(t);
  const release = async (expected) => {
    calls.length = 0;
    await publish(build(), sha, api);
    assert.deepEqual(calls, expected);
  };
  await release(["ai-chat", "gaia-source", "hosting"]);
  assert.deepEqual(site(), { version: "0.37.0", sha, channel: "master", digest: build().hosting });
  put("project/status.md");
  await release([]);
  put("functions/ai-chat/dist/aiChat.js", "changed shared logic");
  await release(["ai-chat"]);
  put("functions/gaia-source/pnpm-lock.yaml", "dependency");
  await release(["gaia-source"]);
  put("dist/assets/map.png");
  await release(["hosting"]);
  put("dist/index.html", "new app");
  put("functions/gaia-source/dist/gaiaSource.js", "changed");
  await release(["gaia-source", "hosting"]);
});

function socketFailure() {
  const cause = Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" });
  throw new TypeError("fetch failed", { cause });
}

test("a dropped GitHub socket after AI retries only the branch read before Gaia", async (t) => {
  const { api, build, calls } = fixture(t);
  const waits = [];
  let reads = 0;
  async function request(url, options) {
    assert.ok(url.endsWith("/git/ref/heads/master"));
    assert.equal(options.headers.connection, "close");
    assert.equal(options.redirect, "error");
    if (++reads === 3) {
      assert.deepEqual(calls, ["ai-chat"]);
      socketFailure();
    }
    return Response.json({ object: { sha } });
  }
  api.checkMaster = (ref) => checkMaster(ref, request, (ms) => waits.push(ms));
  await publish(build(), sha, api);
  assert.deepEqual(waits, [1000]);
  assert.equal(reads, 5);
  assert.deepEqual(calls, ["ai-chat", "gaia-source", "hosting"]);
});

test("master checks stop on an unverified or changed ref even after a socket failure", async () => {
  for (const [result, message] of [
    [() => Response.json({ object: { sha: "b".repeat(40) } }), /superseded/],
    [() => Response.json({}), /Invalid GitHub/],
    [() => new Response(null, { status: 403 }), /HTTP 403/],
  ]) {
    let reads = 0;
    const request = () => (++reads === 1 ? socketFailure() : result());
    await assert.rejects(
      checkMaster(sha, request, () => {}),
      message,
    );
    assert.equal(reads, 2);
  }
});

test("persistent GitHub socket failures block publication after three reads", async (t) => {
  const { api, build, calls } = fixture(t);
  const waits = [];
  api.checkMaster = (ref) => checkMaster(ref, socketFailure, (ms) => waits.push(ms));
  await assert.rejects(publish(build(), sha, api), /3 attempts: UND_ERR_SOCKET/);
  assert.deepEqual(waits, [1000, 2000]);
  assert.deepEqual(calls, []);
});

test("partial failures resume without re-publishing the successful function", async (t) => {
  const { api, build, calls } = fixture(t);
  const run = api.run;
  api.run = (bin, args) => {
    if (args[2] === "gaia-source") throw new Error("failed");
    run(bin, args);
  };
  await assert.rejects(publish(build(), sha, api), /failed/);
  assert.deepEqual(calls, ["ai-chat"]);
  calls.length = 0;
  api.run = run;
  await publish(build(), sha, api);
  assert.deepEqual(calls, ["gaia-source", "hosting"]);
});

test("superseded runs, unreadable state and wrong Firebase targets fail closed", async (t) => {
  const { api, build, put, calls } = fixture(t);
  await assert.rejects(
    publish(build(), sha, {
      ...api,
      readSite() {
        throw new Error("offline");
      },
    }),
    /offline/,
  );
  await assert.rejects(
    publish(build(), sha, { ...api, describe: () => ({ state: "FAILED" }) }),
    /not active/,
  );
  assert.deepEqual(calls, []);
  let checks = 0;
  api.checkMaster = () => {
    if (++checks === 3) throw new Error("superseded");
  };
  await assert.rejects(publish(build(), sha, api), /superseded/);
  assert.deepEqual(calls, ["ai-chat"]);
  put("firebase.json", '{"hosting":{"site":"other","public":"dist"}}');
  assert.throws(build, /Unexpected Firebase target/);
});

test("failed route checks fail the release even during a no-op retry", async (t) => {
  const { api, build, calls } = fixture(t);
  await publish(build(), sha, api);
  calls.length = 0;
  api.checkRoutes = () => {
    throw new Error("unhealthy");
  };
  await assert.rejects(publish(build(), sha, api), /unhealthy/);
  assert.deepEqual(calls, []);
});

test("SHA-256 releases retain all 64 characters in the manifest and function labels", async (t) => {
  const longSha = "a".repeat(40) + "b".repeat(24);
  const { api, build, calls, site } = fixture(t, longSha);
  await assert.rejects(publish(build(), longSha.slice(0, 63), api), /Invalid release commit/);
  assert.deepEqual(calls, []);
  await publish(build(), longSha, api);
  assert.equal(site().sha, longSha);
  assert.deepEqual(calls, ["ai-chat", "gaia-source", "hosting"]);
});
