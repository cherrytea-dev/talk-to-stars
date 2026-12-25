# Observed black-hole pairs — candidate verification

Candidate: `6cc25504bd7c674d2e5e5eab1530bed974f529ed`. Release checks used an isolated worktree of this exact committed SHA; ongoing rendering edits were excluded. Version policy recommends **0.29.0** (minor). No version metadata or tag was created because the complete test gate failed.

- Focused pair adapter, catalogue, query, navigation and lazy-loader tests passed. The source inventory and 31-object query pack were regenerated; the query pack checksum check passed.
- The targeted Chromium flow passed: inspect 0402+379 without moving the camera; fly to NGC 7727; select its second component; switch to Scientific; share and reload with the same canonical system and selected physical object. This feature flow ran against the shared checkout before pinning; it is not reported as an isolated release-browser pass.
- Isolated full unit/integration suite: **1186 passed, 1 failed**, across 220 files. The failure is `src/engine/rendering/localObjectPrecision.test.ts`, “keeps scale-frame size and opacity stable without reconstructing the absolute camera”. Its prototype-only FlightLab fixture does not initialize `hostChain`; `getDominantAtlasScaleStep` reads `this.hostChain.localStructureId`. That read was introduced in the parent commit `0d45db2`; neither this method nor the failing fixture changed in the pair feature commit.
- Isolated full ESLint passed. TypeScript and production build passed. Existing large-chunk and mixed static/dynamic-import warnings remain.
- Additional broad release-browser checks were not run after the failed unit gate. The candidate remains untagged under the repository release policy.

The feature uses the existing catalogue facade, CelestialSystemTopology, specialized black-hole renderer, proximity loader and URL restoration. Scientific source limits and extension rules are documented in [BLACK_HOLE_PAIRS.md](../project/BLACK_HOLE_PAIRS.md). Physical-system membership queries remain outside enabled AI/query capabilities.
