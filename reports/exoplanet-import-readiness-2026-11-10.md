# Exoplanet import readiness audit

Generated: 2026-11-10T22:14:53.232Z

## Status

This report assesses catalogue matches and rendering eligibility. The star, system and planet catalogues are unchanged by the assessment.

NASA Exoplanet Archive TAP returned HTTP 503 during report generation. The analysis uses the [archived NASA PSCompPars export](https://github.com/hannahrvs/Planetary-Composite-Data/blob/main/Planetary%20Data%20Composite%20Data%20-%20PSCompPars_2026.05.30_18.25.02.csv) dated **2026-05-30**, SHA-256 `d7a5234aa0b3552506498113b9424a09f69a4e6861be648ad1b997bfb10d24b1`.

NASA reported **6,464** confirmed planets on 2026-11-05. The fallback snapshot contains **6,291**, leaving at least **173** newer records outside this report.

## Summary

| Metric                                                   |        Result |
| -------------------------------------------------------- | ------------: |
| Planets in the snapshot                                  |         6,291 |
| Distinct host names                                      |         4,709 |
| Known planets already modelled and found in the snapshot |         8 / 8 |
| Hosts matched to curated stars                           |     13 (0.3%) |
| Hosts found by direct Gaia DR3 ID                        |      0 (0.0%) |
| Hosts matched by position across the full Gaia pack      | 2,328 (49.4%) |
| Hosts absent from the current local catalogue            | 2,368 (50.3%) |
| Planets with complete source geometry                    | 5,129 (81.5%) |
| Visualization plans produced                             | 3,092 (49.1%) |

Missing geometry now receives an explicit `modelled` or `illustrative` basis. The main remaining constraint is the presence of the host star in the local Gaia pack.

## Host coverage in the local catalogue

The local comparison includes 29 curated stars and the full active **Gaia DR3 Small via Gaia Sky** pack, containing 8,199,560 sources in 1,245 binary tiles. Of these, 2,377 lie within 5″ of at least one host in the snapshot.

| Match basis                           | Distinct hosts | Planets |
| ------------------------------------- | -------------: | ------: |
| Curated name or alias                 |              5 |      18 |
| Curated star position                 |              8 |      15 |
| Direct `gaia_dr3_id`                  |              0 |       0 |
| Source position in the full Gaia pack |          2,328 |   3,067 |
| Unmatched                             |          2,368 |   3,191 |

Positional matches use a 5-arcsecond limit. Gaia positions are propagated from J2016.0 to J2000 using proper motion. More distant candidates remain unmatched. A direct `gaia_dr3_id` always takes priority.

For 2,336 positional matches the median separation is 0.599″, the 95th percentile is 3.514″ and the maximum is 4.996″. In 50 cases more than one Gaia source lies within the search radius. Confirm these by direct ID before automatic import.

## Geometry coverage

| Source measurement | Records missing a value |
| ------------------ | ----------------------: |
| Radius             |                      50 |
| Semimajor axis     |                     425 |
| Orbital period     |                     340 |
| Eccentricity       |                   1,050 |

These figures describe the completeness of source measurements. Given stellar mass and either semimajor axis or period, Kepler’s third law supplies the missing orbital parameter. Other gaps receive explicitly labelled illustrative geometry.

## Visualization basis

| Overall plan classification | Planets |
| --------------------------- | ------: |
| `real`                      |   2,056 |
| `modelled`                  |      44 |
| `illustrative`              |     992 |

`real` indicates a catalogue value, `modelled` a value derived from other measured parameters, and `illustrative` an explicit display assumption. The orbit centre, radius, semimajor axis, period and eccentricity each retain their own basis.

| Parameter      | `real` | `modelled` | `illustrative` |
| -------------- | -----: | ---------: | -------------: |
| Orbit centre   |  2,683 |          0 |            409 |
| Radius         |  3,062 |          0 |             30 |
| Semimajor axis |  2,754 |        337 |              1 |
| Period         |  3,039 |         53 |              0 |
| Eccentricity   |  2,502 |          0 |            590 |

## System complexity

| Host multiplicity from `sy_snum` | Planets |
| -------------------------------- | ------: |
| Single star                      |   5,726 |
| Binary system                    |     491 |
| Multiple system                  |      74 |
| Unknown                          |       0 |

The fallback export lacks `cb_flag`. For a binary or multiple system with an unknown orbit centre, the temporary model uses the whole-system barycentre with an `illustrative` basis. A component or inner barycentre can replace this assumption once the physical topology is established.

## Admission results

| Result                                   | Planets |
| ---------------------------------------- | ------: |
| Visualization plans                      |   3,092 |
| Already modelled                         |       8 |
| Failed at least one check                |   3,199 |
| Host matched locally but planet rejected |       8 |

Rejection reasons can overlap:

| Reason                    | Count |
| ------------------------- | ----: |
| `missing-host-crossmatch` | 3,191 |
| `already-present`         |     8 |

## Example visualization plans

| Planet                    | Host                             | Orbit                          | Basis        |
| ------------------------- | -------------------------------- | ------------------------------ | ------------ |
| 11 Com b                  | gaia-catalog-3946945413106333696 | 1.178 AU / 323.21 d            | illustrative |
| 11 UMi b                  | gaia-catalog-1696798367260229376 | 1.53 AU / 516.21997 d          | real         |
| 14 And b                  | gaia-catalog-1920113512486282240 | 0.775 AU / 186.76 d            | real         |
| 16 Cyg B b                | gaia-catalog-2135550755683407232 | 1.66 AU / 798.5 d              | illustrative |
| 17 Sco b                  | gaia-catalog-4342464209753404416 | 1.45 AU / 578.38 d             | real         |
| 18 Del b                  | gaia-catalog-1756741374681702784 | 2.476 AU / 982.85 d            | illustrative |
| 1RXS J160929.1-210524 b   | gaia-catalog-6243841249531772800 | 330 AU / 2374979.5464867637 d  | illustrative |
| 24 Boo b                  | gaia-catalog-1603662211901473408 | 0.194 AU / 30.33 d             | real         |
| 24 Sex b                  | gaia-catalog-3830897080395058048 | 1.333 AU / 452.8 d             | real         |
| 24 Sex c                  | gaia-catalog-3830897080395058048 | 2.08 AU / 883 d                | real         |
| 2M0437 b                  | gaia-catalog-151499478104075008  | 118 AU / 1135525.7240278653 d  | illustrative |
| 2MASS J01225093-2439505 b | gaia-catalog-5040416186560252416 | 52 AU / 216557.60843058943 d   | illustrative |
| 2MASS J02192210-3925225 b | gaia-catalog-4963614887043956096 | 156 AU / 2165576.0843058946 d  | illustrative |
| 2MASS J0249-0557 c        | gaia-catalog-5183875103632956032 | 1950 AU / 146646407.43635893 d | illustrative |
| 2MASS J11550485-7919108 b | gaia-catalog-5199985216726016896 | 587 AU / 6771690.57054073 d    | illustrative |
| 2MASS J19383260+4603591 b | gaia-catalog-2080063931448749824 | 0.92 AU / 406 d                | illustrative |
| 2MASS J21252752-8138278 b | gaia-catalog-6348514275456913792 | 7493 AU / 295220728.4097577 d  | illustrative |
| 2MASS J22362452+4751425 b | gaia-catalog-1986772848034988544 | 230 AU / 1644805.5232367374 d  | illustrative |
| 2MASS J22501512+2325342 b | gaia-catalog-2837047214379099904 | 518 AU / 6542780.897178405 d   | illustrative |
| 4 UMa b                   | gaia-catalog-1092230803512999424 | 0.877 AU / 270.27 d            | real         |

## Locally matched records for review

| Planet       | Host            | Reasons         |
| ------------ | --------------- | --------------- |
| Kepler-16 b  | kepler-16-a     | already-present |
| TRAPPIST-1 b | gaia-trappist-1 | already-present |
| TRAPPIST-1 c | gaia-trappist-1 | already-present |
| TRAPPIST-1 d | gaia-trappist-1 | already-present |
| TRAPPIST-1 e | gaia-trappist-1 | already-present |
| TRAPPIST-1 f | gaia-trappist-1 | already-present |
| TRAPPIST-1 g | gaia-trappist-1 | already-present |
| TRAPPIST-1 h | gaia-trappist-1 | already-present |

## Conclusion

The full local Gaia pack covers about half the hosts in the fallback snapshot. A future live report should use `gaia_dr3_id` directly and reserve positional crossmatches for exceptions and ambiguous cases requiring manual review. Hosts missing from the 8.2-million-source sample can be added as a compact layer via Gaia TAP without loading the entire billion-source catalogue.

Automatic deletion is outside the scope of this process. A planet missing from a subsequent snapshot always requires manual review.
