# Domain transitions and public reply regression — 2026-11-27

Final live result: **66/66 passed**, including **62/62 critical cases** and all eight new standalone domain-transition cases. Prompt `atlas-query-planner:4`, black-hole skill v3; source files remained unchanged and the deployed planner fingerprint matched the local instructions/schema. [Plans and checks](./ai-query-domain-transition-2026-11-27.json).

## Reported behavior and correction

The user asked “Звёздные чёрные дыры тяжелее 20 масс Солнца” (“Stellar-mass black holes heavier than 20 solar masses”) after a confirmed systems query. The model unnecessarily asked whether to return objects or systems and exposed internal schema names in the public response.

The former rules referred to an “explicit” domain change and a “short” follow-up. They left room to treat a short but complete population request as a refinement of the old table. The revised rule uses the current question's astronomical subject: a complete black-hole request selects objects without requiring the words “objects” or “new topic”. Saved system results do not lock the entity. Contextual refinements retain criteria; changing population starts compatible criteria and scope.

Public clarification/unsupported text must be short and use plain physical criteria. Replies containing internal field/AST identifiers are rejected by the provider and repaired within the existing maximum of two calls. Query counts and final positive answers still come from the executor.

## Coverage and evidence

- Eight new critical RU/EN cases cover saved planetary results, prior conversation, repetition after an unnecessary assistant clarification, and the reverse switch from black-hole results to planetary systems.
- The 58 previous cases remain unchanged in intent. Required predicates and result IDs verify that old planet conditions and incompatible sorting do not leak into the object query. Existing short follow-ups retain their constraints.
- 24 focused provider/contract/client unit tests passed, including a transport test that repairs a schema-filled clarification instead of publishing it.
- The real OpenAI Chromium flow now first executes a manual planetary query (82 matches), then sends the exact bare question, receives Cygnus X-1 and Gaia BH3, refines distance to Gaia BH3, and retains the table on unsupported membership. The isolated flow passed.
- Evaluation additionally checks known schema identifiers are absent from public prose. This is a coarse presentation check, not a fluency guarantee.

The failure is intermittent: the eight added contexts also passed a baseline run on the old prompt. They expand regression coverage and do not prove that all these variants failed previously. The first full run of the revision found one galaxy-clarification regression (65/66); its priority rule was corrected and checked separately before the final uninterrupted 66/66 run above.

This is a development regression set, not a held-out accuracy benchmark or a guarantee for unseen conversations. The historical [58/58 report](./ai-query-domains-live-2026-11-27.md) is retained unchanged and describes the previous revision.

```bash
node scripts/evaluate-ai-query.mjs --live
ATLAS_AI_LIVE=1 pnpm exec playwright test tests/e2e/ai-catalogue-chat-live.spec.ts --project=chromium --grep "queries black-hole"
```

Live calls use the configured local backend; the recorded full run used port 4296. Integration into the main application on port 4173 is verified separately.
