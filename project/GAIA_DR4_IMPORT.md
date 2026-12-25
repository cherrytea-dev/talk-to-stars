# Gaia DR4 local stellar measurements

The local snapshot enriches the existing Atlas stellar identities. Its two
identifiers refer to separate Gaia releases. The first is used by existing
Atlas objects and links. The second identifies the DR4 measurement. It can
differ even for well-known objects such as Barnard's Star.

The snapshot is read from the same origin as Atlas. A star's Data panel shows
the DR4 solution and source at J2017.5. Legacy DR3 numeric lookups can use local
DR4 positions where the positive parallax has signal-to-noise of at least five
and available RUWE is at most 1.4. Existing named objects, system anchors and
the Gaia Sky point cloud continue to use their established geometry. DR4
photometry attached to exoplanet systems is supporting evidence for the
catalogue component. Lookups outside the local snapshot can use the existing
optional DR3 service.

## Hosted DR3 lookup

The browser requests `GET /api/gaia/source/<DR3 source_id>` when the local
snapshot has no qualifying measurement. Firebase Hosting routes this path to
the `gaia-source` HTTP function in `europe-west1`. Vite dev and preview use
the same handler. It queries the public Gaia TAP mirrors and caches up to 256
successful lookups per instance.

Run `pnpm build:gaia-function` before deploying `functions/gaia-source`.
The generation 2 entry point is `gaiaSource` on `nodejs24`. Its runtime
service account is `gaia-source-runtime` in the `talk-to-stars` project.

## Refreshing the Atlas selection

```sh
node scripts/build-gaia-dr4-snapshot.mjs --refresh
```

The selection consists of the tracked bright-star tiles, named and
constellation-figure stars with Gaia IDs, nearby dwarfs, exoplanet host
cross-identifications and multiple-system source identities. The importer
joins `gaiadr4.dr3_neighbourhood` to `gaiadr4.gaia_source` in small TAP
queries. It keeps IDs as decimal strings and admits only one-to-one
matches within the requested set. Candidates that share an identifier go
into the ambiguity count. Candidates without a position in the main
table are counted separately. The sky positions are stored at the DR4
reference epoch. Comparing them with DR3 positions requires propagating
the positions to the same epoch with their proper motions.

Successful responses are cached in `.data-cache/gaia-dr4/`. Run the same
script without flags to rebuild from the complete cache. A failed
download retains the installed snapshot. Check the coverage metadata
and the downstream atlas data checks before publishing a refresh.

## Reproducing the initial nearest-star snapshot

The release-day TAP services failed before returning the requested
cross-identifications. The initial local snapshot instead uses the DR3
cross-identifications and linear solutions published in the DR4
`nearest_stars_dynamics` product. Its provenance points to the exact
Parquet file and checksum. After verifying the file, use DuckDB to
export the required columns into the local data cache.

```sql
COPY (
  SELECT dr3_source_id, source_id, ref_epoch, ra, dec, parallax, parallax_error,
         pmra, pmdec, g_mag, bp_rp
  FROM read_parquet('.data-cache/gaia-dr4/NearestStarsDynamics.parquet')
  WHERE model_type = 'lin' AND source_id IS NOT NULL AND dr3_source_id IS NOT NULL
) TO '.data-cache/gaia-dr4/nearest-linear.csv' (HEADER, FORMAT CSV);
```

```sh
node scripts/build-gaia-dr4-snapshot.mjs --nearest-csv .data-cache/gaia-dr4/nearest-linear.csv
```

See the [asset provenance](../public/catalog/gaia-dr4/PROVENANCE.md) for
licensing and the exact pilot coverage.
