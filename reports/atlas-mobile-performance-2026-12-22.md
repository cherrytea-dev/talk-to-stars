# Atlas mobile performance investigation, 2026-12-22

The largest measured cost in the Earth–Moon view was the James Webb Space Telescope model. Its 1,657 meshes accounted for 88% of draw calls. Both Gaia layers were hidden. Prioritize spacecraft detail by projected size and cache satellite orbit scales before tuning the star budget.

## Public site

Two fresh headless Chromium 156.0.8078.4 sessions opened [Atlas](https://stars.cherrytea.dev/lab/solar) at the default date and pose. The entry script was `index-DOSrnxxo.js`. Playwright used a 390 × 844 CSS pixel mobile viewport with touch and device scale factor 3. The WebGPU canvas measured 682 × 612 backing pixels. In the second session the browser blocked only `/assets/spacecraft/jwst.glb`, activating the existing marker fallback. No server changes were made.

After READY plus three seconds, allow 15 warmup frames per condition. Measure 65 animation intervals at normal speed and 75 at 4× CPU slowdown using Chromium's `Emulation.setCPUThrottlingRate`. FPS is 1,000 divided by mean frame interval in milliseconds. Count WebGPU draw and drawIndexed calls per frame.

| Default view    | Draw calls | FPS at normal speed | FPS at 4× slowdown | Frame p50 / p95 at 4× (ms) |
| --------------- | ---------: | ------------------: | -----------------: | -------------------------: |
| Full Webb model |      1,885 |                  60 |               13.5 |                66.7 / 83.4 |
| Webb marker     |        229 |                  60 |               25.4 |                33.4 / 50.1 |

These are short desktop measurements under CPU throttling. Real phone GPU, thermal and memory limits remain untested. The warmup excluded startup. Main-document resource timing reported 29.06 MiB transferred in the full run, including 2.47 MiB for Webb. READY took 4.59 s and 10.04 s respectively, so this comparison establishes no startup speedup.

## Local isolation tests

The existing Vite checkout on port 4173 was based on `f17fa38` with unrelated pending edits. Browser-only overrides instrumented [FlightLab](../src/engine/rendering/FlightLab.ts) and its renderer. Use the viewport above and the paused March 1 poses from the [baseline scenario](../tests/e2e/atlas-performance-baseline.spec.ts) with WebGPU enabled. Compare results within each experiment. Development timings include instrumentation and differ from the deployed build.

- **L1, Earth–Moon.** The estimated Webb diameter from radius, camera distance, vertical field of view and CSS canvas height was 0.67 CSS pixels. Switching the loaded model to its marker changed 1,885 draws to 229. Decreasing the pixel ratio from 1.75 to 1 alone retained all 1,885 draws and gave no clear improvement in this CPU test.
- **L1, marker only, 4× slowdown.** [Satellite scaling](../src/features/solar/solarScale.ts) repeatedly filters the solar catalogue and reduces the same set of moons. Alternate uncached and cached runs twice, memoizing `getVisualSatelliteOrbitScale` by object ID in the test tab. Mean synchronous animation callback time fell from 37.5 and 37.3 ms to 25.5 and 27.6 ms. The label update alone fell from 7.1–7.3 ms to 0.75–0.78 ms. These are elapsed callback times, excluding asynchronous GPU completion. Each cached run used 56 entries.
- **L3, stellar, 4× slowdown.** The [shared limit](../src/features/stellar/stellarPointBudget.ts) reserves 5,871 slots in this scene. The remaining 4,129 Gaia instances cost one draw. Applying a 5,000 total cap left zero Gaia instances and changed 170 draws to 169. Alternating full and reduced caps yielded 26.9, 28.3, 22.0 and 20.7 FPS in order. There was no consistent gain. This test did not halve Gaia independently.

## Recommended sequence

1. Extend [spacecraft LOD](../src/engine/rendering/spacecraftModelLod.ts) with projected diameter. Start by testing prefetch above 8 CSS pixels, full detail above 16 and return to the marker below 10. Prioritize selected craft and mission approaches. Preserve hit targets and close views. Test cold entry, approach and retreat, including the absence of a Webb request at the initial pose.
2. Precompute the shared Visual orbit scale per parent for the immutable catalogue. Preserve the Pluto system rule and verify identical positions, guides and trails. Check the [solar scale tests](../src/features/solar/solarScale.test.ts).
3. Measure rolling frame intervals during navigation. As initial tuning values, lower one quality step after two seconds above 35 ms median and recover after eight seconds below 24 ms. Exclude loading and hidden tabs. Test render resolution when GPU work dominates and cache unchanged layout when CPU work dominates. Keep selection, simulation and scientific data independent of display quality.
4. For progressive stars, vary only the remaining Gaia allowance. Use the [spatial photometric ranking](../src/features/stellar/gaiaTileCatalog.ts) for stable subsets across both layers. Their output arrays follow input order, so truncating those buffers directly would lose ranking. Keep picking and unresolved flux consistent. Verify dense views and transitions on physical phones before choosing defaults.
