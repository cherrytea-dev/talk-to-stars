# Talk to Stars implementation plan

> This document sets the order of upcoming milestones, their dependencies and their acceptance criteria.
>
> It answers **“What do we build next, and why in that order?”** See [PROJECT_STATUS.md](./PROJECT_STATUS.md) for what works today and [PRODUCT_BACKLOG.md](./PRODUCT_BACKLOG.md) for individual open tasks.

## Development strategy

Each milestone should end with a working local browser demo that someone can check by hand. We are developing a single continuous atlas in this order:

1. Stable flight and faithful scale.
2. Real catalogues and dynamic LOD.
3. A continuous, verifiable route to L11.
4. A minimal shared query pipeline for real questions, with the first end-to-end table↔scene workflow.
5. An early AI pilot that produces a verifiable AST independently of the SQL editor.
6. Additional data and sources, user-facing SQL/ADQL and a mature AI workflow on the same pipeline.

This ordering keeps visual progress tangible and makes errors in coordinates, data and UI visible before adding AI or infrastructure.

[QUERY_AI_PLAN.md](../ai/QUERY_AI_PLAN.md) details the scientific contract, audit of existing models, local-first policy, stages and acceptance criteria. The audit and a small query prototype can start with stable stellar/galaxy snapshots while cosmology schemas are still in development. L10/L11 have separate release criteria.

## Open development

External contributors should be able to change any part of Atlas and demonstrate the result. Possible contributions include fixing a label, adding an object, translating the UI, designing a visualization, supporting a scientific query or changing the engine itself. Contributors can start with the existing repository structure. This preparation runs alongside product milestones. Publication readiness falls under `ALPHA-001`. The stages below belong to epic `OSS-001` in the [backlog](./PRODUCT_BACKLOG.md).

### 1. Give contributors a short path from the README to a first change

The [contributor guide](../CONTRIBUTING.md) takes a contributor from installation to a verifiable search change. A clean copy passed the local startup check without an AI key, an alias unit test and a Chromium search check. An independent external contribution is still an acceptance criterion for the epic.

### 2. Map the architecture through real changes

The [architecture map](./ARCHITECTURE.md) traces an object from source to saved link, a camera action from UI to engine and a scientific field from catalogue to query result. Each route identifies the source files, contracts and nearest tests.

### 3. Test the structure with two independent contributions

The pilots can run in parallel once the initial map is ready. For each pilot, record what the contributor could find independently, where data had to be duplicated and which conventions were missing.

| Pilot               | Proposed scope                                                                                                                                                                                                                                        | Verification                                                                                                                                                                                                 |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Pillars of Creation | Add an object with a stable ID, sky region, image source, author credit and terms of use. Explain what the image shows. For a volumetric view, document the source of depth information or the model assumptions separately.                          | Search finds the object, a saved link opens it, and its card gives the image provenance. The representation matches the available data.                                                                      |
| Multilingual UI     | Support one complete search → select object → inspect card workflow in two languages. Extract its strings, support language selection and number formatting, and define a fallback for missing translations. Preserve catalogue names, units and IDs. | The same link opens the same object in either language. Labels and formatting change while source values agree. Another translator can add the workflow by supplying resources and registering the language. |

### 4. Simplify repeated work and verify the next contribution

Use the pilots to identify a specific decision authors had to repeat. If search and the object card duplicate an ID and source, give both one typed record. If several screens independently format the same quantity, share the formatter. When adding a geometry type, keep its creation, update and disposal in a rendering module connected to the existing camera and clock. Contributions that change core behavior can edit the core directly.

Document each public extension interface with a working example and a focused test. For persisted IDs and links, describe compatibility when the interface changes. Base a shared package format or external SDK on actual consumers. **Acceptance:** a different author adds the next object or language using the example, and a reviewer verifies it through the normal Atlas entry point. Record unnecessary steps in the backlog.

### 5. Prepare the public source repository

The project's original code uses the [MIT license](../LICENSE). The snapshot and history have been audited locally, and a clean copy has passed the startup check. The public repository will start with a new root commit made from the approved files of a verified local commit. The current Git history stays private. At the later release check, apply the per-material decisions to the export and test that exact tree. [Third-party materials](./THIRD_PARTY.md) · [Results and verification procedure](../reports/open-source-readiness-2026-11-30.md)

## Product principles

- **One world.** Visual and Scientific use the same centers, coordinates and orbits. Only the disclosed display transformation changes.
- **Scientific integrity.** Label observed, derived, inferred, simulated and illustrative data wherever they appear together.
- **Semantic zoom.** Atlas level controls data selection, UI, picking and detail. All adjacent levels use the overlap contract in [ATLAS_TRANSITION_ARCHITECTURE.md](./ATLAS_TRANSITION_ARCHITECTURE.md).
- **Progressive disclosure.** Load only the scale, region and photometric detail the device needs.
- **Reproducibility.** Persist or show dataset version, coordinate frame, epoch, units, provenance and query state.
- **Local verification.** Before public alpha, the application must run reliably on a local machine without accounts, an admin console or a mandatory cloud backend.

## Milestone sequence

