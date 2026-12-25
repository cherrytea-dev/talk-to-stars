# Product backlog

These are open problems, experiments and ideas. Priorities change as we learn from observations, user reports and contributions. They carry no release dates. For delivered features see [project status](./PROJECT_STATUS.md). To suggest a change or pick up a task, see [Contributing](../CONTRIBUTING.md).

## Browse by topic

- [Catalogues and performance](#catalogues-lod-and-performance) · [Extragalactic and cosmological scales](#extragalactic-and-cosmological-scales) · [Solar System](#solar-system-and-ephemerides)
- [Scientific and visual fidelity](#scientific-and-visual-fidelity) · [Camera](#camera-and-interaction) · [Labels and orientation](#labels-and-orientation) · [Object cards](#catalogue-and-object-card)
- [Queries and AI](#queries-sql-and-ai) · [Contributor experience](#repository-and-development-environment) · [Research](#research-with-no-selected-solution) · [Deferred ideas](#deferred-ideas)

## How to read an entry

Each ID describes an outcome or an epic with several related outcomes. P0 affects data quality or a critical workflow, P1 marks important work and P2 covers improvements. Research items need evidence or a decision. Deferred items are outside current work. Remove completed entries and record their outcome in Git and the relevant documentation.

## Catalogues, LOD and performance

### `CAT-001` — Gaia streaming hardening

**Status:** Open · **Priority:** P0

- Compare formats and decoding cost on one route under `RES-001`. Before extending the external Gaia DR3 geodist pack, measure cold and warm starts of the current pilot.
- Check persistent caching, cancellation and traffic limits during slow and fast pan/zoom. Measure TTI, CPU/GPU memory and frame time with `PERF-001`.
- Refine selection by photometry and screen density, per-source fade, hysteresis and stable dithering by `source_id`. Across tile boundaries preserve integrated flux and bright/selected stars without visible seams or flashes.

### `CAT-003` — Catalogue stars as navigation targets

**Status:** Open · **Priority:** P0

- Add published uncertainties, transit epochs and geometry for TRAPPIST-1. Reconstruct the plane orientation only to the extent supported by the data.

### `CAT-002` — Large catalogues of small bodies and satellites

**Status:** Deferred · **Priority:** P2

- Expand the full satellite population only inside L1 and load it lazily.
- Add a large asteroid/comet catalogue separate from statistical fields.
- Create a selectable mesh for an individual record only when needed.
- Promote a selected catalogue record from the aggregate/point layer to a full object.

### `EXO-001` — Confirmed exoplanet catalogue filters and updates

**Status:** Open · **Priority:** P1

- Add catalogue parameter filters to local search and verify coverage of identifiers, temperature and published uncertainties.
- Allow users to inspect differences and save accepted changes when refreshing the pinned NASA sample. Review new hosts, status changes, removals and ambiguous matches separately. `DATA-001` covers shared versioning and rollback.

### `DATA-001` — Updatable local catalogue snapshots

**Status:** Research · **Priority:** P1

- Define a shared ingestion contract: download → checksum → raw archive → normalization → validation → spatial/index build → immutable publication.
- Record upstream URL/query, release or snapshot time, retrieval time, source checksum, license/attribution, schema version, ETL version and final counts with every build.
- Build each new immutable snapshot alongside its predecessor. Switch the active alias atomically only after schema, data and regression checks.
- Allow the runtime and a shared URL to pin an exact snapshot ID so catalogue refreshes preserve saved scenes.
- Support incremental updates only when the upstream source guarantees stable identity and change semantics. Otherwise perform a verifiable full rebuild.
- Keep local raw/download caches outside Git and small fixtures with redistribution rights in the repository.
- Support `catalog list`, `catalog update`, `catalog verify`, `catalog activate` and rollback without manual symlink or manifest edits.
- Set separate retention policies and disk budgets for the source archive, normalized snapshot, runtime pack and test fixture.

**Acceptance:** Gaia and exoplanet datasets follow the same reproducible update workflow. The previous version remains available and the UI identifies the active snapshot.

### `DATA-002` — Names for local datasets, snapshots and runtime packs

**Status:** Research · **Priority:** P1 · **Related:** `DATA-001`

Define concise terms that distinguish the source, logical dataset and local build:

- **Source catalogue** — an authoritative external catalogue or service.
- **Atlas dataset** — a stable logical dataset and schema contract, such as `gaia-dr3-stars` or `nea-confirmed-exoplanets`.
- **Atlas snapshot** — an immutable local copy of a dataset at a specific upstream release/time.
- **Atlas pack** — a snapshot optimized for runtime, including tiles, indexes, overview and manifest.
- **Fixture** — a small test subset with a separate ID. Reserve “full snapshot” for the entire snapshot.

Proposed machine-readable scheme:

```text
dataset:  <provider>-<catalogue>-<scope>
snapshot: <dataset>@<release-or-UTC-date>+schema.<n>+etl.<hash>
pack:     <snapshot>+pack.<format-version>.<profile>
```

Examples for checking readability, path length and migrations:

```text
gaia-dr3-stars@dr3+schema.3+etl.a1b2c3
nea-confirmed-exoplanets@2026-11-01+schema.1+etl.d4e5f6
nea-confirmed-exoplanets@2026-11-01+schema.1+etl.d4e5f6+pack.1.web
```

The manifest stores these fields separately. The composite string is the canonical ID, and the individual fields retain provenance. Before adopting it, check collision rules, SemVer/release/date sources, filename portability and short user-facing names.

### `PERF-001` — Reference budgets by level

**Status:** Open · **Priority:** P1

Extend the [L1–L5 WebGL baseline](../reports/atlas-performance-baseline-2026-12-01.md) to L0, continuous transitions and production WebGPU. Measure the production bundle and worker traffic, then set per-level budgets from repeatable runs.

## Extragalactic and cosmological scales

For changes to L8–L11, use the [cosmology checks](./COSMOLOGY_VALIDATION.md) to verify survey coverage, model boundaries and round-trip flight.

### `EXG-001` — Refine Local Volume and Virgo/Fornax cluster data

**Status:** Open · **Priority:** P0

- Evaluate NED-LVS as a catalogue expansion source using the [source study](./EXTRAGALACTIC_SOURCE_PILOT.md). Match objects by stable ID and position. Record the source and center definition for extended objects.
- Seek individual distances and redshifts for the remaining Virgo/Fornax members. Disclose the method and uncertainty, distinguishing cluster means from individual measurements and direction-only records.
- Add subclusters and intracluster medium information at L7. Distinguish confirmed membership from proximity in the card and navigation.

### `EXG-002` — Extragalactic background and spatial tiles

**Status:** Open · **Priority:** P0

- Define the HEALPix + radial-bin contract.
- Use an external L4/L5 background free of the heliocentric Milky Way imprint.
- Keep L5 from going black. A distant catalogued/integrated extragalactic sky provides landmarks without implying a view of the Milky Way from the Solar System.
- Transfer light smoothly from aggregates to resolved galaxies without double-counting.
- Distinguish catalogue objects from statistical density in both rendering and picking.
- Disclose the provenance and composition of each aggregate tile.

### `ATLAS-001` — General level semantics and nested frames

**Status:** Open · **Priority:** P0

Extend the verified Milky Way L5→L4→L3→L2 route to a neighboring galaxy containing an identified system. Verify the active Navigator host, local coordinates, URL restoration and return to the parent at each step. Use the same navigation path for both galaxies. [Level contract](./ATLAS_LEVEL_CONTRACT.md)

### `EXG-003` — Navigate inside Local Group galaxies

**Status:** Open · **Priority:** P1

Extend the SMC pilot to RR Lyrae and other observed populations. For M31, M33 and the LMC, connect internal stars, clusters and star-forming regions at L3 within their galaxies' existing L4. Distinguish measured distance, sky direction and statistical depth. Open L2 only for an identified system. Verify lazy loading and spatial LOD on these catalogues.

### `EXG-004` — Scientifically grounded appearance of nearby galaxies

**Status:** Research · **Priority:** P1

- `EXG-004A` — Choose licensed survey mosaics and published structural models for M31, M33 and the LMC. Refine bars, dust and arm asymmetry using each galaxy's data. Verify a smooth transition from the observed projection to the modelled volume and measured internal populations, including the SMC.
- `EXG-GAS-001` — Build a separate sky map of the Stream, Bridge and LMC/SMC envelopes from the pinned [HI4PI snapshot](./MAGELLANIC_HI_SOURCE_PILOT.md). Color encodes velocity `v_GSR`, brightness encodes column density `N_HI`, and line-of-sight depth remains unknown.

### `GAL-001` — Explore the structure of the Milky Way

**Status:** Open · **Priority:** P1

- Check bar, bulge, thin and thick disk, dust, disk warp, arm pitch and arm width parameters against published constraints. Verify the interarm population and label reconstructed structures separately from observed stars.
- Complete the L4 route through Sgr A*, the bar, named arms, the solar neighborhood, clusters and nebulae. Verify that stops use the common coordinate frame and test the transition from a catalogue star to its L4 representation.

### `NEB-002` — Supernova remnant evolution and additional objects

**Status:** Research · **Priority:** P2

The first stage shipped in `0.27.0`: published SITELLE geometry and a linear reconstruction of expansion over 1054–2016 with independent time and exact final geometry. [Pilot contract](./CRAB_NEBULA.md). The current implementation uses the shared scenario runtime and Time panel. Nonlinear backward collapse of the source geometry guarantees outward expansion on playback. Relative radii and density vary, and velocity is anchored to the mean expansion of optical filaments. A model of the initial flash rises and fades on the shared clock while preserving the gas display colors. Physical history reconstruction, MHD and additional objects remain research tasks.

- Prepare the Cassiopeia A pilot using the published 3D reconstruction. Verify component coordinates, units, credits and epochs before importing the data. [Candidate comparison](./CRAB_NEBULA.md#next-remnant-pilot)
- The Crab explosion → expansion → reference snapshot reconstruction must match the pilot geometry exactly in its final frame.
- Disclose image epoch, historical supernova observation date, assumed expansion law and missing velocities/depth separately.
- Model the flash, emission changes, shell and pulsar separately. Animation must disclose the assumptions rather than imply that a unique event history has been recovered.
- Time controls for this reconstruction must leave the UI selection cursor pulse independent.

## Solar System and ephemerides

### `EPH-001` — Accurate satellite positions with Horizons/SPICE

**Status:** Open · **Priority:** P1

- Replace illustrative phases of key satellites with versioned Horizons/SPICE data.
- Keep external service requests out of the render loop.
- Store frame, time scale, kernel/data coverage and uncertainty.
- Add body-fixed frames, initial orientations and lunar librations.
- Keep the `Illustrative phase` label visible until these data are ready.

### `SOL-001` — Heliosheath and observed comets

**Status:** Open · **Priority:** P2

- Interactive heliosheath cutaway with interstellar flow direction and a legend.
- Observed long-period comets in a separate catalogue layer.
- Keep the probabilistic Oort Cloud an inferred field without identifying its samples as known objects.

### `SOL-002` — Extend the Human-made layer

**Status:** Open · **Priority:** P2

Add the Roadster as a catalogued human-made object with a verifiable trajectory and a clean model of the car or car with Starman, excluding the second stage and adapter. Use a symbol/impostor at distant LOD and a simplified model on approach.

- The main asset candidate is [2008 Tesla Roadster by the 86 guy](https://sketchfab.com/3d-models/2008-tesla-roadster-317dabbe5e824948a92091f7bd39c2de), `CC BY`. Decimate the original ~502k triangles and adapt the open cabin.
- If necessary, model Starman separately as a simplified mannequin. Exclude the existing SpaceSim kit because of its `CC BY-NC-SA` terms.
- Use JPL Horizons target `-143205` for the trajectory and omit the decorative second stage and payload adapter.

### `ORBIT-001` — Adaptive, readable orbits

**Status:** Open · **Priority:** P1

- Extend adaptive guide tessellation from Solar System orbit lines to appropriate stellar and exoplanet guides.
- Always derive the position and orbit line from one model and the same Visual transformation.
- Add regression scenes for bright/dark skies and key satellite systems.

## Scientific and visual fidelity

### `COMPACT-001` — Compact-object visibility at L2

**Status:** Research · **Priority:** P2

Compare the existing Visual overview with a minimum screen radius for a black hole or neutron star. Check whether a visitor can distinguish the object from a donor, disk or pulsar beam before selection and during approach. Record thresholds or reasons to keep the current size. Preserve scientific sizes and event-horizon values.

### `LAB-002` — Compare Crab replay treatments

**Status:** Open · **Priority:** P2

Compare the flash, expanding gas and emergence of filaments at the same epoch and viewpoint. Evaluate legibility after the glare and the transition to the measured SITELLE geometry separately.

### `LIGHT-001` — Physically interpretable lighting, shadows and eclipses

**Status:** Open · **Priority:** P1

- Make the Sun a physically interpretable light source.
- Model mutual body shadows, solar/lunar eclipses and ring shadows.
- Scale quality with Atlas level and performance budget.
- Scientific must avoid decorative light that changes the scene's meaning.

### `RING-001` — LOD and optical properties of planetary rings

**Status:** Open · **Priority:** P2

Check the transition from an integrated band at a distance to individual structures on approach for all four giant planets' rings. Refine optical depth, dimensions and inclinations from the sources. Continue to disclose enhanced brightness and width for narrow rings. `LIGHT-001` covers mutual shadowing. [Current ring models](../VISUAL_CONTRACT.md)

### `ATM-001` — Atmospheres and solar layers

**Status:** Open · **Priority:** P2

Refine scattering parameters for Venus, Mars, Titan and the gas giants. Disclose assumptions for each body. Check how the solar photosphere, chromosphere and corona fit together across scales, their visibility controls and the effects budget at each Atlas level.

### `STAR-001` — Close-range photosphere calibration

**Status:** Open · **Priority:** P1

Calibrate limb darkening and selective glow in the shared procedural photosphere. Compare limb, brightness and detail for the Sun, Proxima and a hot blue star in Visual and Scientific. Measure close-range GPU cost. [Current photosphere contract](../VISUAL_CONTRACT.md)

### `SKY-001` — High-resolution sky

**Status:** Open · **Priority:** P2

- Benchmark performance before replacing the blurred 2K map with a 4K/8K or tiled representation.
- Preserve scientific orientation, photometric continuity and licenses.
- Separate Milky Way light/dust, foreground sources and the extragalactic background for correct L3→L5 blending.

### `ASSET-001` — Body surface audit and progressive LOD

**Status:** Research · **Priority:** P2

- Evaluate licensed Visual maps for Mercury, Mars, Saturn/rings, Uranus and Neptune, along with Earth layers.
- Check Uranus separately. The current `solar-system-scope-uranus-2k` is nearly uniform. Compare the source map, lighting/color pipeline and moderate contrast enhancement. Preserve the planet's genuine low contrast and avoid adding fictitious storms or bands.
- Verify both modes against the canonical table and disclose map provenance according to the [visual contract](../VISUAL_CONTRACT.md).
- For new maps, verify the source, author, license, projection, resolution, processing and allowed modes in the manifest. Check rights and attribution for Solar System Scope and other third-party materials, and implement visual effects in the project's own code.
- Consider Planetary Visions only after obtaining written permission to copy, modify and distribute the specific maps. Current published copyright terms preclude using that site as an automatic fallback.
- Retain 2K as the baseline. Load 4K/8K only for a selected nearby body within a GPU-memory budget.
- Produce fixed quality and performance comparisons before bulk replacement.

### `PROV-001` — Per-parameter provenance

**Status:** Open · **Priority:** P1

- One object may have an Observed position, Derived distance and Illustrative appearance.
- Show source, dataset version, epoch, uncertainty and transformations for each parameter in the card.
- Use color, shape/pattern and a legend as redundant cues for accessibility.
- Keep aggregates distinguishable from individual objects.
- Link the primary NASA/ESA/JPL source or catalogue publication to the specific value or visual layer. Wikipedia can provide an additional reference.

## Camera and interaction

### `CAM-001` — Undo/redo action history

**Status:** Open · **Priority:** P1

- Extend the desktop selection and Fly to history to camera mode, scale/layer toggles and snapshot restoration.
- Combine continuous WASD/drag frames into one logical action.
- Undo may restore a cancelled asynchronous request only when a valid snapshot is available.

### `CAM-002` — Educational cutaway for body interiors

**Status:** Deferred · **Priority:** P2

The normal camera stays outside opaque bodies and photospheres. An interior view requires a separate educational cutaway that the user explicitly enables, with distinct semantics and sources.

## Labels and orientation

### `LABEL-001` — Advanced label decluttering

**Status:** Open · **Priority:** P1

Solar System and exoplanet labels use local screen budgets. Selected and hovered targets take priority. Ordinary labels stay at their anchors and disappear on overlap. Remaining work includes dense catalogue query layers.

- Add leader lines for labels displaced by a limited amount.
- Extend the label fade and slot hysteresis from highlighted figures to dense catalogue query layers.
- Keep behavior stable for a very dense query ResultSet.

### `ORIENT-001` — Celestial landmarks and coordinate aids

**Status:** Open · **Priority:** P2

- Place sparse arrows toward actual sky regions. Avoid suggesting that XYZ axes correspond to six particular constellations.
- `CONST-001` covers the separate constellation layer. This item covers general landmarks, coordinate grids and directions.
- Provide a line to the selected target and a local coordinate grid. Avoid a permanent web of lines from the Sun to every star.
- Keep the ECLIPJ2000 triad in the technical layer.

### `CONST-001` — Multiple HIP systems and constellation navigation

**Status:** Open · **Priority:** P1

- Check the spatial line figure at the L3→L4 handoff after the verified Sagittarius route through L3.

### `TIME-001` — Stellar time

**Status:** Open · **Priority:** P2

Model proper motion and radial velocity from the catalogue epoch. Support rates of centuries/millennia per second. Show the extrapolation horizon and uncertainty, keeping the planetary and stellar clocks distinct.

## Catalogue and object card

### `CARD-001` — Body size comparisons

**Status:** Open · **Priority:** P2

Extend Earth comparisons to comets of known size.

## Queries, SQL and AI

See [the local query engine](./QUERY_ENGINE.md) for implemented behaviour and [extension criteria](./QUERY_EXTENSIONS.md) for proposed capabilities.

### `QUERY-005` — Queries about multiple systems, black holes and pulsars

**Status:** Open · **Priority:** P1

- Complete the remaining query families on physical system composition: nested hierarchy shape, links to planets and component measurements, pulsar membership and radio-only classification. Account for source completeness when counting distinct systems.
- Extend the ATNF import with PB/BINCOMP/M2/A1 fields, references and qualifiers. Verify companion relationships for Cygnus X-1, V404, J0737-3039A/B, J0437 and known pulsar planet hosts. Keep unknown membership and disputed classifications explicit.
- For each extension, check a direct query and AI plan against the same source sample, then verify the ResultSet, available navigation, aliases, ambiguity, data gaps and conversational follow-ups. [Cases](../ai/QUERY_CASES.md) · [Multiple-system contract](./MULTIPLE_SYSTEM_QUERY_CONTRACT.md) · [Architecture](../ai/AI_QUERY_ARCHITECTURE.md)

### `QUERY-003` — Scientific contract and query adapters

**Status:** Open · **Priority:** P1

Extend the minimal [QUERY_DATA_CONTRACT.md](./QUERY_DATA_CONTRACT.md) to galaxy science adapters, compatible reference quantities, per-value provenance, uncertainties, limit qualifiers and subsequent stellar fields. Keep half-light radius distinct from A26 diameter, H I mass distinct from stellar/total mass, and display fallbacks distinct from scientific measurements. Address reference-case data gaps through a versioned registry and source checks. `QUERY-005` and [QUERY_CASES.md](../ai/QUERY_CASES.md) cover new compact-object/multiple-system cases and fields.

### `QUERY-001` — Typed query foundation

**Status:** Open · **Priority:** P1

Remaining work beyond [QUERY_ENGINE.md](./QUERY_ENGINE.md) includes an independent named SceneLayer with hide/show/style/remove operations, a shared registry for multiple datasets, existing filters on a common AST, detailed field coverage and row lineage, browser memory/latency profiling, and a comparative DuckDB-Wasm prototype before choosing the final engine. Distinguish complete execution, page limits, scientific coverage and 3D navigation availability.

### `QUERY-004` — External enrichment by coverage

**Status:** Open · **Priority:** P1

Add a source capability registry, local-only/enrichment/expanded scopes, bounded transports, normalization, crossmatching, immutable query snapshots, cache/overflow handling and clearly identified partial results. The first source is NASA. Preserve the distinct semantics of `sy_pnum` and Atlas system counts. Follow it with one galaxy enrichment using a verified mass or size definition. An empty result alone is insufficient reason for an external request. Reuse `DATA-001` and the existing refresh/admission workflow. Preserve the active pinned snapshot during enrichment.

### `QUERY-002` — SQL/ADQL interface

**Status:** Open · **Priority:** P1

Provide a safe subset of SQL/ADQL, a schema browser, a virtualized table, examples and “Show in scene”. Include the exoplanet dataset for the primary demo query.

### `AI-001` — Natural language to a validated query

**Status:** Open · **Priority:** P1

Expand evaluation of multi-step dialogues and clarifications to a separate held-out set. Score result correctness and response language separately. Verify provider errors, dialogue budgets and query reproduction with a pinned snapshot. Complete the provider abstraction and verifiable camera actions from the allowlist. Add capabilities through the existing validator and ResultSet. [Current chat capabilities](../ai/AI_QUERY_CHAT.md)

### `ALPHA-001` — Public-alpha hardening

**Status:** Open · **Priority:** P1

A new visitor can complete a flight, find an object and inspect its source without guidance. Verify keyboard navigation, loading, cancellation, recovery from missing datasets and the WebGL fallback. Check that the base atlas remains usable when a secondary request fails. Verify the data manifest, credits and documented limitations. Reproduce the production build and exercise the critical route on the reference device.

## Repository and development environment

### `OSS-001` — Open Atlas development

**Status:** Open · **Priority:** P1 · **Type:** Epic

Test the [contributor guide](../CONTRIBUTING.md) and [architecture map](./ARCHITECTURE.md) with two independent contributions: a scientific object and a translation of a user workflow. Simplify repeated steps and verify the improvements with the next contributor.

### `OSS-002` — Show the atlas in motion in the README

**Status:** Open · **Priority:** P2

Capture three short, seamless loops from the running atlas. Lead with a continuous flight from Earth beyond the Solar System. Show gravitational lensing during a black-hole flyby and the flash and expansion of the Crab Nebula in two further clips. Add one still showing AI chat, the results table and the selected object together.

Aim for 6–10 seconds per loop. Compare animated WebP and GIF on the same footage for gradient quality, file size and playback in the GitHub README. Keep the scene faithful to the application, omit promotional overlays and give each example useful alt text. Check that the README stays readable with images disabled and loads comfortably on mobile.

## Research with no selected solution

### `RES-001` — Payload format for large tile collections

**Status:** Research · **Related:** `CAT-001`

Compare a custom packed binary format, Arrow and Parquet-to-client on decode time, size, random access, ease of versioning and browser memory. Base the decision on the reference benchmark.

### `RES-002` — Appearance of the unresolved extragalactic sky

**Status:** Research · **Related:** `EXG-002`

Determine which survey maps can serve as backgrounds, how to subtract materialized Local Group objects and how to label wavelength/false color. Require provenance for background imagery.

## Deferred ideas

- User accounts and an admin console.
- VR/gamepad and full mobile parity.
- Simulating the Sun's explosion or a galaxy collision as a physically accurate prediction of the future.
- Universal ingestion of all astronomical catalogues.
- Provisioning the Google Cloud production backend before a locally stable alpha.
