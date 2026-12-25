# Talk to Stars

> An interactive 3D atlas of the cosmos. Ask “Show me the stars in Orion,” select a star and fly to it.

Start with the [contributor guide](./CONTRIBUTING.md) and [architecture map](./project/ARCHITECTURE.md) to make a change. The project's original code is available under [MIT](./LICENSE). Images, catalogues and third-party code retain [their source terms](./project/THIRD_PARTY.md). See the [publication review](./reports/open-source-readiness-2026-11-30.md) for the status of the public repository.

[Project status](./project/PROJECT_STATUS.md) describes what works today, the [implementation plan](./project/IMPLEMENTATION_PLAN.md) sets the milestone sequence, and the [product backlog](./project/PRODUCT_BACKLOG.md) tracks outstanding work and research. The [transition contract](./project/ATLAS_TRANSITION_ARCHITECTURE.md) defines the overlap between levels L0–L11. The [satellite display policy](./project/SATELLITE_DISPLAY_POLICY.md) defines how the atlas selects the appearance of natural satellites.

Solar Navigator includes six comets with bounded JPL Horizons trajectories and an illustrative dust model. In-scene replays show comet flybys and the 1994 Shoemaker–Levy 9 impacts on Jupiter, using the shared Time controls. [Sources, assumptions and coverage](./project/COMET_VISUAL_STUDY.md)

The [multiple-star import guide](./project/MULTIPLE_STAR_IMPORT_PIPELINE.md) describes the catalogue, how imported components match existing objects, and how to reproduce the import.

Navigator includes 20 nearby brown dwarfs and 10 white dwarfs from the Kirkpatrick 2024 pilot, including the unresolved Luhman 16 pair and the cold brown dwarf WISE 0855. [Sources, limitations and import instructions](./project/NEARBY_DWARF_CATALOG.md)