| Milestone | User-visible outcome                                                                             | Dependency                                   |
| --------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| `0.18.0`  | L8 Laniakea and a reproducible L9 nearby cosmic web foundation                                   | Completed L7 in `0.16.0`                     |
| `0.19.0`  | Shared multiple-system catalogue and S-stars around Sgr A*                                       | Completed catalogue runtime                  |
| `0.20.0`  | Barycenter navigation, Gaia identity and structure inspection                                    | Completed catalogue runtime                  |
| `0.21.0`  | 40 Sgr A* records, published orbits and S111 inspection                                          | Completed catalogue runtime                  |
| `0.21.1`  | Corrected full 3D census of the Local Volume and Local Group                                     | Patch to `0.21.0`                            |
| `0.22.0`  | Virgo/Fornax in 3D, individual SBF distances and first query Worker                              | Shared galaxy renderer and catalogues        |
| `0.23.0`  | Early OpenAI query chat, live evaluation and limited galaxy detail rendering                     | First query Worker in `0.22.0`               |
| `0.24.0`  | Crab Nebula / M1 catalogue entry, volumetric flyaround and provenance                            | Shared atlas renderer and Navigator          |
| `0.25.0`  | 12 black holes with galaxy hierarchy, approaches, models and precise URL state                   | Verified catalogue runtime                   |
| `0.26.0`  | 354 compact systems, black-hole companion links and neutron-star import                          | Shared catalogue runtime and topology        |
| `0.27.0`  | Independent Crab expansion timeline for 1054–2016 with saved phase                               | Published SITELLE geometry                   |
| `0.28.0`  | Shared query registry, English domain skills and AI search across 29 black-hole objects          | Existing query Worker and catalogue adapters |
| `0.29.0`  | Multiple systems and pulsars in AI chat, stellar photospheres and approach to the 3C 273 nucleus | Shared query Worker and galaxy renderer      |
| `0.30.0`  | Banded brown-dwarf atmospheres, orbits and scale guides at L2/L3                                 | Local stellar scenes                         |
| `0.31.0`  | Guided flights, Roche donor inspection, stellar rotation and system labels                       | Atlas navigation and resolved stars          |
| `0.32.0`  | Firebase Hosting for the atlas, separate AI and Gaia services, and Solar System trajectory replays | Hosted atlas |
| `0.33.0`  | Touch flight controls, mobile fullscreen and comparison of Mercury impact simulations | Mobile Atlas and Visual Lab |
| `0.33.1`  | Adaptive resolution, progressive orbit updates, touch roll and expanded mobile view | Atlas performance patch |
| `0.34.0`  | STORM 58 planetary host and three candidate exomoons | JWST transit model and candidate navigation |
| `0.35.0`  | Recent discoveries with seven interactive 3D events | Source-linked models and catalogue flights |
| `0.36.0`  | Expanded discoveries, Playable, Gaia binaries and black hole shadows | Updated catalogue and query packs |
| `0.37.0`  | Four interactive astronomy events in Playable | Shared Atlas clock and camera |
| `0.38.0`  | L10 flight through the evolving-web model with a separate DESI light-cone overlay                | Reproducible L9 foundation                   |
| `0.39.0`  | L11 reveals the full past light cone, CMB and observable horizon                                 | Verifiable L10 survey cone                   |
| `0.40.0`  | Query foundation, registry and reproducible SceneLayers                                          | Validated schemas of selected datasets       |
| `0.41.0`  | Read-only SQL/ADQL, results table and “show in scene”                                            | Query AST and ResultSet from `0.40.0`        |
| `0.42.0`  | Mature AI workflow, conversational clarification and regression evaluation                       | Query foundation and early AI pilot          |
| `0.43.0`  | Locally stable public alpha ready for a separate deployment decision                             | Complete end-to-end product                  |

`0.19.0`, `0.20.0`, `0.21.0`, `0.23.0`, `0.24.0`, `0.25.0`, `0.26.0`, `0.27.0`, `0.28.0`, `0.29.0`, `0.30.0`, `0.31.0`, `0.32.0`, `0.33.0`, `0.34.0`, `0.35.0`, `0.36.0` and `0.37.0` deliver completed Atlas capabilities independently of the open L10/L11 release criteria. That work remains open. The early AI pilot and first supernova remnant shipped separately. The current L10/L11 targets are `0.38.0` and `0.39.0`.

Small fixes between milestones receive patch versions. Select them from [PRODUCT_BACKLOG.md](./PRODUCT_BACKLOG.md) according to risk and dependencies while keeping the next verifiable scale moving.

The `0.9.1–0.9.3` sections below preserve the historical scope of Atlas work partly combined into `0.10.0`. Their outstanding items live only in the backlog. These historical labels do not designate future SemVer releases.

## `0.9.1` — catalogue hardening and the extragalactic spatial layer

### Outcome

L5 expands beyond its original five curated objects. The atlas gains an extensible Local Group and distant-sky catalogue that distinguishes real records, aggregates and statistical backgrounds.

### Part A — Gaia streaming hardening

- Replace inspectable JSON leaf payloads with a packed binary format if benchmarks show an improvement.
- Add a cone/spatial API over the versioned catalogue.
- Introduce persistent caching, cancellation and explicit rate and data budgets.
- Fade each source over time with hysteresis and stable hashing/dithering.
- Build ten strictly nested LOD grades per spatial node and share a single limit of 10 000 resolved sources across visible nodes.
- Store full Gaia/Bailer-Jones inputs and derived packs outside Git. Publish only versioned packed tiles and their manifest to the app.
- Pilot the contract on the official Gaia Sky DR3 Small binary octree (8.2 million sources), then use the same importer for DR3 geodist (1.465 billion) with the same runtime API.
- Preserve integrated flux in the aggregate layer when thinning faint sources.
- Eliminate visible tile seams. Tile boundaries should affect loading only.
- Record CPU, GPU, memory, network and time-to-first-interactive-frame budgets.

### Part B — Extragalactic catalogue

- Use the source hierarchy in `EXTRAGALACTIC_SOURCE_PILOT.md`. Identity, membership, distance and morphology may come from different authorities.
- Extend the Local Group with real dwarf galaxies and their provenance.
- Add the types `galaxy`, `galaxy group`, `cluster` and `survey aggregate`.
- Distinguish direct distances, redshift-derived distances and unknown radial coordinates.
- Prepare a reproducible fixture from NED/VizieR or another primary catalogue.
- Define the first HEALPix + radial-bin tile contract.
- Add an external background free of the heliocentric Milky Way imprint.
- Resolve individual galaxies from their aggregate without counting their light twice.
- Show separate counts in Technical for catalogue records, aggregates and model samples.

### Scientific constraints

- An object with an unreliable third coordinate cannot be plotted as a precise 3D point.
- Identify a procedural light profile as a display reconstruction, distinct from an observed map of a particular galaxy.
- A spatial aggregate describes the integrated light of real records. Keep individual galaxy names attached to their own records.
- Preserve the method and uncertainty for every distance transformation.

### Acceptance criteria

- Fly Sun → L4 → M31 → expanded L5 → Sun without a reload.
- Fast pan/zoom shows no rectangular seams, flashes or gaps.
- Memory stabilizes after repeated flights.
- Bright and selected sources survive tile changes.
- Disabling reconstruction leaves real catalogue objects visible.
- The card distinguishes measured distances, redshift-derived distances and unknowns.
- Record performance budgets for the reference route.
- The full release checks pass locally.

## `0.9.2` — A general Atlas and explorable stellar systems

### Outcome

L2–L5 apply beyond the Solar System and the Milky Way. Users can select a real streamed star, open a known stellar system, explore our Galaxy's structure and see how a constellation projected from Earth resolves into a 3D arrangement of stars.

### Work

- Introduce a host-frame chain and general level names.
- Compute L4↔L5 relative to the center of the current galaxy.
- Support catalogue-star picking and promotion without an individual mesh per point.
- Implement TRAPPIST-1 as the first end-to-end example of an external L2.
- Verify the general multiple-star contract with `MULTI-001`: Kepler-16 A/B orbit a barycenter and Kepler-16 b follows a circumbinary orbit.
- Add constellation figures with their provenance and cultural tradition.
- Replace the flat Milky Way profile with a barred-spiral reconstruction and add a journey through real objects.
- Implement the first L5→L4→L3 route into one neighboring galaxy, preserving unknown line-of-sight depths.

### Existing end-to-end pilot

