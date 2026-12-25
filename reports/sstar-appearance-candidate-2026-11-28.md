# S-star appearance and release candidate verification

Date: 2026-11-28. Pinned source candidate: `1795ce43509137b5dea560f3a0d836cfe20e8614`.
The source was verified in an isolated managed worktree. Later shared-branch commits and unrelated uncommitted renderer/Lab changes are excluded from these results.

## Completed S-star behavior

- Seven spatial catalogue members use individual Habibi et al. (2017) Table 2 atmosphere/evolution fits: S1, S2, S4, S6, S8, S9 and S12. Temperatures, radii, log-luminosities, asymmetric uncertainties and source rows are retained. S7's source row is preserved without inventing an orbit or adding a scene object.
- Thirty spatial members use explicitly illustrative temperature priors and K-flux models. Early-type objects assume 18,000 K and late-type objects 4,500 K. Radii use a monochromatic 2.2 μm flux ratio to S2, with equal-distance/extinction assumptions; model bolometric luminosity follows the Stefan–Boltzmann relation. Two unclassified spatial members retain unknown physical parameters and neutral display proxies.
- Continuous temperature tints, individual radii and compressed optical flux cues reach the common marker/glow/photosphere renderer. Visual/Scientific preserve the same canonical luminance asset. Display estimates never fill Gaia G/BP−RP or other absent catalogue measurements.
- Object cards distinguish published fits from illustrative models, show fitted uncertainties and link parameter sources. Details and equations are in [the visual contract](../VISUAL_CONTRACT.md).

## Verification

- Focused S-star/catalogue/material/provenance checks passed, including the new appearance and card tests.
- Full unit/integration suite: **1,219 passed in 225 files**.
- Full ESLint, TypeScript and production build passed on the pinned source. Existing build warnings concern chunk size, mixed static/dynamic imports and future Vite config-loader behavior.
- All **three Galactic-centre Chromium scenarios passed**: expanded-catalogue/S111 inspection, cold discovery and S29 navigation/share/restore.
- Full automatic Crab Replay also passed: exact `2016-11-26` endpoint, paused state and subsequent orbit inspection, in 48.2 seconds. Earlier failed timing runs remain in [their historical report](crab-interior-release-2026-11-28.md); this fresh pass does not establish their root cause.
- The remaining affected browser files were selected with `git diff --name-only v0.28.0 1795ce4 -- tests/e2e`, excluding the two files already checked above. Across these 20 files: **55 passed, 1 failed, 5 skipped** (13.1 minutes). Together with the four earlier passes: **59 passed, 1 failed, 5 skipped**. `ATLAS_AI_LIVE=0` skipped live API cases; mocked AI cases exercised the real Worker, without claiming fresh live planner accuracy.
- `git diff --check` passed before the source commit and verification documentation commit.

## Open release gate

`tests/e2e/nearby-dwarfs.spec.ts:22` exceeded its 150-second test timeout while waiting to click `getByTestId('target-nearby-dwarf:10020000')`. The earlier selected-target and local-system assertions had completed. The runner recorded:

```text
Error: locator.click: Test timeout of 150000ms exceeded.
Call log:
  - waiting for getByTestId('target-nearby-dwarf:10020000')
```

The failure occurs in the WISE 0855 Navigator scenario; its root cause has not been established by this task. It must not be dismissed as an environmental failure or silently waived. The completed S-star fix remains committed and all of its targeted checks passed.

Policy recommends **0.29.0 (minor)** for the accumulated feature commits since v0.28.0; this S-star correction itself is a `fix`. Because the broader release gate failed, **package version remains 0.28.0, and no release metadata commit or v0.29.0 tag was created**. No remote, push, publication or deployment was performed.
