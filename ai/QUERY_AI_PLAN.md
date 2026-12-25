# Plan for scientific queries, AI chat and external catalogues

> **Decision date:** 2026-11-27. **Status:** direction agreed, implementation pending.
>
> This document describes the architecture, the order in which to deliver testable features and their acceptance criteria. [PRODUCT_BACKLOG.md](../project/PRODUCT_BACKLOG.md) tracks open tasks, [IMPLEMENTATION_PLAN.md](../project/IMPLEMENTATION_PLAN.md) sets the release sequence, and [PROJECT_STATUS.md](../project/PROJECT_STATUS.md) records actual progress. The types and fields proposed below are design specifications.

## 1. Decision and product goal

A user asks about astronomical objects, receives a verifiable selection from the application's scientific data and explores it in a table and the scene. When local coverage is insufficient, the application uses supported external catalogues under the same rules for normalization, identity and measurement provenance.

Development sequence:

1. Collect real questions and define their expected answers precisely.
2. Audit the data, establish a minimal scientific contract and implement a local query executor.
3. Deliver one end-to-end path from selection to table to object in the scene.
4. Introduce AI chat that formulates queries for the working executor.
5. Extend scientific queries and add controlled enrichment from external sources.
6. Build a user-facing SQL/ADQL editor over the same executor.
7. Broaden AI evaluation, measure performance and refine the user experience.

The executor, SQL editor and AI chat are separate components. AI can run before the full SQL editor exists. The model proposes an interpretation and query structure. The application validates and executes them, making the computed answer independent of model reasoning.

The early AI pilot follows the first working query implementation. The `0.39.0` milestone targets a mature AI workflow, with initial model integration occurring earlier. Release numbers provide guidance. Stage dependencies determine the order.

## 2. First-version scope

### Include

- Systems, stars, confirmed planets and galaxies from available local snapshots.
- Filters, sorting, field projection, bounded pagination, named relationships and the required aggregates.
- Comparisons to a reference object when quantity definitions are compatible and data are available.
- One result type for filters, the developer console, AI and future SQL.
- Separate disclosure of sources, versions, missing values, coverage limits and visualization capability.
- NASA as the first external adapter, followed by sources with verified field definitions and coverage.
- Local queries that work offline and without an AI provider.

### Defer

- Full SQL/ADQL, arbitrary joins, user-defined functions and program execution.
- General real-time federation across all astronomical services.
- Migration of every runtime model and catalogue in a single stage.
- Loading the entire Gaia catalogue into browser memory to answer queries.
- Automatic conversion of every external object into a complete 3D system.
- Definitions such as “habitable planet” without a disclosed set of verifiable criteria.
- Autonomous AI changes to the scientific catalogue, materials or geometry.

## 3. Existing repository foundations

The audit describes contracts available on the document date. Derive counts and hashes from the selected snapshots. Historical reports describe their own inputs and establish no completeness guarantee.

| Area                   | Existing code                                                                                                                                                                          | Reuse                                                                                                     | Work required                                                                                                                       |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Shared catalogue       | [catalog/types.ts](../src/catalog/types.ts)                                                                                                                                             | IDs, aliases, sources, scientific status                                                                  | Extend type coverage and distinguish physical fields from display fields.                                                           |
| Stars                  | [stellarCatalog.ts](../src/features/stellar/stellarCatalog.ts), [gaiaTileCatalog.ts](../src/features/stellar/gaiaTileCatalog.ts)                                                         | Catalogue identifiers, coordinates and physical properties                                                | Separate query values from display defaults and distinguish the full source, local pack and loaded tiles.                           |
| Systems                | [celestialSystemTopology.ts](../src/features/celestial/celestialSystemTopology.ts), [celestialTopologyRegistry.ts](../src/features/celestial/celestialTopologyRegistry.ts)               | Components, barycentres, nested systems and orbital relations                                             | Define system boundaries and counting rules. Topological completeness does not establish a complete planet census.                  |
| Exoplanet hosts        | [exoplanetHostCatalog.ts](../src/features/stellar/exoplanetHostCatalog.ts)                                                                                                              | Crosswalk, system ID, capability flags and multiplicity                                                   | Preserve ambiguities and grouping provenance. Host names alone cannot determine grouping.                                           |
| Scientific planet rows | [nasaExoplanetCatalog.ts](../src/features/stellar/nasaExoplanetCatalog.ts), [nasaExoplanetNormalizer.ts](../src/features/stellar/nasaExoplanetNormalizer.ts)                             | Pinned rows and nullable scientific values before admission                                               | Extend fields and lineage, and account for the deferred cohort. The pinned source does not cover the entire current NASA catalogue. |
| Scene admission        | [exoplanetImportPolicy.ts](../src/features/stellar/exoplanetImportPolicy.ts), [admittedExoplanetCatalog.ts](../src/features/stellar/admittedExoplanetCatalog.ts)                         | Existing materialization path                                                                             | Scientific selection must remain independent of visual admission and illustrative fallbacks.                                        |
| Galaxies               | [localGroupCatalogSnapshot.ts](../src/features/extragalactic/localGroupCatalogSnapshot.ts), [localVolumeCatalogSnapshot.ts](../src/features/extragalactic/localVolumeCatalogSnapshot.ts) | Measurements, uncertainty, extent definitions and provenance                                              | Keep half-light radius separate from A26/linear major diameter, and gas mass separate from stellar and total mass.                  |
| Galaxy identity        | [localGroupIdentityCrosswalk.ts](../src/features/extragalactic/localGroupIdentityCrosswalk.ts), [localVolumeIdentityLinks.ts](../src/features/extragalactic/localVolumeIdentityLinks.ts) | Accepted crosswalks and redirects                                                                         | Review existing name-based matches before treating them as confirmed scientific identities.                                         |
| External queries       | [nasaExoplanetApi.ts](../src/features/stellar/nasaExoplanetApi.ts), [gaiaApi.ts](../src/features/stellar/gaiaApi.ts), [gaiaTapPlugin.ts](../tools/gaiaTapPlugin.ts)                       | Injectable NASA transport and Gaia lookup through a proxy                                                 | A general query service remains to be built. The Gaia proxy supports individual lookups in Vite dev/preview.                        |
| Updates                | [exoplanetRefreshPolicy.ts](../src/features/stellar/exoplanetRefreshPolicy.ts), [EXOPLANET_IMPORT_PIPELINE.md](../project/EXOPLANET_IMPORT_PIPELINE.md)                                          | Side-effect-free previews and classification of additions, changes, removals and records requiring review | Keep query enrichment separate from changing the active scientific snapshot.                                                        |

