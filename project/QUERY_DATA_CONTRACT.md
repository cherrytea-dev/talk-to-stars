# Scientific query contract for the first implementation

The application defaults to `atlas-planetary-systems`, which combines the pinned NASA exoplanet records with eight Solar System planets from the local Atlas catalogue. It contains 4,872 systems and 6,496 planets. Solar System (`sun`) and KOI-351 each have eight planets. The NASA-only scope has 4,871 systems, 6,488 planets and one eight-planet result. Saved queries retain their dataset scope. A changed snapshot hash means a new data revision.

The local adapter selects bodies with `type: planet`, excluding moons and dwarf planets. It preserves canonical IDs and divides `physicalRadiusKm` by 6,371 km, Earth's physical radius in the same catalogue. The calculation is independent of `overviewRadius`, materials and meshes. `sources.localSolar` records its own revision, planetCount, earthRadiusKm and sourceUrl. `pinnedPlanets` still refers exclusively to the NASA population. The immutable ID for the combined dataset accounts for both sources.

> Stage A of [the query plan](../ai/QUERY_AI_PLAN.md). Verified against pinned local snapshots on 2026-12-22, using the refreshed source files. This document defines the terms and reproducible reference audit for the query engine.

## Audit results

The 2026-12-22 NASA snapshot contains 6,488 distinct confirmed planets associated with 4,877 hosts. All rows have unique IDs and host bindings. The crosswalk groups the hosts into 4,871 Atlas systems. No rows were deferred.

Under the conservative policy below, 4,707 groups have established boundaries for catalogue counts and 164 do not. **82 systems have exactly four confirmed planets within this cohort and an established boundary.** One further group with four rows, K2-32, has an unresolved multiple-system hierarchy and therefore does not qualify as an exact Atlas system match. This uncertainty belongs to our crosswalk and leaves the physical nature of K2-32 open.

The [machine-readable report](../reports/query-data-audit.json) and [tabular report](../reports/query-data-audit.md) contain the full list, checksums of the five input files, coverage and breakdowns. Counts apply to the input versions in the report. Undiscovered planets are outside their scope.

## System definition

The Atlas system ID comes from the existing [exoplanetHostCatalog.ts](../src/features/stellar/exoplanetHostCatalog.ts). The ID alone establishes no claim about the physical completeness of the group.

| Basis                 | Rule for the first implementation                                                                                            |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `curated-system`      | Use the existing curated physical system.                                                                                    |
| `catalogue-hierarchy` | The accepted MSC/WDS crosswalk groups hosts into a known hierarchy.                                                          |
| `source-single-host`  | NASA reports one star and the host identity is resolved. Use this local boundary while leaving undiscovered components open. |
| `unresolved-multiple` | The source indicates multiplicity, but group membership is incomplete. Exact count = null.                                   |
| `unresolved-host`     | Host classification unresolved; exact count = null                                                                           |
| `missing-host`        | Keep the planet row in the audit without an assigned system. The current source inputs contain no such rows.                 |

For an Atlas system with several hosts, count distinct planet IDs across the whole group. Components, barycentres and references to nested topologies do not themselves count as planets. One unresolved member makes the exact count unknown for the whole group.

Matching the source `hostname` to a record in the pinned NASA host crosswalk is a source-native join between compatible snapshots. Cross-catalogue identity requires separate evidence beyond name similarity. The audit checks the planet snapshot and host crosswalk versions before counting. The hierarchy source must cover the same host cohort.

## Minimum registry fields

The executable contract in [scientificQueryContract.ts](../src/features/query/scientificQueryContract.ts) covers two fields for this first implementation. A comprehensive physical catalogue remains future work.

| Table / field                               | Type and unit        | Definition                                                                                          | Null behavior and limits                                                                                                                                      |
| ------------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `systems.catalogued_confirmed_planet_count` | integer, count       | Count distinct NASA external planet IDs in the pinned cohort and established Atlas system boundary. | Null for unresolved membership. Counts of loaded meshes, the physical census of all existing planets and `sy_pnum` have different meanings.                   |
| `planets.radius_earth`                      | number, Earth radius | Positive published `pl_rade` estimate before any admission or display fallback.                     | Missing values remain null. Invalid or non-positive values are excluded. Observed/derived status, uncertainty and limit qualifiers are currently unavailable. |

For auditability, the data also expose IDs, source row indices, host bindings, membership basis, listed count and navigation capability. These fields provide lineage and diagnostics. `listedPlanetCount` includes the known rows of an unresolved system even when its exact count remains null.

[The catalogue builder](../scripts/build-query-catalog.mjs) projects each NASA system ID and its nullable confirmed count into [the compact UI index](../src/features/query/confirmedPlanetCounts.json). Run `node scripts/build-query-catalog.mjs --check` to check both packs and the projection. Navigator, Saved and Object use the same count, including for a curated system that initially loads only some planets. A missing row conveys no catalogue coverage. An unresolved row has an unknown count. Model membership is displayed separately and can change as more bodies load.

### Scientific and display values

A planet's radius comes directly from its NASA source row. Admission policy can substitute Jupiter's radius for display, but that fallback never enters query data. As the registry grows, derived or illustrative orbital parameters and Gaia display defaults will require the same distinction.