Before the full milestone began, the working tree demonstrated the main `CAT-003` behaviors. A cached screen grid lets the user pick a resident Gaia point and promote it to a pinned navigation star without creating thousands of meshes in advance. The URL restores its source, astrometry and full host chain locally. TRAPPIST-1 opens as a distinct L2 with seven confirmed planets. `MULTI-001` extends the contract to Kepler-16. Two stellar components orbit their barycenter, and the circumbinary planet uses their common center and receives light from both stars. Camera and Technical already show the general `galaxy group → galaxy → stellar neighbourhood → stellar system` chain. A separate Visual Lab scene tests the next scale with 15 UNGC galaxy anchors and two L7 gateway clusters, preserving J2000 directions and radial distances. This runtime pilot precedes integration with Atlas semantic zoom. Acceptance of `0.9.2` still requires real frame transforms for a neighboring galaxy, a benchmark on a catalogue larger than the current snapshot, uncertainties and transit geometry, and a fully automated round trip.

### Acceptance criteria

- Fly `Sun → streamed Gaia star → TRAPPIST-1 system → Milky Way → LMC/M31 → back` without a reload.
- Orbiting the Milky Way leaves LOD independent of distance to the Sun.
- Tile changes preserve the selected catalogue star.
- The constellation is visible from Earth and at its real 3D positions at L3/L4.
- Provenance distinguishes real records, derived morphology and illustrative surfaces.
- The full release checks pass locally.

## `0.9.3` — L6–L11 and cosmological context

### Outcome

Users can fly from the Local Group to clusters, large-scale structure and the edge of the observable universe. The representations make the distinction between schematics, statistical reconstructions and photographically accurate 3D maps clear.

### Work

- Implement levels in the order specified by the [L0–L11 scientific contract](./ATLAS_LEVEL_CONTRACT.md): the existing L6 Local Volume and L7 galaxy cluster scale, then L8 supercluster basin, L9 nearby cosmic web, L10 cosmological survey / evolving web and L11 observable universe / past light cone.
- Extend L7 in an observer-centered volume of nearby clusters. The Local Volume provides context, and Virgo/Fornax are neighboring selectable structures with independent cluster hosts.
- Use the existing bright/high-confidence VCC/FCC pilot for further L7 enrichment, Laniakea as the first L8 host, the low-redshift 2MRS volume as the L9 pilot, one pinned DESI survey light cone as the L10 pilot and an observer-centered CMB/light-cone representation as the L11 pilot.
- Implement semantic zoom across L5→L6→L7→L8→L9→L10→L11 with hysteresis.
- Connect every boundary from L5 to L11 through a common `AtlasTransition`. Keep neighboring layers on the shared blend state.
- Show redshift and lookback time together with the conversion method.
- Show the cosmic web as an explicitly inferred/statistical volume. Reserve individual object identities for known bodies.
- Describe the observable horizon as an informational limit and avoid rendering a physical wall.
- Place the CMB in its own scientific false-color layer with a legend.
- Disallow an external view from “outside the observable universe”. Describe the sphere's center as the observer's location without implying a physical center of the entire universe.
- Align units, breadcrumbs and scale bars at every level.
- Extend the existing Earth → Milky Way → Local Volume → Virgo/Fornax route through Laniakea → nearby cosmic web → evolving survey web → observable universe.

### Acceptance criteria

- One route traverses L0→L11 and back within the same application.
- Each scale identifies its distance unit, Atlas level and data type.
- Redshift is never presented as an independent precise distance.
- Distinguish the inferred cosmic web visually and semantically from catalogued galaxies.
- Zooming back in reliably restores local levels.
- Transitions from L5 to L11 satisfy the invariants and focused checks in [ATLAS_TRANSITION_ARCHITECTURE.md](./ATLAS_TRANSITION_ARCHITECTURE.md).
- The external background is free of a spurious heliocentric Milky Way image.

## `0.18.0` — L8 supercluster basin and L9 foundation

### Outcome

The user continues from the Local Volume and Virgo/Fornax to an observer-centered large-scale basin. The presentation makes clear that Laniakea and its flow field are a reconstruction, without implying a solid object or a photographically exact 3D map.

### Scientific contract

- Laniakea is an **inferred watershed / basin of attraction** in a reconstructed peculiar-velocity field. Its representation implies neither a gravitationally bound solid body, a photographic volume nor a complete galaxy census.
- Streamlines are integral curves of the reconstructed present-day velocity field. They do not predict the trajectories of individual galaxies. Animation can reveal field direction without suggesting accelerated physical time.
- Catalogued CF4 galaxies/groups, reconstructed velocity/density cells, the basin boundary and the aggregate host have distinct entity types, provenance and picking behavior. The input record count does not establish how many galaxies lie inside Laniakea.
- The boundary depends on the source release, adopted `H0`/`h`, smoothing, coverage and reconstruction method. Show a translucent outline or uncertainty mask. Avoid an opaque shell.
- Convert explicitly between source units `km/s`, `Mpc h⁻¹`, `Mpc` and scene units. Store the original unit, value of `h`, conversion formula and chosen canonical unit in the snapshot.
- Record the supergalactic Cartesian frame, origin, handedness and axes in the manifest. Check the transformation into the current scene with reference points and round trips.
- Visual and Scientific use one geometry and snapshot. Visual can adjust the palette and sampling density while preserving the boundary, flow direction and positions of structures.
- When the source lacks a quantitative uncertainty grid, disclose the actual coverage, mask and resolution limits in the UI. Do not interpret opacity as posterior confidence.

### Source hierarchy and acceptance

The first production pilot uses these distinct sources:

