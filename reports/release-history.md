# Talk to Stars release history

These records describe the features, limitations and checks at each release. Early identifiers belong to the history before the clean repository snapshot. Some versions have only a summary. For current behaviour see [project status](../project/PROJECT_STATUS.md). For version tracking see [the release baseline](../project/PRODUCTION.md#release-baseline-after-the-clean-snapshot).

## `1.2.0`

- Touch navigation separates selection from flight. A magnifier, nearby targets and system links help you choose small or crowded objects. The bottom bar offers flight controls and a way back to the previous view. Drag Navigator up to expand search and the catalogue.
- Open **Death of a star** from related object cards, compare the model with observations of AT2019qiz and return to the original object. [Scenario notes](../project/SCENARIO_REPLAY.md)

## `1.1.0`

- Death of a star compares three stellar encounters. Two use sampled Price et al. gas distributions. The wide pass illustrates survival. The [scenario notes](../project/SCENARIO_REPLAY.md) document orbital approximations, scale and coverage.
- [Atlas Studio](../project/ATLAS_STUDIO.md) renders local replay and dated scene films offline.

## `1.0.0`

- Open Object from Navigator or a query result without moving the camera. Share the selection or choose Fly to start a journey. Object names now include linked astronomical symbols where available.
- Navigator and Object report confirmed catalogue planet counts, including planets outside the rendered model. Shared links restore catalogue planets for built-in stellar systems. [Counting rules](../project/QUERY_DATA_CONTRACT.md)
- Catalogue and curated stellar systems share orbit geometry. Survey shells and impact guides use closed lines supported by WebGPU.
- The [stability checks](./stability-checks-2026-12-25.md) document the initial failures and mobile emulation. All 14 failed browser cases passed in targeted follow-up runs. Performance on a physical phone remains unverified.

## `0.37.0`

- Playable and Explore launch AT2019qiz, V838 Monocerotis, GW170817 and the total solar eclipse of 8 April 2024. The four demonstrations share the Atlas renderer, playback controls and camera. Each opens directly in its local frame. [Sources and limitations](../project/SCENARIO_REPLAY.md#local-event-demonstrations)
- In Time, compare two minimum separations for the tidal encounter. Shared links restore a paused frame, the comparison setting and the camera view.
- The release candidate is `0f20491632cdd7c99b3147f208c55032a3233d92`.

## `0.36.0`

- Recent discoveries now combines the seven 3D events with seven dated announcements. Fly to PDS 70, Gaia-14, Gaia BH27 or one of 23 candidate binaries. Explore two lens models and the distant object 2026 ED138. [Sources and assumptions](../project/COMPACT_BINARY_CATALOG.md#recent-discoveries)
- Playable lists Navigator targets with replay or study controls. Black hole shadows occlude background geometry and depth-tested guides. Foreground geometry remains visible.
- The [query audit](./query-data-audit.md) covers the 22 December 2026 NASA snapshot. The refreshed catalogue packs have new snapshot IDs.
- The release candidate is `24784e099340d1ce5d196c9267f784715e979899`.

## `0.35.0`

- Navigator → Recent discoveries opens seven interactive reconstructions with source links and model assumptions. The player has its own clock. Four events offer flights to Betelgeuse, M87*, WISPIT 2 and HD 80606 b. The remaining events show a proposed ring eclipse, a comet breakup and a possible origin for debris disks.
- STORM 58 uses shared object classification, satellite comparisons and appearance disclosures. The local supervisor checks that React entry points load.
- The isolated checkout at `d394ccd0c972413bbcdbce32dba623cad52b1e51` passed 1,490 unit and integration tests, three supervisor checks, lint, type checking, production build and the discovery and exomoon Chromium scenarios.

## `0.34.0`

- Search for STORM 58 or exomoons in Navigator. Use Navigator to fly between the planetary host and each candidate. Object compares the host with Earth and the candidates with the Moon, and discloses the illustrative Auto surfaces. The three candidates remain separate from confirmed exoplanets.
- [Vanderburg et al. (2026), Table 2](https://doi.org/10.3847/2041-8213/aec1da) supplies the transit fits. The display uses the favoured period for i and the median periods for ii and iii. The model assumes circular orbits and illustrative colours. The [cluster membership study](https://arxiv.org/abs/2612.13874) provides the sky identification and adopted cluster distance. No stellar orbit is assigned.

## `0.33.1`

- Atlas adjusts rendering resolution to measured frame times, defers small spacecraft models and skips inactive catalogue layers. Live readings update independently of Navigator. Visible orbit guides and trails refresh progressively during playback.
- Two-finger twisting rolls the view. Mobile browsers without native fullscreen can expand the scene and restore the previous panels.
- The impact renderer smooths high-resolution impact surfaces and updates heating between mesh builds.

## `0.33.0`

- Two-finger gestures control flight and orbit distance. Tapping identifies an object in place. The hold-to-fly gesture gives touch users more time to cancel. The mobile toolbar provides Orbit and browser fullscreen where supported.
- The impact study compares the previous and high-resolution three-layer Mercury impact simulations on one timeline.
- Earth retains its atmospheric limb. Camera travel respects surface crossings, and the selection cursor setting also controls the center crosshair.

## `0.32.0`

Firebase Hosting for the atlas, separate AI and Gaia services, and Solar System trajectory replays.

- **Navigation history and shared views (`CAM-001`, `ATLAS-001`).** Ctrl/Cmd+Z undoes an object selection or Fly to action. Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y redoes it. Returning from Alpha Centauri restores the Milky Way L3 camera pose and host. Shared views preserve the field of view along with the camera position, orientation and host chain.
- **Streamed stars (`CAT-003`).** The detailed Gaia tile set suspends outside the nearby Milky Way view. Promoted stars remain selectable after their tile leaves the active set. The Sun → streamed star → TRAPPIST-1 e route restores the same star from in-session history and from a shared link using embedded astrometry, including short Gaia Sky catalogue identifiers. [Gaia Sky data format](https://gaia.ari.uni-heidelberg.de/gaiasky/docs/master/Format-star-catalog.html)
- **Orbits and figures (`ORBIT-001`, `LABEL-001`, `CONST-001`).** Solar System orbit guides vary segment density with estimated projected error. Their tiers share the same orbital samples in both scale modes. Highlighted constellation labels hold their positions while space allows and fade when crowded. Sagittarius keeps its highlighted line figure through L3, and Kaus Australis and Sagittarius A* are reachable from Navigator.
- **Performance (`PERF-001`).** The L1–L5 development WebGL baseline records frame times, draws, transferred data, renderer resources and distinct scene counts. L1 produced the longest frame-time tail in this run. [Reference run](./atlas-performance-baseline-2026-12-01.md)

- **Voyager mission replay (`EPH-002`).** Both launch-to-heliopause timelines mark the termination-shock and heliopause crossings. Scrubbing or selecting a marker pauses at the chosen epoch. The information button shows Horizons sample coverage and interpolation. Voyager crossing dates are given to the day. [Voyager mission chronology](https://voyager.gsfc.nasa.gov/mission.html)
- **Object (`CATUI-002`, `CARD-001`, `EXO-001`).** Solar object cards link their astronomical symbols to the source chart. Diameter comparisons label the magnification whenever the smaller body needs an inset scale. Exoplanet cards expose pinned measurements, asymmetric errors, limits and references in both modes. L2 now encloses the enlarged Visual orbit of compact imported systems such as GJ 1214, keeping the planet visible after approach. [NASA symbol chart](https://science.nasa.gov/resource/solar-system-symbols/)
- **Queries and orbits (`QUERY-002`, `ORBIT-001`).** CSV downloads all matching rows from the pinned query with field units and catalogue IDs. Natural Solar System orbit lines gained baseline contrast and the selected orbit is brighter, including applicable stellar and exoplanet guides.
- **Gaia picking (`CAT-003`).** Chromium 156.0.8078.4 with a 1440 × 900 viewport and synthetic, uniformly distributed screen positions yielded p95 rebuild times of 2.4, 14.0 and 28.7 ms at 10k, 100k and 250k sources. The corresponding p95 of the mean time per cached pick in 200-pick batches was 1.5, 10 and 19.5 µs. These timings exclude world-to-screen projection. Keep the CPU screen grid for cached clicks. Profile camera-motion invalidation and rebuilding on real tiles before considering GPU picking. [Benchmark](../scripts/benchmark-gaia-picking.mjs)
- **Figure targets and surface regression (`CONST-001`, `ASSET-001`).** Castor and Sirius illustrate how HIP identities bind to unresolved systems and how to select a resolved member. A Chromium regression approaches Uranus, checks the visible mesh, colour variation and the 2048-pixel canonical map in each mode, and attaches both rendered views. [Figure-star contract](../project/CONSTELLATION_QUERY_CONTRACT.md) · [Browser check](../tests/e2e/catalogue-backlog.spec.ts)

## `0.31.0`

Talk to Stars opens alongside Navigator and supports guided flights to named destinations. Moon arrivals frame the body, the header tracks camera-scale changes immediately, and Navigator offers S-star playback. Distant L10 views show full-source DESI counts. In stellar systems, the Visual overview keeps unresolved hosts legible, crowded labels give priority to selected and hovered objects, and V404 Cygni demonstrates the corrected donor limb in the stellar comparison. Altair and Achernar use their published pole orientations and periods. M33 X-7 discloses the limits of the mass-transfer scene.

The isolated application snapshot `50884be` passed 1,308 tests, ESLint, TypeScript, the production build and 17 of 18 Chromium scenarios. The Alpha Centauri scenario expected distance in the old panel. Candidate `52852ea` changes that test locator to the Object card and passes the round trip, completing all 18 browser checks. The Xiangliu flight regression starts in the Local Volume and checks the five-radius framing after arrival and during playback. Distance is preserved by recalculating the destination in the current camera frame when the floating origin moves.

## `0.30.0`

Brown dwarfs gained banded atmospheres in Atlas. The Sun marker is hidden at external L2. Fixes cover trails for the fast PH1 components, the outer orbit of Epsilon Indi B, the Ba/Bb centre of mass and scale-cube ordering between L2 and L3.

Candidate `02a676d7897621954e3b99352b368ce0d21e3d7f` passed 1269 tests in 231 files, ESLint, TypeScript and the production build. Six Chromium scenarios covered the scale guides, round-trip flight to Alpha Centauri, three dwarf-star routes and direct entry into the Sgr A* system.

## `0.29.0`

AI chat supports pulsars, stars used in constellation figures and multiple systems. Atlas shows observed black-hole pairs, the transition from galaxy 3C 273 to the quasar disc, the Crab Nebula's flash and expansion, and the photospheres of resolved stars. The hidden 3C 273 object can no longer be picked in the Local Group. All 102 Local Group catalogue records remain available.

Verified commit: `aa0380a`. Previous candidate `e42a21b` passed 1,259 unit/integration tests, ESLint, TypeScript, the production build and 21 affected Chromium scenarios. The broad browser run and rechecks covered 144 scenarios, including six using the live OpenAI API. The full separate AI suite on `e42a21b` passed 154/158. After the planner fix, all four previously failing critical questions passed against the live API. Under the agreed verification scope the other 154 questions and broad checks were not repeated on the final commit.

## `0.28.0`

A shared field/operator registry and two English domain modules support planetary systems and 29 black-hole objects through one validator/Worker. Queries handle mass, class, activity, distance and aliases with strict boundaries, context retention and source notes grounded in the results. The object table supports select/fly, and answers use the actual ResultSet. Final live regression passed 58/58, including 54/54 critical cases, on a development set. Held-out performance was not measured. [Full report](./ai-query-domains-live-2026-11-27.md). Pulsars, multiplicity and queries on physical system composition remain subsequent steps. L10/L11 gates are still open.

Pinned query release candidate: `b164333b05de2a067dd7d489a4277d992f9930d2`; 1033 unit/integration tests, full lint/typecheck/build, five affected Chromium flows and 58 live AI cases passed in the isolated checkout. Later main-branch commits remain outside that pinned release.

## `0.27.0`

- Dedicated 1054–2016 Crab expansion timeline with a 24-second Replay, Pause, Restart, year selection, Reference view and phase persistence in Share state. Solar time stays fixed, and links open paused at the selected year.
- The gas network scales about the published origin without changing the source buffers, exactly recovering the SITELLE geometry in 2016. During playback the Hubble photograph is hidden. Shape and display colours are fixed. The model omits flash, filament formation and luminosity history.
- Pinned release candidate `cba0fe72b1fa4be288230df0c274261ea7fb1959` has the same source code as the verified `fbab4d7`. The isolated checkout passed 1011/1011 unit/integration tests, lint, TypeScript, production build, two Crab Chromium E2Es and eight additional catalogue E2Es. Version metadata was checked separately and the final production build repeated after the version bump.
- Later commits and concurrent unfinished edits belong to the next release. L10/L11 gates remain open, with `0.28.0` and `0.29.0` as the next respective targets.

## `0.26.0`

- ATNF 2.9.0 provides 4503 neutron stars, 4429 spatial markers, a lazily loaded remnant model and explicitly illustrative beam geometry.
- Nearby nuclei now include M81, Centaurus A, NGC 4945 and NGC 4258. Navigator search spans levels, with fixes for host and URL navigation.
- SITELLE supplies the observed Crab gas reconstruction. Other changes cover Hubble view registration, Andromeda refinements and queries that include local Solar planets.
- The catalogue includes 354 compact binaries from pinned Fortin LMXB/HMXB VOTables and published supplements, preserving source flags and references.
- Eight existing black-hole systems now link to companions through the shared topology. Both components of a close pair receive barycentric offsets. V404's distant star uses projected separation without an invented outer orbit.
- Accreting neutron stars reuse the existing 12 km display model and retain their own provenance. Uncertain classifications, unknown geometry and unsupported remnants remain inspection-only.
- Existing IDs, coordinate anchors, surfaces and activity models are preserved. Search for previously expanded components now retains the original catalogue identity.
- Candidate `2ed7be5` was verified in an isolated checkout with the full unit/integration suite (1007 tests in 198 files), TypeScript, ESLint and production build. Browser scenarios for compact systems, black holes, ATNF and S-stars were checked separately. L10/L11 gates remain open.

Sources, reproducibility and limitations are in [COMPACT_BINARY_CATALOG.md](../project/COMPACT_BINARY_CATALOG.md).

## `0.25.0`

Added 11 black holes to Sgr A* with search, host hierarchy, flight, local systems and exact URL restoration. Model radii and time depend on mass. Quiescent objects have no bright disc. See [BLACK_HOLE_CATALOG.md](../project/BLACK_HOLE_CATALOG.md) for sources and limitations.

## `0.24.0`

- Crab Nebula / M1 has a nebula group in the L4 Navigator, alias search, selection, Fly to, orbit camera and restoration from Share state.
- The 1999–2000 Hubble image fades continuously into an image-derived volume and detailed filaments. Depth, hidden structure and front/back assignment are disclosed as assumptions. Both display modes preserve the image source and colours.
- A manifest pins the source JPEG with its SHA-256, CC BY 4.0 and full credit. Explosion evolution remains research task `NEB-002`.
- Release candidate `02ee27553cfb99b89bb3d9197a1bec14967331a6`.
- The isolated release check passed 938 unit/integration tests. Six initial timeouts passed when four files were rerun with one worker (21/21). Lint, typecheck and production build passed. Three affected Chromium E2Es passed. An initial Sgr A* WebGL startup failure passed on an isolated rerun. Test code and limits were unchanged.

## `0.23.0`

- The early OpenAI query chat uses strict plans, the shared validator/Worker and a pinned snapshot. Checks included a live smoke test, 32/32 regression cases and a Chromium flow. See the [live evaluation report](./ai-query-live-2026-11-27.md) for measurements and scope.
- The planner now retains unsupported conditions and avoids repeated clarification of an already specified galaxy quantity. Provider failures preserve manual queries and the previous result.
- Distant galaxy light is batched and detail geometry limited to the visible set. Satellite optical sizes/brightness were corrected and the obsolete Sun label hidden at extragalactic scales.
- L10/L11, SceneLayers, SQL and external catalogue enrichment retain their own open gates.
- Release candidate `6d6b028308c1fdda799b742f52120f729c0d63ed`.
- An isolated checkout passed 926/926 unit/integration tests, lint, typecheck, production build and 4/4 affected Chromium E2Es. A separate report covers live API verification.

## `0.22.0`

- All 70 Virgo and 16 Fornax members use the shared statistical 3D generator, with a common frame for the distant optical medium and detailed particles. The shared regional haze and circle were removed. Names and navigation remain.
- Individual SBF distances from NGVS/ACS cover 55 Virgo and 8 Fornax galaxies, with published errors and separate calibration systematics. Another 23 objects retain a labelled mean distance. Model sizes and orientations for cluster galaxies remain assumptions.
- Distant Local Volume galaxies use soft integrated light in place of outlined markers. Shared models cover 689 external galaxies. The Milky Way retains its dedicated Gaia Sky renderer.
- The first local query engine runs in a Worker over a checksummed pack, with a typed AST, cancellation, ResultSet, table, selection of existing objects and URL state. L10/L11 and later query/AI gates remain open.

## `0.21.1`

- All 603 external galaxies in the current census have Visual 3D profiles. The Milky Way retains its dedicated Gaia Sky renderer. Coverage includes dwarf satellites, LMC/SMC and records with incomplete geometry.
- Published sizes, PA and ellipticity are preserved. Assumed depth and size/shape proxies remain distinct from measurements. Scientific and Catalogue only keep their original ellipses/markers. The L4 SMC retains the observed Cepheid populations.
- Duplicate entries `Sag dSph` and `Sagittarius dSph` now resolve to a single target. The deduplicated census contains 604 objects. Both sources retain their raw measurements and the old URL redirects to the McConnachie identity.
- Includes the committed fixes to light-year scale frames and L11/bonus flight bounds. L10/L11 gates remain open.
- Pinned candidate `bfe23b25b311ca5b91e57a5535ac58e4e4cbf748` passed 825 unit/integration tests, lint, TypeScript and production build. Six affected E2Es covered specific galaxies and WebGPU/WebGL. The isolated checkout used the same Git tree as the main version.

## `0.21.0`

- Two publications supply 40 objects and 44 solutions, with 39 spatial orbits and data-only inspection for S111.
- Four GRAVITY 2022 solutions are retained. Alternative elements, published periods, uncertainties and source calibrations stay separate.
- K photometry is disclosed as separate evidence and leaves optical brightness and radius estimates unchanged.
- Shared Navigator, flight restrictions, persistent camera targets and URL inspection support records without spatial reconstructions.

Release snapshot `90b47ba` passed 788 unit/integration tests in 169 files,
full ESLint, TypeScript, the production build, source-table reproducibility checks
and all 12 affected Playwright scenarios in full Chromium.

### Release verification for `0.20.0`

- Nested barycentres are selectable, with their own flight targets, orbit guides, Saved and URL support.
- The catalogue contains 6,120 records: 5,211 spatial systems and 909 structure cards. Records without geometry disable flight and retain the camera target.
- The index contains 5,945 unambiguous Gaia source IDs, 568 explicitly ambiguous ones and 136 named bindings. Existing systems retain their published IDs and physical parameters.
- A cold approach discovers the Sgr A* system. The comparison uses a separate relativistic hot-flow model with explicit limitations.
- Cancelling asynchronous initialization avoids an extra WebGL renderer. The distant Sun marker retained its position and selection inside external L2 at this release. Dormant solar geometry does not intercept clicks.

## `0.19.0`

- The shared system catalogue is independent of planet detection. It contains 5,211 MSC/ORB6 systems, 119 bindings to existing object IDs, on-demand instantiation, a nested Navigator and URL restoration.
- S2, S29, S38 and S55 use a reproducible GRAVITY snapshot with separate IDs for objects, solutions and potentials. The existing Sgr A* remains the sole anchor. Physical properties without a source stay unknown, and the cards disclose the Keplerian approximation.
- Published orbital angles transform into the shared ECLIPJ2000 frame. Motion, orbit lines, picking and camera use consistent positions. The barycentres of new multiple systems retain a fixed reference frame.
- The accumulated development changes include L10/L11 pilots and catalogue-constrained 3D models of the Local Volume. The catalogue release leaves the L10/L11 gates open. Their milestones at this stage were `0.20.0` and `0.21.0`.

## `0.18.0`

- Atlas gained L8 Laniakea as an observer-centred inferred basin with pinned coordinates, provenance and a soft density/flow representation that avoids implying a solid object.
- The L9 foundation uses a reproducible public 2MRS/HEASARC pack with 44,599 catalogued tracers, 15,989 populated density tiles, a camera-relative origin and a lazy production layer free of synthetic diagnostic data.
- The L9 study provides the canonical tracer view and separately labelled experimental density, volume and filament-scaffold modes. Large-scale labels, LOD and scale frames are consistent with Atlas.
- Navigator preserves user destinations, the selection cursor stays anchored after rebasing, and W/S scale the speed relative to target distance in all atlas scenes.
- The release snapshot passed 611 unit/integration tests, TypeScript, ESLint, production build and the affected Playwright speed-control E2E scenario.

## `0.16.0`

- L7 gained separate aggregate objects for `Virgo Cluster` and `Fornax Cluster`. Their centroids and extents are derived from published member directions and labelled as catalogue navigation models. These do not imply physical boundaries.
- The overview labels each cluster rather than every bright galaxy. Members retain picking, search and cards, with soft, low-saturation markers replacing the red/blue crosshairs.
- Approaching a cluster frames its member distribution. Navigator exposes clusters as selectable parent entities. The card gives the record count, mean-distance plane and angular extent.
- The large catalogue of confirmed exoplanet systems materializes on demand. Multiple hosts have stable component resolution and flight targets without visual overlap.
- The release snapshot passed 542 unit/integration tests, TypeScript, ESLint, production build and the affected L7 Playwright E2E scenario.

## `0.15.0`

- The external L3→L2 handoff uses apparent physical size on screen. Modelled systems use their combined projected extent, while a single star uses its physical figure diameter with a `1.5–8px` overlap and entry/exit hysteresis.
- Only the active target system expands in advance from one L3 barycentric point into its L2 components. The same path handles any multiplicity without a special limit, preserving other L3 stars and the L3→L4 pipeline.
- The catalogue point, resolved star, Gaia/constellation background and telemetry share one transition weight. The object and background blend continuously across the level boundary.
- Ordinary `Fly to` interpolates target distance logarithmically, spreading visible object growth across the flight while retaining the end pose and existing `flyToView`/`flyToPose` behavior.
- The release snapshot passed 519 unit/integration tests, TypeScript, ESLint, production build and all 25 Playwright E2Es, including Alpha Centauri and entry into L4.

## `0.14.0`

- 4,857 exoplanet hosts gained stable system IDs, explicit capability flags and lazy topology records. Ambiguous Gaia matches no longer qualify for automatic admission as physically resolved stars.
- The pinned NASA PSCompPars snapshot contains 6,464 planets. A shared admission policy retains the `real` / `modelled` / `illustrative` basis, derives supported geometry and generates a reproducible review report.
- The first end-to-end implementation adds GJ 887 b, GJ 887 d, AU Mic d and eps Ind A b through the universal topology, including modelled semimajor axis, illustrative eccentricity and system barycentre. The card discloses the basis of each affected parameter.
- The 6,119 remaining admitted planets are available through the lazy catalogue with stable IDs and topology built on demand, without eager meshes. The refresh path separates read-only NASA TAP fetching, checksum, diff and a side-effect-free additive preview.
- Rapidly rotating stars in the shared catalogue receive the correct physical shapes.
- The release snapshot passed 516 unit/integration tests, TypeScript, ESLint, production build and all 25 Playwright E2E scenarios.

## `0.13.0`

- Physical shape is independent of nominal radius. Measured oblate spheroids and triaxial ellipsoids consistently affect meshes, picking, camera clearance, atmospheres, rings and the selection cursor.
- Nearby stars support photosphere shapes and gravity darkening through a shared shape catalogue, preserving their canonical surfaces and spectral tint rules.
- On entry from L2 to L1 the selected planet's additive heliocentric orbital trail fades before its billboard geometry reaches the camera. The thin orbit guide remains visible.
- The release snapshot passed 493 unit/integration tests, TypeScript, ESLint, production build and the affected Playwright E2E for approach across levels.

## `0.12.1`

- Distant additive Milky Way structures now yield earlier to the compact inner LOD, eliminating a brief bright flash during approach across levels.
- The hold-to-fly indicator has a minimum on-screen size and fixed camera-relative orientation to remain readable on distant targets.
- The release snapshot passed 481 unit/integration tests, TypeScript, ESLint, production build and the affected Playwright E2E for approach across levels.

## `0.12.0`

- Pressing and holding a scene object shows a progress ring and starts `Fly to` once the hold completes. Click-to-select and double-click-to-centre remain distinct actions.
- When entering L1 from L2 the system primary retains its heliocentric orbit and trail at reduced brightness. Other planets' paths fade through the shared atlas blend.
- Selecting the central star in L1 preserves all applicable orbit guides and trails.
- Visual orbits for eccentric moons account for the enlarged radius of the parent body, preventing the orbit from intersecting it at periapsis.
- The release snapshot passed 478 unit/integration tests, TypeScript, ESLint, production build and the affected Playwright E2E for entry into L1.

## `0.11.0`

- Local camera roll controls on `Q` / `E` and `[` / `]` rotate around the current viewing axis without changing position.
- Holding Shift in free flight temporarily engages the orbit camera through the same smooth refocus as a double click. The view direction no longer jumps.
- Approaches to small moons across levels retain the selected target and frame it stably after the transition.
- The selection cursor scales relative to the selected target and pulses visibly without merging with the object.
- The release snapshot passed 469 unit/integration tests, TypeScript, ESLint, production build and 25 Playwright E2E scenarios.

## `0.10.0`

- The reproducible `EXG-001` source-selection pilot chose McConnachie `J/AJ/144/4` as the Local Group authority, Cosmicflows-4 for distance and group enrichment, NED-LVS as a broad upstream candidate and the new NED API for verifying names, types, redshift flags and provenance. The fixture retains source responses, checksums and a coverage audit.
- The L6 catalogue census is complete. A reproducible UNGC snapshot contains 561 galaxies with `0 < Dist ≤ 8 Mpc`. After deduplicating 59 overlaps with McConnachie, Atlas/Navigator shows 604 distinct objects. 271 UNGC records have distance uncertainties. `Θ1 + main disturber` discloses environment, and scene LOD progressively shows `64 → 160 → 320 → all`. Virgo/Fornax remain L7 gateway markers at this stage.
- A cached screen grid indexes resident Gaia points without a linear scan on every pointer event. Hover provides a read-only preview. Clicking or double-clicking promotes the record to a pinned star with the same `source_id`, removes it from the point layer and retains Navigator and `Fly to` support.
- Shared URLs preserve a materialized Gaia source, its compact astrometry and its external stellar host. Local restoration occurs before scene initialization. Only old source-only links require an exact Gaia lookup.
- L4↔L5 distance/LOD is relative to the active galaxy centre (the measured centre / Sgr A* for the Milky Way). Orbiting at a fixed radius therefore no longer switches layers according to distance from the Sun.
- Gaia point LOD is capped at 10,000 resolved sources across ten nested brightness and spatial-coverage grades. The runtime reads Gaia Sky binary octree v2 directly. The external local pack contains 8,199,560 DR3 sources in 1,245 nodes, with an automatic fallback to the bundled 8,192-source fixture when the pack is absent.
- The first external stellar system implemented end to end is TRAPPIST-1 with seven confirmed planets.
- `MULTI-001` adds a common barycentric stellar-system layer and an end-to-end Kepler-16 system with components A/B, circumbinary planet b, dual lighting, Navigator and URL host-chain support.
- Stellar radius, planetary radii/masses, periods and semimajor axes come from the catalogue solution. Unknown surfaces are not invented.
- Approaching TRAPPIST-1 makes it the current L2 host and deactivates the local Solar System layer.
- URLs store the full typed host chain `Local Group → Milky Way → stellar neighbourhood → stellar system`. Reading legacy links migrates their single `host` field. Camera and Technical show the current context.
- Instantaneous phases and the shared orbital plane are explicitly identified as a circular display reconstruction. Full transit ephemerides are unavailable.
- On desktop, Navigator uses about 62% of the right-hand stack when Object is open and the full available height otherwise. The list scrolls without overlapping Camera.
- Navigator has universal scopes from `L2 Stellar system` to `L5 Galaxy group`, shows the current host separately and builds a single expandable tree with groups and counts for all levels.
- `Key / All`, lazy expansion of branches and native browser `content-visibility` limit work on long lists. Flat search displays breadcrumbs and expands the complete path after selection.
- Expanding, selecting and `Fly to` are separate actions. The tree implements `tree/treeitem` semantics and keyboard actions for `↑/↓/←/→`, `Home/End` and `Enter/Space`.
- Camera telemetry uses shrinkable grid columns. A long `DISPLAY POSITION` value no longer overlaps `Flight speed`.
- Technical telemetry separates resolved catalogue records, aggregate layers/unresolved flux and display-model samples previously grouped under `Objects`.
- Any materialized Gaia star can become the local stellar host on approach and uses the shared `point → disk → photosphere` LOD relative to its own centre, independently of camera distance from the Sun.
- A materialized Gaia star retains the resident source's L4 point size. Hover no longer enlarges the point into a bead or changes persistent scene state.
- The shared Visual stellar texture retains detail with raised midtones and shadow floor. The Sun uses a light white-gold tint in place of dark orange.
- The release snapshot passed 460 unit/integration tests, TypeScript, ESLint, production build and 24 Playwright E2E scenarios.

## Release verification for `0.20.0`

The following checks passed on an isolated snapshot of candidate `af812823070eaf3438fc51f2bde0564666a20646`.

- 776 unit/integration tests in 165 files.
- TypeScript, ESLint and the production build.
- Nine affected Playwright scenarios in full Chromium covered a single WebGL context across a StrictMode remount, KELT-4 without live TAP, Castor components, the inner barycenter and Scientific/share/reload, the structure card and Saved, a streamed Gaia source, a cold approach to Sgr A*, restoring S29, and selecting the distant Sun marker.
- A byte-for-byte reproducibility check of the MSC/ORB6 snapshot and `git diff --check`.

The version is applied after candidate verification. The metadata and production build were checked separately.

## Release verification for `0.19.0`

The following checks passed in an isolated worktree at candidate `97d471063d2918f2937c5a71ce8b711260ec7048`.

- 756 unit/integration tests in 161 files.
- TypeScript, ESLint and the production build.
- Three affected Playwright routes covered Castor → component → share/reload, the existing KELT-4 route, and S29 → share/reload → the original Sgr A*.
- `git diff --check` and a reproducibility check for the Galactic Centre snapshot.

The version is applied only after candidate verification. Subsequent commits in the shared checkout belong to the next release. The version policy and production build are checked separately after the package version changes.

## Release verification for `0.18.0`

The following checks passed locally on an isolated snapshot before the `v0.18.0` tag.

- TypeScript typecheck;
- ESLint;
- 611 unit/integration tests.
- production build;
- The affected Playwright E2E scenario for speed control.
- `git diff --check`.

## Earlier releases

| Version       | Main result                                                                                        |
| ------------- | -------------------------------------------------------------------------------------------------- |
| M0–M1         | Technical foundation, Flight Lab, free flight, picking, floating origin and URL snapshots          |
| M2–M3         | Solar Lab, navigation, cards, scales, time and the approximate JPL model                           |
| `0.4.0`       | Gaia background, first surfaces, axes, atmospheres and Visual/Scientific modes                     |
| `0.5.0–0.5.6` | Moons, small bodies, belts, the Pluto system, shared panels and camera-relative precision          |
| `0.6.0–0.6.1` | Gaia bridge, L2↔L3 transitions, smooth atlas blending and the first Visual-mode stars              |
| `0.7.0–0.7.3` | Outer Solar System, contextual UI and full close-ups of nearby stars                               |
| `0.8.0–0.8.2` | Gaia streaming, L4, L0/L1, provenance and photometric LOD                                          |
| `0.9.0`       | First end-to-end L5 Local Group implementation                                                     |
| `0.10.0`      | Unified Atlas through L6, external star systems and reproducible catalogs                          |
| `0.11.0`      | Roll controls, smooth Shift-refocus and stable approaches across levels                            |
| `0.12.0`      | Hold-to-fly and a continuous orbit/tail for the primary object at L1                               |
| `0.12.1`      | Milky Way flashing fixed and a legible hold-to-fly indicator                                       |
| `0.13.0`      | Physical body shapes and a fix for the orbital trail flash on L2→L1                                |
| `0.14.0`      | Exoplanet pilot with provenance, a lazy-loaded bulk catalog and refresh preview                    |
| `0.15.0`      | Smooth screen-space L3→L2 handoff for single and multiple star systems                             |
| `0.16.0`      | Completed L7 with Virgo/Fornax aggregates and soft member markers                                  |
| `0.19.0`      | Shared multiple-system catalog, Sgr A* S-stars and consistent catalog orbits                       |
| `0.20.0`      | Barycenters, exact Gaia source identity and systems without spatial geometry                       |
| `0.21.0`      | 40 Sgr A* objects, separate orbital solutions and inspection of S111 despite its unsupported orbit |
