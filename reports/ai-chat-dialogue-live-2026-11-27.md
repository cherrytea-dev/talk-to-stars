# Catalogue chat dialogue and capability regression

The chat associates each successful assistant turn with its own result card. Planetary systems and black holes use the same compact name/value/Fly table. Black-hole source and measurement notes remain expandable. Chat cards initially show eight rows; Show more loads further rows from the same pinned query without changing the latest confirmed query. Historical navigation uses the card's own entity.

The navigator has one vertical conversation scroller. Tables, evidence and validated-query traces expand inside it. The composer follows the conversation and stays available below it; the active chat receives more of the shared right-panel space. Enter submits, Shift+Enter inserts a newline, and IME composition does not submit. Reading older messages does not force-scroll to a new reply. Provider/connection prose and chat range/share footers are removed; the manual Queries controls remain available.

## Dynamic help boundary

Pure greetings and help questions produce the closed structured outcome `capabilities`, with a boolean salutation flag and no model-authored capability claims. The application generates localized public descriptions from executable entity/field labels and relations. Example buttons are conditional on their required fields. A greeting attached to an actual astronomy question still follows the scientific query path. Help performs no catalogue search and preserves the confirmed query and URL.

The registry is revision 3; the shared prompt is revision 5, planetary skill revision 2 and black-hole skill revision 3. English remains the language of instructions and canonical evaluation semantics. Russian/English utterances and localized presentation strings are deliberate user-language examples.

## Verification

- Focused AI/query checks: 93 tests in 12 files, plus TypeScript and affected ESLint checks.
- Chromium with a mocked planner and real Worker/catalogue checks dialogue order, retained per-turn results, visible Fly controls in both domains, historical navigation after a domain change, one conversation scroller with expanded traces, Enter/Shift+Enter, capability help, page expansion and unchanged query context.
- Manual-query and Solar coverage regressions preserve pagination, sources, saved snapshots and navigation.
- Live Chromium checks greeting → help → planetary query → refinement → clarification → unsupported, and a saved planetary query → black holes → distance refinement → unsupported membership.

The initial expanded live run passed 73/74: the help question in Russian was incorrectly marked as a salutation. An explicit salutation rule corrected that classification. A subsequent run passed 73/74 but exposed a reverse domain switch incorrectly reported as unsupported, even while its prose said the request was supported. The planetary skill now explicitly treats a standalone four-planet request after a black-hole result as a fresh exact-count systems query. Both corrected cases passed focused live rechecks.

Final full gate: **74/74 passed**, including **70/70 critical**, on `gpt-4.1-mini`; median 1535.5 ms and p95 2165 ms. `sourcesUnchanged` and `fullGatePassed` are true. Exact plans, expected/actual IDs, source hashes and planner fingerprint are recorded in [the accompanying JSON](./ai-chat-dialogue-live-2026-11-27.json). This is a development regression set used while tuning instructions, not a held-out benchmark or a guarantee of deterministic model behavior. No catalogue rows or credentials are sent in model context; help adds no tool or network execution capability.

## Release candidate check

Candidate `f331a9b0e9f2e17b4aceb5b2ce29c0de4b772575` was assembled from the committed chat change and already committed main-branch fixes in the isolated checkout. Full unit/integration checks passed: 1057 tests in 203 files; full ESLint, TypeScript and the production build also passed.

The broader release browser run passed the black-hole UI, live black-hole follow-up and both mocked chat flows, but the live planetary conversation returned `unsupported` instead of `clarification` for the unspecified galaxy comparison after greeting/help and two planetary searches. Earlier targeted live runs and the recorded full 74-case gate passed; this later failure is retained as evidence of model variability, not overridden by a retry. Remaining unrelated release browser checks were interrupted after this failure.

Under the repository release policy this candidate remains **untagged**. No package version bump or release tag was created. The chat implementation is committed and integrated into the running local app; the proposed 0.29.0 release remains pending until the multi-turn galaxy clarification regression is resolved.