Two examples in the code illustrate the risk. Visual admission can substitute Jupiter's radius or a circular orbit, and the Gaia display adapter supplies defaults for some missing values. The query adapter must read nullable source measurements and explicitly defined derivatives.

## 4. Reference questions and expected semantics

Before implementing each case, assign a fixture and specify the expected IDs, clarification or limitation. The language of a question should never implicitly expand its coverage.

| Case | Question (English / original Russian)                                                                      | Interpretation and verification                                                                                                           |
| ---- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Q01  | Systems with four planets<br>Системы с четырьмя планетами                                                  | Exactly four known confirmed planets in the specified snapshot and within the selected system boundary.                                   |
| Q02  | Systems with at least four planets<br>Системы хотя бы с четырьмя планетами                                 | `>= 4`, distinct from `= 4`. Aliases and nested nodes cannot cause a planet to be counted twice.                                          |
| Q03  | Systems with a planet between 0.8 and 1.5 Earth radii<br>Системы с планетой радиусом от 0,8 до 1,5 земного | Use the named `has planet` relation, a scientific planet radius, confirmation status and an explicit policy for derived values.           |
| Q04  | Nearest multiple systems within 20 pc<br>Ближайшие кратные системы в пределах 20 пк                        | Return systems with a defined spatial anchor and distance method. Their stars remain components, and missing 3D coordinates stay unknown. |
| Q05  | Stars hotter than the Sun<br>Звёзды горячее Солнца                                                         | Compare temperatures in K against the selected solar reference value using a consistent provenance policy.                                |
| Q06  | Bright stars in the Orion region<br>Яркие звёзды в области Ориона                                          | Specify band and sky-region boundary. An arbitrary 3D box would change the request.                                                       |
| Q07  | Galaxies 500 times bigger than the Milky Way<br>Галактики в 500 раз больше Млечного Пути                   | Clarify the quantity and operator: at least 500 times or a range around 500. The answer requires these choices.                           |
| Q08  | Galaxies with at least 500 times the stellar mass<br>Галактики со звёздной массой минимум в 500 раз выше   | `stellar_mass / reference_stellar_mass >= 500`. H I and halo masses are inapplicable.                                                     |
| Q09  | Galaxies with at least twice the diameter<br>Галактики с диаметром минимум вдвое больше                    | Require compatible definitions of extent, band and method. Report a gap if the comparable reference is missing.                           |
| Q10  | Galaxies within 8 Mpc with a known stellar mass<br>Галактики в пределах 8 Мпк с известной звёздной массой  | Use direct distance and `IS NOT NULL`. Disclose the number excluded for missing data when computed.                                       |
| Q11  | All matching objects, including external catalogues<br>Все подходящие объекты, включая внешние каталоги    | “All” means the declared union of datasets within their footprint and limits. It does not extend to the entire Universe.                  |
| Q12  | Why was this object excluded?<br>Почему объект не попал в выборку?                                         | Give a verifiable reason: false criterion, unknown value, outside scope, unresolved identity or result truncation.                        |
| Q13  | Only application data, without network access<br>Только данные приложения, без сети                        | Use explicit local-only scope. Missing measurements do not trigger external requests.                                                     |
| Q14  | Keep the previous selection, but only within 50 pc<br>Оставь прошлую выборку, но только ближе 50 пк        | Derive the new AST from the previous confirmed query. Chat history alone cannot represent query state.                                    |
| Q15  | Earth-like planets<br>Планеты, похожие на Землю                                                            | Show and agree on the criteria. Radius alone does not establish habitability.                                                             |

The first wave requires Q01–Q03, Q07 and Q13–Q14. Q07 tests correct clarification even before comparable galaxy data exist. Q08–Q10 become executable after the field audit. The remaining cases extend the regression set.

