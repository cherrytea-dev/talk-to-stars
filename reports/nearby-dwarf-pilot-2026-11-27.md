# Nearby dwarf pilot verification — 2026-11-27

Implementation candidate: `faa43c1ecbc2e340cb09ec6214cdb16e9d148982`.
Checks ran against that committed snapshot in an isolated worktree, with existing
installed dependencies. Uncommitted work from the shared checkout was excluded.

## Catalogue and integration

- 20 brown-dwarf records and 10 white-dwarf records from the pinned Kirkpatrick
  2024 census; 27 new spatial objects, two existing multiple-system links, and
  Van Maanen's existing object identity and appearance preserved.
- Six focused tests cover deterministic rebuilding, positive significant
  parallaxes, unknown optical photometry, unresolved Luhman 16 geometry, preserved
  existing components, exact Gaia bindings, offline materialization and URL
  restoration, approach anchors, and English/Russian Navigator search.
- Full unit/integration suite: **1112 passed in 211 files**.
- TypeScript: passed. Production build: passed, with existing chunk-size and
  mixed static/dynamic-import warnings.
- Existing Chromium Castor component flight and shared-state restoration: passed.
- The first dwarf Chromium run correctly flew to the system but the test expected
  a component ID while the system remained selected. The follow-up test explicitly
  selects the dwarf component, checks unavailable optical G and the catalogue
  coordinate-epoch label, then shares and reloads that component. It passed against
  the same isolated application snapshot (**1 passed**, 30.8 seconds). The test-only
  correction was run from the shared checkout using the isolated server.
- Remaining broader catalogue browser checks were interrupted after the first
  failed assertion; they are not reported as passed.
- `git diff --check`: passed.

Final browser-log review found repeated React source-link keys when several
infrared measurements cited the same catalogue URL. The source adapter now groups
those bands into one link. The follow-up checks passed: **19 tests in two focused
files**, affected-file ESLint, and the strengthened Chromium component/URL scenario
with an explicit duplicate-key error assertion (**1 passed**, 22.9 seconds). The
browser used the isolated candidate plus only this adapter/test patch; unrelated
shared changes were excluded. The full suite/build figures above belong to the
original pinned candidate and were not rerun after this small source-link fix.

## Release status

Version policy recommends **0.29.0** (minor: new catalogue capability). The candidate
remains **untagged**: full ESLint fails in the pre-existing
`src/labs/ExoplanetSurfaceControls.tsx:33` on
`react-hooks/set-state-in-effect` (`setLoadError(false)` in an effect). This file was
not changed by the dwarf task. No package version bump or release tag was created.

The previous live AI dialogue release gate also remains open, as recorded in
[the dialogue verification report](./ai-chat-dialogue-live-2026-11-27.md). The
planetary skill hash is unchanged between that report's candidate and this one;
this task does not claim to resolve or revalidate that model-variability failure.

The catalogue feature is committed and available in the local app independently
of the pending release. No remote, push, publish or deployment was performed.
