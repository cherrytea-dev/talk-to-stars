# AI query domain regression — 2026-11-27

Final result: **58/58 passed**, including **54/54 critical cases**. Source files remained unchanged during the run; the endpoint planner fingerprint matched the local composed instructions and structured-output schema before any model requests.

- Model: `gpt-4.1-mini`; GPT-4.1 planning temperature: `0` (reduced variance, not a determinism guarantee).
- Prompt: `atlas-query-planner:3`; registry: `atlas-query-capabilities:2`.
- Skills: planetary-systems v1 and black-hole-objects v2.
- Median latency: 1,572 ms; nearest-rank p95: 2,307 ms. These are local end-to-end translation measurements, not production latency promises.
- Population: 29 admitted black-hole objects in a pinned local pack, alongside the unchanged planetary catalogues.
- Raw plans, expected/actual IDs, required-condition checks, language checks, fingerprints and per-case timings: [JSON results](./ai-query-domains-live-2026-11-27.json).

## What was verified

The original 32 planetary/unsupported/clarification questions remain in the set. Another 26 RU/EN questions cover the local black-hole list, selected mass, catalogue activity, parsec distance, source aliases, requested sorting, retained follow-up constraints, explicit domain changes, ambiguity, missing evidence and unsupported physical membership.

Expected IDs come from the explicit planetary fixture or pinned black-hole source controls. Required predicates verify strict `gt`/`lt`, units and preserved conditions. Requested ordering is checked explicitly; otherwise matching ID sets are compared without treating an unrequested order as a semantic error. Counts are computed by the executor, never copied from model prose.

Controls: stellar-mass black holes above 20 solar masses return Cygnus X-1 and Gaia BH3. Adding distance below 1 kpc returns Gaia BH3. An independent distance-only query returns Gaia BH1 and Gaia BH3. Sorting all classes by selected mass returns M87*. The M33 nuclear gap must not become M33 X-7. Physical systems containing black holes remain unsupported.

## Corrections found while developing the modules

Earlier runs exposed dropped radius-provenance requirements, repeated galaxy clarifications, assumed mass for an unspecified size comparison, an unrequested stellar-mass filter, an object/system substitution and a reply in the wrong language. The final rules distinguish supported numeric intervals from unavailable evidence, preserve the requested population, and resolve current messages after older conversation context. A bounded language repair shares the existing two-call budget.

A development run overlapped a Vite restart and is not used as a quality score. Evaluation now checks the deployed planner fingerprint before calling the model and rejects a run whose recorded source files change. The final full result above is from a single uninterrupted run after the corrections, not an aggregation of successful subsets.

## Browser and offline evidence

- Query/AI focused tests: 89 passed, including strict boundaries, three-valued null behavior, evidence retention, alias identity, entity/dataset validation, scope pinning and provider language repair.
- Mocked-provider Chromium flow uses the actual Worker and catalogue: two object rows, source details, select/fly to Cygnus X-1, distance follow-up, unsupported membership with retained table, then the eight-planet Solar query. Existing planetary chat flow also passed.
- Two opt-in Chromium flows with the real OpenAI provider passed: planetary query/follow-up/clarification and black-hole query/follow-up/unsupported membership.
- Both historical planetary pack checksums remain unchanged. The black-hole pack generator and 41-case source inventory checks passed; eight casebook entries are connected.

## Limits and reproduction

This is a development regression set used while refining instructions, not a held-out benchmark or a claim of 100% reliability on unseen questions. Language detection is a coarse RU/EN check, not a fluency assessment. No catalogue enrichment, physical companion query, pulsar query or multiple-system query is enabled by this score. Mass selection uses point estimates and preserves heterogeneous source notes; it does not compare confidence intervals.

The historical 32/32 pilot report describes its earlier configuration and is not added to this score. Release checks and version metadata are handled separately on the pinned release candidate.

```bash
node scripts/evaluate-ai-query.mjs --live
ATLAS_AI_LIVE=1 pnpm exec playwright test tests/e2e/ai-catalogue-chat-live.spec.ts --project=chromium
node scripts/build-black-hole-query-catalog.mjs --check
node scripts/build-query-catalog.mjs --check
node scripts/audit-query-domain-cases.mjs --check
```

Live evaluation uses the configured local backend and calls the OpenAI project. `AI_QUERY_EVAL_URL` may select a loopback HTTP endpoint; the recorded run used port 4295. The final implementation is integrated into the main application separately. A subset can be selected with `--cases=...`, but can never satisfy the full gate.