### Additional cases for multiple systems and compact objects

[QUERY_CASES.md](./QUERY_CASES.md) initially collected 41 acceptance cases and 82 RU/EN questions about multiple stars, black holes, black-hole systems, pulsars and pulsar systems. The [JSON corpus](../src/features/query/fixtures/queryDomainCases.json) is separate from the active AI evaluation. The [source inventory](../reports/query-domain-case-inventory.json) pins local coverage and reference controls. At this planning stage the cases had yet to be connected to the query engine.

Start with local object views and scalar filters. Follow with typed component/orbit membership and system deduplication. Declared multiplicity, physical leaf counts and raw component rows are distinct. An ATNF binary timing model or a navigation system descriptor does not establish the number of physical systems. PB/BINCOMP/M2/A1 are already in the local archive. Exposing them requires an importer extension without a mandatory new API. The new backlog item is `QUERY-005`. Sources and contracts overlap with `QUERY-003`, and QA overlaps with `AI-001`.

### Four independent kinds of completeness

1. **Source coverage:** population, sky area, distances, selection function and date.
2. **Local snapshot coverage relative to the source:** full import, pinned cohort, subset or unknown.
3. **Execution completeness:** whether the executor processed all eligible rows in the selected scope or reached a timeout, page cap or upstream overflow.
4. **Visualization coverage:** how many rows the current scene can display correctly.

A completed query applies to its stated scope. Even a complete catalogue import cannot establish the true number of as-yet undiscovered planets. Loaded tiles and current LOD have no bearing on scientific counts.

## 5. Canonical scientific model

### 5.1. Migration approach

Introduce query adapters over existing source snapshots. Migrate only the fields and relations needed for the reference cases first. Runtime scene objects, source records and analytical rows have distinct roles.

Keep the logical model independent of physical storage. Scientific values can share a contract. Start with wide typed views, which are easier to verify and more efficient to read than introducing a universal EAV database immediately.

### 5.2. Logical entities

| Entity                   | Key and meaning                                                                                                 |
| ------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `objects`                | Stable `object_id`, type, name, aliases and fictional flag                                                      |
| `systems`                | `system_id`, boundary definition, anchor, topology revision and independent completeness indicators             |
| `relations`              | Typed member-of / orbits / hosted-by relations. Containment cannot establish a dynamical relation.              |
| `measurements`           | Quantity, value, unit, uncertainty, measurement definition, method, scientific basis and source record          |
| `external_identifiers`   | Namespace + ID + match status + crosswalk version. Names support search.                                        |
| `datasets` / `snapshots` | Logical dataset, immutable version, coverage, retrieval time, schema/ETL revisions and checksum                 |
| `reference_values`       | Selected reference measurements for the Sun, Earth and the Milky Way with definition, source and policy version |

The initial user-facing entities are `systems`, `planets`, `stars` and `galaxies`. Public IDs remain compatible with existing links, redirects and Navigator. Store Gaia source IDs and other potentially 64-bit identifiers as strings to avoid loss of precision through conversion to a JavaScript `number`.

### 5.3. Field dictionary

For every exposed field, the registry should define:

- ID, plain-language description, type, unit and permitted operations.
- The quantity measured: stellar mass / total mass / gas mass, or radius / diameter / half-light radius.
- `null` and absence reasons: missing, not-applicable, ambiguous, unavailable-in-snapshot.
- scientific basis: observed, derived, inferred, simulated, illustrative;
- Method, source record and the rule for selecting among several measurements.
- Uncertainty and upper/lower limits where supplied by the source.
- Coordinate system, epoch, origin and the observer/cosmology for quantities that depend on them.
- Dataset/snapshot, field coverage and whether a value can be computed or obtained through external enrichment.

Map the existing `real/modelled/illustrative` labels using evidence for each parameter. `real` can describe admission for visualization. `modelled` can describe either a scientific calculation or illustrative geometry.

### 5.4. Nulls, units and uncertainty

- Comparing an unknown value to a number produces no match. Preserve `null` separately from zero.
- Support `IS NULL` / `IS NOT NULL` and SQL-compatible three-valued logic, including `NOT`.
- Validate quantity literals by dimension and convert to the field's units. Size and mass cannot be compared.
- Apply conditions to the selected central estimate by default and disclose that interpretation. Add confidence-interval filtering as a separate capability.
- Retain the meaning of upper limits. The first version must either support the appropriate operator or explain their exclusion from exact comparisons.
- Preserve the method or formula and input measurements for derived distances. Redshift alone cannot silently supply an exact local distance.
- When sources conflict, retain both values. The selected view follows a versioned per-field policy independent of API call order.
- Scientific scope excludes illustrative/simulated properties and fictional objects by default. Label any explicit opt-in and include it in query state.

### 5.5. Planet counts and system boundaries

Distinguish at least the following counts:

- `source_reported_confirmed_planet_count`: the published count within the source's system boundary.
- `catalogued_confirmed_planet_count`: distinct confirmed planets mapped to an Atlas system in the selected snapshot.
- Renderer count: the number of materialized planets, available only for technical diagnostics.

NASA `sy_pnum` uses NASA's system definition. Our hierarchy can combine several host records into one multiple system. Summing repeated `sy_pnum` values, taking their maximum or assuming identical boundaries can all give an incorrect count.

