# Exoplanet import readiness audit

Generated: 2026-11-10T21:53:26.609Z

## Status

This conservative readiness assessment leaves the star, system and planet catalogues untouched.

The live NASA Exoplanet Archive TAP service returned a maintenance page during report generation. The analysis uses the [third-party copy of the NASA PSCompPars export](https://github.com/hannahrvs/Planetary-Composite-Data/blob/main/Planetary%20Data%20Composite%20Data%20-%20PSCompPars_2026.05.30_18.25.02.csv) dated **2026-05-30**, SHA-256 `d7a5234aa0b3552506498113b9424a09f69a4e6861be648ad1b997bfb10d24b1`.

NASA reported **6,464** confirmed planets on 2026-11-05. The fallback snapshot contains **6,291**, leaving at least **173** newer records outside this report.

## Summary

| Metric                                                     |        Result |
| ---------------------------------------------------------- | ------------: |
| Planets in the snapshot                                    |         6,291 |
| Distinct host names                                        |         4,709 |
| Known planets already modelled and found in the snapshot   |         8 / 8 |
| Hosts matched to curated stars                             |     13 (0.3%) |
| Hosts found only in local Gaia tiles                       |    117 (2.5%) |
| Hosts absent from the current local catalogue              | 4,579 (97.2%) |
| Planets meeting all strict rendering geometry requirements | 5,129 (81.5%) |
| Currently eligible for automatic addition                  |    127 (2.0%) |

Admission requires both a locally rendered host and a planet with a radius, semimajor axis, period and eccentricity. Satisfying only one set of requirements is insufficient.

## Host coverage in the local catalogue

The local comparison includes 29 curated stars and 8,192 bright Gaia sources in tiles.

| Match basis                          | Distinct hosts | Planets |
| ------------------------------------ | -------------: | ------: |
| Curated name or alias                |              5 |      18 |
| Curated star position                |              8 |      15 |
| Source position in a local Gaia tile |            117 |     147 |
| Unmatched                            |          4,579 |   6,111 |

The positional crossmatch uses a 5-arcsecond limit. Gaia positions are propagated from J2016.0 to J2000 using proper motion. More distant candidates remain unmatched. A direct `gaia_dr3_id` takes priority during live import.

For 125 positional matches the median separation is 1.338″, the 95th percentile is 4.252″ and the maximum is 4.985″.

## Geometry coverage

| Required measurement | Records missing a value |
| -------------------- | ----------------------: |
| Radius               |                      50 |
| Semimajor axis       |                     425 |
| Orbital period       |                     340 |
| Eccentricity         |                   1,050 |

The current rendering admission policy does not require mass. An unknown eccentricity remains unknown.

## System complexity

| Host multiplicity from `sy_snum` | Planets |
| -------------------------------- | ------: |
| Single star                      |   5,726 |
| Binary system                    |     491 |
| Multiple system                  |      74 |
| Unknown                          |       0 |

The fallback export lacks `cb_flag`. Planets in binary and multiple systems remain in the review queue until their host star or barycentre is identified, even when the host is present locally.

## Admission results

| Result                                   | Planets |
| ---------------------------------------- | ------: |
| Automatic additions                      |     127 |
| Already modelled                         |       8 |
| Failed at least one check                |   6,164 |
| Host matched locally but planet rejected |      53 |

Rejection reasons can overlap:

| Reason                    | Count |
| ------------------------- | ----: |
| `missing-host-crossmatch` | 6,111 |
| `missing-eccentricity`    | 1,050 |
| `missing-orbit-centre`    |   565 |
| `missing-semimajor-axis`  |   425 |
| `missing-orbital-period`  |   340 |
| `missing-radius`          |    50 |
| `already-present`         |     8 |

## Examples of automatic additions

| Planet    | Host                             | Orbit                    |
| --------- | -------------------------------- | ------------------------ |
| 11 UMi b  | gaia-catalog-1696798367260229376 | 1.53 AU / 516.21997 d    |
| 14 And b  | gaia-catalog-1920113512486282240 | 0.775 AU / 186.76 d      |
| 17 Sco b  | gaia-catalog-4342464209753404416 | 1.45 AU / 578.38 d       |
| 24 Boo b  | gaia-catalog-1603662211901473408 | 0.194 AU / 30.33 d       |
| 4 UMa b   | gaia-catalog-1092230803512999424 | 0.877 AU / 270.27 d      |
| 47 UMa b  | gaia-catalog-777254360337133312  | 2.1 AU / 1078 d          |
| 47 UMa c  | gaia-catalog-777254360337133312  | 3.6 AU / 2391 d          |
| 47 UMa d  | gaia-catalog-777254360337133312  | 11.6 AU / 14002 d        |
| 51 Peg b  | gaia-catalog-2835207319109249920 | 0.0527 AU / 4.230785 d   |
| 7 CMa b   | gaia-catalog-2939555954755196160 | 1.758 AU / 735.1 d       |
| 7 CMa c   | gaia-catalog-2939555954755196160 | 2.153 AU / 996 d         |
| 81 Cet b  | gaia-catalog-2495420602212048640 | 2.104 AU / 1005.57 d     |
| Barnard b | gaia-barnards-star               | 0.0229 AU / 3.1542 d     |
| Barnard c | gaia-barnards-star               | 0.0274 AU / 4.1244 d     |
| Barnard d | gaia-barnards-star               | 0.0188 AU / 2.3402 d     |
| Barnard e | gaia-barnards-star               | 0.0381 AU / 6.7392 d     |
| bet Pic b | gaia-catalog-4792774797545800832 | 10.018 AU / 8617.50952 d |
| bet Pic c | gaia-catalog-4792774797545800832 | 2.68 AU / 1192.77951 d   |
| DMPP-4 b  | gaia-catalog-2136027771930903808 | 0.04853 AU / 3.4982 d    |
| eps CrB b | gaia-catalog-1220404653534258816 | 1.3 AU / 417.9 d         |

## Locally matched records for review

| Planet      | Host                             | Reasons                              |
| ----------- | -------------------------------- | ------------------------------------ |
| 11 Com b    | gaia-catalog-3946945413106333696 | missing-orbit-centre                 |
| 16 Cyg B b  | gaia-catalog-2135550755683407232 | missing-orbit-centre                 |
| 18 Del b    | gaia-catalog-1756741374681702784 | missing-orbit-centre                 |
| 51 Eri b    | gaia-catalog-3205095125321700480 | missing-orbit-centre, missing-radius |
| 75 Cet b    | gaia-catalog-2500064286492779264 | missing-orbit-centre                 |
| 75 Cet c    | gaia-catalog-2500064286492779264 | missing-orbit-centre                 |
| b Cen AB b  | gaia-catalog-6105713692544123520 | missing-orbit-centre                 |
| bet Cnc b   | gaia-catalog-3098404220680931968 | missing-orbit-centre                 |
| eps Ind A b | gaia-epsilon-indi                | missing-orbit-centre                 |
| gam Cep b   | gaia-catalog-2281778105594488192 | missing-orbit-centre                 |
| GJ 15 A b   | gaia-groombridge-34-a            | missing-orbit-centre                 |
| GJ 15 A c   | gaia-groombridge-34-a            | missing-orbit-centre                 |
| GJ 887 d    | gaia-lacaille-9352               | missing-eccentricity                 |
| GJ 887 e    | gaia-lacaille-9352               | missing-eccentricity                 |
| HD 100655 b | gaia-catalog-3979226627820659072 | missing-orbit-centre                 |
| HD 113337 b | gaia-catalog-1676282377934772608 | missing-orbit-centre                 |
| HD 113337 c | gaia-catalog-1676282377934772608 | missing-orbit-centre                 |
| HD 113996 b | gaia-catalog-1460876573902483328 | missing-orbit-centre                 |
| HD 147513 b | gaia-catalog-6018047019138644480 | missing-orbit-centre                 |
| HD 160691 b | gaia-catalog-5945941905576552064 | missing-radius                       |

## Conclusion

The architecture supports additive updates. The local stellar layer still covers only a fraction of exoplanet hosts. A future live report should use `gaia_dr3_id` directly, reserving positional crossmatches for exceptions. The next step is an official live snapshot and a queue for creating host records with valid Gaia DR3 IDs that are missing locally.

Automatic deletion is outside the scope of this process. A planet missing from a subsequent snapshot always requires manual review.
