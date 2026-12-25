# Exoplanet host crossmatch

Generated: 2026-11-11T12:32:53.862Z

## Result

All **4,857** hosts in the current NASA PSCompPars table now have a stable record and a position on the sky. This identity layer lets a system appear in the catalogue even when its host star is absent from the local Gaia LOD pack.

```text
All hosts: 4,857
├── Exact Gaia DR3 source: 4,541
│   ├── Directly from NASA PSCompPars: 4,487
│   ├── NASA System Aliases: 2
│   ├── CNS5: 7
│   ├── SIMBAD alias: 34
│   ├── Gaia external best-neighbour: 7
│   └── Position and parallax/proper motion: 4
└── Without an exact Gaia DR3 source: 316
    ├── Exact object of another type or in another catalogue: 297
    │   ├── microlensing lens: 281
    │   ├── pulsar system: 5
    │   ├── Optically faint host: 5
    │   └── External object without a Gaia DR3 source: 6
    ├── System component or barycentre: 16
    └── Unresolved after all checks: 3
```

| Metric                                              | Count |
| --------------------------------------------------- | ----: |
| Hosts                                               | 4,857 |
| Planets                                             | 6,464 |
| Direct Gaia DR3 ID                                  | 4,487 |
| Gaia DR3 ID after all enrichment steps              | 4,541 |
| Exact external object without Gaia DR3              |   297 |
| Component or barycentre without a unique Gaia ID    |    16 |
| Unresolved cases                                    |     3 |
| Present in the local Gaia pack                      | 2,687 |
| Has a Gaia DR3 ID but is absent from the local pack | 1,854 |
| Full 3D position                                    | 4,838 |
| Sky position only                                   |    19 |

## What a host match establishes

Each system has a canonical NASA host ID, a list of planets, coordinates, known Gaia/HIP/HD/TIC/SIMBAD/CNS5 identifiers, host classification and a separate status for presence in the local Gaia pack. Rendering and assumptions about orbits are handled elsewhere.

## Components and barycentres

| Host                      | Classification                   | Gaia candidates | Basis                               |
| ------------------------- | -------------------------------- | --------------: | ----------------------------------- |
| 2MASS J01033563-5515561 A | multiple-positional-counterparts |               2 | Imaging                             |
| Kepler-1031               | multiple-gaia-counterparts       |               2 | Transit                             |
| Kepler-1063               | multiple-gaia-counterparts       |               2 | Transit                             |
| Kepler-108                | multiple-gaia-counterparts       |               2 | Transit                             |
| Kepler-14                 | multiple-gaia-counterparts       |               2 | Transit                             |
| Kepler-1433               | multiple-gaia-counterparts       |               2 | Transit                             |
| Kepler-1493               | multiple-gaia-counterparts       |               2 | Transit                             |
| Kepler-1653               | multiple-gaia-counterparts       |               2 | Transit                             |
| Kepler-1964               | multiple-gaia-counterparts       |               2 | Transit                             |
| Kepler-383                | multiple-gaia-counterparts       |               2 | Transit                             |
| Kepler-397                | multiple-gaia-counterparts       |               2 | Transit                             |
| Kepler-477                | multiple-gaia-counterparts       |               2 | Transit                             |
| Kepler-515                | multiple-gaia-counterparts       |               2 | Transit                             |
| Kepler-565                | multiple-gaia-counterparts       |               2 | Transit                             |
| Kepler-636                | multiple-gaia-counterparts       |               2 | Transit                             |
| KOI-984                   | multiple-gaia-counterparts       |               2 | Transit · Transit Timing Variations |

## Unresolved cases

| Host         | Classification | Gaia candidates | Basis                     |
| ------------ | -------------- | --------------: | ------------------------- |
| MXB 1658-298 | crowded-field  |               6 | Eclipse Timing Variations |
| SWEEPS-11    | crowded-field  |               8 | Transit                   |
| SWEEPS-4     | crowded-field  |              11 | Transit                   |