For Q01, first support distinct confirmed planet IDs in an Atlas system within the pinned cohort. The UI wording is «четыре подтверждённые планеты в выбранном каталоге». Separately disclose mapping completeness and source scope. A row with unresolved system membership cannot be an exact Atlas system match.

The next stage adds `sy_pnum`, source-system grouping, comparison of published and computed counts and a mismatch report. Update the source schema, normalizer, importer, fixtures and checks together when adding NASA fields. Preserve old pinned snapshots. The Solar System needs a separate policy that distinguishes planets, dwarf planets and satellites.

### 5.6. Comparing galaxies with the Milky Way

A reference value is a record with a source and a definition. Model-generated numbers and display radii cannot supply it. Compute ratios only between compatible quantities. Units may be converted. Converting a half-light radius into an A26 diameter requires a scientific model.

For «в 500 раз больше», first select the quantity and decide whether the relation is `>= 500` or a range around 500. If the Milky Way or candidate galaxies lack suitable measurements, report a data gap and an available enrichment path. Zero matches under valid coverage is a legitimate result.

## 6. Execution architecture

```text
Filters / developer query / AI plan / SQL parser
                         ↓
          versioned typed QuerySpec + assumptions
                         ↓
           semantic validator + scope resolver
                         ↓
             planner + budgets + capabilities
                ↙                     ↘
      Local dataset executor     External adapters
                ↘                     ↙
           normalized query snapshot + lineage
                         ↓
        final filtering / aggregation / sorting
                         ↓
                 immutable ResultSet
                   ↙           ↘
               table       SceneLayer adapter
```

The external branch follows the local implementation. Semantic validation and final checks run independently of AI and the selected engine.

### 6.1. Minimal QuerySpec

Illustration of the first query in the proposed contract. The design precedes the TypeScript API.

```json
{
  "schemaVersion": 1,
  "from": "systems",
  "select": ["id", "name", "catalogued_confirmed_planet_count"],
  "where": {
    "op": "eq",
    "field": "catalogued_confirmed_planet_count",
    "value": 4
  },
  "orderBy": [{ "field": "id", "direction": "asc" }],
  "limit": 100,
  "scope": {
    "mode": "local-only",
    "datasets": ["nea-confirmed-exoplanets"]
  }
}
```

The resolver pins concrete snapshot IDs and crosswalk/selection policy versions in `ResolvedQuery`. The model selects known registry IDs. The application resolves their versions. «повтори прошлый запрос» uses the pinned dataset. «на актуальных данных» creates a newly resolved state.

Implement typed comparisons, AND/OR/NOT, null checks, projection, stable sorting, limits and cursors first. Then add `exists` over named relationships, distinct counts and comparison with reference quantities. Compute derived fields under versioned rules. The registry defines permitted relation paths without requiring arbitrary graph traversal.

User SQL and AI compile into the same semantic model. An unsupported construct returns an error without weakening the query. A read-only view of equivalent SQL can precede the editor. Rendering a query as text does not create a second execution path.

### 6.2. Planning and correctness

Before execution, check field availability, dimensions, source-system and Atlas-system definitions, scope, coverage and supported operations. Determine the required datasets and columns, pushdown opportunities and local operations for each plan.

Push filters or limits to an external service only when the result is equivalent. If units, null policies, identity mapping or deduplication differ, perform the final operation locally. The first 100 rows from each source do not establish the global top 100 without a correctness argument. A page count cannot supply the total match count.

When combining sources, distinguish expanding the population from enriching known objects. After cross-matching, count each physical entity once. Retain unmatched records with a separate identity capability. Exact system aggregates may be unavailable for them.

### 6.3. ResultSet and SceneLayer

`ResultSet` contains the query ID, resolved query hash, schema, rows/cursor, source versions, selected reference values, assumptions, warnings and execution metadata. Each row has a stable ID or source-record identity, with lineage for the values used.

Track `executionStatus` (complete/partial/failed), `populationCoverage`, `fieldCoverage`, `truncated`, `totalMatched` (number or unknown), `unknownPredicateCount` (number or unknown), reasons for missing data and snapshot availability separately. An expensive total count is optional.

SceneLayer references a ResultSet and displays rows that support visualization. If some objects lack a 3D position, the table still contains the full executed result. The UI can report, for example, «найдено N, можно показать M». Detailed fly-to and materialization use existing capability checks. Display sampling or aggregation can represent a large selection without changing analytical counts.

Focusing a row first resolves its canonical ID and only then moves the camera. Names and external coordinates cannot directly command the renderer. Recoloring a result layer preserves canonical surfaces, spectral tints and the Visual/Scientific contract. The selection cursor continues to pulse on renderer time.

Execution states progress through validating → planning → loading local / enriching external → executing → complete / partial / failed / cancelled. Keep the previous layer available until the new ResultSet commits successfully. A new request ID, AbortSignal and freshness check prevent stale replies from taking effect. If the engine cannot interrupt ongoing work, a timeout terminates the Worker and restores it for the next query.

## 7. Engine selection and infrastructure boundaries

