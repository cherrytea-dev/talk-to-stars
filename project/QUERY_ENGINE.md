# Local query engine and results table

This is the minimum executable implementation of stages B/C in [the query plan](../ai/QUERY_AI_PLAN.md). [The scientific data contract](./QUERY_DATA_CONTRACT.md) defines the quantities. The local query interface also serves as the integration point for AI. The SQL parser, external federation and independently named scene layers remain separate tasks.

## Using the query interface

Open **Navigator → Queries** in Atlas. Choose an exact or minimum number of confirmed planets. Optionally require a planet with a radius between 0.8 and 1.5 Earth radii. Select **Run query**.

The table shows scientific system rows from the selected cohort. Selecting a name selects the available system in the scene. **Fly** uses the existing lazy materialization and flight path. The scientific count is independent of how many planets the renderer draws. When the runtime cannot materialize a system, the row stays in the table with an explanation. The ResultSet includes objects that lack 3D navigation.

New searches include the Solar System. Exactly eight planets gives **2 systems** (Solar System and KOI-351). At least five gives **45 systems**. A saved NASA-only search offers **Search all local systems** to switch explicitly to the combined catalogue.

For the first query with a value of 4, the pinned dataset yields **82 matches**. Another 162 groups have unknown exact counts and cannot satisfy this numeric condition. The limitations card gives the cohort, date, deferred rows and missing measurement qualifiers. These counts apply to catalogued planets in scope, with no inference about undiscovered planets elsewhere.

Results are paginated. The total is computed before applying the limit, and later pages retain the same scientific scope. The previous successful table stays visible during loading, cancellation or errors. **Run query** applies edits to the controls. The table shows the criteria of the query that actually produced it.

After a successful query, the `catalogQuery` URL parameter stores the canonical QuerySpec with its pinned snapshot ID. **Share query** copies the link. **Share state** includes the query parameter alongside the flight state. Opening the link selects Queries and reruns the query. The cursor is omitted, so playback starts on the first page with the original page size.

## Data flow and module boundaries

```text
Pinned NASA rows + production host/system crosswalk + local Solar planets
    → offline audit + createQueryDataset
    → checksummed compact public query pack
    → lazy Worker fetch + schema/count/checksum validation
    → validated QuerySpec + pinned snapshot + query hash
    → filter / exists / sort / page
    → ResultSet → table → existing select/fly-to
```

- [queryDataset.ts](../src/features/query/queryDataset.ts) defines analytical system/planet rows and validates the pack contract.
- [queryEngine.ts](../src/features/query/queryEngine.ts) defines QuerySpec, semantic validation, three-valued logic, query resolution and execution.
- [queryWorker.ts](../src/features/query/queryWorker.ts) loads the local pack, verifies its checksum and executes off the main thread.
- [queryWorkerClient.ts](../src/features/query/queryWorkerClient.ts) handles one active query, request IDs, AbortSignal, hard cancellation and timeouts.
- [CatalogueQueryPanel.tsx](../src/features/query/CatalogueQueryPanel.tsx) provides the controls, table, permalink, criteria description and limitations.
- [FlightLabPage.tsx](../src/labs/FlightLabPage.tsx) supplies the existing select/materialize/fly-to capabilities. Query code leaves rendering and visual policy to their existing owners.

The Worker and its runtime dependencies do not import Three.js, the host runtime or the admission catalogue. The existing pure audit computes physical system bindings during data preparation, so queries do not rebuild the source catalogues on the main thread. The panel, Worker chunk and selected pack load on demand. The Worker selects its file from the validated dataset ID, preserving the original coverage of NASA-only links.

## Supported QuerySpec v1

The `systems` table defaults to the combined local `atlas-planetary-systems` dataset. The historical `nea-confirmed-exoplanets` dataset remains available for reproducible NASA-only searches. System fields are `id`, `name`, `catalogued_confirmed_planet_count` and `navigable`. The named `planets` relationship exposes `id`, `system_id` and `radius_earth` to a predicate inside `exists`.