In the current cohort, 6,438 planets have `pl_rade` and 50 lack it. A finite positive value is labelled `source-published`. NASA composite values may be derived, and the pinned columns omit per-parameter references, uncertainties and limit flags. The strict filter «только непосредственно измеренные радиусы» is currently unsupported. A possible basic Q03 compares published composite estimates and discloses this limitation.

`pl_bmasse` represents the source's best mass estimate. Treating every value as a true mass would require the estimate qualifier, which the current snapshot omits. The minimum registry therefore excludes a mass filter.

### Numbers, nulls and identity

- Count each NASA planet ID once, using the existing normalizer's namespace and normalization rules.
- Merge identical duplicates and retain all source row indices. Conflicting host/system assignments or radius values stop the audit, regardless of row order.
- A zero or negative radius, NaN and infinity are invalid as positive measurements.
- An exact count of `null` differs from zero. In future `WHERE` semantics, an unknown value cannot satisfy a positive condition. NOT and IS NULL must follow the common three-valued logic.
- Scientific rows and counts are independent of navigation and visual admission. The fixture includes a matching table-only system even though all 82 current real matches are navigable.
- This snapshot covers confirmed NASA planets and excludes fictional and procedural objects. The historical NASA-only scope keeps its original coverage when Solar System or other datasets become available.

## Cases, fields and readiness

| Case                                     | Fields and sources                                           | Expected result for the first contract                                                                                 | Next step                                                                                                     |
| ---------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Q01: exactly four planets                | NASA IDs + pinned host crosswalk + accepted topology mapping | Fixture covers multiple, nested, single and table-only systems. Real data yield 82 groups with established boundaries. | QuerySpec, validator and Worker executor                                                                      |
| Q02: at least four                       | Same field with `>=`                                         | Fixture adds the five-planet system and excludes the three-planet and unresolved systems.                              | Shared operator, null and limit semantics                                                                     |
| Q03: radius of 0.8–1.5 Earth radii       | Source `pl_rade`, named planet→system relation               | Single and table-only fixture systems match, including both endpoints. Missing radii remain missing.                   | EXISTS over the relation and disclosure of composite provenance. Observed-only filtering remains unsupported. |
| Q07: 500 times bigger than the Milky Way | Selected quantity, operator and compatible reference value   | The oracle requires clarification of quantity and operator. Mass and size cannot be silently interchanged.             | UI/AI clarification, then source and reference checks                                                         |
| Check the count against NASA             | `sy_pnum`, source-system semantics                           | The pinned snapshot lacks this field.                                                                                  | New source schema/snapshot, field mapping and mismatch report. Live values belong in a new snapshot.          |

The [fixture and expected results](../src/features/query/fixtures/exoplanetQueryFixture.ts) use explicitly synthetic data. The rows do not represent real discoveries. Q07 specifies the expected clarification. Stage A does not implement an NLP or AI parser.

## Galaxy data and coverage gaps

The Local Group snapshot has 102 source rows, including 98 with stellar mass and 93 with half-light radius. The Local Volume snapshot has 561 source rows, including 553 with linear A26 major diameter and none with a stellar or total mass field. The catalogues overlap, so adding 102 and 561 overcounts distinct galaxies.

The Milky Way record has the existing source ID `mcconnachie-the-galaxy` and the name `The Galaxy`. The runtime already displays it as Milky Way. Its stellar mass and half-light radius are missing from this scientific snapshot, leaving no reference value for these comparisons. A display radius cannot supply that value.

Half-light radius and A26 diameter measure different quantities. H I mass, stellar mass and total mass also differ. The question «в 500 раз больше» first requires a physical quantity and an operator, followed by compatible measurements and source coverage. A local volume extending to 8 Mpc cannot rule out matching objects in a broader external catalogue.

Selecting a source for reference values, extending the galaxy population and recording per-value provenance are subsequent requirements for `QUERY-003`/`QUERY-004`. This stage makes no external queries for them.

## Reproduction and follow-up work

```bash
node scripts/audit-query-data.mjs
node scripts/audit-query-data.mjs --check
pnpm exec vitest run src/features/query/exoplanetQueryAudit.test.ts
```

Generation reuses the runtime system bindings through Vite SSR, without starting a user-facing dev server, querying external APIs or creating a renderer. The pure audit module does not import Three.js. The JSON/Markdown report omits wall-clock generatedAt, so the same inputs and rules produce identical files. Report hashes pin the source files. The contract version and code in Git pin the semantic policy. Changes to upstream data or mappings require an explicit new audit and report update.

Focused tests cover deduplication, shared and nested membership, unresolved/null, exact versus minimum counts, the radius range, table-only systems, version/schema checks, identity conflicts and agreement between the actual list and the committed report.

The minimum executable B/C implementation built on this contract is documented in [QUERY_ENGINE.md](./QUERY_ENGINE.md), including QuerySpec and its resolved snapshot, the Worker executor, the table and selection of an existing system. Further query capabilities, the SQL editor, the AI provider and external enrichment are separate tasks in [the query plan](../ai/QUERY_AI_PLAN.md).
