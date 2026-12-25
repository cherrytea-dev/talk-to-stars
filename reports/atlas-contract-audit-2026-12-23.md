# Atlas contract reuse audit

23 December 2026 · Reference commit `2125586`

The highest priority is to preserve system members and host identity across loading and navigation, then to make Object describe the evidence for the values actually shown. The same underlying problem occurs in several domains. A consumer reconstructs a decision from whichever records it has locally, even when a shared selector, classification or scenario definition already exists.

The review inventoried 830 tracked source, test, style and tooling files under `src`, `scripts`, `tests` and `tools`. Searches for independent classifications, object IDs, catalogue joins and duplicated policies guided manual tracing against the [architecture](../project/ARCHITECTURE.md) and [contract index](../project/README.md). Catalogue probes exercised the selectors below. Coverage is selective at the call-site level. No full build or visual comparison was performed. Line numbers refer to the reference commit unless indicated.

## Confirmed data and navigation defects

### 1. Loading a system can remove members from Navigator

The [topology contract](../project/SYSTEM_TOPOLOGY.md) separates membership from orbital motion. [Navigator](../src/catalog/navigatorTree.ts#L184) returns the loaded tree before the existing planet merge at line 259. Its [loaded branch](../src/catalog/navigatorTree.ts#L297) walks orbital links and loaded planets, leaving out referenced systems or previously curated planets. The [materializer](../src/features/stellar/cataloguedExoplanetSystem.ts#L120) combines stellar records but supplies only the admitted planet subset. [Object](../src/labs/FlightLabPage.tsx#L589) prefers a known system and its [card](../src/labs/FlightLabPage.tsx#L3833) counts the static planets.

For 4,530 materializable catalogue systems, build the local tree with `buildNavigatorTree("solar", "all", [], id, false, [descriptor], [materialized])`. Compare its flattened IDs with the union of loaded stars and planets and the results of `getCurrentSystemStars` and `getCurrentSystemPlanets`. Five distinct members were absent across three systems. The last column independently compares the card's confirmed count with the planetary systems query pack.

| System         | Missing from the loaded tree | Object / query |
| -------------- | ---------------------------- | -------------- |
| Alpha Centauri | Alpha Centauri A and B       | 0 / 2          |
| GJ 887         | GJ 887 b and d               | 2 / 4          |
| AU Mic         | AU Mic d                     | 1 / 4          |

Resolve system references and merge stable IDs in the [shared selectors](../src/features/celestial/currentCelestialSystemSelectors.ts). Use the same membership for Navigator, Object and [frame extent](../src/engine/rendering/FlightLab.ts#L10423). Keep confirmation status explicit when counting planets. Extend the [tree tests](../src/catalog/navigatorTree.test.ts#L163) to check retained members and newly loaded members together, including after URL restoration.

### 2. Seven valid host IDs fall back to the Sun

The [host chain](../src/features/atlas/atlasHostChain.ts#L64) excludes apostrophes and commas from its ID grammar. Its [wire format](../src/features/atlas/atlasHostChain.ts#L125) also splits on commas. The [live host setter](../src/engine/rendering/FlightLab.ts#L1151) goes through the same validation. The loss occurs during chain creation, before serialization.

Across 15,507 descriptor entries from multiple stars, catalogue exoplanet systems, neutron stars and compact binaries, creating, encoding and decoding the chain returned `sun` for seven materializable systems. Barnard's star and Teegarden's Star have apostrophes. HD 156846, HD 196885 A, HD 7449, HIP 21152 and HIP 79098 AB have WDS IDs ending in `:aa,ab`. This verifies host state loss. The ensuing camera path was not tested.

Separate catalogue ID validation from delimiter escaping, preserve existing links and test both live assignment and URL round trips across registered hosts. Resolve display names through the catalogue too. The current fallback turns AU Mic into `Nea:system:au mic`.

### 3. Object overstates the evidence for dimensions and orbits

The [import policy](../project/EXOPLANET_IMPORT_PIPELINE.md) and [query contract](../project/QUERY_DATA_CONTRACT.md) distinguish evidence from display fallbacks. [Object data sections](../src/labs/objectDataSources.ts#L487) use fixed descriptions of published dimensions and catalogued orbits. The following groups overlap among 6,119 admitted exoplanets.

- 911 have a modelled or illustrative semi-major axis (487), period (71) or eccentricity (766).
- 49 use a display radius of 11.209 Earth radii, including 51 Eri b. Another check found 31 missing masses. The union covers 73 planets.
- 196 have a system or subsystem barycentre. None received the barycentric description. The code checks a static registry and searches for a substring in the centre ID despite the available centre kind.

The [admission code](../src/features/stellar/admittedExoplanetCatalog.ts#L96) also labels all 6,088 non-null masses as real. The auxiliary appearance evidence matched by name identifies 3,004 mass–radius estimates and 890 minimum masses. [Object](../src/labs/FlightLabPage.tsx#L3734) needs to distinguish how a value was obtained from whether the archive contains it. Verify source and snapshot identity before reusing auxiliary evidence. These discrepancies concern presentation. They do not establish an error in the scientific query executor.

The [Solar data section](../src/labs/objectDataSources.ts#L103) describes a physical radius for 415 moons and two comets flagged with placeholder radii. The main panel correctly withholds their size comparisons. Generate captions from the same per-value evidence and test missing, derived, minimum, illustrative and measured cases.

## Shared policies applied inconsistently

### 4. Satellite classification stops at the Solar catalogue

The [satellite policy](../project/SATELLITE_DISPLAY_POLICY.md) defines classification per parent, Navigator folders, trail visibility and relative sizing. The [classifier](../src/features/solar/satelliteCatalog.ts#L433) covers 31 major and 437 minor Solar moons. All three STORM 58 candidates return false for both class predicates. [Navigator](../src/catalog/navigatorTree.ts#L277) lists them directly, while [the renderer](../src/engine/rendering/FlightLab.ts#L5503) uses the extrasolar planet path. The [candidate test](../src/features/stellar/exomoonCatalog.test.ts) preserves the flat layout.

Apply the parent-based policy to satellite records from both catalogues. Explicitly decide whether conditional transit radii meet the policy's reliability criterion. Preserve candidate status regardless of display class. The [Object comparison](../src/labs/diameterComparison.ts) already chooses the Moon for these candidates, but infers satellite status independently from the orbit centre.

### 5. Visual Lab maintains its own major moon list and surface lookup

The [Lab list](../src/labs/visualLabCatalog.ts#L250) contains 14 of the 31 policy-defined major moons. The [test](../src/labs/visualLabCatalog.test.ts#L83) locks in 14. Missing examples include Mimas, Tethys, Dione and Miranda. Derive the list from the classification or label an intentionally limited sample explicitly.

The [Lab renderer](../src/engine/rendering/VisualLab.ts#L807) looks up canonical profiles alone. For 13 of those 14 moons Atlas also has a Visual-only illustrative map available through [its separate lookup](../src/engine/rendering/FlightLab.ts#L4871). The [Data panel](../src/labs/FlightLabPage.tsx#L661) likewise misses the specific illustrative asset for 467 Solar moons. Use the same selected asset and evidence in the default preview and attribution. Preserve explicit Lab overrides and the [Scientific mode exclusions](../VISUAL_CONTRACT.md).

### 6. The STORM 58 transition exposes a conflict between contracts

The [level contract](../project/ATLAS_LEVEL_CONTRACT.md#L52) allows a planetary root to go directly from L1 to L3. The [transition architecture](../project/ATLAS_TRANSITION_ARCHITECTURE.md#L39) requires adjacent levels. At a screen fraction of 0.15, [the shared transition](../src/features/atlas/atlasLevels.ts#L376) for `storm-58` from `planetary` blends L1 and L3 equally. The [level test](../src/features/atlas/atlasLevels.test.ts#L30) accepts the direct path.

Resolve what adjacency means when no stellar frame exists. A possible rule is adjacency along the available physical host chain. Document the decision centrally and test entry and exit, including a conventional stellar parent as a control. No artificial parent is needed.

Separately, [3C 273](../src/engine/rendering/FlightLab.ts#L10945) has custom size thresholds and a direct semantic exit from L4 to the cosmological survey at L10. Review this against galaxy frame entry policy. A semantic jump alone does not demonstrate a non-adjacent visual blend.

### 7. Camera offers replay to spacecraft without a scenario

The [Camera button](../src/labs/FlightLabPage.tsx#L3106) accepts every spacecraft. The [handler](../src/labs/FlightLabPage.tsx#L1452) rejects non-mission targets. For three of nine spacecraft, ISS, Hubble and JWST, [the registry](../src/features/replay/atlasReplay.ts#L125) returns no scenario. Use the same availability decision in Camera, Navigator and the handler. Check the full catalogue against the [replay contract](../project/SCENARIO_REPLAY.md).

### 8. Hover and AI infer physical types from record shape

[Hover](../src/labs/FlightLabPage.tsx#L3545) treats a source ID as evidence of a star, including brown dwarfs. An extrasolar semi-major axis defaults to a confirmed planet unless an exomoon override fires. This also admits a fictional planet in author mode. [AI destination matching](../src/features/ai/atlasDestination.ts#L30) uses a source label as a system discriminator. A request for a star named STORM 58 returns the planetary-mass host as a suggestion with automatic travel disabled.

Use the [taxonomy](../project/ATLAS_OBJECT_TAXONOMY.md) and [search classification](../src/catalog/globalNavigatorSearch.ts#L88) to align filters and labels. Test the same targets across hover, search, Object and typed destinations, preserving the distinction between an object and its containing system.

## Duplication risks without a demonstrated incorrect result

- [Orbital mechanics](../src/features/celestial/ellipticKepler.ts) already provides a bracketed elliptic solver. [Stellar catalogue](../src/features/stellar/stellarSystemCatalog.ts#L187) and [stellar motion](../src/features/stellar/stellarSystemMotionCatalog.ts#L226) repeat a seven-step solver. [JPL approximation](../src/features/solar/jplApproximate.ts#L359) and [outer Solar orbits](../src/features/solar/outerSolarSystem.ts#L386) have local variants. Comparing radial offsets with the shared solution for 6,119 planets at 00:00 UTC on 23 December gave a maximum difference of 2.64 × 10⁻¹² in units of semi-major axis. Check multiple epochs, high eccentricity, units and frame conventions before consolidating.
- [Provider retries](../src/features/ai/openAiQueryProvider.ts#L25) encode English and Russian threshold and galaxy-metric checks. The [AI architecture](../ai/AI_QUERY_ARCHITECTURE.md) already assigns semantics to shared capabilities and validation. Test equivalent requests across providers. The [query worker](../src/features/query/queryWorker.ts#L28) also dispatches pack paths and validators separately. Check registry coverage while retaining dataset identity checks.

## Concurrent edits observed during review

These observations refer only to unfinished working files. The Gaia14 override spans snapshot parsing, host topology, admission and materialization in `src/features/stellar`. Keep the sourced orbit, but check that refresh and snapshot paths apply one consistent override. PDS 70 adds camera, extent and disk visibility branches in `FlightLab.ts`. Review which parameters belong in the host model while retaining specialized disk rendering. These observations are excluded from the reference counts.

## Controls and verification

All 507 Solar catalogue entries were reachable in the complete local tree. All 6,119 admitted exoplanets selected a Visual-approved Auto asset and no Scientific bitmap. The Solar surface check found no selected asset outside its allowed modes. Dedicated physical models and explicitly documented exceptions such as fictional Kotika are legitimate. An object ID alone is insufficient evidence of a violation.

The focused run covered 28 test files across navigation, levels, topology, replay, catalogues, rendering, URL state, queries, AI and Object. Of 281 tests, 280 passed. The [query fixture](../src/features/query/queryEngine.test.ts#L173) read a concurrently updated pack directly from disk and counted 164 unknown predicates against 162 expected. Replaying the committed pack reproduced 162 unknowns, the snapshot identity and all 82 expected system IDs. All 20 query engine tests passed separately on a checkout with identical committed query modules, audit data and packs.

For follow-up changes, extend the existing tests at each decision point. Compare member IDs across loading, host IDs across serialization, captions against per-field evidence, and available actions against registered scenarios. Assert relationships across catalogues so a new record can expose a bypass without first adding a test named for it.
