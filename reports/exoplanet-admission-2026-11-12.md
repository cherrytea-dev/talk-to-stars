# Exoplanet import dry run

Generated: 2026-11-27T17:07:35.366Z

Source: NASA Exoplanet Archive PSCompPars, 2026-11-12, `sha256:562cce7f00a3b19c8b4556017e61ffe14a4153d95ab6cbb25be7a8f39a727b4e`.

## Summary

```text
Current source: 6,470 planets
├── Pinned host cohort: 6,464
│   ├── Eligible for automatic addition: 6,119
│   │   ├── real: 4,675
│   │   ├── modelled: 499
│   │   └── illustrative: 945
│   └── Need review or already present: 345
└── New since the host snapshot and deferred: 6
```

The dry run leaves rendering and topology unchanged. Previously materialized pilot and legacy planets count as `already-present`. Additions are the remaining eligible objects. The dry run uses the normalizer and admission policy intended for the next refresh.

## Rejection reasons

| Reason                          | Records |
| ------------------------------- | ------: |
| `host-not-admission-eligible`   |     333 |
| `orbit-centre-not-visualizable` |      12 |
| `already-present`               |      12 |

A record can have several rejection reasons, so their counts can sum to more than the number of rejected planets.

## Overall visualization basis

| Basis        | Planets |
| ------------ | ------: |
| illustrative |     945 |
| modelled     |     499 |
| real         |   4,675 |

`real` means the centre and required size and orbital parameters come from the catalogue. `modelled` uses derived geometry, for example Kepler’s law. `illustrative` includes at least one artistic assumption about size or orbit, including the Jupiter fallback. Instantaneous phase is separately classified as illustrative for every imported planet and does not lower the overall geometry classification.

## New records outside the pinned cohort

- HIP 105707 b — HIP 105707
- KMT-2026-BLG-0083L b — KMT-2026-BLG-0083L
- KMT-2026-BLG-0083L c — KMT-2026-BLG-0083L
- TIC 220432308 b — TIC 220432308
- TOI-4596 b — TOI-4596
- TYC 4998-437-1 b — TYC 4998-437-1
