# Evaluating proposed query extensions

Use this reference when reviewing an extension to the [local query engine](./QUERY_ENGINE.md). These criteria describe possible capabilities. Check the executable registry for support. The [backlog](./PRODUCT_BACKLOG.md#queries-sql-and-ai) tracks open work.

## Measurement compatibility

### Nulls, units and uncertainty

- Comparing an unknown value to a number produces no match. Preserve `null` separately from zero.
- Support `IS NULL` / `IS NOT NULL` and SQL-compatible three-valued logic, including `NOT`.
- Validate quantity literals by dimension and convert to the field's units. Size and mass cannot be compared.
- Apply conditions to the selected central estimate by default and disclose that interpretation. Add confidence-interval filtering as a separate capability.
- Retain the meaning of upper limits. The first version must either support the appropriate operator or explain their exclusion from exact comparisons.
- Preserve the method or formula and input measurements for derived distances. Redshift alone cannot silently supply an exact local distance.
- When sources conflict, retain both values. The selected view follows a versioned per-field policy independent of API call order.
- Scientific scope excludes illustrative/simulated properties and fictional objects by default. Label any explicit opt-in and include it in query state.

### Comparing galaxies with the Milky Way

A reference value is a record with a source and a definition. Model-generated numbers and display radii cannot supply it. Compute ratios only between compatible quantities. Units may be converted. Converting a half-light radius into an A26 diameter requires a scientific model.

For «в 500 раз больше», first select the quantity and decide whether the relation is `>= 500` or a range around 500. If the Milky Way or candidate galaxies lack suitable measurements, report a data gap and an available enrichment path. Zero matches under valid coverage is a legitimate result.

## Execution and result layers

### Planning and correctness

Before execution, check field availability, dimensions, source-system and Atlas-system definitions, scope, coverage and supported operations. Determine the required datasets and columns, pushdown opportunities and local operations for each plan.

Push filters or limits to an external service only when the result is equivalent. If units, null policies, identity mapping or deduplication differ, perform the final operation locally. The first 100 rows from each source do not establish the global top 100 without a correctness argument. A page count cannot supply the total match count.

When combining sources, distinguish expanding the population from enriching known objects. After cross-matching, count each physical entity once. Retain unmatched records with a separate identity capability. Exact system aggregates may be unavailable for them.

### ResultSet and SceneLayer

`ResultSet` contains the query ID, resolved query hash, schema, rows/cursor, source versions, selected reference values, assumptions, warnings and execution metadata. Each row has a stable ID or source-record identity, with lineage for the values used.

Track `executionStatus` (complete/partial/failed), `populationCoverage`, `fieldCoverage`, `truncated`, `totalMatched` (number or unknown), `unknownPredicateCount` (number or unknown), reasons for missing data and snapshot availability separately. An expensive total count is optional.

SceneLayer references a ResultSet and displays rows that support visualization. If some objects lack a 3D position, the table still contains the full executed result. The UI can report, for example, «найдено N, можно показать M». Detailed fly-to and materialization use existing capability checks. Display sampling or aggregation can represent a large selection without changing analytical counts.

Focusing a row first resolves its canonical ID and only then moves the camera. Names and external coordinates cannot directly command the renderer. Recoloring a result layer preserves canonical surfaces, spectral tints and the Visual/Scientific contract. The selection cursor continues to pulse on renderer time.

Execution states progress through validating → planning → loading local / enriching external → executing → complete / partial / failed / cancelled. Keep the previous layer available until the new ResultSet commits successfully. A new request ID, AbortSignal and freshness check prevent stale replies from taking effect. If the engine cannot interrupt ongoing work, a timeout terminates the Worker and restores it for the next query.

## External data

### Modes

- **Local only:** use pinned local snapshots without network access.
- **Local + enrichment:** search the local population and supplement the required properties of those objects. The external source's broader population stays outside the query.
- **Expanded catalogue:** extend the population with a specified supported source, explicit scope, budget and provenance.

Local data are the default. When the user enables an external mode, the planner may enrich automatically within its budget. Clarification is needed for a change in meaning, unknown scope or a larger budget. Individual network reads within the selected scope need no further confirmation.

### Source registry

For each adapter, record the supported entities, fields and definitions, coverage/selection, filters, stable identifiers, endpoint/dialect, paging/overflow behavior, release metadata, CORS/proxy route, limits/retries, attribution and storage/redistribution terms.

TAP/ADQL provide transport and a query language. Schemas remain catalogue-specific. `TAP_SCHEMA` can verify columns. Scientific definitions and matching rules still require source-specific documentation. NASA, Gaia and each extragalactic source need their own mappings.

### Enrichment algorithm

1. Resolve the semantic scope and check local fields, coverage and freshness.
2. Distinguish a missing field, an uncovered population, a stale snapshot and a valid empty result.
3. Choose a supported adapter and build a bounded upstream query from the validated plan.
4. Fetch with a deadline, byte/page/row caps and overflow handling. Retry only transient errors within the total deadline.
5. Check schema, numbers, units, source metadata and possible pagination truncation.
6. Store the raw-response checksum or immutable reference, query scope, retrieval time and normalized query snapshot as permitted by the source.
7. Cross-match records, preserving source IDs and ambiguities. A name match alone is insufficient. A positional match requires domain-specific criteria and provenance.
8. Build the final analytical result using deduplication and compatible measurements.
9. To update the main catalogue, pass the snapshot to the existing refresh/admission workflow. Executing a query preserves the active pinned snapshot.

A new external source leaves the scientific values and topology of earlier selections intact. Changed and removed upstream rows follow the existing review policy. Reviewing update semantics imposes no approval step on each read-only query.

### Caching and reproducibility

The cache key combines normalized upstream query, dataset release/snapshot, schema/ETL/crosswalk/selection versions and required reference policies. The TTL controls live-alias freshness. An immutable snapshot retains its contents after the TTL expires.

Use a bounded browser cache with eviction. Handle large raw inputs through the existing pack workflow or local service. Record reproducibility limits when a license prohibits payload storage. A live URL and timestamp alone cannot guarantee an identical response.

Permalinks retain query state, versions and references to available results. They exclude secrets, the full chat and large row sets. If a snapshot is missing from the device or evicted, report this and offer an explicit new live run. Keep historical query IDs bound to their original data.

Offline, timeout and 429 failures can return the available local result only with an explicit partial/data-gap status. They cannot establish zero external matches. A response limited to the first N rows is a bounded result.

## Read-only SQL and ADQL

### Candidate features

- `SELECT`, allowed `FROM` sources, `WHERE`, `ORDER BY`, `LIMIT` and ADQL `TOP`.
- Numeric and string comparisons.
- An allowlist of computed fields.
- The required subset of `POINT`, `CIRCLE`, `DISTANCE` and `CONTAINS`.
- A schema browser with units, definitions and a null policy.
- A parser/validator with clear errors.
- Compilation into the same query AST and executor.
- A results table, color/size/opacity mapping, permalink and bounded CSV export.
- Local query history.

The first version can implement a subset of the full ADQL standard.

### Required demo queries

- Nearby stars within a specified radius.
- Bright stars in the Orion region.
- Confirmed exoplanets within a range of radii.
- Galaxies with known redshift in a sky region.
- Sort by distance with explicit null handling.

### Acceptance criteria

- Queries cannot modify data or perform system operations.
- An invalid query preserves the previous layer.
- The table and scene use one ResultSet.
- Units and dataset version are visible before or after execution.
- Automated integration tests cover the demo queries.
- A shared link reproduces the result on the same data version.

## Sources and specifications

External documentation was checked on 2026-11-27. Recheck dependency versions and service availability during implementation.

- [NASA PS / PSCompPars definitions](https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html) distinguish the source tables, one planet record in PSCompPars and system counts. Composite measurements may come from different physical solutions.
- [NASA TAP usage](https://exoplanetarchive.ipac.caltech.edu/docs/TAP/usingTAP.html) describes programmatic access to the tables. The adapter verifies its supported dialect.
- [IVOA TAP 1.1](https://ivoa.net/documents/TAP/20190927/REC-TAP-1.1.html) covers metadata, sync/async, query limits and overflow. Provider schemas remain independent.
- [DuckDB-Wasm](https://duckdb.org/docs/stable/clients/wasm/overview) is a candidate browser executor. Measurements inform the choice.
- [DuckDB security](https://duckdb.org/security) describes IO and other capabilities of arbitrary SQL. Our validator and executor boundary enforce read-only policy.
- [EXOPLANET_IMPORT_PIPELINE.md](./EXOPLANET_IMPORT_PIPELINE.md) covers source normalization, admission, lazy materialization and review boundaries.
