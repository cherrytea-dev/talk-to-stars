# Pulsar objects through the shared AI query core

The final full development regression passed **102/102**, including **98/98 critical**. `fullGatePassed` and `sourcesUnchanged` are true. Model: `gpt-4.1-mini`, shared prompt revision 6, registry revision 4, planetary skill revision 2, black-hole skill revision 4 and pulsar skill revision 1. Median latency: 2,206 ms; p95: 4,530 ms. Plans, complete matched IDs, counts, required constraints, timing and source hashes are recorded in [the JSON report](./ai-pulsar-objects-live-2026-11-27.json). This set was used during implementation; it is not a held-out benchmark or a guarantee of deterministic model behavior.

## Scientific and execution boundary

The existing registry, compiler, validator, Worker, result card and Fly pipeline now support two ATNF views over one pinned source pack:

- `pulsars` always enforces the versioned broad-pulsar population in the compiler, idempotently and independently of a model-supplied filter.
- `atnf` preserves all 4,503 source records, including magnetars, XINS, uncertain classes and 74 records without spatial navigation.

Broad classification yields 4,462 records. Period/frequency values use source P0/F0 and derived 1/P; adopted distance and method remain visible. The pack is 5,012,657 bytes, within the existing 5 MiB fetch budget. Citations are shared in the pack and expanded only for returned rows. Source identity is separate from existing navigation identity, preserving planet-host crosswalks. No surface, beam, radius or animation policy is modified. Detailed source/classification/measurement limits: [PULSAR_QUERY_CONTRACT.md](../project/PULSAR_QUERY_CONTRACT.md).

## Findings during implementation

The first smoke exposed a first-page evaluation mismatch when the model chose a harmless unrequested period sort. Evaluation now compares complete matching populations across pages for unranked large-catalogue cases, retaining exact counts and constraint checks. Requested ordering remains a separate check.

The first complete expanded gate passed 95/102. Four distance cases and one standalone-period case omitted broad population membership; two radio-only requests incorrectly produced queries. A named `pulsars` view now enforces that membership in the compiler; full ATNF queries use a distinct unfiltered view. The radio-only source-gap rule is checked before predicate construction and explicitly disallows proxy class filters. The final full run passed all cases after these changes.

Two exact-context galaxy regressions include generated capability help and both previous planetary query answers. Both return clarification for an unspecified comparison quantity. The historical untagged chat candidate failure remains documented in [the earlier report](./ai-chat-dialogue-live-2026-11-27.md); both regressions are included here rather than erased. A subsequent broader merged candidate again exposed model variability; see [the untagged candidate report](./pulsar-release-candidate-2026-11-27.md).

## Offline and browser verification

The affected AI/query tests passed **108 tests in 13 files**, including source controls, classification uncertainty, nulls, strict millisecond/Hz/pc boundaries, aliases, view-population enforcement and OR-bypass protection, stable pagination, evidence, snapshot isolation and ID equivalence. The deterministic pack check and case inventory retain 41 cases / 82 utterances, with 15 connected cases.

All eight affected Chromium flows passed. TypeScript and affected ESLint checks passed. Chromium uses the real Worker and pinned packs in both mocked-planner and live OpenAI flows: dynamic help → period search → distance refinement → scientific evidence → Fly → planetary search → historical pulsar selection → unsupported measured radius. Table-only source rows remain visible with disabled Fly. Legacy planetary and black-hole flows and the live galaxy clarification dialogue are included in the affected browser check.

No external catalogue API is invoked by user queries. Systems containing pulsars, companion types, radio-only classification and measured radii/masses remain unsupported and cannot be replaced with period/distance subsets.