Use QuerySpec as the application contract with an interchangeable executor. A custom DBMS is unnecessary. Compare two options on identical data and semantics in the first stage.

| Option                         | Suitable use                                                           | What to measure                                                                           |
| ------------------------------ | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Typed executor in a Web Worker | Small existing snapshots, simple filters and precomputed system counts | Simplicity, scan/aggregation cost and portability to a future backend                     |
| DuckDB-Wasm in a Worker        | Analytical aggregates, Parquet and broader SQL support                 | Cold start, download overhead, memory, cancellation, chunk access and browser limitations |

Large catalogues may use a read-only local service over prepared Parquet/Arrow packs with the same API. The first use case can run without this service. The shared query layer has no Three.js dependency and creates no scene objects. A separate module integrates with the scene.

Benchmark both real small snapshots and an explicitly synthetic load fixture with the same distribution of nulls and relations. Check filtering, distinct counts per system, exists, stable sort, cancellation and cold load. Measure the baseline and change relative to Atlas without the query feature.

Initial targets for the first implementation, to be verified on a documented reference device:

- Warm queries over the current exoplanet cohort: p95 up to 300 ms without network or AI.
- From pressing cancel to clearing the loading state: up to 200 ms.
- First page up to 100 rows, ordinary cap of 1,000 rows, separate explicit export cap of up to 10,000.
- Local timeout of 5 s, external stage of 20 s and total deadline of 30 s. AI has a separate observable deadline.
- Initial external budget of up to 2 concurrent requests, 5 pages and 10 MiB of decoded payload per user query.
- Proposed memory delta of up to 100 MiB. Exceeding the budget or running on an unsupported device requires a smaller scope or service executor.
- Keep expensive scan/parse/sort work off the main thread. Avoid tasks longer than 50 ms for query-driven UI.

These are initial engineering budgets awaiting measurement. Record the decision and measured limits in a short architecture decision record or benchmark report. Choose the simpler implementation when results are comparable. Maintaining two production executors requires a concrete need.

Proposed structure: `src/features/query/` for registry, AST, validator, planner and results, `src/features/query/adapters/` for scientific projections, a separate Worker executor, `src/features/query/scene/` for scene integration and `src/features/ai/` for the dialogue and provider abstraction. Confirm names during implementation and reuse existing domain modules.

## 8. Local-first use of external data

### 8.1. Modes

- **Local only:** use pinned local snapshots without network access.
- **Local + enrichment:** search the local population and supplement the required properties of those objects. The external source's broader population stays outside the query.
- **Expanded catalogue:** extend the population with a specified supported source, explicit scope, budget and provenance.

Local data are the default. When the user enables an external mode, the planner may enrich automatically within its budget. Clarification is needed for a change in meaning, unknown scope or a larger budget. Individual network reads within the selected scope need no further confirmation.

### 8.2. Source registry

For each adapter, record the supported entities, fields and definitions, coverage/selection, filters, stable identifiers, endpoint/dialect, paging/overflow behavior, release metadata, CORS/proxy route, limits/retries, attribution and storage/redistribution terms.

TAP/ADQL provide transport and a query language. Schemas remain catalogue-specific. `TAP_SCHEMA` can verify columns. Scientific definitions and matching rules still require source-specific documentation. NASA, Gaia and each extragalactic source need their own mappings.

Integration order: NASA refresh/query snapshot → scoped Gaia discovery once the index/service is ready → one verified galaxy enrichment. Select the galaxy provider by the required quantity and [agreed source hierarchy](../project/EXTRAGALACTIC_SOURCE_PILOT.md). A source that publishes only H I or photometry cannot provide a comparison of total masses.

### 8.3. Enrichment algorithm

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

### 8.4. Caching and reproducibility

The cache key combines normalized upstream query, dataset release/snapshot, schema/ETL/crosswalk/selection versions and required reference policies. The TTL controls live-alias freshness. An immutable snapshot retains its contents after the TTL expires.

Use a bounded browser cache with eviction. Handle large raw inputs through the existing pack workflow or local service. Record reproducibility limits when a license prohibits payload storage. A live URL and timestamp alone cannot guarantee an identical response.

Permalinks retain query state, versions and references to available results. They exclude secrets, the full chat and large row sets. If a snapshot is missing from the device or evicted, report this and offer an explicit new live run. Keep historical query IDs bound to their original data.

Offline, timeout and 429 failures can return the available local result only with an explicit partial/data-gap status. They cannot establish zero external matches. A response limited to the first N rows is a bounded result.

## 9. Early AI chat

[The AI query architecture](./AI_QUERY_ARCHITECTURE.md) sets the extension path. The first working black-hole object queries exercise the shared validator/executor and a small domain skill contract. ATNF and multiplicity reuse that contract, followed by typed membership. Write prompts, skill rules and canonical evaluation criteria in English. Preserve original RU/EN questions and answer in the user's language. [Repository convention](../AGENTS.md)

### 9.1. Model responsibilities

The model receives the user's question, the last confirmed QuerySpec, a small relevant schema context and the capability manifest. It returns one typed outcome:

- `query`: proposed AST and interpretation.
- `clarification`: a short question that resolves a material ambiguity.
- `unsupported`: the missing field, operation or coverage and available alternatives.

