# Constellation figure stars and multilingual orientation

Status: implemented development capability, 2026-11-27. The selected user scope is **bright stars of the line figure for orientation**.

## Scientific population

`constellation_stars` uses the local `atlas-constellation-figure-stars` dataset. Its 691 rows are unique HIP identities appearing as endpoints in the application's existing 88 Western constellation line figures. Orion has 19 endpoints; Ursa Major has 18. The latter is the whole available figure, not just the seven-star Big Dipper.

Membership is an association with a line drawing as seen from Earth. It does not establish membership within official IAU sky boundaries, a physical association, or a complete census of stars in a sky region. The answer and expandable source evidence disclose this coverage. Requests explicitly requiring all stars within official boundaries, smaller asterisms such as Orion's Belt or only the Big Dipper, and arbitrary sky regions remain unsupported.

`distance_pc` reuses the existing quality-controlled stellar catalogue distance. It belongs to each star independently; a constellation has no single physical distance. The query adapter does not change positions, stellar materials, surface assets or source-selection policies.

## Approaching a multiple HIP source

Each figure vertex retains its HIP identity. Selecting the figure points the camera along the Earth-view direction. Approaching a vertex uses its individual catalogue distance and, when its multiple system has been loaded, its explicit source-to-node binding. A resolved body binding can lead to a single component. An unresolved binding leads to the registered subsystem or system centre. Choosing an individual member requires its own Navigator entry.

The Solar System view projects the line figure onto the sky around the observer. The L3 transition moves the same endpoints toward their individual catalogue distances. The apparent shape can change as the camera moves. A browser route verifies that Sagittarius remains highlighted through L3, opens Kaus Australis, and then reaches Sagittarius A*. [Browser route](../tests/e2e/atlas-navigation-backlog.spec.ts)

For example, Castor (HIP 36850) binds to subsystem A, containing Aa and Ab. The figure alone cannot distinguish them. Its adopted Hipparcos parallax is 64.12 ± 3.75 mas despite the available Gaia cross-identification. Sirius (HIP 32349) binds to the Sirius system root. Sirius B has an independent body target, `gaia-sirius-b`. The two bindings and the distances can be checked in the [multiple-star snapshot](../src/features/stellar/data/multipleStarCatalog.snapshot.json) and the [figure-star catalogue](../src/features/cosmos/constellationFigureStars.generated.ts).

Reviewed distance overrides take precedence. Otherwise the importer tries Gaia DR3 parallax at S/N ≥ 5, a published Gaia EDR3 photogeometric distance and interval, then Hipparcos parallax at S/N ≥ 5. A row without usable depth requires review before admission. The angular line drawing alone supplies no distance or component identification. [Importer](../scripts/build-constellation-gaia-stars.mjs)

## Shared query contract

```json
{
  "schemaVersion": 1,
  "from": "constellation_stars",
  "where": { "op": "contains", "field": "constellation_id", "value": "Ori" }
}
```

`constellation_id` is a set of canonical figure IDs. Use `contains` for membership and combine predicates with the existing AND/OR/NOT logic. Scalar equality, scalar ordering and numeric comparisons on this field are rejected. A physical HIP star shared by several figures is stored and counted once, including OR queries across figures. Null predicates retain the shared three-valued contract; the current source has known, nonempty membership sets.

Names and exact aliases can filter the scalar `name` field. Individual distances support the existing numeric operators and parsec unit. Pagination, limits, source pinning, hashing and cancellation use the same validator, Worker and ResultSet as planetary, black-hole and pulsar queries. The ~0.5 MB pack loads on demand under the existing Worker byte budget. Contextual refinements preserve the figure and source version; complete questions about another population switch domains.

## Shared multilingual references

The name snapshot covers all 88 figures in Latin/English, Russian, German, French, Spanish, Czech and Ukrainian. Russian grammatical forms and common German bear-name variants supplement the source names. The same aliases drive Navigator search and exact query compilation; case and diacritic normalization do not alter scientific identity.

