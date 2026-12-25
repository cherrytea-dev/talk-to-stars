# Atlas stability checks, 25 December 2026

**Recommendation — hold 1.0.0.** The loaded atlas recovered from two catalogue failures. Four failed journeys reached orbit with a single travel command. The full suite still has 14 failures, several checks end before their scientific assertions, and mobile measurements only cover a desktop emulator. This follows the [earlier audit](./stability-audit-2026-12-25.md) and informs ALPHA-001 and PERF-001 in the [backlog](../project/PRODUCT_BACKLOG.md).

## Scope

The full run used an isolated checkout of `a36e3edbc158` (0.37.0), a frozen install, Chromium 156.0.8078.4 with temporary profiles and one worker. The TypeScript and Vite production build passed. Playwright used the local development server. Separate recovery and mobile checks served the compiled build on loopback with external HTTP blocked, AI reported as unconfigured and the Gaia API stubbed. No personal profile or live model credentials were used.

```sh
pnpm install --frozen-lockfile
pnpm build
unset OPENAI_API_KEY ATLAS_AI_LIVE
CI=1 ATLAS_PERF_BASELINE=1 PLAYWRIGHT_PORT=4397 pnpm exec playwright test --retries=0
```

**192 cases across 75 files in 35m 45s** — 172 passed, 14 failed, 6 opt-in live OpenAI cases skipped. Follow-up observations below leave these totals unchanged. The duration includes the browser suite and its timeouts. It cannot predict GitHub Actions billing.

## Recovery after a failed download

1. Open `/lab/solar?forceWebgl=1` and wait for READY. Intercept the first request for `/catalog/query/planetary-systems-v1.json` with HTTP 503. Run the default query. The alert reported the status.
2. Remove the interception and set the context offline. Confirm `navigator.onLine` is false. Retry the query. The alert changed to “Failed to fetch”. Explore still reached ORBITING MARS.
3. Reconnect and run the same query again. The alert cleared, 82 systems appeared in 82 data rows, and 164 records were marked unknown. No page errors or new document loads occurred. The document time origin stayed constant.

Recovery required a user retry. Cold offline startup, automatic retry and recovery of a live AI request remain unverified.

## Mobile frame times

Three fresh touch contexts used a 390 × 844 viewport at DPR 3. WebGPU rendered into 682 × 612 backing pixels. On the default solar view READY took 2.25–2.29 s locally. After READY plus three seconds, discard 15 frames before each sample. Measure consecutive animation callbacks at normal speed (65), at 4× CPU slowdown (75), then normal speed (65). Each window averaged 60 FPS with a 16.7 ms median and p95 of 16.7–16.8 ms. No interval exceeded 50 ms. No horizontal overflow or uncaught page errors appeared.

The browser did not request `jwst.glb` in the initial view. The [22 December measurement](./atlas-mobile-performance-2026-12-22.md) included the full model on the public site. These samples cannot isolate a speedup. Animation callbacks measure scheduling on a desktop GPU. A physical phone, sustained heat, memory pressure and cold mobile networking still need coverage.

## Failure inventory

Paths are relative to [tests/e2e](../tests/e2e/). Line numbers refer to the full run. Each row represents one case except where counted explicitly.

| Cases                                                                                                      | Observed failure and follow-up                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `black-hole-catalogue:49`, `catalogue-backlog:44`, `crab-nebula:188`, `spacecraft-trail-visibility:33` (4) | M31*, Uranus, Crab Nebula and Voyager 1 start travelling directly from search. The second command now says “Cancel travel”. With one command each reached orbit and the Crab image loaded. Correct the test sequence, including registering the image listener before travel, then rerun the remaining assertions. |
| `andromeda-approach:43` (2)                                                                                | Both renderers reported HTTP 404 in the console. A WebGL trace identified the optional, git-ignored `/catalog/gaia-dr3-pack/manifest.json`, followed by HTTP 200 on `/catalog/gaia-dr3/manifest.json`. Check the expected fallback explicitly and keep unexpected errors fatal.                                    |
| `ai-catalogue-chat:4`                                                                                      | Fixture expects 162 unknown records. Current query and recovery check both show 164. Reconcile with the pinned input.                                                                                                                                                                                              |
| `atlas-navigation-backlog:143`                                                                             | The Sagittarius figure has no “View details” button. “Fly to Sagittarius” selected its row. Geometry and downstream navigation still need assertions.                                                                                                                                                              |
| `crab-nebula:18`                                                                                           | The midpoint is 1056-06-30, while the test expects 1535-02-03. Check the [replay scale](../src/features/replay/replayTimelineLayout.ts) with its non-linear anchor spacing.                                                                                                                                        |
| `flight:269`                                                                                               | “Copy link” is an accessible button name. The selector searches visible text.                                                                                                                                                                                                                                      |
| `flight:153`                                                                                               | SMC drill-down timed out at 90 s. The trace shows the expanded Panels menu intercepting the “Catalogue + reconstruction” click after the data checks passed. Close the menu as in the shared fixture and check pointer reachability.                                                                               |
| `galactic-centre:100`                                                                                      | The rate input was missing after five seconds. The same unmodified case passed in the follow-up run. The cause remains open.                                                                                                                                                                                       |
| `quasar-atlas:3`                                                                                           | Returning to the 3C 273 host showed orbit where the test expects free flight. Confirm intended camera state.                                                                                                                                                                                                       |
| `exoplanet-surfaces:4`                                                                                     | Four exoplanet textures loaded at startup where the test expects zero. Check the initial asset budget and loading policy before changing expectations.                                                                                                                                                             |

The full log also contained 7,502 unsupported `THREE.LineLoop` console messages, including during passing checks. Investigate the affected geometry and repeated logging separately. Desktop L1–L5 WebGL baseline median intervals were 16.7 ms, p95 16.7–16.8 ms, with READY in 3.13–3.75 s.

## Follow-up on the integration branch

During the run the integration branch gained stellar orbit geometry and shared-link fixes. On `f65c19aca398` the build passed, along with all 19 focused Vitest cases in stellarRuntimeCatalog, flightLabStellarTrails and cataloguedExoplanetSystem. The recovery sequence passed again. All nine selected Playwright cases passed with retries disabled (catalogue-queries, query-proxima, flight lines 192 and 213, orbit-trail-clearance and galactic-centre line 100). Only the first snapshot received the full run.

A separate touch flight on this build used the same viewport and 4× CPU slowdown. Search for Mars, tap “Fly to Mars” and measure 150 intervals after warmup. Wait for the Mars information shortcut, allow another three seconds and sample 75 intervals. Open Camera and confirm ORBITING MARS. Both runs completed without page errors. The canvas expanded to 682 × 1470 when Navigator closed.

| Renderer | Post-tap FPS | p95 (ms) | Intervals over 50 ms | Settled FPS |
| -------- | -----------: | -------: | -------------------: | ----------: |
| WebGPU   |         58.1 |     16.7 |                    1 |        60.0 |
| WebGL 2  |         56.6 |     16.8 |                    1 |        58.4 |

One sample per renderer is a smoke check. Repeat on the reference phone before setting budgets. Resolve the interaction and rendering findings, then rerun the full suite on a single candidate before declaring stability.
