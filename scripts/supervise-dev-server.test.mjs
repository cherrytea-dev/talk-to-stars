import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import test from "node:test";

const scriptPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "supervise-dev-server.sh",
);

const waitFor = async (predicate, timeoutMs = 5_000) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`condition was not met within ${timeoutMs}ms`);
};

for (const failingPath of ["lab/solar", "node_modules/.vite-atlas/deps/react-dom.js", "node_modules/.vite-atlas/deps/react-dom_client.js"]) {
  test(`restarts a live Vite process when ${failingPath} stops loading`, () => checkRestart(failingPath));
}

async function checkRestart(failingPath) {
  const fixtureDir = await mkdtemp(path.join(tmpdir(), "solar-supervisor-"));
  const depsDir = path.join(fixtureDir, "node_modules/.vite-atlas/deps");
  await mkdir(depsDir, { recursive: true });
  for (const file of ["react-dom.js", "react-dom_client.js"]) {
    await writeFile(path.join(depsDir, file), "// fixture\n");
  }
  const launchCountPath = path.join(fixtureDir, "launch-count");
  const probeCountPath = path.join(fixtureDir, "probe-count");
  const fakeNodePath = path.join(fixtureDir, "fake-node.sh");
  const fakeCurlPath = path.join(fixtureDir, "fake-curl.sh");
  const fakeVitePath = path.join(fixtureDir, "fake-vite.js");

  await writeFile(
    fakeNodePath,
    `#!/bin/zsh
count=0
[[ -f "$SOLARATLAS_TEST_LAUNCH_COUNT" ]] && count=$(<"$SOLARATLAS_TEST_LAUNCH_COUNT")
(( count += 1 ))
print -r -- "$count" >| "$SOLARATLAS_TEST_LAUNCH_COUNT"
trap 'exit 0' TERM INT
while true; do /bin/sleep 1; done
`,
  );
  await writeFile(
    fakeCurlPath,
    `#!/bin/zsh
[[ -f "$SOLARATLAS_TEST_LAUNCH_COUNT" ]] || exit 7
if [[ "$argv[-1]" != "http://127.0.0.1:4173/${failingPath}" ]]; then
  print text/javascript
  exit 0
fi
launch_count=$(<"$SOLARATLAS_TEST_LAUNCH_COUNT")
probe_count=0
[[ -f "$SOLARATLAS_TEST_PROBE_COUNT" ]] && probe_count=$(<"$SOLARATLAS_TEST_PROBE_COUNT")
(( probe_count += 1 ))
print -r -- "$probe_count" >| "$SOLARATLAS_TEST_PROBE_COUNT"
if (( launch_count >= 2 || probe_count == 1 )); then
  print text/javascript
  exit 0
fi
if [[ "$argv[-1]" == */react-dom_client.js ]]; then
  print text/html
  exit 0
fi
exit 22
`,
  );
  await writeFile(fakeVitePath, "// fixture\n");
  await chmod(fakeNodePath, 0o755);
  await chmod(fakeCurlPath, 0o755);

  const supervisor = spawn("/bin/zsh", [scriptPath], {
    env: {
      ...process.env,
      SOLARATLAS_PROJECT_ROOT: fixtureDir,
      SOLARATLAS_NODE_BIN: fakeNodePath,
      SOLARATLAS_VITE_CLI: fakeVitePath,
      SOLARATLAS_CURL_BIN: fakeCurlPath,
      SOLARATLAS_CHECK_INTERVAL: "0.05",
      SOLARATLAS_FAILURE_THRESHOLD: "2",
      SOLARATLAS_RESTART_DELAY: "0.05",
      SOLARATLAS_SHUTDOWN_TIMEOUT: "1",
      SOLARATLAS_STARTUP_TIMEOUT: "2",
      SOLARATLAS_TEST_LAUNCH_COUNT: launchCountPath,
      SOLARATLAS_TEST_PROBE_COUNT: probeCountPath,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let output = "";
  supervisor.stdout.on("data", (chunk) => {
    output += chunk;
  });
  supervisor.stderr.on("data", (chunk) => {
    output += chunk;
  });

  try {
    await waitFor(async () => {
      try {
        return Number(await readFile(launchCountPath, "utf8")) >= 2;
      } catch {
        return false;
      }
    });

    assert.match(output, /health check failed 2\/2/);
    assert.match(output, /Vite is alive but unhealthy; restarting/);
  } finally {
    supervisor.kill("SIGTERM");
    await Promise.race([
      new Promise((resolve) => supervisor.once("exit", resolve)),
      new Promise((resolve) =>
        setTimeout(() => {
          supervisor.kill("SIGKILL");
          resolve();
        }, 2_000),
      ),
    ]);
    await rm(fixtureDir, { recursive: true, force: true });
  }
}