Use the registry for permitted dataset IDs, fields, operations and reference policies. Reject invalid output before execution. Allow one bounded repair using validator diagnostics. A second failure produces a clear explanation and preserves the previous result.

### 9.2. User flow

1. The user asks «Покажи системы с четырьмя планетами».
2. The chat explains the interpretation: confirmed planets, exact `= 4`, selected cohort and Atlas system boundaries.
3. The validated query runs automatically within the selected read-only scope. Ordinary searches require no extra approval click.
4. The table appears with a concise description of criteria, sources/snapshot and a «Показать в сцене» action.
5. «А теперь только ближе 50 пк» creates a new query, preserving the other conditions and keeping the previous result in the history.
6. «Галактики в 500 раз больше» prompts the user to select a quantity and threshold because both affect the answer.

The interpretation and query can be expanded and edited. Show limitations beside the result so they are visible without opening a technical panel. The table and cards show facts from the ResultSet. The model may explain them. The executor supplies exact counts and names tied to result rows, and unsupported counts and properties stay out of the answer.

### 9.3. Integration boundary

Keep the AI interface provider-independent. The server or local service holds the credential. Exclude it from browser bundles, URLs and query snapshots. Select the provider, model, cost and transport before making the first live integration. A mock provider supports deterministic tests. Verifying a working AI pilot requires the live provider.

The AI has no arbitrary fetch URLs, filesystem access, SQL engine commands or renderer API. Treat catalogue text, annotations and API responses as data with no authority over model instructions. Fly-to uses the row ID and existing navigation contract.

Track AI latency and cost separately from execution time. AST, error code, dataset versions and timings suffice for diagnostics. Keep full questions and dialogues out of default storage. When AI is unavailable, examples, filters and developer queries remain available, with a SQL editor planned later.

### 9.4. Evaluation

Start with at least 30 Russian/English formulations of the reference cases, expanding to 40–60+ for the mature milestone. Include paraphrases, typos, dialogue revisions, unknown fields, nulls, ambiguity, impossible data scopes and attempts to bypass limits.

Compare AST semantics and result IDs on a fixed fixture. Equivalent SQL strings may differ in wording. For clarification, verify that the required ambiguity is resolved independently of response style. No query may bypass validation or execute prohibited operations. Target at least 95% for unambiguous supported requests and require all critical cases involving counts, systems, units and ambiguity to pass. Live evaluation is separate from offline unit tests and need not run over the network for each commit.

## 10. SQL/ADQL as an additional entry point

Once QuerySpec is stable, add a schema browser, editor, examples, diagnostics and parser to the same semantic layer. Begin with `SELECT`, permitted `FROM`, `WHERE`, `ORDER BY`, `LIMIT`/`TOP`, null checks and implemented derived fields. Then add named relationships, aggregates and the astronomy-specific subset required by the cases.

Read-only execution requires a validated tree of permitted operations. Checking for a `SELECT` prefix alone is insufficient because SQL expressions and table functions may access files, the network or extensions. Exclude arbitrary file readers, remote URLs, extension loading, attach, write, multiple statements and UDFs. Enforce system and resource limits at the executor/service boundary too.

SQL and ADQL have different capabilities. Show the supported subset and dialect explicitly. A local reference ratio may compile to a derived field and need not be sent upstream verbatim. Planet counts and null handling use the shared query semantics.

A filter, AI query and equivalent SQL on the same data version must yield identical IDs and limitations. This is the primary integration contract.

## 11. Implementation stages and acceptance criteria

These stages divide existing epics into verifiable deliverables. The shared backlog tracks the work. Commit each completed deliverable locally and follow repository policy for release cuts.

### A. Audit and scientific contract — `QUERY-003`

[QUERY_DATA_CONTRACT.md](../project/QUERY_DATA_CONTRACT.md) describes the minimum contract and limits for the first NASA implementation. [The audit report](../reports/query-data-audit.md) provides reproducible reference outputs. Further registry expansion remains under `QUERY-003`.

**Deliverable:** a verifiable mapping from case to fields, source, coverage, gap and next step, plus a minimal registry schema.

**Work:** compute source snapshot coverage and counts, check identity scopes and deferred rows, select initial field policies and document count semantics, units/null and reference comparison. Create a small fixture containing single, multiple and nested systems, a duplicate planet ID, unknown membership, a scientific null and an illustrative fallback.

**Acceptance:** Q01–Q03 have expected fixture results, Q07 correctly requires clarification, and renderer values cannot mask missing data. Migration can begin with the catalogues these cases require.

### B. Executor and first ResultSet — `QUERY-001`

[QUERY_ENGINE.md](../project/QUERY_ENGINE.md) describes the minimum B/C implementation and remaining acceptance criteria. A Node benchmark alone cannot establish the DuckDB-Wasm comparison or browser profile.

**Depends on:** A.

**Work:** implement QuerySpec/ResolvedQuery, the registry, adapters, validator, Worker API, precomputed planet counts per system, filter/sort/limit/cursor and cancellation. Benchmark the executor choices. AI integration follows later.

**Acceptance:** Q01–Q03 run without the renderer or network, reproduce by version and match the fixture. Metadata exposes limits and unknown rows. Stale replies are discarded.

