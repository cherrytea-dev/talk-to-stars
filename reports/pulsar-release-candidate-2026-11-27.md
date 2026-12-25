# Pulsar release candidate — untagged

Candidate: `b387c2ff4180a3171d483c785fc00e536db13465`, pinned in the isolated checkout after integrating completed main-branch work. Ongoing uncommitted rendering work was excluded. No package version bump or release tag was created.

The task-specific result is complete: [102/102 live AI development cases](./ai-pulsar-objects-live-2026-11-27.md), all 98 critical, 108 affected unit/integration tests, eight affected Chromium flows and a reproducible 4,503-record ATNF pack. All recorded live-gate source SHA-256 values match this release candidate. The running local app's planner fingerprint matches the report. A targeted Chromium check on port 4173 also passed the integrated real-Worker/evidence/Fly/history flow with a mocked planner.

The broader release check did not pass:

- Full unit/integration run: **1147 passed, 1 failed**, in 214 files. `galacticCentreExpansion.test.ts` expects the display source label `K-band source`, while the current shared card returns `K measurements`. The URL and scientific-value assertions remain unchanged. This is a shared catalogue presentation regression outside the pulsar query change.
- The live planetary chat browser flow again returned `unsupported` instead of `clarification` for the unspecified galaxy comparison after greeting/help and two planetary queries. The same flow passed in the feature verification, as did both exact-context RU/EN development cases. The later failure is retained as evidence of model variability; the earlier 102-case pass is not a claim of deterministic adherence.
- Full ESLint, TypeScript and production build **passed**. The build emits existing chunk-size and mixed static/dynamic-import warnings.
- Remaining broad release browser checks were interrupted after the failures; they are not reported as passing.

Under the repository release policy, this snapshot remains untagged and normal development can continue. The pulsar feature commit is `ce6bbc4`; it is integrated into the user's running local app. Systems/companions, radio-only classification and measured radii remain unsupported as documented in [the source contract](../project/PULSAR_QUERY_CONTRACT.md).