Examples resolving to `UMa`: Большая Медведица, Большой Медведицы, Ursa Major, Great Bear, Großer Bär, Grande Ourse, Osa Mayor, Velká medvědice, Велика Ведмедиця. Unknown names are not replaced with a guessed constellation. The source alias `Compass` is ambiguous between Circinus and Pyxis and requires clarification. Explicit constellation Andromeda selects `And`; an unqualified Andromeda can instead refer to the galaxy and requires context.

Source names come from pinned Stellarium Western names and the **IAU constellation name** translation context, avoiding names of similar figures in other sky cultures. Source URLs, commit revisions, file SHA-256 hashes, attribution, license note and language coverage are retained in `src/features/cosmos/data/constellationNames.snapshot.json`. This is a name import; the newer upstream geometry/boundary data is not imported.

To reproduce the name snapshot, create a source directory containing:

- `index.json`: `western/index.json` from `Stellarium/stellarium-skycultures` revision `2d80ce70984c14bba7da2d31a0f9b27e292861c9`; put that SHA in `commit.txt`.
- `names-LANG.po` for `ru`, `de`, `fr`, `es`, `cs`, `uk`: `po/stellarium-skycultures/LANG.po` from `Stellarium/stellarium` revision `61b5f160cc1ada854e094717fa4c8189db92bc09`; put that SHA in `translations-commit.txt`.

```sh
python3 scripts/build-constellation-names.py --source-dir /path/to/pinned-source --check
node scripts/build-constellation-query-catalog.mjs --check
```

Omit `--check` to regenerate. The query pack is derived from the existing checked-in line topology and quality-controlled stellar records, without network access. Its checksum covers rows, selected distances and source coverage.

## Chat and navigation

The English `constellation-stars` domain skill uses the executable registry. Public help and its example update from that registry. User questions and final answers retain their language; reusable UI and factual traces stay English.

- **Highlight constellation · Orion** returns to Earth and faces the existing sky figure, enabling its stars and lines. Its exact figure stars gain soft chart halos and individual names, while the lines brighten and other figures are subdued. The View settings panel closes to uncover the sky. A second click clears the annotation without moving the camera; selecting a physical object also clears it. Canonical stellar surfaces and colours remain unchanged.
- **Fly** visits an individual catalogue star using the common result-row action.
- Historical chat answers keep their navigation domain after later planetary queries.

## Acceptance cases

| Case         | Required behavior                                                                              |
| ------------ | ---------------------------------------------------------------------------------------------- |
| CONST-FIG-01 | Exact endpoint membership for all 88 figures; 691 distinct physical HIP identities             |
| CONST-FIG-02 | Multilingual and Russian inflected aliases share IDs in queries and Navigator                  |
| CONST-FIG-03 | Distance refinements preserve figure membership, units and source version                      |
| CONST-FIG-04 | Boundary, sub-asterism and ambiguous-name requests cannot silently become whole-figure queries |
| CONST-FIG-05 | Common Worker results, individual Fly, Earth orientation and historical-answer navigation      |

Focused unit tests check every figure's exact endpoint set, all aliases, shared-star deduplication, strict operators, source checksums and malformed data. The live evaluation adds 16 constellation cases to the existing 102-case corpus. The targeted Chromium flow runs once with a mocked planner and once with live OpenAI, using the real Worker in both. Results and measurement scope are recorded in [the development report](../reports/ai-constellation-live-2026-11-27.md).

### Sky-highlight interaction follow-up

The orientation button is now a pressed-state **Highlight constellation** toggle. Renderer annotations fade in over 0.5 seconds independently of simulation time, use exact source endpoints, retain physical depth occlusion, and separate nearby star-name rectangles. Clear preserves the camera pose; physical-object selection removes the annotation. The normal line/label presentation returns after clearing. An active highlight also remains visible on L3, following the same continuous sky-to-spatial projection as its catalogue stars; it is hidden beyond L3.

Verification: 34 focused renderer, query and stellar-contract tests; TypeScript and changed-file ESLint; two Chromium flows covering Visual and Scientific (the latter with live OpenAI), final camera heading/arrival, the clear toggle and physical-star selection. Full scene screenshots were inspected. Prompt `atlas-query-planner:8` and `constellation-stars@2` update the action description; scientific query semantics and the source pack are unchanged. The earlier 19-case report retains its original prompt/source scope.