Brown dwarfs have banded atmospheres with scarlet streaks. Their glow fades with temperature, and adjusted exposure makes cold objects visible without thermal emission. The clouds are an artistic model. Compare four alternatives and adjust the palette in [Visual Lab](http://127.0.0.1:4173/lab/visuals?group=brown-dwarfs&forceWebgl=1). Both atlas size modes use the approved palette.

The [query and AI plan](./ai/QUERY_AI_PLAN.md) traces development from representative questions through a minimal query engine, table and scene results, and the AI pilot to additional sources and a SQL/ADQL interface.

The [scientific query contract](./project/QUERY_DATA_CONTRACT.md) defines system counts and explains how to reproduce the audit of the current data snapshots.

**Navigator → Queries** runs local queries by planet count (including the eight planets in the Solar System) and radius range. Select a result in the table, fly to it or reproduce the query from a link. [Supported AST, Worker, data preparation and limitations](./project/QUERY_ENGINE.md)

**Talk to Stars**, the chat panel beside Navigator, uses the server-side OpenAI Responses API to turn a question into a validated QuerySpec. The existing Worker computes the result. The answer has an expandable execution trace, and the conversation persists while switching panels. The pilot passed 32/32 regression cases and a live Chromium flow. Without a server key, chat displays “Not configured” and local Queries remain available. [Service account and local setup](./ai/AI_QUERY_CHAT.md) · [Live evaluation](./reports/ai-query-live-2026-11-27.md)

AI chat can find the multiple systems with the highest catalogue component count, including every tie. The count includes ordinary stars, white and brown dwarfs, neutron stars and black holes. Type-specific counts, filters and Fly are available. Incomplete classifications retain their unknown status. [Counting contract](./project/MULTIPLE_SYSTEM_QUERY_CONTRACT.md)

AI chat can also find the bright stars that trace the figures of 88 constellations. Try the original Russian example “Покажи звёзды созвездия Ориона” (“Show me the stars in Orion”). Navigator accepts Russian, English/Latin, German, French, Spanish, Czech and Ukrainian names. Highlight constellation orients the sky as seen from Earth. Fly takes you to an individual star. The figures contain 691 distinct stars. [Coverage and limitations](./project/CONSTELLATION_QUERY_CONTRACT.md)

Pulsar queries support scientific spin period, frequency and distance, follow-up questions, and Fly. The local ATNF catalogue contains 4,503 records. The query compiler applies an explicit classification policy to the broad pulsar population. [Pulsar measurement contract](./project/PULSAR_QUERY_CONTRACT.md) · [102/102 development evaluation](./reports/ai-pulsar-objects-live-2026-11-27.md)

## Current status

The core selection contains **16 black holes**: Sgr A*, five Galactic binaries, five Local Group objects, M87*, M81* and the central objects of Centaurus A, NGC 4945 and NGC 4258. Search, navigate within the host galaxy, fly to the target or reopen it from a link. Object cards explain the measurements, adopted distances and modelled appearance. [Catalogue and limitations](./project/BLACK_HOLE_CATALOG.md)

Find **Crab Nebula / M1** in Navigator → L4 Galaxy → Nebulae & supernova remnants. Fly to it, orbit it and share the view. From Earth the atlas shows the Hubble image. Other viewpoints reveal gas from the published SITELLE kinematic reconstruction. Replay uses the shared Time panel and scenario runtime. Reversing a nonlinear collapse makes the gas expand to its exact 2016 configuration without passing through an artificial sphere. Shape, density and emission evolve. The early stages are an extrapolation. [Sources, assumptions and reproducible import](./project/CRAB_NEBULA.md)

The current release is **0.37.0**. **Navigator → Playable** includes four [interactive astronomy events](./project/SCENARIO_REPLAY.md#local-event-demonstrations). Compare two stellar encounters with a black hole, rotate a light echo, follow a neutron star merger and see the 2024 eclipse from space and the ground. Use Time to revisit a phase and Camera to change the view. **Recent discoveries** offers seven interactive 3D events and seven announcements, including the PDS 70 dust disk, Gaia binaries and two gravitational lens studies. Scrub the timeline, change viewpoints and compare the apparent and physical motion of knots in the M87 jet. Four events link directly to catalogue targets. Each event identifies the source and explains its modelling assumptions.

Search for **STORM 58** to visit a young planetary-mass object in Orion and explore three candidate exomoons. The planet and its possible companions have separate cards with sources and model assumptions. Atlas adapts its rendering resolution to frame times and spreads orbit updates across frames. On touchscreens, spread or pinch to fly, tap an object to identify it, and hold to travel. Twist two fingers to roll. The mobile toolbar provides Orbit and expands the scene on devices without browser fullscreen. Visual Lab compares two Mercury impact simulations at the same time. Talk to Stars can guide a flight alongside Navigator. Atlas keeps local stars visible in the L2 Visual overview, fits the luminous edge to Roche-deformed donors and rotates Altair and Achernar on the simulation clock. Visual Lab includes the V404 Cygni donor for close inspection.

In `0.29.0`, AI chat gained queries for pulsars, constellation stars and the composition of multiple systems. The atlas added navigation to 3C 273 and its disk, the Crab flash and expansion, stellar photospheres, and label visibility controls.

Version `0.28.0` introduced the shared scientific query registry and black-hole search. Version `0.27.0` added a Crab expansion timeline for 1054–2016 with pause, year selection and link restoration. Version `0.26.0` added a reproducible import of 354 Fortin compact binaries with published supplements. The shared topology connects black holes with their donor stars and resolves V404 Cygni as a triple. Neutron stars retain their own sources, and uncertain objects are available for inspection.

Earlier capabilities remain available. The live-tested OpenAI chat sends structured queries to the existing Worker alongside local Queries and manual Filters. All 86 Virgo/Fornax galaxies share the Local Volume 3D renderer, with a consistent orientation across near and far views. Cluster-region sprites were removed. Individual SBF distances are available for 63 galaxies. The local query Worker supports reproducible queries, a results table and URL state. The stellar-system catalogue includes 6,120 MSC/ORB6 entries, of which 5,211 are spatial and 909 support structure inspection. Nested barycentres support selection, flight and orbit guides. An exact Gaia index links streamed sources to components without duplication. Saved entries and URLs restore subsystems and structure-only views. The Sgr A* catalogue includes 40 objects, with motion for 39 and data inspection for S111. The system can be discovered on approach without prior selection. L0–L9 form the atlas foundation. L10/L11 are development pilots with outstanding acceptance checks. The main route is `/lab/solar`, with `/lab/flight` retained as an alias.

For observed black-hole pairs, fly to either component of NGC 7727 or to the observed C1/C2 radio cores of 0402+379, which retain their candidate status. The shared topology preserves the observed projection without inventing an orbit. The object-query pack contains 32 objects, including the Gaia BH27 preprint solution. It excludes 23 new Gaia DR4 candidates. [Black-hole pairs](./project/BLACK_HOLE_PAIRS.md)

The Sgr A* catalogue covers 40 Gillessen 2017 objects, with 39 supported orbits and an inspection-only record for S111. It retains four preferred GRAVITY 2022 solutions, alternative solutions, uncertainties and source-specific calibrations. [Catalogue and import](./project/GALACTIC_CENTRE_CATALOG.md)

The [status report](./project/PROJECT_STATUS.md) maintains the concise project snapshot, limitations and release history. The next planned milestone is `0.38.0`, covering the L10 cosmological survey and evolving web. After L11 the shared typed query pipeline continues towards SQL/ADQL and AI. [Scope and acceptance criteria](./project/IMPLEMENTATION_PLAN.md)

### Run locally

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open [the atlas on port 4173](http://127.0.0.1:4173/lab/solar). Add `?forceWebgl=1` to test the fallback renderer.

A local `launchd` job can run `scripts/supervise-dev-server.sh`. The supervisor checks that Vite is running and that the lab responds over HTTP. Three consecutive failed probes trigger a restart, including when a Node runtime change leaves a process alive but unable to serve requests.

Use the [standalone Visual Lab](http://127.0.0.1:4173/lab/visuals?forceWebgl=1) to tune materials, textures, rings, atmospheres and lighting. It reads objects and assets from the same canonical catalogues without loading the main atlas navigation, Gaia tiles, orbits or multilevel LOD.

### Versioning

Git preserves early milestones as historical `m…` tags. Since `0.4.0`, the public version, package version and Git tag have used matching SemVer numbers (`v0.4.0`, `v0.5.0`, …). Each release has its own commit and tag so the working demo can be restored independently of later changes.

### Checks

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

If the main dev server is already on `4173`, isolate the end-to-end run with `PLAYWRIGHT_PORT=4175 pnpm test:e2e`. Playwright starts a temporary server on that port and stops it after the run.

End-to-end tests use full Chromium (`channel: chromium`) with its regular headless GPU backend. On macOS this tests WebGL through Metal and avoids the forced SwiftShader backend in Headless Shell. Install the browser with `pnpm exec playwright install chromium`.

## Project idea

Talk to Stars is a browser application for exploring space and making astronomy accessible. It aims to combine the freedom of 3D flight in SpaceEngine, the navigational clarity of Google Maps, and the ability to explore real astronomical data with natural-language questions, filters and queries.

> Ask a question about space, get a reproducible selection of real objects, see them in their spatial context and fly through the results.

Example questions, with their original wording:

- Show me the stars that trace Orion and let me fly around them from the side. “Покажи звёзды, образующие фигуру созвездия Ориона, и дай облететь их сбоку”.
- Find confirmed Earth-like exoplanets within 300 light-years. “Найди подтверждённые экзопланеты, похожие на Землю, в пределах 300 световых лет”.
- Show stars within 20 parsecs and colour them by temperature. “Покажи звёзды не дальше 20 парсек и раскрась их по температуре”.
- Take me from Earth to the nearest star, then to the centre of the Milky Way and on to the Andromeda Galaxy. “Перенеси меня от Земли к ближайшей звезде, затем к центру Млечного Пути и к галактике Андромеды”.
- Which visible objects have direct measurements, and which have only estimated distances? “Какие из видимых объектов измерены непосредственно, а расстояния до каких только оценены?”

## Product positioning

Object counts and photorealism alone give an incomplete picture of the project. Its focus is the combination of four capabilities in one browser interface:

1. Free, understandable 3D flight across scales.
2. Access to real, open astronomical catalogues.
3. Natural-language questions that become visible, editable queries.
4. Explicit distinctions among observed, derived, illustrative and simulated data.

The goal is a scientifically grounded interactive atlas where a dataset becomes a journey through space.

## Main modes

### Explore

The exploration and outreach mode is designed for:

- Keyboard, mouse and trackpad controls.
- Click to select an object and fly to it.
- Automatic travel speed appropriate to the current scale.
- Search by name.
- A scale indicator and recognisable landmarks.
- Ready-to-use educational journeys.
- Plain language by default.

### Data

The catalogue workspace is designed for:

- Filters and layers.
- Natural-language AI queries.
- An editable ADQL/SQL-like query.
- A results table.
- Units, coordinate epochs, sources and uncertainties.
- Saving a selection as a scene layer.
- Exporting results.
- Links that preserve the query, filters, camera and selected time.

Both modes use the same scene and application state. A visitor can start with a simple question, inspect the result and open the underlying query.

Visual Lab includes a 3D model of Sgr A* at `/lab/visuals?group=black-hole`. It traces rays numerically in the Schwarzschild metric through a hot volumetric flow or a thin comparison disk, accounting for background lensing, gravitational redshift and Doppler boosting. Viewpoint, exposure, pause and plasma speed have separate controls. On approach to Sgr A*, the atlas transitions smoothly from the distant marker to the thin disk selected in `f907e90` in both size modes. Lensing reprojects physical objects and the astronomical background, using the Gaia sky beyond the screen. A later rendering pass draws orbits, motion trails, scale cubes, labels, axes and guides without distortion. The disk orientation is fixed in the world frame at a reference inclination of 85°. Plasma motion follows simulation time. The colour scale is illustrative. The model omits Kerr spin and GRMHD and does not fit an EHT observation.

## Scientific evidence

Where available, the atlas records the following for each object and parameter:

- Data source.
- Dataset version or date.
- Coordinate frame and epoch.
- Measurement units.
- Uncertainty.
- Method used to obtain the value.
- Link to the original catalogue or publication.

The interface uses four evidence labels:

- **Observed** means measured directly.
- **Derived** means calculated from measurements using a specified model.
- **Illustrative** means the appearance or a missing property is represented schematically.
- **Simulated** means the result of a physical or statistical simulation.

Explain display choices such as stellar sizes, on-screen brightness and exoplanet appearance so viewers can tell what was actually observed.

## Spatial model

The [object taxonomy](./project/ATLAS_OBJECT_TAXONOMY.md) distinguishes physical type, system membership and viewing scale. It covers objects, systems, structures and context layers, including catalogues planned for future work.

The atlas spans several scientifically and technically distinct spatial regimes with continuous visual transitions:

1. **Planetary scale** covers Earth, the Moon, planets, satellites, asteroids, comets and spacecraft in kilometres and astronomical units.
2. **Stellar neighbourhood** covers nearby stars and exoplanet systems in parsecs.
3. **Galactic scale** covers the Milky Way, star clusters and structural models in kiloparsecs.
4. **Extragalactic scale** covers galaxies, groups, clusters and large-scale structure in megaparsecs and gigaparsecs.
5. **Cosmological scale** covers lookback time, redshift, the early Universe and the cosmic microwave background.

At great distances the viewer sees the past light cone. Light from different distances left at different times. Where reliable depth is unavailable, the interface must preserve that uncertainty.

The [atlas level contract](./project/ATLAS_LEVEL_CONTRACT.md) defines each level from L0 body vicinity to the L11 observer-centred past light cone. L8 covers the inferred Laniakea supercluster basin, L9 the nearby low-redshift cosmic web, L10 the evolving cosmological survey light cone, and L11 the CMB and model-derived observable horizon. Each level enters the main Navigator once its host pilot can be verified.

## Implementation approach

Talk to Stars uses a **custom browser-based Three.js renderer**. WorldWide Telescope, HiPS and related technologies can supply data, imagery layers or an additional telescope mode. Owning the scene gives the project control over free flight, semantic zoom, streaming, AI-generated selections and the visual presentation of scientific evidence.

### Proposed technology stack

Client:

- TypeScript.
- React.
- Vite.
- Three.js `WebGPURenderer`.
- WebGPU with a required WebGL 2 fallback.
- Web Workers for decoding and expensive calculations.
- IndexedDB and an LRU cache for downloaded tiles.

Data and backend:

- Python, Astropy and PyVO for ETL and astronomical transformations.
- Parquet as the primary prepared catalogue format.
- DuckDB for the first version of analytical queries.
- Object storage and a CDN for spatial tiles.
- A small read-only query and metadata API.
- PostgreSQL or ClickHouse later if the workload calls for them.

### Data flow

```text
Gaia / NASA / JPL / CDS / NED
             │
             ▼
      ETL and normalization
             │
             ▼
   Versioned Parquet snapshots
       │                    │
       ▼                    ▼
3D spatial tiles/CDN    Query API
       │                    ▲
       └──────► Browser ◄───┘
                   ▲
                   │
              AI / ADQL UI
```

The application serves its own versioned snapshots of data it can use. External APIs supply updates, additional information and links to original records. Camera motion can use the local data without repeatedly querying scientific services.

## Rendering and streaming

The level-of-detail structure depends on the data:

- Stars use a 3D octree with distance, brightness and apparent angular size.
- Galaxies use HEALPix sky directions and radial or redshift bins.
- Sky imagery uses HiPS.
- Planetary surfaces use quadtrees and progressive or virtual textures.
- Orbit computation is limited to visible or selected objects.

Technical targets for the MVP:

- The application becomes usable before large catalogues finish loading.
- Catalogues stream in small binary tiles.
- A frame draws tens or hundreds of thousands of points from the available population.
- Distant or faint objects are aggregated.
- Decoding and GPU buffer preparation keep the main UI thread responsive.
- A floating origin and local coordinate frames preserve precision across scales.

## AI and queries

The proposed query workflow confines execution to validated operations:

1. A visitor asks a question.
2. The AI selects a dataset and proposes a structured query AST.
3. A validator checks tables, fields, allowed operations and query cost.
4. The AST compiles to restricted read-only SQL or ADQL.
5. The visitor can inspect the resulting query, definitions and assumptions.
6. The result becomes a separate scene layer.

Queries have result limits, timeouts and complexity limits. For ambiguous terms such as “Earth-like”, the interface exposes the selected criteria: radius, mass, equilibrium temperature, stellar type, confirmation status and whether missing values are admissible. The visitor can edit the criteria and rerun the query.

## Data sources

Proposed primary sources:

- [Gaia Archive](https://gea.esac.esa.int/archive/) for stars, positions, parallaxes, proper motions, photometry and astrophysical parameters.
- [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/) for confirmed exoplanets, candidates and system properties.
- [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) and SPICE for Solar System body and spacecraft ephemerides.
- [SIMBAD](https://simbad.cds.unistra.fr/simbad/) for identifiers, object types, cross-identifications and bibliography.
- [VizieR](https://vizier.cds.unistra.fr/) for published astronomical catalogues.
- [NASA/IPAC Extragalactic Database](https://ned.ipac.caltech.edu/) for galaxies, redshifts and extragalactic distances.
- [HiPS](https://aladin.cds.unistra.fr/hips/) for progressive sky imagery and catalogues.
- IAU for official stellar names and astronomical nomenclature.

Check each dataset's license, attribution, permitted update frequency and redistribution terms before inclusion.

## Time and simulation

Time has a different interpretation at each scale:

- **Solar System** uses dynamic ephemerides within their validity intervals.
- **Stars** have a separate proper-motion mode with explicitly labelled extrapolation.
- **Deep space** uses lookback time and redshift.
- **The future Sun, an Andromeda collision and other scenarios** belong in a separate simulation mode tied to a specific scientific model.

Future simulations should remain distinct from the observed catalogue, with the limits of their predictions visible.

## MVP

The first public version is intended to deliver one working path through the product.

### 1. Solar System

- Sun, planets and major satellites.
- Real positions and orbits.
- A bounded timeline.
- Several well-known spacecraft.
- Switching between orbital and free camera modes.

### 2. Stellar neighbourhood

- Between 100,000 and one million prepared Gaia sources.
- Distances with data-quality constraints.
- Colour, brightness and proper motion.
- Nearby systems.
- Constellation figures and official sky regions.

### 3. Exoplanets

- Confirmed systems from the NASA Exoplanet Archive.
- Filters for radius, mass, period, temperature and distance.
- Appearance models labelled Illustrative.
- A ready-to-use search for Earth-like candidates.

### 4. Deep space

- A catalogue of bright Messier/NGC objects.
- The Local Group and several nearby galaxy groups.
- Telescopic images on approach.
- A transition to schematic Galactic and extragalactic views.

### 5. Research interface

- Search by name.
- AI queries for a limited set of scenarios.
- A query editor.
- A results table.
- A visual results layer.
- Object cards with provenance.
- A shareable scene URL.

### 6. Educational journeys

- Earth to the Moon.
- The structure of the Solar System.
- The nearest stars.
- Orion in three dimensions.
- The search for potentially Earth-like exoplanets.
- Earth to the Milky Way, the Local Group and the observable Universe.

## Outside the MVP

- User accounts and social features.
- An administration panel.
- Full VR support.
- Landing on arbitrary procedurally generated planetary surfaces.
- Physical simulation of arbitrary changes to masses and orbits.
- Loading billions of objects into the browser simultaneously.
- Representing unknown regions of the Universe as real catalogue objects.
- A single precise timeline from the formation of the Universe to the distant future.

## Success criteria for the first version

- The application opens in a modern browser without installation.
- Travel from Earth to the nearest stars feels continuous.
- The camera remains controllable at all supported scales.
- A visitor can ask at least one natural-language question and inspect the query, table and 3D layer.
- The “Orion in 3D” and “Earth-like exoplanets” scenarios work end to end.
- Every displayed scientific parameter has a unit and a source.
- The application remains interactive while streaming.
- Opening a shared link reproduces the scene.

## After the MVP

- More complete Gaia and NED catalogues.
- Layers at different wavelengths.
- User-supplied datasets.
- Authoring and publishing tours.
- An extended timeline.
- Scientific simulations of stellar and galactic evolution.
- Gamepad and VR support.
- Localization.
- Collaborative education and a planetarium mode.

## Related projects

- [NASA Eyes](https://science.nasa.gov/eyes/)
- [WorldWide Telescope](https://worldwidetelescope.org/home/)
- [ESASky](https://sky.esa.int/esasky/)
- [Gaia Sky](https://gaiasky.space/)
- [OpenSpace](https://www.openspaceproject.com/)
- [SpaceEngine](https://spaceengine.org/)
- [Stellarium](https://stellarium.org/)

These projects inform technical and interaction design. Talk to Stars maintains its own renderer, data model and interface for turning queries into journeys.

The full local ATNF 2.9.0 neutron-star catalogue contains 4,503 entries, including 4,429 with 3D positions and 74 for inspection only. Navigator includes a Neutron stars group and search by J/B designation or common name. Pulsar planetary systems retain their identifiers. On approach, a schematic compact-remnant model appears. Visual mode slows rapid beam rotation to 3 s. Scientific mode uses the catalogue period and averages unresolved motion. The 12 km radius and beam geometry are explicit assumptions. [Neutron stars(project/NEUTRON_STAR_CATALOG.md)

The pinned Fortin LMXB/HMXB catalogues supply 354 compact binaries, including black holes and neutron stars, with sources and confidence flags preserved. Eight existing black-hole systems link to their companions through the shared topology. V404 Cygni includes a distant third star. Objects with unknown geometry are available for data inspection. [Compact binaries(project/COMPACT_BINARY_CATALOG.md)

## Documentation

- [Project documentation](./project/README.md): architecture, plans, scientific data and implementation contracts.
- [Astronomy knowledge](./knowledge/README.md): source-backed object knowledge and its editorial format.
- [AI chat documentation](./ai/README.md): architecture, setup, plans and evaluations.
- [Reports](./reports/README.md): dated evidence and historical investigations.
- [Documentation policy](./project/DOCUMENTATION_POLICY.md): placement, splitting and source-of-truth rules.

Asset credits and licenses remain next to their assets. The [visual contract](./VISUAL_CONTRACT.md) remains at the repository root.