1. [Cosmicflows-4](https://arxiv.org/abs/2209.11238) provides observed distance/group records and the basis for peculiar velocities. These can serve as sampled tracers. They do not on their own define a 3D field or the boundary of Laniakea.
2. [Dupuy & Courtois 2023](https://doi.org/10.1051/0004-6361/202346802) is the main candidate for the reconstructed velocity field, watershed labels, attractor and contemporary CF4-based Laniakea geometry.
3. [Tully et al. 2014](https://doi.org/10.1038/nature13674) is a methodological and historical reference. Keep its CF2 geometry separate from the CF4 release.

Before writing production code, run a read-only source pilot analogous to the extragalactic pilot:

- Record the authoritative URL, publication/DOI, license and terms, retrieval date, original filenames, byte size and SHA-256.
- Verify that numerical grids, labels and field products are available. Screenshots, video frames and illustrations in the paper cannot serve as the scientific data asset.
- Record grid dimensions, voxel spacing, axes and order, origin, source units, `H0`/`h`, smoothing and reconstruction method, mask and sentinel values.
- Check the published volume, bounding extent, attractor position and several reference slices without manual fitting.
- Check the license and redistribution rights for derived binary packs independently.
- If the numerical product cannot be reproduced or redistribution rights are missing, keep L8 as research in Visual Lab, outside the main Navigator.

Record the decision in `scripts/data/laniakea-source-pilot/manifest.json` and `audit.json`. Keep raw sources outside Git. Commit only a small audit fixture, the manifest and permitted versioned derivative packs.

### Architecture

L8 is a separate feature, coordinated by `FlightLab`:

| Area                                                 | Planned responsibility                                                                                                                      |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/build-laniakea-snapshot.mjs`                | Deterministically validate the source manifest, convert numerical grids and build versioned, hashed packs without implicit network fetches. |
| `src/features/cosmology/superclusterBasinCatalog.ts` | Typed aggregate host, attractor, named structures, provenance and references to immutable pack metadata.                                    |
| `src/features/cosmology/supergalacticCoordinates.ts` | Pure SGX/SGY/SGZ ↔ canonical scene/ICRS transforms with explicit units, origin and handedness.                                              |
| `src/features/cosmology/superclusterBasinLod.ts`     | Pure density/flow/boundary LOD policy, budgets and stable sampling independent of renderer state.                                           |
| `src/engine/rendering/SuperclusterBasinLayer.ts`     | Camera-relative GPU resources, visibility weights, labels and pick proxies. Atlas level logic stays in the shared level policy.             |
| `src/features/atlas/atlasLevels.ts`                  | The new adjacent level, shared L7↔L8 metric, `AtlasTransition` and semantic hysteresis.                                                     |
| `src/features/atlas/atlasHostChain.ts`               | Optional `superclusterBasinId` appended to the URL encoding, with support for legacy 4/5-field links.                                       |
| Navigator / Object card / telemetry                  | Distinguish the catalogue, inferred field and aggregate host. Show users the provenance, units, resolution and limitations.                 |

Keep binary packs outside the main JavaScript bundle. Use a small, inspectable manifest. Lazily load density, velocity and basin-label payloads under a versioned cache key and cancel pending loads on zooming back in. The GPU receives camera-relative `Float32` data. Compute source coordinates and the camera origin on the CPU with sufficient precision.

### Domain entities and provenance

- `SuperclusterBasin` is the selectable aggregate host `laniakea` with `Inferred` status, a framing extent and a card. It has no body mesh and does not participate in a physical cluster-in-cluster hierarchy.
- `FlowFieldCell` / packed field sample is an inferred reconstruction that supports scientific inspection by stable cell ID. Exclude it from catalogue record counts.
- `BasinBoundary` is a derived watershed label or contour at the source resolution, without mass, surface or collision volume.
- `FlowTracer` is an optional observed CF4 galaxy/group record with a distance method and uncertainty. Avoid bulk materialization on the first frame and preserve the existing L7 VCC/FCC records.
- `AttractorMarker` and neighboring named structures are derived annotations linked to the same reconstruction release.
- Existing `ClusterScaleStructure` objects and their members remain L7 entities. At L8 they follow the `persist/dim` policy and retain their IDs, selection and higher picking priority over the underlying field.

### Canonical L7↔L8 boundary

Use one monotonic physical transition metric, `viewCoverageMpc`: the transverse extent of the observer-centered region covered by the current frustum on the reference plane. It accounts for FOV and is independent of network payload readiness. Raw camera distance, layer opacity and selection of Virgo/Fornax cannot independently switch levels.

Before setting constants, use a separate Visual Lab calibration on the reference route `Local Volume → Virgo/Fornax context → Laniakea framing` to measure:

- The start of blending, when L7 cluster scale remains readable and flow context begins to aid orientation.
- The end of blending, when the L8 density/flow representation stably covers the frame.
- Nested enter/exit thresholds for semantic hysteresis.
- Memory and frame budgets at both ends of the overlap.

Pin the four calibrated transition values as constants and document them in `ATLAS_TRANSITION_ARCHITECTURE.md`. Pure helpers use only `createAtlasTransition("galaxy-cluster", "supercluster-basin", progress)` and `updateSuperclusterBasinLevel(...)`. The renderer reads the resulting weights. Data can preload without advancing progress. When the L8 payload is unavailable, keep L7 as the last available level and show an explicit data error.

Overlap policies:

| Layer                              | L7↔L8 policy                                                                      |
| ---------------------------------- | --------------------------------------------------------------------------------- |
| Local Volume and VCC/FCC members   | `dim`, retaining the selected object and label                                    |
| Virgo/Fornax aggregate structures  | `persist` as context nodes, without implying they are child bodies of Laniakea    |
| L8 density field and coverage mask | `fade-in` using `toWeight`                                                        |
| Streamlines                        | `fade-in` with stable LOD and direction independent of simulation time            |
| Watershed contour                  | `fade-in` without opaque fill                                                     |
| Distant decorative background      | `dim` or `persist` without doubling the L8 volume density                         |
| Picking                            | Semantic `switch`, giving the selected L7 object explicit priority in the overlap |

### Implementation phases

#### Phase 0 — Data decision before exposing L8

- Audit the source and license and save checksums.
- Build a small numerical fixture with the same axes, units and sentinel rules.
- Record an ADR covering source hierarchy, canonical units, transform, uncertainty/coverage policy and supported claims.
- Stop production work if the numerical grid, coordinate contract or redistribution conditions cannot be verified reproducibly.

#### Phase 1 — Offline pack and scientific validation

- Implement a deterministic builder for basin labels, velocity/density grids and metadata.
- Preserve the mask as a separate channel. Never treat interpolated gaps or the Zone of Avoidance as observations.
- Build multiresolution packs with nested sampling so LOD preserves the large-scale shape and direction of the main flows.
- Compare computed bounds, volume, attractor and reference slices with the publication and write an audit report.
- Test schema, checksum, endianness, quantization error and build reproducibility using fixtures.

#### Phase 2 — Domain model, coordinates and LOD outside `FlightLab`

- Add L8 types with explicit boundaries between observed, derived and inferred data.
- Implement SG transforms with round-trip and reference-point tests.
- Define CPU/GPU budgets, cancellation and pack disposal.
- Check stable sampling. Each cell or streamline keeps its ID and does not flicker between LOD grades.
- Complete this phase before changing `AtlasLevel`, the host chain or the main UI.

#### Phase 3 — Isolated renderer pilot

- Build `SuperclusterBasinLayer` in `/lab/visuals` using the fixture, then the production pack.
- Implement false-color density with a legend, streamlines, coverage mask, watershed contour and L7 context anchors.
- Use camera-relative precision, frustum culling and bounded draw calls. Avoid expanding the entire 128³ grid into meshes or JSON.
- Verify WebGPU and WebGL 2 fallback, or document an equivalent simplified LOD with the same semantics.
- Preserve the continuous renderer-time selection pulse for the aggregate host and keep the cursor distinct from the physical boundary.

#### Phase 4 — Atlas state and reversible transition

- Append `supercluster-basin` to `AtlasLevel`, preserving L0–L7 order and thresholds.
- Connect exactly one L7↔L8 `AtlasTransition`, damping and shared `from/to/progress` telemetry.
- Extend `AtlasHostChain` by appending `superclusterBasinId: "laniakea"` to the encoding. Legacy URLs decode without migration and receive a default only on read.
- Preserve `clusterScaleId` on entry to L8 and restore it on return. Laniakea must preserve the selected Virgo/Fornax host.
- Add framing/fly-to for the aggregate extent without body clearance or collision logic.
- After reload, restore position, orientation, selected entity, host chain and resident LOD independently of asynchronous load order.

#### Phase 5 — Product integration

- Expose L8 in Navigator only after verifying source, frame, transition and runtime.
- Add search and cards for Laniakea, the attractor and field cells. Show source release, frame, units, `H0`/`h`, grid resolution, representation and limitations.
- Show a scale bar in Mpc and a separate velocity legend in km/s. Keep speed labels distinct from distance.
- Separate L7 catalogue/aggregate pick proxies from inferred L8 cells. A bright L7 object has priority over the background field.
- Count field samples in inferred/model telemetry and exclude them from `catalogRecords`. Count the Laniakea aggregate as one aggregate layer.
- Add user controls for density/flow/boundary visibility. Preserve the selected canonical surface at L0–L7 and existing Visual/Scientific provenance semantics.

#### Phase 6 — Stabilization and release checks

- Fly `Sun → Local Volume → Virgo → Laniakea → Virgo → Sun` without reload or loss of selection or host chain.
- Test a direct L8 URL and legacy L0–L7 URLs.
- Measure cold/warm load, peak CPU/GPU memory, steady-state frame time, draw calls and L8 pack disposal time.
- Run the focused tests below, then the full release checks because the change affects the shared `AtlasLevel`, URL state, Navigator and renderer.
- After those checks, update `PROJECT_STATUS.md`, remove completed L8 scope from the backlog and release `0.18.0`.

### Required verification matrix

| Contract         | Minimum check                                                                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source snapshot  | Checksum/schema/license metadata, reproducible builder, bounds, volume and reference slices                                                          |
| Coordinates      | SG round trip, handedness and axis reference points, explicit `h` conversion, no `NaN/Infinity`                                                      |
| Transition       | Endpoints, monotonicity, complementary weights, damping, hysteresis and matching weights in both directions                                          |
| Host/URL         | New 6-field round trip, legacy 4/5-field decoding, preservation of `clusterScaleId` and selection                                                    |
| Provenance       | Distinct labels, cards and pick kinds for observed L7 data, observed CF4 tracer, inferred cell and aggregate basin                                   |
| Renderer         | Camera-relative precision, LOD continuity, mask visibility, bounded resources, WebGL fallback                                                        |
| L0–L7 regression | Existing `atlasLevels`, `atlasHostChain`, `urlState`, Navigator, object-data, selection cursor and L6↔L7 tests pass against their existing baselines |
| E2E              | One round trip L0→L8→L0, reload at L8 and selection of an L7 structure in the overlap                                                                |

### Stop/go criteria

- **Stop:** Without a licensable numerical source product, do not draw a boundary from an image or release L8.
- **Stop:** Resolve ambiguous reference transforms or source units before rendering. Manual rotation or scaling cannot establish them.
- **Stop:** When quantitative uncertainty is unavailable, never use procedural noise as “confidence”.
- **Stop:** If L7 selection, URL or opacity breaks, fix the L8 integration while preserving existing L0–L7 thresholds and visual contracts.
- **Go:** The snapshot is reproducible, the frame and units are verified, Visual Lab meets its budgets, the transition is reversible and provenance distinctions are visible.

### Outside the scope of `0.18.0`

- L10 evolving survey web, L11 observable universe, a general cosmological query engine and arbitrary redshift slices.
- Reassessment of Virgo/Fornax membership, individual L7 depths or replacement of the VCC/FCC snapshot.
- An original scientific reconstruction of the velocity field from raw radial peculiar velocities.
- Simulation of the future collapse of Laniakea, precise galaxy orbits or a claim that the entire basin is gravitationally bound.
- Changes to planet/star surfaces, spectral tints, LOD appearance or the selection cursor contract.

### Acceptance criteria

- L7↔L8 is smooth in both directions and preserves the L0–L7 visual contracts.
- Laniakea is selectable and can be framed as an aggregate structure with distinct semantics from a physical body.
- Observed cluster members and the derived/inferred basin are visually and semantically distinguishable.
- Show the source, release/checksum/license, frame, units, `H0`/`h`, grid resolution, basis for the extent, coverage and limitations of the reconstruction.
- Flow, density, boundary and L7 context use a single consistent snapshot.
- Legacy URLs and the round-trip route fully restore L0–L7.
- WebGPU and the agreed WebGL fallback meet the measured runtime budgets.
- Focused unit/integration checks, one round-trip E2E scenario and the full release checks all pass locally.

## L9 nearby cosmic web — Source and domain pilot

### First increment

Atlas gains a verifiable scientific and domain foundation for the nearby cosmic web. Navigator exposes L9 only when it has content, and development of the new runtime layer stays separate from unfinished L8 work.

### Scientific contract

- L9 is an observer-centered low-redshift survey volume. Its position after Laniakea in the navigation sequence implies no gravitational binding.
- The first source is 2MRS `NASA HEASARC twomassrsc` and its scientific publication `J/ApJS/199/26`. Retain the catalogued redshift tracers, flux/sky selection and Zone of Avoidance as data without procedural infill.
- Use CF4 density/velocity in the overlap only as inferred L8 context. Preserve observed L9 tracers as a separate population.
- `catalogued tracer`, `aggregate density tile`, `inferred named structure` and `survey coverage/mask` have distinct provenance and pick kinds.
- Redshift/cz gives no precise present-day depth by itself. Compute comoving distance only with a pinned cosmology version and disclose its model-derived status.
- 2MRS supplies the first nearby-web pilot. Calibrate the L9↔L10 exit separately against a deep cosmological survey light cone.

### Phases 0–2 before renderer integration

1. Audit 2MRS sources and licensing. Record the authoritative URL, publication/VizieR DOI, redistribution terms, retrieval timestamp, original files, byte size and SHA-256.
2. Create a deterministic snapshot and builder for tracer records, sky mask, HEALPix + radial-bin density tiles and manifest. Leave the Zone of Avoidance free of synthetic galaxies.
3. Pin the FK5/J2000 input, redshift convention and frame, peculiar-velocity policy, cosmology version and transformation to camera-relative scene coordinates.
4. Introduce domain types outside `FlightLab`. Expose L9 in `AtlasLevel`, the host chain and Navigator only once the parallel L8 work is complete and the source, frame and provenance checks pass.
5. Use a small fixture to check schema, source counts, selection limits, stable tile IDs, mask preservation, radial-bin boundaries and absence of `NaN/Infinity`.

### First-increment stop/go criteria

- **Stop:** Do not commit the production data pack until redistribution rights and the license are verified and the source catalogue snapshot is reproducible.
- **Stop:** Connect the renderer only when the schema distinguishes catalogued redshift from model-derived comoving distance.
- **Go:** The source manifest is reproducible, mask and selection are preserved, provenance types are distinct and the focused domain tests pass independently of the L8 runtime.

### Source audit status — 2026-11-13

- The pinned distribution source is NASA HEASARC's official public `twomassrsc` catalogue. The snapshot contains 44 599 records, of which 43 533 have barycentric `cz` and 1 066 lack a published redshift.
- The typed contract records the retrieval URL, timestamp, byte size and SHA-256. A separate audit script rechecks required columns, stable `name`, coordinate ranges and the number of redshifts.
- Official metadata specifies `FK5/J2000` angles and solar-system barycentric `cz`. The source supplies no comoving distance, and the fixture does not calculate one.
- NASA Open Data metadata identifies the dataset as public and links it to US Government Works. The source passed the audit. Required Huchra et al. and HEASARC credits accompany the runtime asset.
- The builder normalizes catalogued tracers, retains `cz` as an observed barycentric coordinate, builds sparse HEALPix RING × `cz` aggregates and creates a separate analytic survey mask. The HEASARC manifest has `publishable: true`. The older VizieR input remains blocked on rights.
- The production run at `nside=16` yielded 44 599 tracers and 15 989 populated density tiles. Finer radial bins preserve line-of-sight structure that large shells would blur. Binary schema v1 combines the data into a little-endian render pack of 3 449 425 bytes. Its header records the raw-source SHA-256 and its sentinels map missing `cz` to `null`.
- Atlas projection `2mrs-barycentric-cz-to-planck18-comoving-v1` pins flat base-ΛCDM Planck 2018 (`H0=67.4 km/s/Mpc`, `Ωm=0.315`, DOI `10.1051/0004-6361/201833910`). Catalogue `cz` remains an observed field. The runtime calculates line-of-sight comoving Mpc, labels it model-derived and applies no peculiar-velocity correction. Keep records with missing `cz` or `cz<=0` in the catalogue without assigning an L9 position. Homogeneous Hubble-flow inversion is unreliable for them. Convert Galactic `l/b` into the shared renderer ECLIPJ2000 frame with the same Galactic basis as the L8 supergalactic overlay.
- The tracer-only `NearbyCosmicWebLayer` now lives outside the lab scene. It lazily loads the bundled binary pack, builds one observer-centered GPU points buffer in physical Atlas coordinates, follows the shared camera-relative `originOffset` and smoothly applies the transition weight. A load failure leaves the layer invisible and L8 usable. Diagnostic density, volume and branches remain outside production.
- `nearby-cosmic-web` is the L9 Atlas level with its own L8↔L9 state policy. The tracer pack preloads at `100 Mpc` viewport coverage. Logarithmic overlap spans `120` to `320 Mpc`, with hysteresis switching outward at `240 Mpc` and inward at `180 Mpc`. These thresholds describe the display scale and carry no claim about physical boundaries of the survey or Laniakea.
- The CF4 representation of Laniakea persists inside L9 as local inferred context. It remains at full strength in the first part of the overlap and then dims smoothly to `28%`. The separate L8 world-sphere background still fades out completely to keep it distinct from the observed 2MRS tracers.
- The `Nearby web · L9` group in the shared `/lab/visuals` automatically loads the bundled NASA HEASARC pack. Its default and accepted L9 view shows only the golden catalogued tracers. Diagnostic density points, an adaptive field of dense cells, Atlas LOD and a translucent filament scaffold remain explicitly experimental. The scaffold builds a deterministic density-gradient forest. Each cell above an adjustable threshold connects to the nearest equally dense or denser neighbor within an adjustable radius. A display-only control changes branch thickness while preserving topology. This is a morphological aid in redshift space, without the evidential status of a measured velocity field, physical boundary or published filament catalogue. Linear remains the canonical initial view. Log stretches the nearby region for diagnostics. The soft volume is labeled a display kernel and carries no claim of an independently measured continuous field. Synthetic data is an explicitly marked fallback. The legacy `/lab/cosmic-web` route opens the same Visual Lab page.

## `0.38.0` — L10 cosmological survey / evolving web

### Development status — 2026-11-16

- Pinned the official DESI EDR Visualization and Outreach VAC v1.0, with 669 377 records, four classes (QSO/ELG/LRG/BGS), 20 One-Percent Survey rosettes, CC BY 4.0 and the published SHA-256.
- The reproducible builder preserves source identity, tracer class, rosette, observed redshift and DESI-fiducial comoving radius. The main bundle uses a deterministic 1-in-4 display LOD with 167 114 tracers.
- Rebuilt `evolving-web.bin` as a hybrid field of 205 506 samples. Its 190 000 Monte Carlo samples fill the entire volume continuously without grid-aligned rays or a radial cutout. The 15 506 2MRS density-kernel samples serve only as an L9→L10 transition. The statistical field uses Gaussian modes shaped by the Planck 2018 spectrum and Zel'dovich growth to `z=3.5` (`6.953 Gpc` comoving). There are no explicit graph edges.
- Visual Lab compares eight representations under the same conditions: the full 205 506-point baseline, its density-ridge threshold, a thin diagnostic slice, a separate two-scale Voronoi-kinematic morphology prototype with 50 011 samples, the warm `Survey-matched web`, separate `Chromatic web` and `Radial DESI gradient` views, and observed DESI. The first three show that the current 84 Gaussian modes form several broad overdense clouds without resolving a filament network.
- The Voronoi prototype reproduces the desired cellular topology of void interiors, faint walls, bright filaments and nodes. It supports both an overview and flight inside the volume. Following comparative calibration, Atlas adopted this geometry as explicitly synthetic display morphology. It carries no claim of an N-body simulation, reconstruction or observation.
- `Survey-matched web` retains the full-volume radii of this morphology, assigns BGS/LRG/ELG/QSO by the empirical DESI mixture at each radial rank, and uses the warm L8–L9 model palette. In the separate `Chromatic web`, hue encodes tracer class while size and brightness preserve the wall → filament → node hierarchy on the same geometry and data. `Radial DESI gradient` averages observed fractions of the four tracer classes in 64 radial bins, applies Gaussian smoothing and maps the resulting continuous display palette onto the same geometry. The summary is selection-weighted. It cannot measure all-sky populations or turn the DESI selection function into a physical density. Inside the 20 protected rosettes, exact catalogued coordinates replace an equal number of synthetic samples. The full 167 114-point DESI dataset remains a separate overlay and Scientific view.
- Visual defaults to a continuous multiscale web that users can fly through freely. View has two independent switches: `DESI colors` applies the selection-weighted radial gradient to the same geometry, and `Real beams` overlays observed DESI data while retaining the entire synthetic network. Scientific ignores these display settings, hides the model and shows the four DESI object classes and redshift/lookback shells.
- The 2MRS boundary, hybrid model and DESI observations remain semantically distinct layers with explicit provenance. The full-volume sphere makes no claim to reconstruct the unobserved universe, and DESI cones retain their actual sky coverage.
- Atlas has a lazy-loaded production layer and a common L9↔L10 `AtlasTransition`. Preload starts at 260 Mpc coverage, overlap spans 350–1200 Mpc, and hysteresis thresholds are 850/600 Mpc. Shared 2MRS kernels connect the structures during the transition, after which the separate L9 context fades out completely.

### Outcome

Users can continue from the nearby L9 spatial overview into a full-volume visual model of the multiscale web and fly in any direction. The radial axis gives the epoch. DESI-derived colors and real survey beams can be toggled independently. Scientific restores the exact survey geometry.

### What L10 shows

- A full-volume statistical field, continuous from the observer to the outer boundary. The 2MRS connection preserves orientation only during the L9→L10 transition and fades out of the center of the completed L10 view.
- Observed DESI objects (LRG, ELG, QSO and BGS) within the source catalogue's redshift range.
- Lookback/redshift shells for comparing several observed cosmic epochs.
- Individual catalogue positions nearby and distant counts binned by sky cell, redshift and class.
- Published or explicitly inferred filaments/voids only as a separate layer with its own provenance and pick kind.
- The local L9 volume as dimmed nearby context in the overlap, without implying it is coeval with all the distant shells.

L11 covers the “outside the universe” question, the CMB and the particle horizon. At L10, distinguish model-derived comoving distance from direct measurements, survey holes from cosmic voids and a range of redshifts from a simultaneous spatial slice.

### Work

- [x] Pin an authoritative DESI snapshot with license, checksum, footprint and tracer catalogues.
- [x] Pin the cosmology version, redshift/lookback/comoving-distance transforms, units and provenance policy.
- [x] Build a reproducible full-volume evolving-web pack and manifest, separate from the observed pack.
- [x] Calibrate Visual/Scientific in Visual Lab and integrate the same production runtime layer into Atlas.
- [x] Compare full volume / density ridges / thin slice / multiscale morphology / observed DESI in Visual Lab.
- [x] Add survey-matched morphology with all-sky model tracers, exact sparse DESI replacements inside the footprint and a separate full-catalogue overlay.
- [x] Keep the warm survey-matched baseline and add a separate chromatic encoding of the same geometry with hue by class and brightness by morphology.
- [x] Add an independent radial-gradient study from smoothed DESI class fractions, retaining the discrete chromatic baseline.
- [x] Replace the 84-mode production baseline with a multiscale display model classified by morphology and retain its synthetic provenance.
- [x] Add independent `DESI colors` and `Real beams` controls in Visual. Scientific is unaffected.
- [x] Implement L9↔L10 with the common `AtlasTransition`, camera-relative origin, hysteresis and return route.
- [x] Remove regional L8 annotations on entry to L10, keeping only dimmed L9 context.
- [x] Add a distant observed layer binned by HEALPix and redshift, checking the object count of each class.

### Acceptance criteria

- The same snapshot reproduces tracer IDs, footprint and aggregate tiles.
- The continuous model volume has no central L9 clump or radial gap. DESI observations remain available as a separate layer.
- Connected voids, walls, filaments and nodes at several scales remain legible both in overview and during flight inside the volume. Line-of-sight projection preserves more than a few broad clouds.
- Small-scale web contrast weakens with redshift without giving the distant volume a material outer shell.
- The legend maps radial shells to redshift and lookback time and discloses the pinned cosmology.
- Label the full-volume model as hybrid-modelled. Areas outside DESI coverage must remain distinguishable from observed voids.
- On the release candidate, fly the ordinary L9 → L10 → L9 route in Visual and Scientific with no reload, camera jump or loss of the selected object.
- Fast zoom/pan stays within CPU, GPU, memory and payload budgets.
- The release candidate passes DESI source, coordinate, resource, transition and rendering checks.

## `0.39.0` — L11 observable universe / past light cone

### Outcome

The finite L10 survey cone continues into an explorable observer-centered past-light-cone volume. The camera acts as a visualization probe. Outward flight moves through successive redshift/lookback epochs, model-derived deep-time structure, the reionization/dark-ages field, the CMB surface of last scattering and the informational particle horizon. The representation avoids implying a simultaneous spatial slice or a material wall.

### Work

- [x] Pin the Planck PR3 full-mission SMICA source, embedded intensity beam, `TMASK`, Planck 2018 cosmology, IRSA public-data terms and SHA-256. Keep raw FITS out of the bundle. A checksummed NSIDE 256 runtime pack reproducibly preserves observed, masked and inpainted provenance.
- [x] Implement an observer-event frame and radial modes for redshift, lookback time and model-derived comoving distance.
- [x] Pin model-derived cosmic-history references for the DESI pilot boundary, Planck reionization midpoint and last scattering. Preserve the epoch differences across redshifts.
- [x] Implement a pure distance-driven L10↔L11 `AtlasTransition`. Camera-probe radius relative to the pinned observer event determines epoch and progress with semantic hysteresis.
- [x] Fill the DESI→reionization→last scattering route with a separate model-derived flight volume. Distinguish the statistical structure and diffuse early field from catalogue objects and observed DESI coverage.
- [x] Prepare reusable L11 controls for radial mode, observed/masked versus derived-inpainted CMB, cosmic-history and horizon toggles, a provenance legend and disclosure of the embedded SMICA beam.
- [x] Connect the controls and isolated false-color CMB renderer to the Atlas UI/runtime.
- [x] Connect the model-derived cosmic-history and particle-horizon line guides to the scene as informational limits.
- [x] Connect the L10↔L11 adapter to Atlas runtime, telemetry and visual layer weights.
- [x] Preserve the full L11→L10→L9 return route and scientific state snapshot.
- [x] Connect `L11bonus` as a separate fictional scene beyond a working L11. Flying across the particle-horizon boundary automatically reveals a static cat background and a rotating observable-universe sphere. The scientific snapshot is fully restorable. The bonus is excluded from telemetry, search, counts and provenance.

### Acceptance criteria

- L11 never presents the scientific scene from an exterior orbital viewpoint.
- The CMB, horizon and cosmic-history shells have distinct provenance and a clear legend.
- Switching radial mode preserves the observer event and the data represented by the geometry.
- Camera flight drives the L10→L11→L11bonus route without a separate reveal condition or manual gateway.
- On the release candidate, verify a flight from L6 through L10 to the CMB and back without reloading. Check restoration of the observer event and layers from saved state and disclosure of the redshift/lookback method and uncertainty.
- The horizon is recognizable as an informational limit, and Earth has no implied status as the physical center of the universe.
- The full release suite passes on the pinned candidate snapshot.

## `0.40.0` — Query foundation and visual layers

### Outcome

Filters, search and the developer console use one typed query pipeline. A ResultSet becomes a named layer for rows that support visualization. Table-only objects remain in the table. The early AI pilot shipped in `0.23.0` and produces the same AST without a SQL parser. See phases A–D in [QUERY_AI_PLAN.md](../ai/QUERY_AI_PLAN.md).

### Work

- Describe real use cases, scientific field contracts, system counts, coverage and a minimal dataset registry.
- Formalize the query AST with units and a null policy.
- Migrate existing filters to the AST.
- Add a read-only executor in a Worker or small local service.
- Compare DuckDB + Parquet with a simpler local alternative using a real fixture.
- Introduce `ResultSet` and `SceneLayer` with dataset version, object IDs, style mapping and metadata.
- Support limits, timeouts, cancellation and clear errors.
- Connect the result row, object card and scene object.
- Persist the query and layer style in the URL/state snapshot.
- Maintain equivalence between AI and direct AST input as the registry and layers expand. The early query/clarification/unsupported pilot was verified in `0.23.0`.

### Acceptance criteria

- One AST on a given dataset version always returns the same IDs.
- The UI filter and an equivalent programmatic query return identical ResultSets.
- A cancelled query cannot change the scene after completing.
- Each layer can be hidden, shown, recolored and removed independently.
- Selecting a row focuses the corresponding object.
- Explain exceeded limits and missing data to the user.

The early AI pilot covers confirmed-planet counts, significant ambiguities, local-only scope and one conversational follow-up. External sources require verified source and coverage conditions. An empty result alone does not trigger a request. AI can run before a full SQL/ADQL editor exists.

## `0.41.0` — User-facing SQL/ADQL

### Outcome

In Data mode, users write a read-only query, inspect a virtualized table and turn the result into a 3D layer.

### Initial supported features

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

## `0.42.0` — AI on the validated query pipeline

### Outcome

The early AI pilot grows into a workflow where users ask a question in natural language, clarify criteria in conversation, inspect the interpretation, assumptions and query, and obtain the same ResultSet available manually. This milestone extends the query foundation pilot. AI integration starts before SQL/ADQL is available. See [QUERY_AI_PLAN.md](../ai/QUERY_AI_PLAN.md) for the architecture and acceptance criteria.

### Architectural rule

```text
User question
    ↓
Dataset selection + explicit assumptions
    ↓
Typed query AST
    ↓
Existing validator and compiler
    ↓
Existing ResultSet / SceneLayer
    ↓
Whitelisted camera actions
```

AI has no direct access to the database or renderer API.

### Work

- Ground the context in the schema and specify a strict JSON response schema.
- Support astronomical term aliases and a UI for resolving ambiguity.
- Preview the final query and assumptions.
- Allow only approved camera actions.
- Explain missing fields and data.
- Abstract the provider and fall back gracefully to manual queries.
- Build an evaluation set of at least 40–60 unambiguous, ambiguous and erroneous questions.
- Compare expected ASTs and IDs in regression tests.

### Acceptance criteria

- AI cannot bypass the query validator.
- Users can always see the confirmed criteria and final query.
- Surface critical ambiguities.
- A confirmed AST produces the same ResultSet as the manual path.
- SQL/ADQL and filters continue to work when AI is unavailable.

## `0.43.0` — Locally stable public alpha

### Outcome

An external user can operate the application without personal assistance. The milestone establishes a stable local build. Google Cloud is the selected hosting provider. Deployment follows local verification in a later milestone.

### Work

- Consolidate the lab routes into `/explore` and `/data`.
- Introduce the controls to new users and provide short educational journeys.
- Implement loading, error and cancellation states for data and rendering.
- Handle WebGPU/WebGL fallback and insufficient memory.
- Support basic accessibility and keyboard navigation.
- Provide a data-version manifest and sources page, and audit licenses.
- Produce a reproducible production build.
- Document scientific limitations.
- For the Google Cloud preview, serve the built Atlas and its catalogue files and expose the existing AI handler at the same-origin `/api/ai/status` and `/api/ai/query` routes. The local adapter lives in [the Vite plugin](../tools/aiQueryPlugin.ts). One production option is a Cloud Run service that also serves the static build, with the AI credential supplied by Secret Manager. The service layout and provisioning belong to the deployment milestone. [Cloud Run](https://cloud.google.com/run/docs/overview/what-is-cloud-run) · [Service secrets](https://cloud.google.com/run/docs/configuring/services/secrets)

### Acceptance criteria

- A new user can complete the main route without spoken instructions.
- The base atlas remains usable if the network or an individual dataset fails.
- Licenses and provenance are accessible from the UI.
- The production build is reproducible.
- The critical path passes full E2E and manual checks on the reference device.

## Cross-cutting architectural contracts

### Coordinates and precision

- Store absolute coordinates at sufficient precision on the CPU.
- Send camera-relative data to the GPU.
- Implement frame/unit conversions as pure functions with unit tests.
- Keep external requests out of the render loop.
- Treat a missing reliable distance as unknown rather than plotting an apparently exact 3D position.

### LOD and streaming

- Tiles are units of loading and indexing. Their boundaries should be invisible in the rendered scene.
- Give selected, searched-for and bright objects higher priority.
- Keep the parent aggregate until child data is ready and transfer flux smoothly.
- Use a preload guard band, cancellation and hysteresis to prevent gaps during fast flight.
- Measure memory/network budgets on the standard route.

### Provenance

Record status per parameter whenever possible:

- `Observed` — a direct measurement.
- `Derived` — computed from measurements.
- `Inferred` — a statistical reconstruction.
- `Simulated` — the result of a chosen model.
- `Illustrative` — a display aid making no claim about the observed appearance.

The object card and dataset manifest must show the source, version/epoch, uncertainty and transformations.

## Verification strategy

Choose verification according to change risk. Small edits do not routinely need full E2E.

| Change                 | Required verification                              | E2E                                    |
| ---------------------- | -------------------------------------------------- | -------------------------------------- |
| Markdown/metadata only | Format affected files, `git diff --check`          | None required                          |
| Small runtime change   | Typecheck, affected unit tests, lint/format        | Scenario covering the changed behavior |
| Patch release `0.N.x`  | Typecheck, lint, formatting, all unit tests, build | Affected user routes                   |
| Minor release `0.N.0`  | Full release checks                                | Full E2E and manual acceptance         |
| Public RC/deployment   | Full release checks                                | Full E2E in the target environment     |

Full E2E is required regardless of version number for changes to:

- Camera, picking or flight controls.
- Renderer, shared materials or scene graph.
- Coordinates, floating origin, time or ephemerides.
- Atlas level, LOD or streaming.
- URL state and session restoration.
- Object identity between catalogue and scene.

Each bug fix gets a regression test proportional to its risk. Every major milestone ends with a 2–5 minute manual route.

## Milestone definition of done

- The user-visible result works in a local browser.
- The milestone meets its acceptance criteria.
- Scientific simplifications and provenance are disclosed.
- Every known defect is fixed or has a backlog ID.
- Each document is current within its remit.
- The required tests pass.
- The release has a dedicated Git commit and SemVer tag.

## Completed milestones

M0–M3 and releases `0.4.0–0.12.1` are complete. [PROJECT_STATUS.md](./PROJECT_STATUS.md) records their outcomes and verification. Git retains the full history.
