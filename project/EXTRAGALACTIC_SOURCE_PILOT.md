# EXG-001: pilot sources for the extragalactic catalogue

> **Status:** source selection completed on 2026-11-10. The normalized McConnachie pack and first identity crosswalk were completed on 2026-11-11. Runtime integration was pending at that point.

## Decision

`EXG-001` uses several sources because their strengths differ across identity, Local Group membership, independent distances, grouping, morphology and coverage of the wider population.

| Role                          | Source                       | Use                                                                                                                     |
| ----------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Broad galaxy census           | NED Local Volume Sample      | Candidate upstream source out to 1000 Mpc. Import an immutable local snapshot so the render loop can run independently. |
| Local Group authority         | McConnachie `J/AJ/144/4`     | Membership, morphology, heliocentric distance, asymmetric uncertainty and structural fields.                            |
| Distance and group enrichment | Cosmicflows-4 `J/ApJ/944/94` | PGC identity, group principal, CMB velocity, method-specific distance moduli and uncertainties.                         |
| Verification and provenance   | New NED API                  | Preferred name, position, physical type, redshift flag and number of published measurements.                            |

Names serve as aliases. Automated matching requires a stable catalogue ID and a sky-position check. Ambiguous matches based only on names require manual resolution.

## Pilot coverage

The fixture includes:

- All 102 rows from the published McConnachie table.
- Six objects shared by McConnachie, Cosmicflows-4 and NED: M31, M33, LMC, SMC, IC 1613 and NGC 6822.
- Three larger structures from NED: Virgo cluster, Fornax cluster and M81 group.
- Metadata for the current NED-LVS release, obtained without downloading the approximately 1 GB FITS file.

Coverage of key McConnachie fields:

| Field                            | Populated |
| -------------------------------- | --------: |
| Name, morphology, ICRS position  | 102 / 102 |
| Heliocentric distance            | 101 / 102 |
| Upper/lower distance uncertainty |  99 / 102 |
| Heliocentric radial velocity     |  86 / 102 |
| Angular half-light radius        |  93 / 102 |
| Position angle                   |  88 / 102 |
| Ellipticity                      |  91 / 102 |
| SIMBAD-resolvable identity       | 101 / 102 |

Cosmicflows-4 matched all six sample PGC records. All have a combined distance modulus and uncertainty. Method-specific values in this sample come from Cepheids, TRGB and/or surface brightness fluctuations. All six have a `1PGC` value, while `T17` is empty throughout this local sample. Group membership therefore cannot depend on a single group-ID column.

NED resolved all nine targets. Virgo and Fornax returned `GClstr`, and the M81 Group returned `GGroup`. The API is useful for checking type and provenance. Its preferred value remains one source among several.

## Discrepancies

- Independent distance estimates differ by approximately `0.09%` to `5.26%` across the common sample. The runtime must retain the adopted method, uncertainty and source alongside the value.
- The centres of M31, M33, LMC and IC 1613 agree to approximately one arcsecond or better.
- For NGC 6822 the McConnachie and NED centres differ by about `53"`. For the SMC, the Cosmicflows-4 and NED centres differ by about `107"`. Extended and irregular galaxies can have different centre definitions across catalogues.
- Peculiar velocities make the redshifts of nearby galaxies unreliable as precise radial distances. Adopt a redshift-independent distance when available. Otherwise retain the redshift, frame and method, with its limits on 3D placement explicit.

## Reproducibility

Refresh the sources with:

```bash
pnpm run catalog:pilot:extragalactic -- --refresh
```

Check the stored fixture offline with:

```bash
pnpm run catalog:pilot:extragalactic
```

Raw responses are downloaded to the Git-ignored directory `.data-cache/extragalactic-source-pilot/raw/`. The committed `manifest.json` records URLs, query scope, file sizes and SHA-256 hashes. Raw downloads are excluded. The small normalized fixture, field coverage, comparison and decision are recorded in `audit.json`. Running without `--refresh` checks the committed `audit.json` and `manifest.json` for consistency offline.

After inspecting the local raw cache, rebuild the report offline with `pnpm run catalog:pilot:extragalactic -- --rebuild`.

Rebuild the production snapshot of all 102 McConnachie records from the verified raw cache and check it with:

```bash
pnpm run catalog:build:local-group -- --rebuild
pnpm run catalog:build:local-group
```

The snapshot stores direction and radial coordinate separately and preserves asymmetric distance uncertainties, structural/H I fields and reference codes. McConnachie's Milky Way entry has no published heliocentric distance. Its radial coordinate remains empty for the runtime host to resolve independently.

Build the reviewed identity crosswalk for the six reference galaxies separately:

```bash
pnpm run catalog:build:local-group-crosswalk -- --rebuild
pnpm run catalog:build:local-group-crosswalk
```

It links the Atlas ID with the McConnachie record, PGC, NED preferred name and SIMBAD name. Names alone cannot establish a join. The reviewed matches for the SMC and NGC 6822 retain the large angular offsets between published centres without hiding or averaging them.

VizieR responses include the catalogue DOI and terms for scientific use. NED-LVS requires citation of Cook et al. and DOI `10.26132/NED8`. Review the precise redistribution and attribution requirements before distributing a derived runtime pack. Completing this pilot does not establish permission to publish the complete NED-LVS snapshot.

## Next steps for `EXG-001`

1. [x] Define the normalized galaxy schema using the verified source fields.
2. [x] Import the McConnachie fixture while preserving asymmetric uncertainties, membership flags and source references.
3. [x] Introduce the explicit crosswalk `atlas ID ↔ PGC ↔ NED preferred name ↔ SIMBAD name`.
4. [x] Store the measured direction, adopted centre definition and radial-coordinate method separately.
5. [ ] After the schema and data tests, add dwarf galaxies to Navigator, search, the object card and the L5 renderer.
