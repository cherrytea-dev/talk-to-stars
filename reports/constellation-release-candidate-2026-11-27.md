# Constellation release candidate — untagged

Candidate: `61df154627de24d74097c925deeef0e4b83170b8`. The integrated committed snapshot was fast-forwarded into the isolated feature checkout before release verification. Concurrent uncommitted rendering and catalogue work in the running checkout was excluded. The version-policy recommendation is minor, `0.29.0`; package version `0.28.0` and the existing release tags remain unchanged because the release gate failed.

The constellation task is complete and locally committed as `987c2b9`. Its [19/19 focused live AI cases](./ai-constellation-live-2026-11-27.md), 146 affected unit/integration tests and two targeted Chromium flows passed. Every source SHA-256 in that live measurement matches this committed candidate. The integrated real-Worker, multilingual-search, Earth-orientation and stellar-Fly flow also passed on the user's running port 4173; the public planner fingerprint matches the measurement.

Broader release verification:

- **1175/1175** unit/integration tests passed in 217 files. The old grouped K-photometry label mismatch is fixed in this candidate.
- Full ESLint, TypeScript and production build passed. Existing mixed static/dynamic-import and bundle-size notices remain build warnings.
- Affected Chromium checks: **11 passed, 1 failed**, including successful live constellation and pulsar flows. The live planetary conversation browser check failed: after help and planetary follow-ups, the unspecified comparison “Галактики в 500 раз больше Млечного Пути” (“Galaxies 500 times bigger than the Milky Way”) returned `unsupported` where the established contract requires `clarification`. This reproduces the previously documented context-sensitive planner failure. The expectation was retained.
- The full 118-case live regression was stopped after 14 passing cases once the independent browser release gate failed. It is not a completed full gate. The separate 19-case constellation development measurement remains valid for its recorded source scope.

No release commit, version bump or tag was created. The failed release does not remove the locally integrated constellation capability or fold any concurrent work into the pinned snapshot.
