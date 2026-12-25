# Virgo and Fornax individual distances

The L7 VCC/FCC membership census stays at 86 bright galaxies. Runtime centres now use individual, redshift-independent SBF distance estimates where an accepted measurement is available. RA/Dec, IDs, membership labels and the raw membership snapshot are retained. Visual now renders each member with the common 3D galaxy generator; its size and orientation remain illustrative where this snapshot has no measurements. See [UNIVERSAL_GALAXY_MODEL.md](UNIVERSAL_GALAXY_MODEL.md).

| Existing sample |       Individual distance | Mean-distance fallback |
| --------------- | ------------------------: | ---------------------: |
| Virgo           | 55 / 70 (25 ACS, 30 NGVS) |                     15 |
| Fornax          |              8 / 16 (ACS) |                      8 |

`clusterDistances.snapshot.json` retains all 412 source measurements, including galaxies outside the current bright membership selection. It does not create extra Navigator objects. Cross-matching uses exact VCC/FCC identifiers; tests independently check the available NGVS directions against the existing centres. Membership remains the original catalogue assertion, not a new conclusion inferred from distance.

## Sources and selection

- [Cantiello et al. 2024, NGVS SBF distances](https://arxiv.org/abs/2403.16235), [VizieR J/ApJ/966/145](https://cdsarc.cds.unistra.fr/viz-bin/cat/J/ApJ/966/145): 278 galaxies. Use the authors' preferred `dRef` and `e_dRef`, not the alternate mean over colour calibrations. Quality flags q1/q2/q3 and the distance moduli/errors are retained.
- [Blakeslee et al. 2009, ACS Virgo/Fornax](https://arxiv.org/html/0901.1138v1): all 134 measurements in Tables 1 and 2, with individual distance/error pairs and blue-calibration caveats. The paper corrects transcription errors in the older Virgo tables; the recalibrated 2009 values are used.

Prefer ACS where available because of the tighter space-based SBF errors. Otherwise use NGVS q1/q2. Three Virgo members have only NGVS q3 estimates: these observations remain available in the snapshot but are not used as placement coordinates. Objects with no accepted estimate retain the cluster reference distance, with unknown individual uncertainty rather than zero error. This import covers SBF; Cepheid, TRGB and other distance catalogues can extend the remaining coverage later.

The sources retain their published native calibrations. NGVS uses a revised LMC zero point (including the paper's −0.023 mag adjustment to ACS comparisons); the original ACS table is not silently shifted onto that scale. Estimates are not averaged, because their calibrations are correlated. Quoted individual random errors are separate from calibration systematics: 0.09 mag for NGVS and approximately 0.15 mag for ACS. These are distance estimates with uncertainty, not exact galaxy depths or coordinates of individual stars.

Both Visual and Scientific use the same selected galaxy centre. The object card shows the distance, method and quoted random uncertainty; Data explains the selected source, calibration systematic, selection rule and retained alternatives. Aggregate cluster centres remain navigation references at 16.5/20 Mpc. Projected catalogue coverage is used for navigation framing only; no cluster-area sprite or physical boundary is drawn.

## Reproduction

```sh
node scripts/import-cluster-distances.mjs --fetch --rebuild
node scripts/import-cluster-distances.mjs
node --test scripts/import-cluster-distances.test.mjs
```

Fetching is explicit. Raw responses are cached under `.data-cache/cluster-distances/`; rebuilds from that cache are deterministic. The committed snapshot records source URLs, publication references, retrieval dates and SHA-256 hashes of both raw responses. Normal verification and runtime need no network access.
