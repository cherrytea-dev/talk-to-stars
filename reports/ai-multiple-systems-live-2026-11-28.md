# Multiple-system development verification

The final focused live OpenAI measurement passed **34/34 cases**, all critical: 30 RU/EN multiple-system cases and four retained planetary, black-hole, pulsar and constellation controls. Model: `gpt-4.1-mini`, temperature 0; prompt `atlas-query-planner:9`, registry `atlas-query-capabilities:6`, domain skill `multiple-systems@1`. The [JSON result](./ai-multiple-systems-live-2026-11-28.json) records the exact planner fingerprint, source SHA-256 values, canonical plans, result IDs/counts, requested extrema/order and timings. Sources remained unchanged during the measurement.

This is a **development subset of the 146-case corpus**, not a completed full gate, held-out benchmark or guarantee of deterministic model behavior. The two former unsupported black-hole-system questions were superseded by supported source-backed membership cases. Historical reports retain their earlier source/prompt scope.

The live cases cover inclusive maximum counts, unqualified wording under the user's brown-dwarf preference, ordinary-star-only and brown-dwarf-excluding counts, maximum brown dwarfs, thresholds, named Castor, known black-hole presence, mixed neutron-star/white-dwarf systems, V404-type triples, nearest systems within 20 pc, top-N versus all-ties ranking, retained snapshots, maximum refinement and population changes after English help plus an inclusive maximum. Required component-mass joins remain unsupported in both languages.

Implementation findings:

- Initial planning sometimes returned a descending top ten rather than all maximum ties, selected an ordinary-star field for the inclusive default, or dropped a component-mass qualifier. The final instructions and semantic checks distinguish these outcomes explicitly.
- A live dialogue exposed another error: excluding both remnants and brown dwarfs selected the stars-plus-remnants field. An exact-context RU/EN regression was added; population priority now replaces the ranked field and reranks the filtered catalogue.
- Counts are source-reported quantities. The separate identified-leaf count, classification completeness and source-hierarchy completeness remain visible. Unknown types never become zero or renderer-derived classifications.

Other verification:

- **120/120** affected query/AI unit and integration tests in 15 files, including synthetic maximum ties across pages, unknown extrema, source identity, nested outer boundaries, brown dwarfs and remnants.
- Four affected Chromium flows passed across verification: mocked and live multiple-system dialogue/results/Fly/history; mocked black-hole object compatibility; live black-hole queries with an unsupported component-mass requirement. The failed population dialogue was corrected and rerun successfully.
- TypeScript and changed-file ESLint passed. The source pack and case inventory reproduced exactly; `git diff --check` passed.

The pack contains **6,384 rows**, uses **4,455,654 bytes**, and stays below the existing 5 MiB Worker budget. Snapshot: `atlas-multiple-systems@sha256:49157fc357b85ce1a267fa4042002eec2035a22e8253313119a4f3fd43c971a3`. Its local source-reported maximum is 8 components, WDS 11596-7813. The corpus inventory now has 44 canonical cases / 88 language inputs, 26 connected; this inventory is separate from live pass counts.

Source policy, supported examples and remaining joins are documented in [MULTIPLE_SYSTEM_QUERY_CONTRACT.md](../project/MULTIPLE_SYSTEM_QUERY_CONTRACT.md). No physical rendering assets or canonical star/planet appearance changed. Broader release status remains separate from this ordinary feature commit; the previously recorded unresolved release gate is not cleared by this subset.

Integration note: the measured feature commit is `2848df2`. Merging later committed app work changed one listed source file, `blackHoleCatalog.ts`, only to add observed-pair landmarks to the navigation landmark collection; the black-hole object map and query inventory remain unchanged. All planner/executor/pack inputs still match the measurement, and the merged source rebuilt the multiple-system pack byte-for-byte. The broader committed rendering changes are outside this development gate's scope.
