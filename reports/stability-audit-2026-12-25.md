# Stability audit for 1.0 readiness

25 December 2026 · Atlas 0.37.0 · Local snapshot `d65c5bf9193c` · [Live atlas](https://stars.cherrytea.dev/)

**Recommendation — stay on 0.37.0 for now.** Flight, local queries and the build worked in this sample. Two release blockers remain. The same system can have different confirmed planet counts across panels, and the current history has no usable release baseline. The [stability criteria](../project/IMPLEMENTATION_PLAN.md#0430--locally-stable-public-alpha) also call for failure recovery and end-to-end checks on the reference device.

## 1. The table and Object disagree on confirmed planets

In production, open Navigator → Queries. Choose exactly four planets, enable the 0.8–1.5 Earth radii condition and run the query. The table returned 39 systems and flagged 15 records with unknown criteria. AU Mic showed four planets. Selecting its name opened Object with **Confirmed planets 1**. Flying to AU Mic and opening Object gave the same result.

I compared the six records shared by `KNOWN_STELLAR_SYSTEMS` and the [planetary query snapshot](../public/catalog/query/planetary-systems-v1.json) by system ID. Three differed. Only AU Mic was reproduced through both panels on the live site.

| System                                  | Confirmed in query snapshot | Planets used by the card |
| --------------------------------------- | --------------------------: | -----------------------: |
| AU Mic                                  |                           4 |                        1 |
| GJ 887                                  |                           4 |                        2 |
| Alpha Centauri (query host Proxima Cen) |                           2 |                        0 |
| TRAPPIST-1                              |                           7 |                        7 |
| Kepler-16                               |                           1 |                        1 |
| Epsilon Indi A                          |                           1 |                        1 |

The [query contract](../src/features/query/scientificQueryContract.ts) counts distinct confirmed catalogue IDs within a system boundary. [StellarSystemCard](../src/labs/FlightLabPage.tsx) uses the length of [getCurrentSystemPlanets](../src/features/celestial/currentCelestialSystemSelectors.ts) for known systems. That selector resolves bodies present in the model. The [pilot import](../project/EXOPLANET_IMPORT_PIPELINE.md) deliberately includes a subset. For example, only AU Mic d is in this model.

**Exit check** — Use one catalogue count for the table, Navigator and Object. Label the modelled subset separately. Preserve unknown membership, distinguish the host from its parent system and test every shared ID through selection and flight. The six records above do not establish coverage for all dynamically loaded systems.

## 2. A clean history broke release tracking

- [Version policy](../scripts/version-policy.mjs) returns zero commits when there is no reachable release tag. I copied the policy and package file to a disposable SHA-256 repository and created a snapshot, a fix and a feature. It reported zero release-worthy commits and `updateRequired=false`. [Release preparation](../scripts/atlas.mjs) requires that flag. Even with a baseline, the current pre-1.0 rules recommend a minor or patch increment. An explicit path for the first approved 1.0 transition still needs verification.
- The [live marker](https://stars.cherrytea.dev/atlas-version.json) returned 0.37.0. Its commit is outside the current ancestry, so the [summary](../scripts/atlas.mjs) correctly withheld verification. [Production publishing](../scripts/production.mjs) keeps the existing marker when the hosting digest and version match. A documentation push cannot be relied on to repair the ancestry.
- The local build matched all three deployed digest records. Hosting started with `c28db24de90a`, AI with `dabd0b0f1825` and Gaia with `12f784e460f4`. Comparisons used the full identifiers. Both functions reported ACTIVE. This verifies build identity against the markers, not every served byte or request.

**Exit check** — Establish a reviewed baseline in the current history without moving historical tags. Test the first fix and feature after that baseline, the approved 1.0 path and the handling of an unchanged deployment with an unrelated marker. Preserve rejection of unknown builds.

## 3. Browser checks and remaining coverage

- The in-app browser reached READY on production. Search → Castor → Fly opened the stellar system. Object showed seven components and a source link. Camera → Copy link restored Castor and its scene on a fresh page load. Home returned to Earth. The query table also supported a flight to AU Mic. Chat opened with the Orion example. No paid prompt was submitted.
- In Playable → Shoemaker–Levy 9, I paused on fragment G and copied a Camera link. Reopening restored Jupiter and 18 July 1994 paused, with the ordinary clock. The replay timeline was gone. [Snapshot generation](../src/engine/rendering/FlightLab.ts) and the [URL format](../src/engine/state/urlState.ts) retain scenario identity for Crab and specific events. Define which replays are shareable and explain what the link saves for the others. The [URL tests](../src/engine/state/urlState.test.ts) cover legacy hosts, historical dates and invalid input.
- The [chat E2E test](../tests/e2e/ai-catalogue-chat.spec.ts) expects three Navigator tabs. The [UI](../src/labs/FlightLabPage.tsx) and live page expose five. Assert the required named tabs and rerun the flow. This is a static test mismatch. The [compiled CI smoke check](../scripts/check-production-build.mjs) does not exercise this assertion or compare query counts with Object.
- Before declaring stability, run the critical E2E paths on the reference device, including a failed catalogue download, recovery, a saved flight, and the Orion and exoplanet examples through the AI interface. Verify a first-time visitor can complete the route unassisted. This audit did not establish offline reliability, long-session memory stability, mobile frame rates or real-model accuracy.

## Verification record

A fresh worktree used the frozen lockfile. The [verification stages](../scripts/verify-production.sh) ran through the production build. Browser observations above used the published site in the in-app browser. The separate Chromium installation and Playwright suite were excluded.

| Local check                                           | Result                                                                      |
| ----------------------------------------------------- | --------------------------------------------------------------------------- |
| ESLint and local workflow tests via `pnpm check:push` | Passed, 18 tests                                                            |
| Node checks in the CI stage                           | 43 passed                                                                   |
| Vitest                                                | 1,514 passed across 264 files in 28.16 s                                    |
| AI and Gaia bundles, TypeScript and Vite              | Passed, about 29 s for TypeScript and Vite                                  |
| Live HTTP                                             | Root and solar route 200, AI status configured, invalid Gaia identifier 400 |

The entry chunk was 14,344.80 kB minified and 2,429.38 kB gzipped. Measure cold loading on the reference device. Local timings do not estimate GitHub runner billing. Keep the unit suite until repeated Actions timings identify the cost of each stage.