## Nearest hosts without Gaia DR3

| Host                        | Identity basis |  Distance | External IDs                                     |
| --------------------------- | -------------- | --------: | ------------------------------------------------ |
| alf Ari                     | cns5           | 20.210 pc | HIP 9884 · HD 12929 · TIC 306349516 · CNS5 534   |
| alf Tau                     | cns5           | 20.433 pc | HIP 21421 · HD 29139 · TIC 245873777 · CNS5 1142 |
| CFBDSIR J145829+101343      | simbad         | 23.100 pc | CFBDS J145829+101343                             |
| CWISEP J193518.59-154620.3  | cns5           | 14.430 pc | CWISE J193518.61-154620.7 · CNS5 4856            |
| HD 62509                    | cns5           | 10.340 pc | HIP 37826 · HD 62509 · TIC 423088367 · CNS5 1912 |
| WISE J033605.05-014350.4    | cns5           | 10.020 pc | WISE J033605.05-014350.4 · CNS5 920              |
| WISEP J121756.91+162640.2 A | cns5           | 10.100 pc | CNS5 3020                                        |

## Hosts with no known distance

| Host                    | Identity basis  | Distance | External IDs                            |
| ----------------------- | --------------- | -------: | --------------------------------------- |
| 2MASS J11011926-7732383 | gaia-dr3        |     — pc | TIC 454227159 · 2MASS J11011926-7732383 |
| CFHTWIR-Oph 98 A        | nasa-catalog-id |     — pc | TIC 175744063                           |
| Kepler-1676             | simbad          |     — pc | TIC 158422963 · Kepler-1676             |
| Kepler-1737             | simbad          |     — pc | TIC 272842268 · Kepler-1737             |
| Kepler-1813             | simbad          |     — pc | TIC 424864367 · Kepler-1813             |
| Kepler-1855             | gaia-dr3        |     — pc | TIC 237189544 · Kepler-1855             |
| Kepler-1910             | gaia-dr3        |     — pc | TIC 360023069 · Kepler-1910             |
| Kepler-1945             | simbad          |     — pc | TIC 123408849 · Kepler-1945             |
| Kepler-1964             | simbad          |     — pc | TIC 27991150 · Kepler-1964              |
| Kepler-1984             | gaia-dr3        |     — pc | TIC 137089954 · Kepler-1984             |
| Kepler-1985             | simbad          |     — pc | TIC 270609465 · Kepler-1985             |
| Luhman 16 A             | gaia-dr3        |     — pc | TIC 119862115                           |
| M62H                    | nasa-position   |     — pc |                                         |
| mu2 Sco                 | gaia-dr3        |     — pc | HD 151985 · TIC 338105219               |
| MXB 1658-298            | simbad          |     — pc | MXB 1658-298                            |
| OGLE-2016-BLG-1227L     | nasa-position   |     — pc |                                         |
| OGLE-2017-BLG-1140L     | nasa-position   |     — pc |                                         |
| PSR B1620-26            | simbad          |     — pc | PSR B1620-26                            |
| V2376 Ori               | gaia-dr3        |     — pc | TIC 427394299                           |

## Sources

- NASA Exoplanet Archive PSCompPars: 2026-11-11, SHA-256 `069d3f5132c1d755b2f1d63de869896d5367f5211c2337dcc15691b1c18aec9a`.
- SIMBAD TAP (2026-11-11T09:07:52.200Z) checked 384 hosts without a Gaia DR3 ID.
- NASA System Aliases (2026-11-11T12:14:55.753Z) checked 370 hosts initially missing a Gaia DR3 match.
- Gaia external best-neighbour tables (2026-11-11T12:23:45.249Z) supplied 147 crossmatch records.
- Gaia position search (2026-11-11T12:26:06.731Z) checked 19 hosts within 5″ of the original and propagated positions.
- CNS5 supplied 5,909 records, SHA-256 `20ab6c6bf19365428648a3e4bae5218f1539ea42c0f52a59c86f2c24f220dff1`.