### C. Table and scene — `QUERY-001`

**Depends on:** B.

**Work:** add a simple Data panel with examples/a filter, a table, Sources/Limitations, row selection, a named layer, lazy materialization, hide/show/remove and query-state serialization. A small row cap permits a simple initial table. Add virtualization when needed.

**Acceptance:** the local flow from four-planet query to result row to existing system works. Table-only objects have an explanation. Rendering preserves the analytical count and visual contracts.

### D. Early AI pilot — `AI-002`

Stage D is complete. [AI_QUERY_CHAT.md](./AI_QUERY_CHAT.md) describes the OpenAI adapter and UI. The [live report](../reports/ai-query-live-2026-11-27.md) verifies a live smoke test, 32/32 regression cases and the Chromium flow. This gate measured the development regression set. Independent accuracy on unseen questions remains open.

**Depends on:** B and C. A SQL parser is optional.

**Work:** provider abstraction and live integration, schema context, `query/clarification/unsupported`, automatic read-only execution, one follow-up, a visible interpretation and an initial evaluation set.

**Acceptance:** Q01–Q03, Q07 and Q13–Q14 work through chat with results equivalent to a direct QuerySpec. Answers and fields are grounded in the executor, and manual search remains available after provider failure. Record schema gaps separately from model errors.

### E. External NASA data — `QUERY-004` with `DATA-001`

**Depends on:** B and the scientific field contracts in A. This work can proceed independently of UI refinements in D.

**Work:** source capability registry, `sy_pnum` and count provenance, updated schema/versioned snapshot, bounded transport, query snapshot, deduplication, comparison report, local-only/enrichment/expanded scopes and cache policy. Reuse fetch/normalize/preview/admission. Keep query enrichment independent of main catalogue updates.

**Acceptance:** a mock upstream tests changed, removed, new, duplicate and unresolved rows, pagination overflow and 429. Explain differences between local and expanded selections through data and policies. Queries preserve the old snapshot. Verify transport once with a manual live smoke test and run CI on a saved fixture.

### F. Galaxies and reference comparisons — `QUERY-003`, `QUERY-004`

**Depends on:** A/B. Reuse external transport from E through the shared contract. The NASA-specific parser remains confined to its source.

**Work:** galaxy adapters over scientific snapshots, registered quantities and reference values, clarification for Q07 and one verified enrichment for a selected mass or size. Check the footprint beyond the Local Volume if the question concerns a broader population.

**Acceptance:** Q08 or Q09 yields a verifiable answer or an evidenced data gap. Incompatible sizes or masses cannot be compared. A lack of extreme objects in the local volume does not establish their absence elsewhere.

### G. SQL/ADQL surface — `QUERY-002`

**Depends on:** stable B/C. D–F are optional for implementing the full editor scope.

**Work:** select a parser for the supported grammar and implement compilation/diagnostics, schema browser, examples/history, bounded CSV export and integration with the shared executor. Export unit, definition and snapshot metadata with the data.

**Acceptance:** examples return the same IDs as equivalent filters and AI plans. Disallowed operations are rejected and an invalid query preserves the previous result. Full ADQL compliance is outside scope.

### H. Mature AI workflow and hardening — `AI-001`

**Depends on:** D and the checks for each capability used. The SQL editor is an additional tool. AI correctness is independent of it.

**Work:** broader multi-turn coverage, paraphrases, calibrated clarification, provider errors, evaluation with 40–60+ cases, budgets, accessible UI, bounded history and query replay. Enable new external sources only after their source checks pass.

**Acceptance:** achieve the evaluation thresholds and measured performance budgets. Local-only mode works offline. Partial, truncated and unknown states are distinguishable. Permalinks retain the pinned snapshot. Run final release checks on the pinned candidate SHA under AGENTS.md.

### Position in the wider roadmap

L10/L11 retain their separate release criteria. Audit A and a small query prototype can start on the current stable stellar/galaxy snapshots before all cosmology schemas are complete. The first query does not need to support L0–L11, and the planned release order still applies.

Milestone `0.37.0` completes A–C (registry and SceneLayers). Early AI pilot D shipped in `0.23.0`. `0.38.0` covers SQL interface G, and `0.39.0` covers mature AI workflow H. The first domain-specific black-hole object queries shipped separately in `0.28.0`. E/F can be connected as data and sources become available. The first query milestone carries no commitment to all external APIs. A cohesive completed capability may qualify for a separate minor release under existing policy.

## 12. Verification and observability

| Area                | Minimum checks                                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Scientific adapters | Null values remain distinct from fallbacks. Preserve source units and definitions and exclude fictional/illustrative data from scientific scope. |
| Identity and counts | Count a planet ID once. Two components of one system do not duplicate it. Source counts are not incorrectly summed.                              |
| AST/validator       | Unknown fields, incompatible dimensions, null/NOT, schema version, relation boundaries and reference policies.                                   |
| Executor            | Fixture IDs, stable tie-break/cursor, aggregation before limit, cancellation/timeout and cache-version isolation.                                |
| External adapters   | Schema drift, overflow, partial pages, byte cap, retry deadline, conflicts and unresolved identities.                                            |
| AI                  | Semantic equivalence, required clarifications, unsupported questions, follow-ups that retain conditions and schema injection.                    |
| Table/scene         | One ResultSet, table-only rows, lazy focus and an active layer that survives a cancelled response.                                               |
| SQL                 | Equivalence to the shared AST and rejection of IO, extensions and multiple statements.                                                           |

