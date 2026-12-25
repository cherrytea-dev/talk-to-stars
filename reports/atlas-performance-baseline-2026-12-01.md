# Atlas performance baseline, 2026-12-01

Chromium 156.0.8078.4, macOS arm64, headless WebGL, 1440 × 900 viewport, Visual mode. The test visits five viewpoints through the local Vite server on port 4173. Each viewpoint uses a fresh browser context. L1 opens the standard Earth–Moon view. L2–L5 use fixed camera poses directed toward the Sun and a paused simulation date of 2026-03-01. The server stays running across the run.

Measure time to the Atlas `READY` state, wait 2.5 seconds, then sample 120 animation-frame intervals and renderer draw counts. Transfer size sums navigation and resource timing entries in the main document and can omit requests made inside workers. It includes development modules and assets. Renderer memory uses the renderer's resource accounting, and heap size uses Chromium's approximate JS heap counter.

| Level | READY (s) | Frame p50 / p95 (ms) | Draws p50 / peak | Transfer (MiB) | JS heap (MiB) | Renderer resources (MiB) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| L1 | 4.41 | 16.7 / 50.0 | 1,896 / 1,896 | 144.5 | 512.8 | 284.5 |
| L2 | 3.74 | 16.7 / 16.7 | 311 / 311 | 144.5 | 484.5 | 384.1 |
| L3 | 3.26 | 16.7 / 16.7 | 163 / 163 | 144.5 | 457.5 | 58.6 |
| L4 | 3.19 | 16.7 / 33.4 | 741 / 747 | 156.3 | 913.5 | 518.0 |
| L5 | 3.97 | 16.7 / 16.8 | 47 / 47 | 147.4 | 497.7 | 132.1 |

| Level | Visible catalogue records | Aggregate layers | Model samples | Resident Gaia records |
| --- | ---: | ---: | ---: | ---: |
| L1 | 700 | 0 | 8,300 | 10,000 |
| L2 | 721 | 0 | 12,900 | 10,000 |
| L3 | 4,188 | 1 | 9,400 | 21,376 |
| L4 | 64 | 0 | 9,400 | 10,000 |
| L5 | 102 | 0 | 74,936 | 10,000 |

L1 had the highest frame-time tail and draw count in this run. L4 used the most renderer resources and JS heap. Compare future changes against the same local setup and viewpoints. Production and WebGPU budgets need runs on their respective builds and devices.

```sh
ATLAS_PERF_BASELINE=1 pnpm exec playwright test tests/e2e/atlas-performance-baseline.spec.ts --project=chromium
```

The test prints measurements and attaches the browser version and all raw counters as JSON. [Benchmark scenario](../tests/e2e/atlas-performance-baseline.spec.ts)