```json
{
  "schemaVersion": 1,
  "from": "systems",
  "select": ["id", "name", "catalogued_confirmed_planet_count", "navigable"],
  "where": {
    "op": "eq",
    "field": "catalogued_confirmed_planet_count",
    "value": 4,
    "unit": "count"
  },
  "orderBy": [{ "field": "id", "direction": "asc" }],
  "limit": 100,
  "scope": {
    "mode": "local-only",
    "datasets": ["atlas-planetary-systems"]
  }
}
```

The validator supplies defaults and canonical units. The resolver pins `scope.snapshotId` to the loaded dataset. Supported operations include typed `eq/gte/lte`, `is-null/is-not-null`, AND/OR/NOT, `exists` over systems→planets, projection and sorting. Strings and booleans support equality comparisons only. Range operators require numbers. A `count` must be a nonnegative integer. A numeric literal inherits the field's unit unless specified. Incompatible explicit units fail validation.

Unknown differs from zero and remains unknown under NOT. AND/OR follow three-valued logic. EXISTS requires at least one row whose predicate is true. An unknown radius alone cannot establish a match. `radius_earth` uses the NASA composite value or a local Solar System planet's physical radius divided by the catalogue Earth radius (6,371 km). Display fallbacks are excluded. A populated value alone does not establish observed provenance.

Every sort breaks ties by ID. Nulls sort last in both directions. The cursor binds to a hash of the full canonical query, pinned snapshot and contract version. This checks that the page belongs to the query. Authentication is a separate concern. A changed query or snapshot cannot reuse the old cursor.

The ResultSet contains the executed spec, snapshot and hash, columns and units, projected values, canonical row IDs, navigation capability, totalMatched, unknownPredicateCount, offset/nextCursor, truncation status and sources. Complete execution means the selected pack was fully scanned. Observational coverage is a separate measure. Rows are returned by value, independently of renderer objects.

## Budgets and failure handling

- Page limits range from 1 to 1,000. The UI offers 25 and 100. The total counts matches across all pages.
- A predicate has at most 100 nodes, depth 8 and 20 arguments per AND/OR.
- The executor and Worker client have a five-second deadline. Hard cancellation terminates the Worker even during loading, parsing or sorting. The next query creates a new instance.
- This browser executor accepts a pack of up to 5 MiB, 100,000 system rows and 100,000 planet rows.
- Before execution, validation checks schema/contract versions, unique IDs, physically valid radii, planet→system relations and numeric system counts. A content SHA-256 verifies the payload.
- A late reply with a stale request ID cannot replace the result. An invalid replacement query leaves ongoing work running.
- A historical snapshot missing from the local pack returns `SNAPSHOT_UNAVAILABLE`. The user can explicitly run a new query on the current dataset.

The pack URL is a local alias for the currently prepared dataset. The full snapshot ID is bound to the content hash. Long-term storage of all historical packs remains unimplemented. Offline use relies on the application and its pack being locally accessible. There is no separate Service Worker/IndexedDB archive for cold starts without access to the application.

## Preparation and reproduction

```bash
node scripts/build-query-catalog.mjs
node scripts/build-query-catalog.mjs --check
node scripts/benchmark-query.mjs
pnpm exec vitest run src/features/query src/labs/FlightLabPage.test.ts
pnpm exec playwright test tests/e2e/catalogue-queries.spec.ts --project=chromium
```

The generator runs without external API calls. It uses pinned source rows and production host bindings, checks compatibility between host and topology revisions, and writes the combined [planetary-systems-v1.json](../public/catalog/query/planetary-systems-v1.json) alongside the [NASA-only pack](../public/catalog/query/exoplanets-v1.json). The builder controls generated-file formatting. Changes to binding policy or input data require regeneration and an explicit snapshot update.

## Measurements and executor choice

The first implementation uses a typed executor in a Worker and adds no runtime dependency. The original benchmark used 6,464 planets. A full SQL parser is outside that scope. The production Worker chunk is about 10 KiB. The pack occupies 1,114,372 bytes.

The following measurements cover 50 warm iterations on darwin/arm64 with Node v24.22.1.

| Query                 | Matches |    p50 |     p95 |
| --------------------- | ------: | -----: | ------: |
| Exactly four planets  |      82 | 2.8 ms | 49.9 ms |
| EXISTS radius 0.8–1.5 |     792 | 2.3 ms |  7.9 ms |
| Full sort by count    |   4,851 | 5.5 ms | 27.4 ms |

