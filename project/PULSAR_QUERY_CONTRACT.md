# Pulsar and ATNF query contract

The `pulsars` and `atnf` projections are named views in the existing query registry, not separate execution pipelines. The compiler always enforces the broad population for `pulsars`; `atnf` exposes every source class. This default is idempotent and cannot be bypassed by omitting a model predicate or placing it in an OR. Both views share one pinned source pack. It uses the fixed `atlas-atnf-objects` dataset and supports validated scalar/null/boolean predicates, strict boundaries, sorting, pinned snapshots and pagination through the same Worker as planetary systems and black holes. Complete questions can switch projections; contextual refinements retain the current projection and scientific constraints.

## Source and population

The pack is generated locally from the checked-in ATNF 2.9.0 normalized snapshot, its pinned archive SHA-256 and existing identity crosswalks. It contains all **4,503** records, including **74** without spatial navigation. It does not fetch an API at query time. Source scope: published rotation-powered pulsars and selected coherently pulsed AXP/SGR/XINS; accretion-powered systems are outside this source.

`atnf-pulsar-classes:1` is an explicit application interpretation of ATNF TYPE, not a new claim about radio detection. Square-bracket reference tokens are preserved. A question mark in a TYPE classification makes broad-pulsar membership unknown.

| TYPE evidence                             | Query class      | Broad `is_pulsar` |
| ----------------------------------------- | ---------------- | ----------------- |
| No special TYPE, HE and/or NRAD           | rotation-powered | true              |
| RRAT, with no uncertain/special exclusion | rrat             | true              |
| AXP, including AXP with NRAD              | magnetar         | false             |
| XINS, including XINS with NRAD            | thermal-isolated | false             |
| Any `?` qualifier                         | uncertain        | null              |
| Unrecognized TYPE token                   | unclassified     | null              |

AXP/XINS take precedence over ordinary HE/NRAD/RRAT tokens; uncertainty takes precedence over all classes. Broad “pulsars” includes **4,462** records under this policy, including Geminga and radio-quiet rotation-powered sources. An explicit “all ATNF records” request selects `atnf` and applies no broad-pulsar filter. Counts describe this pinned catalogue, not all objects in the Universe. Source class and raw TYPE remain visible. A radio-only selection is unsupported because membership requires a separate reviewed emission policy.

## Quantities and evidence

| Field             | Unit and policy                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------- |
| spin_period_s     | Positive normalized ATNF P0, otherwise reciprocal F0, in seconds; missing values remain null.           |
| spin_frequency_hz | Derived as 1/P for the selected positive period; not an independent precision estimate.                 |
| distance_pc       | The existing importer's adopted positive heliocentric estimate, in parsecs; missing values remain null. |
| distance_basis    | independent, parallax, association-bounds, dispersion-model-ymw16, unavailable.                         |
| navigable         | Existing spatial navigation capability; independent of catalogue existence or classification.           |

Strict period <10 ms becomes P<0.010 s. Frequency >500 Hz is strict f>500 (equivalently P<0.002 for P>0). Distance <1 kpc becomes d<1000 pc; “at most” uses an inclusive boundary. Nulls are not zero and sort last in either direction. The current source controls give **746** broad pulsars with P<0.010 s and **47** with f>500 Hz; **63** ATNF records have no usable period.

Distance methods remain visible. A dispersion-model distance is not geometric, and an independent adopted estimate is not proof of a geometric measurement. No confidence-interval guarantee follows from the chosen scalar. Raw P0/F0, timing epoch, TYPE, distance/parallax/bounds tokens, qualifiers and reference codes are retained; full citations are stored once in the pack and expanded for returned rows. Definition references: [ATNF catalogue](https://www.atnf.csiro.au/research/pulsar/psrcat/) and [NASA HEASARC parameter documentation](https://heasarc.gsfc.nasa.gov/W3Browse/all/atnfpulsar.html). The mirror supplies parameter definitions; values come from the local pinned 2.9.0 archive.

## Identity, presentation and limits

A scientific row keeps `atnf:<PSRJ>` as its identity. Exact J/B/PSR aliases and reviewed display aliases resolve the same row. A separate navigation ID reuses the existing object/planet-host identity; it is not scientific system membership. The result card displays period in milliseconds with the same Fly control as other domains. All trace and reusable interface copy is English; conversational answers follow the user language. Inspection-only rows remain searchable with disabled Fly and accessible evidence.

The generated compact pack remains below the existing 5 MiB Worker fetch budget. Generate or verify with `node scripts/build-pulsar-query-catalog.mjs [--check]`. Query checksums cover rows, source policy and the shared reference table. Neither renderer period/beam settings nor the representative 12 km radius enters scientific predicates. No star/planet surface policy changes are part of this feature.

Physical system membership, double-pulsar counts, companion kinds, known single/binary status, orbital periods, measured radii/masses and radio-only classifications remain unsupported. A timing model or association cannot establish a companion. Such requests retain their full conditions and receive a limitation; the engine must not execute only their period/distance subset.
