# Early AI query pilot with live OpenAI verification

Date: 27 November 2026. Provider: OpenAI Responses. Requested model: `gpt-4.1-mini` (alias). The exact resolved model snapshot and token usage were not recorded.

## Results

- The final full run passed **32/32**, including **28/28 critical**. This met the gate of ≥95% overall and all critical cases.
- Per-case latency was **1,408 ms** median, **2,022 ms** nearest-rank p95 and **1,109/2,317 ms** min/max. The sequential run took 47,368 ms across measured cases. Timings include local HTTP, the model call, validation and synthetic-fixture execution. They exclude rendering and do not isolate inference time.
- Chromium with the live API and actual query Worker passed **1/1**, with four messages in 15 s. Exactly four confirmed planets returned **82 systems**. The follow-up «хотя бы с пятью» returned **44 systems** in the same pinned snapshot. An ambiguous galaxy comparison prompted clarification. The reply «по диаметру» returned unsupported. The table remained visible and no browser errors occurred.

The [JSON report](./ai-query-live-2026-11-27.json) gives the full plans, expected/actual kinds and IDs, timings and SHA-256 hashes of the three source files. It contains fixed evaluation prompts represented by ID and the resulting plans. It excludes credentials and user conversations.

## Findings and fixes

The first full run passed 29/32. The model requested clarification of an already specified galaxy mass, repeated its question after the user specified diameter, and weakened «только непосредственно измеренные радиусы» to `IS NOT NULL`. The prompt now gives explicit priority to unsupported requirements. For galaxy comparisons, an unspecified quantity prompts clarification and a specified unsupported quantity yields an unsupported outcome. The presence of a value establishes no claim of direct measurement. After intermediate checks on the affected cases, the entire set was rerun.

## Evaluation scope

These 32 known Russian/English questions were used during prompt tuning. This is a **development regression set**. It cannot establish held-out accuracy or guarantee performance on arbitrary questions. The automated gate checks plan type and exact result IDs on a synthetic scientific fixture. The browser flow additionally uses the real pinned NASA pack. The evaluation does not score wording completeness, fluency or cost. In the final run an English galaxy question received a Russian clarification, and one Russian phrase was awkward. Language quality remains follow-up work.

The pilot still does not execute galaxy queries, mass/distance queries, strict per-value observed-provenance checks, external catalogue enrichment or arbitrary SQL. Null and unknown values retain their meaning. The ResultSet supplies system counts.

## Reproduction

With a local server key configured and Vite running on port 4173:

```bash
node scripts/evaluate-ai-query.mjs --live > /tmp/ai-query-evaluation.json
node scripts/evaluate-ai-query.mjs --live --cases=mass-unavailable,provenance-unavailable,clarified-galaxy
ATLAS_AI_LIVE=1 PLAYWRIGHT_PORT=4287 pnpm exec playwright test tests/e2e/ai-catalogue-chat-live.spec.ts --project=chromium
```

All these commands explicitly call the paid API. A subset report cannot establish that the full gate passed. Ordinary E2E runs skip the live test. The deterministic mock-provider E2E runs without a key. This study included a smoke test, two full runs, diagnostic subsets and four browser requests. Check the OpenAI project for spending details. Token usage was not measured here.
