# Architecture of Talk to Stars

The browser runs a React interface, a Three.js renderer and a scientific query Worker. The optional AI planner runs behind a Vite endpoint locally and a hosted function in production. The sections below trace changes through their actual consumers. Modules, the renderer and the shared contracts can all be changed in a contribution.

## Where to make a change

| Area              | Start here                                        | Responsibility                                                                                                |
| ----------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| App and interface | [src/app](../src/app) and [src/labs](../src/labs) | Routing, controls and panels. The main atlas page is FlightLabPage.                                           |
| Discovery         | [src/catalog](../src/catalog)                     | Navigator tree, global search and saved targets.                                                              |
| Domain logic      | [src/features](../src/features)                   | Scientific data, object identities, shared selectors, queries and replay. Tests live beside these modules.    |
| Scene             | [src/engine](../src/engine)                       | Flight, camera, rendering, time and URL state.                                                                |
| Data preparation  | [scripts](../scripts) and [public](../public)     | Reproducible imports, downloadable packs, assets and credits. Some typed snapshots live beside their feature. |
| Server            | [tools](../tools) and [functions](../functions)   | Local adapters, hosted AI and Gaia handlers, and packaging.                                                   |
| Browser flows     | [tests/e2e](../tests/e2e)                         | Playwright scenarios for interaction and rendering.                                                           |

## An object from its catalogue to a shared link

Follow the Crab Nebula (`crab-nebula`) as a worked example.

1. **Scientific evidence.** The object definition, sky coordinates, image and gas reconstruction metadata live in [crabNebula.ts](../src/features/cosmos/crabNebula.ts). The source FITS, conversion, snapshot and assumptions are documented in [the Crab data contract](./CRAB_NEBULA.md).
2. **Discovery.** Its navigable entry and aliases live in [galacticLandmarks.ts](../src/features/cosmos/galacticLandmarks.ts). [navigatorTree.ts](../src/catalog/navigatorTree.ts) places the remnant in the hierarchy. [globalNavigatorSearch.ts](../src/catalog/globalNavigatorSearch.ts) searches across scopes. The object's stable ID joins the search result to its target.
3. **Selection and inspection.** [FlightLabPage.tsx](../src/labs/FlightLabPage.tsx) resolves the selected landmark, renders its measurements and source links, and dispatches selection and flight actions. [FlightLab.ts](../src/engine/rendering/FlightLab.ts) applies them and integrates the [Crab visual](../src/engine/rendering/crabNebulaVisual.ts). A search alias can stop at step 2. A new spatial representation also needs an explicit position basis and a rendering policy.
4. **Return to the object.** [urlState.ts](../src/engine/state/urlState.ts) reads and writes target and view state. For historical Crab links it also restores the scenario at a covered epoch. Preserve existing links when changing a persisted field. [URL tests](../src/engine/state/urlState.test.ts) · [Object and source tests](../src/features/cosmos/crabNebula.test.ts)

## Interface, camera and time

The [React entry point](../src/main.tsx) mounts [App.tsx](../src/app/App.tsx), which routes the atlas to FlightLabPage. For a camera action, trace the page's calls to `selectObject` and `flyToSelected` on the lab instance. The renderer owns the live selection and simulation clock. Camera movement is implemented with the [flight controller](../src/engine/camera/FlightController.ts). UI controls and cards read the resulting lab state. [Controller tests](../src/engine/camera/FlightController.test.ts) · [Selection cursor tests](../src/engine/rendering/flightLabSelectionCursor.test.ts)

Replay actors use the shared clock, director and playback lifecycle. A visual layer can own its geometry, materials and disposal. Coordinate conversions, level transitions and frame ownership have existing contracts. Display size, emitted light and modelled depth should carry their scientific meaning into the inspector. [Scenario replay](./SCENARIO_REPLAY.md) · [Atlas transitions](./ATLAS_TRANSITION_ARCHITECTURE.md) · [Material and selection rules](../VISUAL_CONTRACT.md)

For a translation, start at the component displaying the text. [Display formatters](../src/app/format.ts), [chat language selection](../src/features/ai/aiQueryLanguage.ts) and [translated constellation aliases](./CONSTELLATION_QUERY_CONTRACT.md) serve different purposes. A general UI locale system is still a proposed contribution. Keep object IDs, query field keys, stored units and source names stable across locales. [Formatting tests](../src/app/format.test.ts)

## Playable across Talk to Stars

The [Playable contract](./PLAYABLE_CONTRACT.md) governs every event, mission and interactive study across all launch surfaces, including Navigator, Object, Camera and Recent discoveries. Five principles apply throughout the application.

1. **Fly to every event.** Every launch starts with a flight through the Main scene from the current Atlas viewpoint to the event's spatial anchor. Playback waits for arrival.
2. **Allow three scene types.** A Main scene keeps the event in Atlas space. A Local scene takes over after arrival. A Hybrid scene supports continuous travel between Atlas space and a local representation in both directions.
3. **Make events quick to add.** Share the renderer, flight, playback, controls, persistence and cleanup. An event supplies its data, visual model and camera direction through reusable interfaces.
4. **Choose before building.** Apply the [scene selection rules](./PLAYABLE_CONTRACT.md#4-scene-selection) to each event and record the evidence. The launch surface never determines the type.
5. **Keep one interaction model.** Users launch, inspect, control time and camera, share and exit in familiar ways. Explain model limits and available actions without exposing implementation terminology.

The contract defines required behavior. [Scenario replay](./SCENARIO_REPLAY.md) describes the runtime and existing compatibility rules. Existing implementations can still have [coverage gaps](./PLAYABLE_CONTRACT.md#current-coverage).

## A scientific field from source to answer

For a working example, follow black-hole mass. [The catalogue](../src/features/cosmos/blackHoleCatalog.ts) supplies selected measurements. [The projection](../src/features/query/objectQueryDataset.ts) and [builder](../scripts/build-black-hole-query-catalog.mjs) produce a versioned pack under `public/catalog/query`. Other domains have their own adapters and provenance. [Scientific data contract](./QUERY_DATA_CONTRACT.md)

[queryCapabilities.ts](../src/features/query/queryCapabilities.ts) describes fields and operators. [queryEngine.ts](../src/features/query/queryEngine.ts) validates a QuerySpec and executes it. [queryWorker.ts](../src/features/query/queryWorker.ts) loads the selected pack, verifies its identity and hash, then returns result rows or a diagnostic. [The results component](../src/features/query/CatalogueQueryResults.tsx) presents rows and navigation actions. A record can be scientifically valid even when it has insufficient data for a flight target. [Mass filter and evidence tests](../src/features/query/blackHoleQuery.test.ts)

The [server-side AI endpoint](../tools/aiQueryPlugin.ts) calls the planner with [registered domain skills](../src/features/ai/querySkills.ts). The resulting plan uses the same validated execution path as manual queries. Add executor support, a source-backed example and a boundary test when introducing a new field. Localized messages belong to [presentation](../src/features/ai/aiQueryPresentation.ts) and the UI. [AI architecture and evaluation](../ai/AI_QUERY_ARCHITECTURE.md)

For the commands to run a change, see [Contributing](../CONTRIBUTING.md). For upstream notices, see [Third-party materials](./THIRD_PARTY.md).
