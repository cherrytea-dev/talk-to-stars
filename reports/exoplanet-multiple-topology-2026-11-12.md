# Topology of multiple exoplanet hosts

This snapshot, built on 12 November 2026, covers a pinned catalogue of 4 857 hosts from the NASA
Exoplanet Archive. Its purpose is to identify the multiple system that contains each host
and the specific node that each planet orbits.

## Summary

```text
All NASA hosts: 4 857
├── Single according to NASA: 4 423
└── Multiple according to NASA: 434
    ├── Accepted topology found: 273
    │   ├── Multiple Star Catalog: 69
    │   └── Washington Double Star Catalog + Gaia DR3: 204
    ├── No eligible catalogue topology found yet: 160
    └── Ambiguous catalogue match: 1
        └── Kepler-1027: WDS 19102+4248 AB or 19103+4249 AC
```

All 434 multiple hosts have a classification. A missing match is recorded explicitly,
so it never produces a fictitious binary. Of 51 hosts reported to have three or more
stars, 49 have a topology. `BD-14 3065 A` and `TOI-2152` remain unresolved.

## Centre of the planetary orbit

```text
Hosts with a matched topology: 273
├── Orbit centre resolved: 259
│   ├── Individual star: 250
│   ├── Inner subsystem barycentre: 6
│   └── Whole-system barycentre: 3
└── Orbit centre still unknown: 14
```

The distinction matters in hierarchical systems:

- `KELT-4 b` orbits component `KELT-4 A` rather than the barycentre of the entire triple system.
- `PH1 b` orbits the barycentre of the inner pair `Aa–Ab` in a four-star
  system.
- Hosts in the same confirmed WDS hierarchy share one `systemId`
  and are counted as one system.

## Topology sources

The import uses two independent sources:

1. [Multiple Star Catalog](https://www.ctio.noirlab.edu/~atokovin/stars/index.php) describes
   the recursive hierarchy of systems with 3–7 components, including the parent subsystem, components,
   orbital parameters and masses. Admission requires a physical hierarchy with sufficient
   reliability and a complete path to the root.
2. [Washington Double Star Catalog](https://www.astro.gsu.edu/wds/) supplies additional binary
   systems. Its Gaia DR3 cross-reference links the WDS component to an identified
   host. The summary record supplies the pair, projected separation and position angle.

The snapshot records source dates and the SHA-256 digests of the input files so the matches can be reproduced.
Identification uses Gaia DR3, HIP, HD and other identifiers first, then a positional
crossmatch within 5 arcseconds. Ambiguous matches require
review.

## Changes to the planet import

Previously, any multiple host without a manually described system had a flat
placeholder and an unknown centre. The normalizer now receives a resolved topology node,
and the admission layer checks that it belongs to the same system. As a result, 334 planets
moved from `illustrative` to `modelled`. Projected and inferred geometry retain
their evidence labels:

```text
New planets eligible for automatic admission: 6 119
├── real: 4 675
├── modelled: 497
└── illustrative: 947
```

## Using the catalogue in the interface

Navigator's global search loads the large catalogue snapshot on demand.
The renderer materializes only the selected system, including its stellar components,
hierarchical barycentres, orbits and admitted planets. Individual multiple systems
use the same catalogue path.

The `KELT-4` verification example uses the same mechanism as the other records:

```text
Navigator L3 search: KELT-4
└── on-demand system: KELT-4
    ├── KELT-4 A
    │   └── KELT-4 A b
    └── KELT-4 B barycentre
        ├── KELT-4 Ba
        └── KELT-4 Bb
```

After `Fly to`, the system becomes the current L2 host. Its components and planet appear in
the local Navigator tree. The same path handles planets orbiting an individual star,
an inner barycentre or the barycentre of the entire system. Thousands of unselected systems
stay out of memory and the scene.

The next stage is controlled snapshot updating. It includes a preview of the differences,
review of disputed changes, and separate confirmation before
applying new records.

Reproduce the snapshot:

```bash
node scripts/build-exoplanet-multiple-topologies.mjs \
  --msc-dir <extracted-MSC> \
  --msc-archive <MSC-archive> \
  --wds <wdsweb_summ.txt> \
  --wds-gaia <wds_comp_dr3.txt>
```