Parsing the pack took about 12.9 ms in this run. The measurement covered the pure executor in Node under the machine's load at the time. It excluded browser startup, messaging, HTTP and scene materialization. Browser p95 and memory budgets require separate measurements.

A comparative DuckDB-Wasm benchmark remains pending. The measured executor handles this first implementation's operations and avoids a large SQL library while the AST is still evolving. `QUERY-001` retains the comparison and browser memory/latency profiling ahead of broader analytics or catalogue coverage. The client API and ResultSet should remain independent of the engine choice.

## Remaining query foundation work

Add an independently named SceneLayer with hide/show/style/remove, migrate existing filters to the shared AST, extend the registry to multiple datasets, show more detailed field coverage and row lineage, profile the target browsers and finalize the engine decision. Export, a schema browser and SQL/ADQL parsing belong to `QUERY-002`. External enrichment belongs to `QUERY-004`.

The early `AI-002` pilot uses [server-side OpenAI integration](../ai/AI_QUERY_CHAT.md), this AST/executor and the same table. The executor computes the answers, and the model has no renderer API. A live smoke test, the full 32/32 evaluation and a Chromium flow using the real catalogue passed. [Live report and evaluation limits](../reports/ai-query-live-2026-11-27.md)

## Names and flight to components

`Proxima Cen` remains the source name in the immutable query pack and search conditions. The table shows the full name Proxima Centauri and its catalogue alias. The row retains the `alpha-centauri` ID and scientific count, while select/fly targets Proxima, the host of both imported planets. The arrival distance frames this component's planets. Explore combines the original and imported planets of the known system. Following the link preserves the approved stellar objects and their photometry without substituting values from network enrichment.

## Shared object query extension

The v1 QuerySpec now also accepts `from: "objects"` with the fixed local `atlas-black-hole-objects` dataset. Existing planetary scopes and immutable pack checksums remain unchanged. Fields, canonical units, enum values and permitted operations are defined in `queryCapabilities.ts`; numeric fields support `lt` and `gt` in addition to inclusive comparisons. Strings and booleans only support equality and null checks. Entity/field/dataset mismatches are rejected before execution.

The scientific object adapter projects admitted black-hole records into a separate pinned pack with selected `mass_solar`, `mass_class`, `activity`, `distance_pc`, `distance_basis` and source evidence. `name` equality on object rows also matches exact source aliases after case/whitespace normalization; it is not fuzzy identity matching. `host_galaxy_id` never supplies stellar membership. Unknown values retain three-valued logic. The executor uses the same hashing, pinning, stable ordering, pagination and pre-page counts for both entities.

Generate/verify with `node scripts/build-black-hole-query-catalog.mjs [--check]`. The pack checksum covers normalized scientific rows, evidence and source policy. Model instructions and skill modules cannot add executable fields or relationships; see [AI_QUERY_ARCHITECTURE.md](../ai/AI_QUERY_ARCHITECTURE.md).

## ATNF projection

The `pulsars` and `atnf` views extend the registry without duplicating the query engine. Registered population defaults are compiled into validated predicates idempotently: pulsars enforce broad classification, while atnf exposes all source classes. Its fixed dataset is `atlas-atnf-objects`; historical planetary/black-hole links and scopes are unchanged. Fields include versioned pulsar classification, `spin_period_s` (seconds), `spin_frequency_hz` (derived Hz), `distance_pc` and `distance_basis`. Scope, units, boolean/null logic, strict boundaries, sorting, paging and checksums use the shared contracts.

Generate/verify: `node scripts/build-pulsar-query-catalog.mjs [--check]`. The pinned pack is below the existing 5 MiB Worker budget and shares reference citations across source rows. Stable ATNF row IDs are distinct from existing navigation targets; planet-host crosswalks keep their established IDs. UI evidence contains raw fields, source references, classification policy and distance methods; Fly is disabled for inspection-only records. Detailed policy and limits: [PULSAR_QUERY_CONTRACT.md](./PULSAR_QUERY_CONTRACT.md).
