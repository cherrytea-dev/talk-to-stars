# Crab interior replay candidate — untagged

Pinned candidate: `9213b7110aed5425462038953e8efdd2a191671d`, checked in the isolated `codex/crab-flash` checkout. Package version remains `0.28.0`; policy recommends the next minor `0.29.0`. No release commit, release tag, push or deployment was created. Later main-branch constellation/black-hole-pair work and all unrelated uncommitted changes are excluded from this candidate.

## Completed behavior

- Existing scenario runtime and Time panel control the explosion, gas and flash. Navigator uses the existing mission-style replay action.
- The observer first flies to a fixed position at 0.06 reference-field widths from the expansion origin. There is no epoch-driven compensating dolly; the remnant grows around the observer and finishes at the exact source geometry.
- A brighter white core, blue glare and faint diffraction rays share the scenario epoch. Selection chrome remains outside the saturated core and retains its renderer-time pulse.
- A non-stellar local-structure host provides L3 vicinity and L2 interior without inventing a Solar System. Fly, Orbit and Replay from L11bonus restore the scientific scene and preserve the requested target.
- Gas follows the documented nonlinear reconstruction calibrated to the modern optical mean `v/(r/t)=1.06`. The year 1100 introduces no special braking. Extending that present-day calibration backward is an approximation, not a recovered hydrodynamic history; see [the source contract](../project/CRAB_NEBULA.md).

## Verification evidence

- The full unit/integration run covered 1,156 tests in 217 files: 1,155 passed and one partial FlightLab fixture lacked the new host-chain state. The fixture was completed in `dde0cdc`; all seven directly affected tests then passed. Other production modules were unchanged by that correction.
- Full ESLint, TypeScript and production build passed for the interior feature. After the final selection-chrome adjustment, TypeScript, changed-file ESLint, 16 gas/flash/precision tests and four selection-cursor tests passed. Existing build warnings concern chunk size and mixed static/dynamic imports.
- The initial five Crab Chromium flows passed (2.7 minutes): complete automatic replay to the 2016 reference and L2, Fly and Replay from the cats, common-clock seek/share/paused restore, and approach/orbit in both display modes. Three directly affected flows were repeated successfully after the host-state cleanup. Common-clock seeking and paused-link restoration also passed after the chrome adjustment (38 seconds).
- The broader affected browser run passed 42 of 45 cases. Navigator-after-Home and Voyager default-renderer flights passed unchanged in focused rechecks. Alpha Centauri's old exact distance/L3 assumptions were updated to the current full-system hierarchy and physical L2 host; the full Alpha Centauri-to-Sun flow passed in 18.6 seconds.
- With the user's explicit approval for live API calls, one fresh three-flow live OpenAI browser run passed: planetary dialogue/clarification, black-hole queries/follow-up, and ATNF/pulsar Worker/evidence/Fly/history. Planner prompt 6 and the AI datasets were not changed by the Crab work. Historical live clarification failures remain recorded in [the earlier report](./pulsar-release-candidate-2026-11-27.md); these passes do not establish deterministic model adherence.

## Open release gate

Later full automatic Replay runs did **not** pass. One trace showed a Vite connection loss followed by a page reload and scenario reset. A fresh isolated server without the shared environment-file link avoided that reset, but its full Replay checks still exceeded the 150-second test limit; the last observed dates were 1944 and 1528 rather than the required 2016. The runner reported 20.1/19.1-minute test durations, and a neighboring run also timed out during scene initialization. A separate Alpha Centauri check then completed normally. The cause of these severe timing stalls is not established; they must not be dismissed as a confirmed environmental issue or treated as evidence for physical deceleration.

No timeouts were increased and no failed checks were replaced with weaker completion assertions. The earlier successful full replay is retained as evidence, but the latest completion gate remains red. Under repository policy this candidate stays untagged. The completed source changes are integrated locally; completing the release requires resolving and passing the automatic completion gate.