For an ordinary commit, run one focused unit/integration command for the affected contract and `git diff --check`. Add a second command if a separate subsystem is involved. Check documentation formatting and links. Use one targeted browser flow when automated tests cannot establish the table↔scene or chat interaction. Reserve the full test suite, lint, typecheck, build and affected E2E checks for an actual release boundary.

For each query, record request ID, resolved hash, execution stages/timings, snapshot versions, cache hit/miss, fetched pages/bytes, known/unknown counts and diagnostic codes. Track AI latency/cost separately from query execution. Use structured diagnostics: `AMBIGUOUS_QUANTITY`, `UNSUPPORTED_FIELD`, `INCOMPATIBLE_DEFINITION`, `MISSING_REFERENCE`, `INSUFFICIENT_COVERAGE`, `IDENTITY_UNRESOLVED`, `UPSTREAM_UNAVAILABLE`, `RESULT_TRUNCATED`, `SNAPSHOT_UNAVAILABLE`.

## 13. Main risks and mitigations

| Risk                                              | Mitigation                                                                                          |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| An AI demo gives a plausible, incorrect answer    | Use results from the validated executor. Establish fixtures and evaluation before expanding the UI. |
| Designing a universal schema delays delivery      | Start with fields for Q01–Q03, adapters and an end-to-end implementation before a full migration.   |
| Scientific and visual data get mixed              | Read source records in the query layer and keep display fallbacks in the renderer.                  |
| Incorrect multiplicities and counts               | Separate system scopes, distinct counts, crosswalk versions and unresolved status.                  |
| False completeness or incorrect top-N             | Coverage manifest, separate execution/visualization statuses and valid pushdown.                    |
| Irreproducible live answers                       | Immutable query snapshot, checksum, versioned policies and explicit unavailable state.              |
| Increased browser load                            | Worker, caps, executor benchmarks and a service path for large catalogues.                          |
| Unstable upstream                                 | Bounded retries/cache, explicit partial results and an offline local path.                          |
| Comparisons between different physical quantities | Defined quantities, compatible reference measurements and clarification before execution.           |
| The editor introduces a second engine             | Compile SQL to the same QuerySpec and test equivalence across entry points.                         |

## 14. Decisions for the first implementation

The following decisions need no separate product approval within the agreed scope:

1. Choose the executor for small snapshots by benchmark, the storage encoding and the Worker/service contract.
2. Select the minimum registry fields, units and naming.
3. Represent selected measurements and crosswalk lineage while preserving existing IDs.
4. Choose the reference device, refine memory/latency budgets and set cap policies.

The following require an explicit decision before the relevant implementation:

1. AI provider, model, credential path and permitted budget. A–C can proceed independently.
2. Source and definition of each Milky Way reference quantity. Use scientific evidence and make ambiguous criteria visible to the user.
3. Specific external galaxy dataset and terms for storing and redistributing results.
4. Behavior after a budget overrun or missing historical snapshot: show what's available, narrow the scope or start a new bounded live query.

First implementation task: complete A, then B/C on Q01. Deliver a table of systems with four catalogued confirmed planets and navigation to an available system in the scene. The next stage connects AI to the same path.

## 15. Primary sources and related contracts

External documentation was checked on 2026-11-27. Recheck dependency versions and service availability during implementation. This plan does not pin a current library version.

- [NASA PS / PSCompPars definitions](https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html) distinguish the source tables, one planet record in PSCompPars and system counts. Composite measurements may come from different physical solutions.
- [NASA TAP usage](https://exoplanetarchive.ipac.caltech.edu/docs/TAP/usingTAP.html) describes programmatic access to the tables. The adapter verifies its supported dialect.
- [IVOA TAP 1.1](https://ivoa.net/documents/TAP/20190927/REC-TAP-1.1.html) covers metadata, sync/async, query limits and overflow. Provider schemas remain independent.
- [DuckDB-Wasm](https://duckdb.org/docs/stable/clients/wasm/overview) is a candidate browser executor. Measurements inform the choice.
- [DuckDB security](https://duckdb.org/security) describes IO and other capabilities of arbitrary SQL. Our validator and executor boundary enforce read-only policy.
- [EXOPLANET_IMPORT_PIPELINE.md](../project/EXOPLANET_IMPORT_PIPELINE.md) covers source normalization, admission, lazy materialization and review boundaries.
- [EXTRAGALACTIC_SOURCE_PILOT.md](../project/EXTRAGALACTIC_SOURCE_PILOT.md) describes the scientific source hierarchy and cross-match limitations.
- [SYSTEM_TOPOLOGY.md](../project/SYSTEM_TOPOLOGY.md) defines the existing nested system model.
- [VISUAL_CONTRACT.md](../VISUAL_CONTRACT.md) specifies canonical surfaces and visual policies that query changes must preserve.
- [AGENTS.md](../AGENTS.md) defines local commits, proportional testing and the release workflow.
