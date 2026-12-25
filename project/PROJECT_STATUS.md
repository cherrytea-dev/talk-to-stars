# Talk to Stars project status

Crab Replay opens with a flash that rises quickly to a bright white centre, with a soft optical halo and a fading tail. Flash, gas and camera share the scenario date, so pausing or seeking reproduces the same frame. Optical filament expansion is calibrated to the present-day mean `v/(r/t)=1.06`. The camera stays inside the future remnant as gas expands around it through 2016. Spatial levels L3/L2 expose the remnant's neighbourhood and interior through a local-structure host. Fly/Replay from L11bonus restores the scientific scene before approach. The early motion law and flash profile are disclosed model assumptions. The SITELLE source geometry and gas display palette are preserved. [Contract and sources](./CRAB_NEBULA.md). The earlier verification run is documented in the [report](../reports/crab-interior-release-2026-11-28.md).

Central black holes in M81, Centaurus A, NGC 4945 and NGC 4258 bring the base catalogue to 16 targets. Galaxy cards link directly to their black holes. Compact-object markers appear when approaching the selected galaxy, and M31* is available in the discovered L4 Andromeda frame. Composing the model-view matrix on the CPU eliminated jitter in the shared lens geometry during orbit, preserving the physical scale and Sgr A* settings.

The curated base catalogue contains 16 black-hole targets. Cygnus X-1, Gaia BH1/BH2/BH3, V404 Cygni, M31*, M33 X-7, M32, LMC X-1/X-3 and M87* joined the original Sgr A*. Host-galaxy nesting, local systems, search and shared-state restoration are supported. Each model uses its own mass. Quiescent objects have no bright disc. External objects adopt host-catalogue distances without claiming individual depth. A separate compact-system import supplies companion composition and geometry. [BLACK_HOLE_CATALOG.md](./BLACK_HOLE_CATALOG.md)

> **Purpose:** this snapshot records what works, what evidence it uses and which limitations apply to the current version.
>
> [PRODUCT_BACKLOG.md](./PRODUCT_BACKLOG.md) is the sole list of future tasks. [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) gives the milestone sequence and completion criteria.

## Current status

V404 Cygni’s donor is available under Visual Lab → Stars. Its corona follows the actual deformed photosphere around the Roche tip. The M33 X-7 donor card describes wind accretion, possible additional overflow and the limits of the orbital scene. [M33 X-7 spectroscopy](https://doi.org/10.1051/0004-6361/202243683)

Atlas has published pole profiles for two external catalogue stars. Altair (HIP 97649) uses inclination 50.65°, position angle 301.13° and a period of 7 h 46 min. Achernar (HIP 7588) uses 60.6°, 216.9° and 37.25 h. Both visible poles tilt toward the observer at their published sky angle. The resolved surface turns on the shared simulation clock. The named Lab samples and HIP aliases share these profiles. Both profiles supply a period. Pulsar beam geometry and tidal alignment in binaries are separate models. [Altair](https://doi.org/10.1051/0004-6361/201936830) · [Achernar, Table 6](https://www.aanda.org/articles/aa/pdf/2014/09/aa24144-14.pdf#page=9)

Navigator keeps the Queries tab. Explore finds objects by name or alias. Queries exposes catalogue predicates and dataset scope, opens saved query URLs, and lets the user inspect table rows and select an object even when the AI provider is unavailable. Talk to Stars opens alongside Navigator.

The header shows the current level on one line, for example Planetary System (L1). The clock icon marks the Time panel. During a replay, Time shows a scrubber and event markers. Hover or focus reveals each event's date and description, clicking a marker pauses at the event, and the information button opens sources and coverage. Replay actions in Navigator and Play in Time are gold, and saved bookmarks have a solid fill.

Navigator finds Van Maanen's Star, WISE 0855-0714 (also WISE 0855), Sirius B and both Epsilon Indi B components by name. Visual Lab shows TRAPPIST-1 b–h on a common Earth-radius scale with the Atlas surface choices. In the 1054 Crab replay the field briefly brightens when the source is in view near peak light. Waving on Kotika shows a hand first, then a heart above each cat.

In Navigator, the ▶ button for Sagittarius A* and its S-star system opens the orbital overview and starts the shared clock at 1 year/s. Pause in the Time panel stops the stars at their current orbital positions.

Black-hole cards show mass in solar masses and horizon diameter in solar diameters below the illustration. The header keeps each distance together with its unit at line breaks and provides a bookmark beside it.

Navigator, View, Camera and Time share a heading style. The Atlas header shows the panel count, current level and transition progress at the current camera scale. Hovering over the level reveals the host hierarchy. Camera shows the selected object's name and an Orbit switch. During travel, Fly to becomes Cancel travel in the same slot. Arrival enables Orbit so the camera moves with the target and keeps it centered. Turn Orbit off to move independently. Object gives its provenance, and Technical shows target distance and display coordinates. The Talk to Stars title returns home. Desktop Help lists the roll shortcuts and offers optional continuous mouse look. Touch users drag the scene to look around.

Fly to frames a selected moon at five of its displayed bounding radii in Visual and six physical bounding radii in Scientific. Planet-side approaches arrive on the exposed side of the moon. The camera follows the moon as the simulation advances.

In `0.31.0`, the distant observed L10 layer groups all 669,377 DESI EDR EPOViz records into 6,728 cells by ICRS HEALPix RING (NSIDE 16), redshift bin of width 0.05 and object class. On approach the atlas switches back to the catalogue sample of 167,114 points. The View panel identifies the current representation. [Data provenance and reproduction](../public/assets/cosmological-survey/ATTRIBUTION.md)

During the transition from a stellar system to its neighbourhood, the scale cubes share a physical scale. The smaller edge shows the system scale and the larger edge the neighbourhood scale. The return route was checked in Visual and Scientific.

Epsilon Indi shows the modelled outer orbit of barycentre B. Ba and Bb retain a common centre of mass along their eccentric orbit. The system card gives the inner period of about 11 years and modelled outer period of approximately 61,600 years.

The orbits and trails of PH1 Aa and Ab were checked relative to moving barycentre A in Visual and Scientific. At accelerated playback rates a trail updates once its end lags the star by more than a quarter of a screen pixel.

Inside an external local system, the Sun marker and its hover and selection targets are hidden. The marker is available at L3/L4. Returning home restores selection of the Sun itself.

Seven spatial S-star members now use individual atmosphere/evolution parameters from Habibi 2017. The other 30 classified objects have labelled population/K-flux models, and two objects of unknown type retain unknown physical parameters. Colour, size and brightness use these data in both modes. Cards disclose uncertainties and sources. All focused checks passed. Pinned candidate `1795ce4` passed 1219 unit/integration tests, lint, TypeScript, build and three Galactic-centre E2Es. The WISE 0855 scenario timed out in that run and passed during release verification. [Report](../reports/sstar-appearance-candidate-2026-11-28.md)

Explicitly classified brown dwarfs use the approved SBS Gaseous 05 surface, with copper-brown bands and scarlet cloud streaks. A dedicated renderer retains the asset and palette in Visual and Scientific. Temperature controls the display glow, and improved exposure makes cold, non-glowing objects visible. Solar rays and corona are omitted. White dwarfs, ordinary stars, planets, object sizes and selection retain their respective rules. Visual Lab offers four comparable variants and separate colour/glow controls local to the lab. The contract and canonical mapping are recorded in [VISUAL_CONTRACT.md](../VISUAL_CONTRACT.md).

The Stellar neighbourhood and Milky Way groups include 20 nearby brown dwarfs and 10 white dwarfs from Kirkpatrick 2024. The pilot adds 27 spatial objects. Sirius B and 40 Eridani B use existing multiple systems, and van Maanen's star retains its previous ID and appearance. Luhman 16 AB remains one unresolved source. WISE 0855 has no invented measured spectral class. Search, flight, Saved, URL restoration and cold approach are supported. Infrared photometry is disclosed separately from optical measurements. New radii without measurements are labelled display models. Shared materials and approved visual baselines are preserved. See [NEARBY_DWARF_CATALOG.md](./NEARBY_DWARF_CATALOG.md) for sources and reproduction.

Crab Nebula / M1 supports catalogue navigation, search, Fly to, orbit and Share state. The Earth view retains the 1999–2000 Hubble image. Other views use the published SITELLE kinematic geometry from 2016 observations, with 108,025 original gas points from the pinned Martin et al. dataset. Sinusoidal bends and mirrored surfaces were removed. Depth is inferred from velocities under uniform expansion, with Hubble colours projected for display. Sources and epochs are disclosed separately. Visual and Scientific preserve the same data. Replay uses the shared application clock, director/lifecycle and Time panel. The kinematic model reverses a nonlinear collapse of the source SITELLE geometry. Every gas element moves outwards without a seed shell or recontraction. Relative coordinates, density and emission change, and the final geometry matches the source. Historical links preserve the ordinary date and open paused. Early history and luminosity are disclosed model assumptions, with no MHD solution. See [CRAB_NEBULA.md](./CRAB_NEBULA.md) for the contract and reproducible import.

| Field                    | Value                                                                                                                                    |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Latest completed release | `0.37.0` — Four interactive events on the Atlas timeline |
| Working route            | `/lab/solar` (`/lab/flight` alias), with a separate development route for visual checks at `/lab/visuals`                                |
| Git branch               | `codex/m3-solar-time`                                                                                                                    |
| Release tag              | `v0.37.0`                                                                                                                                |
| Next milestone           | `0.38.0` — L10 cosmological survey / evolving web                                                                                        |
| Roadmap                  | `0.38.0` L10 → `0.39.0` L11 → `0.40.0` query foundation + SceneLayers → `0.41.0` SQL/ADQL → `0.42.0` mature AI workflow → `0.43.0` alpha |

The relativistic 3D model of Sgr A* from Visual Lab (`/lab/visuals?group=black-hole`) is integrated in Atlas. Screen-space LOD fades the distant marker into the selected thin disc from `f907e90` in both the galactic frame and local S-star system. The shared renderer traces Schwarzschild null geodesics with RK4 and models emission/absorption, Doppler boosting and gravitational redshift. Lensing reprojects the current framebuffer and uses the Gaia sky beyond its edges. The scale matches in Visual and Scientific. The assumed initial inclination of 85° is fixed in world coordinates. Plasma follows simulation time and the cursor pulses independently on renderer time. Visual Lab retains separate adjustable thick-flow and thin-disc models. Mass comes from the shared catalogue. Plasma colour and structure are illustrative, and the model omits Kerr spin and GRMHD. Planets and stars retain their canonical materials.

New releases use SemVer exclusively. The `M0–M3` designations are historical.

The scientific query contract and offline audit cover 6,488 distinct NASA planets, 4,871 Atlas system groups and 164 groups with unresolved boundaries. Within the selected cohort, 82 established systems contain exactly four confirmed planets. Counts are independent of admission and rendering. Missing radii remain missing. A synthetic fixture covers distinct counts, shared/nested membership, null and table-only rows. Reproduce the report with `node scripts/audit-query-data.mjs --check`. See [QUERY_DATA_CONTRACT.md](./QUERY_DATA_CONTRACT.md) for definitions and limitations.

New scientific queries include the local Solar System: 4,872 system rows, 6,488 NASA exoplanets and 8 Solar planets. Exactly eight planets returns the Solar System and KOI-351 (2 results). At least five returns 45 systems. The NASA-only dataset retains its own scope and revision hash. The UI offers an explicit switch to the full local dataset.

Navigator's Queries tab runs a typed read-only AST in a separate Worker over a checksummed pack. It supports numeric/null/boolean conditions, EXISTS over planets, stable sorting, pagination, cancellation and timeout. Its table reproduces the 82-system audit and can select, materialize or fly to an existing system. The URL and ordinary Share state store the QuerySpec and snapshot ID. The pack loads on demand independently of renderer/LOD. See [QUERY_ENGINE.md](./QUERY_ENGINE.md) for contracts, commands and measured limits. Named independent SceneLayers, a shared multi-dataset registry and a SQL/ADQL parser were still pending at this stage. In the table Proxima Cen expands to Proxima Centauri and keeps its catalogue alias. Select/fly opens its component in the wide Alpha Centauri system. Both catalogued planets belong to Proxima and support Explore and individual approaches. Components A/B and previously approved photometry are preserved.

Pulsar search uses the shared query pipeline. Local ATNF 2.9.0 has 4,503 records, with 4,462 admitted by the versioned broad-pulsar policy and 74 table-only rows. The compiler applies a mandatory population filter to `pulsars`, while `atnf` retains the full source. Queries support scientific spin period, derived frequency, distance and its basis, strict/inclusive bounds, nulls, aliases, follow-up and existing navigation through a separate canonical ID. The shared card includes sources, raw qualifiers and Fly. The final live regression passed 102/102 cases, including 98 critical cases, and eight Chromium flows passed. Source policy and limitations are in [PULSAR_QUERY_CONTRACT.md](./PULSAR_QUERY_CONTRACT.md). Results are in the [report](../reports/ai-pulsar-objects-live-2026-11-27.md).

Multiple-system queries now expose 6,384 source-backed system rows, source-reported and identified counts, typed component presence and all-ties max/min. The inclusive policy includes brown dwarfs alongside stars and remnants. Unknown types remain null. See [the count contract](./MULTIPLE_SYSTEM_QUERY_CONTRACT.md) and [34/34 focused live development cases](../reports/ai-multiple-systems-live-2026-11-28.md); this subset does not clear the full release gate.

AI chat and Navigator share multilingual names for 88 constellations. Queries return the 691 distinct HIP stars used in the available stick figures, with distances, sources, individual Fly actions and Highlight constellation for orientation from Earth. This selection covers the figures rather than every star inside the official IAU boundaries. All 16 new AI cases and three retained domain controls passed live checks. See the [contract](./CONSTELLATION_QUERY_CONTRACT.md) and [19-case development report](../reports/ai-constellation-live-2026-11-27.md).

The [multiple-system and compact-object casebook](../ai/QUERY_CASES.md) covers 41 acceptance cases and 82 RU/EN questions. A local inventory checks source coverage, control IDs and fields present in the ATNF archive but absent from the normalized snapshot. The corpus is separate from the active evaluation, with 15 acceptance cases linked to executable BH/ATNF skills.

The Talk to Stars panel next to Navigator offers AI chat through the live OpenAI Responses API using a server-side key, strict plan schema and repeated QuerySpec validation. The live `gpt-4.1-mini` model passed 32/32 regression cases, including 28/28 critical cases. Chromium with the live API and Worker confirmed 82 four-planet systems, a follow-up yielding 44 systems with at least five planets, and clarification/unsupported responses that preserve the table. The planner now preserves unsupported conditions and avoids asking again about a galaxy quantity the user already supplied. `AI-002` is complete. Galaxy queries, external enrichment and SQL are still pending. Language quality and the extended workflow remain in `AI-001`. Messages appear as a dialogue. The answer is separate from a collapsed trace showing conditions, data date and reasons for incomplete coverage. Switching tabs preserves both the dialogue and the table. See [AI_QUERY_CHAT.md](../ai/AI_QUERY_CHAT.md) for setup and the [live evaluation report](../reports/ai-query-live-2026-11-27.md) for timings and evaluation limits.

After `0.18.0`, L10 separated representations by provenance and calibrated them in Visual Lab. Full-volume, density-ridge and thin-slice views showed that the previous 84-mode baseline was continuous but looked like a few clouds. Atlas Visual now uses deterministic two-scale Voronoi-kinematic display morphology with voids, walls, filaments and nodes. `DESI colors` transfers only a continuous selection-weighted palette from smoothed observed class fractions as a function of comoving radius. It represents neither a physical mean colour nor an all-sky measurement. `Real beams` independently adds DESI observations. Scientific always hides the model and shows the observed layers. The synthetic web remains continuous and retains its model designation inside the survey footprint. Actual observed regions appear only with `Real beams`. This hybrid display model is neither an N-body simulation nor a reconstruction of the unobserved universe.

The working L11 pilot is integrated into the main atlas runtime. The official Planck PR3 full-mission SMICA FITS is pinned with SHA-256, HEALPix frame/order, temperature mask, embedded intensity beam and IRSA public-data terms. A reproducible, checksummed NSIDE 256 runtime pack separates observed, confidence-mask and derived-inpainted channels. The raw FITS is excluded from the bundle. The observer-event frame and radial redshift/lookback/comoving transformations use a radiation-aware Planck-2018 reference cosmology. The lazy renderer projects the NESTED pack onto the CMB shell, distinguishing observed and inpainted fields. Epoch and horizon guides were removed from the scene and settings. L10↔L11 uses the moving camera probe's distance from the fixed observer event to determine epoch, semantic transition and progress towards the horizon. An explicitly model-derived deep-time volume between the DESI limit, reionization and last scattering allows flight through the past light cone in place of a slider opening an empty sphere. Crossing the horizon boundary opens fictional L11bonus. Returning restores the scientific snapshot. Atlas shows distance/lookback/redshift, radial mode, observed/masked and derived-inpainted CMB, model-derived volume, the exact `INT_BEAM`, load status and a provenance legend. URL snapshots preserve L11 state. L10↔L11 was checked in both directions without reloading. The full L11 release `0.39.0` is a separate release boundary after L10 is completed and released.

L10→L11 retains the original matter as nearby context with a weight of at least 0.55. The outer cellular morphology continues walls, filaments and nodes with a point field free of radial “hairs”. Contrast decreases towards reionization and fades to a diffuse background. The muted CMB renders behind translucent matter. Epoch/horizon guide circles and their toggles were removed. Legacy URL flags are ignored and omitted from new links. Over the final 3% of the journey to the fictional bonus, the wheel step slows smoothly to 0.005 of its usual size, a factor of 10 below the former boundary value. Exit remains reachable. The transition starts at the DESI limit and finishes by reionization, leaving a separate L11 stretch before last scattering and the fictional bonus. The morphology is illustrative and supplies neither observations nor a cosmological simulation.

The stellar system catalogue contains 6,120 MSC/ORB6 records. Of these, 5,211 support spatial navigation and 909 support structure inspection without invented coordinates. Navigator lets users select and fly to nested barycentres. Saved and URLs preserve those targets and the separate inspection view. The index links 5,945 unambiguous Gaia source IDs and 136 named object IDs, leaving 568 ambiguous Gaia IDs without an automatic selection. Streamed sources bind to existing components without duplication or changes to published IDs. The shared runtime accepts catalogue motion and orbit-line providers, including the S-stars around the existing Sgr A* object. Sources, admission and limitations are in [MULTIPLE_STAR_IMPORT_PIPELINE.md](./MULTIPLE_STAR_IMPORT_PIPELINE.md).

The Sgr A* catalogue includes 40 objects and 44 solutions from GRAVITY 2022 and Gillessen 2017. Motion is supported for 39 objects. S111 supports data inspection without flight. Four GRAVITY solutions retain priority. K photometry is disclosed separately from the optical display. Sources, calibration and reproduction are in [GALACTIC_CENTRE_CATALOG.md](./GALACTIC_CENTRE_CATALOG.md).

## Observed black-hole pairs

A separate source adapter registers NGC 7727 as two black holes with one canonical system ID and a published static projection. For 0402+379, users can fly to radio nuclei C1/C2 using the published projection. Both retain their candidate status and have no invented individual masses. These pairs use the shared topology, loader, Navigator, renderer and URLs. The current object-query pack contains 32 objects including the Gaia BH27 preprint solution. It excludes the 23 new DR4 candidates. System-composition queries use a separate dataset. Sources, admission and limitations are in [BLACK_HOLE_PAIRS.md](./BLACK_HOLE_PAIRS.md). The targeted Chromium flow and focused tests passed. Isolated candidate `6cc2550` passed lint/TypeScript/build. The full suite passed 1186/1187 tests because an earlier precision fixture lacked `hostChain`. Details of the run are in the [report](../reports/black-hole-pairs-candidate-2026-11-27.md).

## Included in `0.37.0`

- Playable and Explore launch AT2019qiz, V838 Monocerotis, GW170817 and the total solar eclipse of 8 April 2024. The four demonstrations share the Atlas renderer, playback controls and camera. Each opens directly in its local frame. [Sources and limitations](./SCENARIO_REPLAY.md#local-event-demonstrations)
- In Time, compare two minimum separations for the tidal encounter. Shared links restore a paused frame, the comparison setting and the camera view.
- The release candidate is `0f20491632cdd7c99b3147f208c55032a3233d92`.

## Included in `0.36.0`

- Recent discoveries now combines the seven 3D events with seven dated announcements. Fly to PDS 70, Gaia-14, Gaia BH27 or one of 23 candidate binaries. Explore two lens models and the distant object 2026 ED138. [Sources and assumptions](./COMPACT_BINARY_CATALOG.md#recent-discoveries)
- Playable lists Navigator targets with replay or study controls. Black hole shadows occlude background geometry and depth-tested guides. Foreground geometry remains visible.
- The [query audit](../reports/query-data-audit.md) covers the 22 December 2026 NASA snapshot. The refreshed catalogue packs have new snapshot IDs.
- The release candidate is `24784e099340d1ce5d196c9267f784715e979899`.

## Included in `0.35.0`

- Navigator → Recent discoveries opens seven interactive reconstructions with source links and model assumptions. The player has its own clock. Four events offer flights to Betelgeuse, M87*, WISPIT 2 and HD 80606 b. The remaining events show a proposed ring eclipse, a comet breakup and a possible origin for debris disks.
- STORM 58 uses shared object classification, satellite comparisons and appearance disclosures. The local supervisor checks that React entry points load.
- The isolated checkout at `d394ccd0c972413bbcdbce32dba623cad52b1e51` passed 1,490 unit and integration tests, three supervisor checks, lint, type checking, production build and the discovery and exomoon Chromium scenarios.

## Included in `0.34.0`

- Search for STORM 58 or exomoons in Navigator. Use Navigator to fly between the planetary host and each candidate. Object compares the host with Earth and the candidates with the Moon, and discloses the illustrative Auto surfaces. The three candidates remain separate from confirmed exoplanets.
- [Vanderburg et al. (2026), Table 2](https://doi.org/10.3847/2041-8213/aec1da) supplies the transit fits. The display uses the favoured period for i and the median periods for ii and iii. The model assumes circular orbits and illustrative colours. The [cluster membership study](https://arxiv.org/abs/2612.13874) provides the sky identification and adopted cluster distance. No stellar orbit is assigned.

## Included in `0.33.1`

- Atlas adjusts rendering resolution to measured frame times, defers small spacecraft models and skips inactive catalogue layers. Live readings update independently of Navigator. Visible orbit guides and trails refresh progressively during playback.
- Two-finger twisting rolls the view. Mobile browsers without native fullscreen can expand the scene and restore the previous panels.
- Visual Lab smooths high-resolution impact surfaces and updates heating between mesh builds.

## Included in `0.33.0`

- Two-finger gestures control flight and orbit distance. Tapping identifies an object in place. The hold-to-fly gesture gives touch users more time to cancel. The mobile toolbar provides Orbit and browser fullscreen where supported.
- Visual Lab compares the previous and high-resolution three-layer Mercury impact simulations on one timeline.
- Earth retains its atmospheric limb. Camera travel respects surface crossings, and the selection cursor setting also controls the center crosshair.

## Included in `0.32.0`

Firebase Hosting for the atlas, separate AI and Gaia services, and Solar System trajectory replays.

- **Navigation history and shared views (`CAM-001`, `ATLAS-001`).** Ctrl/Cmd+Z undoes an object selection or Fly to action. Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y redoes it. Returning from Alpha Centauri restores the Milky Way L3 camera pose and host. Shared views preserve the field of view along with the camera position, orientation and host chain.
- **Streamed stars (`CAT-003`).** The detailed Gaia tile set suspends outside the nearby Milky Way view. Promoted stars remain selectable after their tile leaves the active set. The Sun → streamed star → TRAPPIST-1 e route restores the same star from in-session history and from a shared link using embedded astrometry, including short Gaia Sky catalogue identifiers. [Gaia Sky data format](https://gaia.ari.uni-heidelberg.de/gaiasky/docs/master/Format-star-catalog.html)
- **Orbits and figures (`ORBIT-001`, `LABEL-001`, `CONST-001`).** Solar System orbit guides vary segment density with estimated projected error. Their tiers share the same orbital samples in both scale modes. Highlighted constellation labels hold their positions while space allows and fade when crowded. Sagittarius keeps its highlighted line figure through L3, and Kaus Australis and Sagittarius A* are reachable from Navigator.
- **Performance (`PERF-001`).** The L1–L5 development WebGL baseline records frame times, draws, transferred data, renderer resources and distinct scene counts. L1 produced the longest frame-time tail in this run. [Reference run](../reports/atlas-performance-baseline-2026-12-01.md)

- **Voyager mission replay (`EPH-002`).** Both launch-to-heliopause timelines mark the termination-shock and heliopause crossings. Scrubbing or selecting a marker pauses at the chosen epoch. The information button shows Horizons sample coverage and interpolation. Voyager crossing dates are given to the day. [Voyager mission chronology](https://voyager.gsfc.nasa.gov/mission.html)
- **Object (`CATUI-002`, `CARD-001`, `EXO-001`).** Solar object cards link their astronomical symbols to the source chart. Diameter comparisons label the magnification whenever the smaller body needs an inset scale. Exoplanet cards expose pinned measurements, asymmetric errors, limits and references in both modes. L2 now encloses the enlarged Visual orbit of compact imported systems such as GJ 1214, keeping the planet visible after approach. [NASA symbol chart](https://science.nasa.gov/resource/solar-system-symbols/)
- **Queries and orbits (`QUERY-002`, `ORBIT-001`).** CSV downloads all matching rows from the pinned query with field units and catalogue IDs. Natural Solar System orbit lines gained baseline contrast and the selected orbit is brighter, including applicable stellar and exoplanet guides.
- **Gaia picking (`CAT-003`).** Chromium 156.0.8078.4 with a 1440 × 900 viewport and synthetic, uniformly distributed screen positions yielded p95 rebuild times of 2.4, 14.0 and 28.7 ms at 10k, 100k and 250k sources. The corresponding p95 of the mean time per cached pick in 200-pick batches was 1.5, 10 and 19.5 µs. These timings exclude world-to-screen projection. Keep the CPU screen grid for cached clicks. Profile camera-motion invalidation and rebuilding on real tiles before considering GPU picking. [Benchmark](../scripts/benchmark-gaia-picking.mjs)
- **Figure targets and surface regression (`CONST-001`, `ASSET-001`).** Castor and Sirius illustrate how HIP identities bind to unresolved systems and how to select a resolved member. A Chromium regression approaches Uranus, checks the visible mesh, colour variation and the 2048-pixel canonical map in each mode, and attaches both rendered views. [Figure-star contract](./CONSTELLATION_QUERY_CONTRACT.md) · [Browser check](../tests/e2e/catalogue-backlog.spec.ts)

## Included in `0.31.0`

Talk to Stars opens alongside Navigator and supports guided flights to named destinations. Moon arrivals frame the body, the header tracks camera-scale changes immediately, and Navigator offers S-star playback. Distant L10 views show full-source DESI counts. In stellar systems, the Visual overview keeps unresolved hosts legible, crowded labels give priority to selected and hovered objects, and V404 Cygni demonstrates the corrected donor limb in Visual Lab. Altair and Achernar use their published pole orientations and periods. M33 X-7 discloses the limits of the mass-transfer scene.

The isolated application snapshot `50884be` passed 1,308 tests, ESLint, TypeScript, the production build and 17 of 18 Chromium scenarios. The Alpha Centauri scenario expected distance in the old panel. Candidate `52852ea` changes that test locator to the Object card and passes the round trip, completing all 18 browser checks. The Xiangliu flight regression starts in the Local Volume and checks the five-radius framing after arrival and during playback. Distance is preserved by recalculating the destination in the current camera frame when the floating origin moves.

## Included in `0.30.0`

Brown dwarfs gained banded atmospheres in Atlas and Visual Lab. The Sun marker is hidden at external L2. Fixes cover trails for the fast PH1 components, the outer orbit of Epsilon Indi B, the Ba/Bb centre of mass and scale-cube ordering between L2 and L3.

Candidate `02a676d7897621954e3b99352b368ce0d21e3d7f` passed 1269 tests in 231 files, ESLint, TypeScript and the production build. Six Chromium scenarios covered the scale guides, round-trip flight to Alpha Centauri, three dwarf-star routes and direct entry into the Sgr A* system.

## Included in `0.29.0`

AI chat supports pulsars, stars used in constellation figures and multiple systems. Atlas shows observed black-hole pairs, the transition from galaxy 3C 273 to the quasar disc, the Crab Nebula's flash and expansion, and the photospheres of resolved stars. The hidden 3C 273 object can no longer be picked in the Local Group. All 102 Local Group catalogue records remain available.

Verified commit: `aa0380a`. Previous candidate `e42a21b` passed 1,259 unit/integration tests, ESLint, TypeScript, the production build and 21 affected Chromium scenarios. The broad browser run and rechecks covered 144 scenarios, including six using the live OpenAI API. The full separate AI suite on `e42a21b` passed 154/158. After the planner fix, all four previously failing critical questions passed against the live API. Under the agreed verification scope the other 154 questions and broad checks were not repeated on the final commit.

## Included in `0.28.0`

A shared field/operator registry and two English domain modules support planetary systems and 29 black-hole objects through one validator/Worker. Queries handle mass, class, activity, distance and aliases with strict boundaries, context retention and source notes grounded in the results. The object table supports select/fly, and answers use the actual ResultSet. Final live regression passed 58/58, including 54/54 critical cases, on a development set. Held-out performance was not measured. [Full report](../reports/ai-query-domains-live-2026-11-27.md). Pulsars, multiplicity and queries on physical system composition remain subsequent steps. L10/L11 gates are still open.

Pinned query release candidate: `b164333b05de2a067dd7d489a4277d992f9930d2`; 1033 unit/integration tests, full lint/typecheck/build, five affected Chromium flows and 58 live AI cases passed in the isolated checkout. Later main-branch commits remain outside that pinned release.

## Included in `0.27.0`

- Dedicated 1054–2016 Crab expansion timeline with a 24-second Replay, Pause, Restart, year selection, Reference view and phase persistence in Share state. Solar time stays fixed, and links open paused at the selected year.
- The gas network scales about the published origin without changing the source buffers, exactly recovering the SITELLE geometry in 2016. During playback the Hubble photograph is hidden. Shape and display colours are fixed. The model omits flash, filament formation and luminosity history.
- Pinned release candidate `cba0fe72b1fa4be288230df0c274261ea7fb1959` has the same source code as the verified `fbab4d7`. The isolated checkout passed 1011/1011 unit/integration tests, lint, TypeScript, production build, two Crab Chromium E2Es and eight additional catalogue E2Es. Version metadata was checked separately and the final production build repeated after the version bump.
- Later commits and concurrent unfinished edits belong to the next release. L10/L11 gates remain open, with `0.28.0` and `0.29.0` as the next respective targets.

## Included in `0.26.0`

- ATNF 2.9.0 provides 4503 neutron stars, 4429 spatial markers, a lazily loaded remnant model and explicitly illustrative beam geometry.
- Nearby nuclei now include M81, Centaurus A, NGC 4945 and NGC 4258. Navigator search spans levels, with fixes for host and URL navigation.
- SITELLE supplies the observed Crab gas reconstruction. Other changes cover Hubble view registration, Andromeda refinements and queries that include local Solar planets.
- The catalogue includes 354 compact binaries from pinned Fortin LMXB/HMXB VOTables and published supplements, preserving source flags and references.
- Eight existing black-hole systems now link to companions through the shared topology. Both components of a close pair receive barycentric offsets. V404's distant star uses projected separation without an invented outer orbit.
- Accreting neutron stars reuse the existing 12 km display model and retain their own provenance. Uncertain classifications, unknown geometry and unsupported remnants remain inspection-only.
- Existing IDs, coordinate anchors, surfaces and activity models are preserved. Search for previously expanded components now retains the original catalogue identity.
- Candidate `2ed7be5` was verified in an isolated checkout with the full unit/integration suite (1007 tests in 198 files), TypeScript, ESLint and production build. Browser scenarios for compact systems, black holes, ATNF and S-stars were checked separately. L10/L11 gates remain open.

Sources, reproducibility and limitations are in [COMPACT_BINARY_CATALOG.md](COMPACT_BINARY_CATALOG.md).

## Included in `0.25.0`

Added 11 black holes to Sgr A* with search, host hierarchy, flight, local systems and exact URL restoration. Model radii and time depend on mass. Quiescent objects have no bright disc. See [BLACK_HOLE_CATALOG.md](./BLACK_HOLE_CATALOG.md) for sources and limitations.

## Included in `0.24.0`

- Crab Nebula / M1 has a nebula group in the L4 Navigator, alias search, selection, Fly to, orbit camera and restoration from Share state.
- The 1999–2000 Hubble image fades continuously into an image-derived volume and detailed filaments. Depth, hidden structure and front/back assignment are disclosed as assumptions. Both display modes preserve the image source and colours.
- A manifest pins the source JPEG with its SHA-256, CC BY 4.0 and full credit. Explosion evolution remains research task `NEB-002`.
- Release candidate `02ee27553cfb99b89bb3d9197a1bec14967331a6`. Later commits and concurrent uncommitted changes belong to the next release.
- The isolated release check passed 938 unit/integration tests. Six initial timeouts passed when four files were rerun with one worker (21/21). Lint, typecheck and production build passed. Three affected Chromium E2Es passed. An initial Sgr A* WebGL startup failure passed on an isolated rerun. Test code and limits were unchanged.

## Included in `0.23.0`

- The early OpenAI query chat uses strict plans, the shared validator/Worker and a pinned snapshot. Checks included a live smoke test, 32/32 regression cases and a Chromium flow. See the [live evaluation report](../reports/ai-query-live-2026-11-27.md) for measurements and scope.
- The planner now retains unsupported conditions and avoids repeated clarification of an already specified galaxy quantity. Provider failures preserve manual queries and the previous result.
- Distant galaxy light is batched and detail geometry limited to the visible set. Satellite optical sizes/brightness were corrected and the obsolete Sun label hidden at extragalactic scales.
- L10/L11, SceneLayers, SQL and external catalogue enrichment retain their own open gates.
- Release candidate `6d6b028308c1fdda799b742f52120f729c0d63ed`. Later commits and concurrent uncommitted changes belong to the next release.
- An isolated checkout passed 926/926 unit/integration tests, lint, typecheck, production build and 4/4 affected Chromium E2Es. A separate report covers live API verification.

## Included in `0.22.0`

- All 70 Virgo and 16 Fornax members use the shared statistical 3D generator, with a common frame for the distant optical medium and detailed particles. The shared regional haze and circle were removed. Names and navigation remain.
- Individual SBF distances from NGVS/ACS cover 55 Virgo and 8 Fornax galaxies, with published errors and separate calibration systematics. Another 23 objects retain a labelled mean distance. Model sizes and orientations for cluster galaxies remain assumptions.
- Distant Local Volume galaxies use soft integrated light in place of outlined markers. Shared models cover 689 external galaxies. The Milky Way retains its dedicated Gaia Sky renderer.
- The first local query engine runs in a Worker over a checksummed pack, with a typed AST, cancellation, ResultSet, table, selection of existing objects and URL state. L10/L11 and later query/AI gates remain open.

## Included in `0.21.1`

- All 603 external galaxies in the current census have Visual 3D profiles. The Milky Way retains its dedicated Gaia Sky renderer. Coverage includes dwarf satellites, LMC/SMC and records with incomplete geometry.
- Published sizes, PA and ellipticity are preserved. Assumed depth and size/shape proxies remain distinct from measurements. Scientific and Catalogue only keep their original ellipses/markers. The L4 SMC retains the observed Cepheid populations.
- Duplicate entries `Sag dSph` and `Sagittarius dSph` now resolve to a single target. The deduplicated census contains 604 objects. Both sources retain their raw measurements and the old URL redirects to the McConnachie identity.
- Includes the committed fixes to light-year scale frames and L11/bonus flight bounds. L10/L11 gates remain open.
- Pinned candidate `bfe23b25b311ca5b91e57a5535ac58e4e4cbf748` passed 825 unit/integration tests, lint, TypeScript and production build. Six affected E2Es covered specific galaxies and WebGPU/WebGL. The isolated checkout used the same Git tree as the main version.

## Included in `0.21.0`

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
- A cold approach discovers the Sgr A* system. Visual Lab has a separate relativistic hot-flow model with explicit limitations.
- Cancelling asynchronous initialization avoids an extra WebGL renderer. The distant Sun marker retained its position and selection inside external L2 at this release. Dormant solar geometry does not intercept clicks.

## Included in `0.19.0`

- The shared system catalogue is independent of planet detection. It contains 5,211 MSC/ORB6 systems, 119 bindings to existing object IDs, on-demand instantiation, a nested Navigator and URL restoration.
- S2, S29, S38 and S55 use a reproducible GRAVITY snapshot with separate IDs for objects, solutions and potentials. The existing Sgr A* remains the sole anchor. Physical properties without a source stay unknown, and the cards disclose the Keplerian approximation.
- Published orbital angles transform into the shared ECLIPJ2000 frame. Motion, orbit lines, picking and camera use consistent positions. The barycentres of new multiple systems retain a fixed reference frame.
- The accumulated development changes include L10/L11 pilots and catalogue-constrained 3D models of the Local Volume. The catalogue release leaves the L10/L11 gates open. Their milestones at this stage were `0.20.0` and `0.21.0`.

## Included in `0.18.0`

- Atlas gained L8 Laniakea as an observer-centred inferred basin with pinned coordinates, provenance and a soft density/flow representation that avoids implying a solid object.
- The L9 foundation uses a reproducible public 2MRS/HEASARC pack with 44,599 catalogued tracers, 15,989 populated density tiles, a camera-relative origin and a lazy production layer free of synthetic diagnostic data.
- Visual Lab provides the canonical tracer view and separately labelled experimental density, volume and filament-scaffold modes. Large-scale labels, LOD and scale frames are consistent with Atlas.
- Navigator preserves user destinations, the selection cursor stays anchored after rebasing, and W/S scale the speed relative to target distance in all atlas scenes.
- The release snapshot passed 611 unit/integration tests, TypeScript, ESLint, production build and the affected Playwright speed-control E2E scenario.

## Included in `0.16.0`

- L7 gained separate aggregate objects for `Virgo Cluster` and `Fornax Cluster`. Their centroids and extents are derived from published member directions and labelled as catalogue navigation models. These do not imply physical boundaries.
- The overview labels each cluster rather than every bright galaxy. Members retain picking, search and cards, with soft, low-saturation markers replacing the red/blue crosshairs.
- Approaching a cluster frames its member distribution. Navigator exposes clusters as selectable parent entities. The card gives the record count, mean-distance plane and angular extent.
- The large catalogue of confirmed exoplanet systems materializes on demand. Multiple hosts have stable component resolution and flight targets without visual overlap.
- The release snapshot passed 542 unit/integration tests, TypeScript, ESLint, production build and the affected L7 Playwright E2E scenario.

## Included in `0.15.0`

- The external L3→L2 handoff uses apparent physical size on screen. Modelled systems use their combined projected extent, while a single star uses its physical figure diameter with a `1.5–8px` overlap and entry/exit hysteresis.
- Only the active target system expands in advance from one L3 barycentric point into its L2 components. The same path handles any multiplicity without a special limit, preserving other L3 stars and the L3→L4 pipeline.
- The catalogue point, resolved star, Gaia/constellation background and telemetry share one transition weight. The object and background blend continuously across the level boundary.
- Ordinary `Fly to` interpolates target distance logarithmically, spreading visible object growth across the flight while retaining the end pose and existing `flyToView`/`flyToPose` behavior.
- The release snapshot passed 519 unit/integration tests, TypeScript, ESLint, production build and all 25 Playwright E2Es, including Alpha Centauri and entry into L4.

## Included in `0.14.0`

- 4,857 exoplanet hosts gained stable system IDs, explicit capability flags and lazy topology records. Ambiguous Gaia matches no longer qualify for automatic admission as physically resolved stars.
- The pinned NASA PSCompPars snapshot contains 6,464 planets. A shared admission policy retains the `real` / `modelled` / `illustrative` basis, derives supported geometry and generates a reproducible review report.
- The first end-to-end implementation adds GJ 887 b, GJ 887 d, AU Mic d and eps Ind A b through the universal topology, including modelled semimajor axis, illustrative eccentricity and system barycentre. The card discloses the basis of each affected parameter.
- The 6,119 remaining admitted planets are available through the lazy catalogue with stable IDs and topology built on demand, without eager meshes. The refresh path separates read-only NASA TAP fetching, checksum, diff and a side-effect-free additive preview.
- Rapidly rotating stars in the shared catalogue receive the correct physical shapes.
- The release snapshot passed 516 unit/integration tests, TypeScript, ESLint, production build and all 25 Playwright E2E scenarios.

## Included in `0.13.0`

- Physical shape is independent of nominal radius. Measured oblate spheroids and triaxial ellipsoids consistently affect meshes, picking, camera clearance, atmospheres, rings and the selection cursor.
- Nearby stars support photosphere shapes and gravity darkening through a shared shape catalogue, preserving their canonical surfaces and spectral tint rules.
- On entry from L2 to L1 the selected planet's additive heliocentric orbital trail fades before its billboard geometry reaches the camera. The thin orbit guide remains visible.
- The release snapshot passed 493 unit/integration tests, TypeScript, ESLint, production build and the affected Playwright E2E for approach across levels.

## Included in `0.12.1`

- Distant additive Milky Way structures now yield earlier to the compact inner LOD, eliminating a brief bright flash during approach across levels.
- The hold-to-fly indicator has a minimum on-screen size and fixed camera-relative orientation to remain readable on distant targets.
- The release snapshot passed 481 unit/integration tests, TypeScript, ESLint, production build and the affected Playwright E2E for approach across levels.

## Included in `0.12.0`

- Pressing and holding a scene object shows a progress ring and starts `Fly to` once the hold completes. Click-to-select and double-click-to-centre remain distinct actions.
- When entering L1 from L2 the system primary retains its heliocentric orbit and trail at reduced brightness. Other planets' paths fade through the shared atlas blend.
- Selecting the central star in L1 preserves all applicable orbit guides and trails.
- Visual orbits for eccentric moons account for the enlarged radius of the parent body, preventing the orbit from intersecting it at periapsis.
- The release snapshot passed 478 unit/integration tests, TypeScript, ESLint, production build and the affected Playwright E2E for entry into L1.

## Included in `0.11.0`

- Local camera roll controls on `Q` / `E` and `[` / `]` rotate around the current viewing axis without changing position.
- Holding Shift in free flight temporarily engages the orbit camera through the same smooth refocus as a double click. The view direction no longer jumps.
- Approaches to small moons across levels retain the selected target and frame it stably after the transition.
- The selection cursor scales relative to the selected target and pulses visibly without merging with the object.
- The release snapshot passed 469 unit/integration tests, TypeScript, ESLint, production build and 25 Playwright E2E scenarios.

## Included in `0.10.0`

- The reproducible `EXG-001` source-selection pilot chose McConnachie `J/AJ/144/4` as the Local Group authority, Cosmicflows-4 for distance and group enrichment, NED-LVS as a broad upstream candidate and the new NED API for verifying names, types, redshift flags and provenance. The fixture retains source responses, checksums and a coverage audit.
- The L6 catalogue census is complete. A reproducible UNGC snapshot contains 561 galaxies with `0 < Dist ≤ 8 Mpc`. After deduplicating 59 overlaps with McConnachie, Atlas/Navigator shows 604 distinct objects. 271 UNGC records have distance uncertainties. `Θ1 + main disturber` discloses environment, and scene LOD progressively shows `64 → 160 → 320 → all`. Virgo/Fornax remain L7 gateway markers at this stage.
- A separate Visual Lab lets users inspect planets and dwarf planets, key moons, TRAPPIST-1 b–h, a comparative stellar sample and the current Sgr A* model independently of Gaia streaming, atlas LOD and the main UI. Camera, Gaia background, rotation and lighting have independent controls.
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

## Available actions

- Run the atlas locally in a browser and fly with keyboard, mouse or trackpad.
- Switch between free flight, target tracking and the orbit camera.
- Fly continuously from a body's vicinity through the Solar System and local stars to the Milky Way and Local Group.
- Select objects in the scene or catalogue, use `Fly to`, read cards and follow source links.
- Expand the hierarchy in Navigator from the Solar System to Virgo/Fornax at L7, switch `Key / All` and find objects in flat search with breadcrumbs.
- Control Solar System model time.
- Switch `Visual` and `Scientific` while retaining the scientific positions of object centres.
- Toggle layers available at the current level.
- Inspect data provenance through Natural / Provenance view and `Catalogue only / Catalogue + reconstruction`.
- Find local Gaia objects and request an on-demand lookup by exact Gaia DR3 `source_id`.
- Store the camera, target, time and part of the scene state in a URL.

## Atlas level coverage

| Level | Scope                                 | Current implementation                                                                                  | Status                             |
| ----- | ------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| L0    | Body and immediate vicinity           | Surface, atmosphere/rings as display layers, protection against flight inside the body                  | Working, limited detail            |
| L1    | Planetary system                      | System centre, major/minor satellite classes, batched full-catalogue layer, contextual labels/picking   | Working for the snapshot catalogue |
| L2    | Stellar system                        | Sun, planets, small bodies, Pluto system, Kuiper/Oort/heliosphere and spacecraft                        | Working for the Solar System       |
| L3    | Stellar neighbourhood                 | Nearby stars and Gaia sample, with the local system reduced to its star                                 | Working                            |
| L4    | Galaxy                                | Host-relative entry/exit, Gaia/SMC populations and a near statistical layer for external galaxies       | First working implementation       |
| L5    | Galaxy group                          | 102 McConnachie records with subgroup, uncertainties and markers/models reflecting the data             | Working catalogue implementation   |
| L6    | Nearby galaxy volume                  | 604 distinct McConnachie + UNGC objects, environment evidence, uncertainties and progressive scene LOD  | Catalogue criteria met             |
| L7    | Galaxy cluster scale                  | 86 VCC/FCC galaxies with Visual 3D models and 63 individual SBF distances, cluster-area sprites removed | First working implementation       |
| L8    | Supercluster basin                    | CF4 watershed/density/velocity pack, Laniakea Navigator/selection/URL and L7↔L8 blending                | First working implementation       |
| L9    | nearby cosmic web                     | Public 2MRS tracers/tiles plus tunable adaptive density and inferred 3D filament scaffold in Visual Lab | Publishable visual experiment      |
| L10   | cosmological survey / evolving web    | multiscale Visual web; optional DESI radial colours/real beams; exact Scientific DESI                   | Production candidate               |
| L11   | Observable universe / past light cone | Planck CMB, matter volume, controls, URL state and L10↔L11 runtime transition                           | Working pilot, release pending     |

L0↔L11 transitions use a camera-relative scene and one `AtlasTransition` with canonical `from/to/progress/fromWeight/toWeight`. The atlas level changes UI semantics, data selection, labels and picking. Visual layers blend smoothly with hysteresis. [ATLAS_LEVEL_CONTRACT.md](./ATLAS_LEVEL_CONTRACT.md) records the scientific meaning of L0–L11, and [ATLAS_TRANSITION_ARCHITECTURE.md](./ATLAS_TRANSITION_ARCHITECTURE.md) defines the shared boundary mechanism.

## Data and scientific model

### Solar System

- The positions of the eight planets are calculated locally from approximate JPL Keplerian elements for 1800–2050.
- The heliocentric coordinate system is `ECLIPJ2000`. Conversion to Three.js explicitly accounts for `Y-up`.
- Orbit guides and planetary positions use the same model.
- The Moon and other satellites use lightweight mean-orbit models with explicit reference frames.
- Pluto and Charon move around their common barycentre. The system also includes Styx, Nix, Kerberos and Hydra.
- The physical figure is independent of radius, texture and size mode. Earth, Mars and the four giant planets use measured oblate spheroids, and Haumea uses a triaxial ellipsoid. Camera clearance, picking, atmospheres and rings account for the relevant semiaxes.
- Snapshot `2026-11-09` contains 461 planetary satellites from JPL and 7 satellites of dwarf planets / large TNOs. An automatic physical classifier separates `major` / `minor`. Navigator shows `Major moons` / `Minor moons`. Migration of the resolved/point renderer to this policy is separate.
- The statistical belts and Oort cloud represent populations without claiming individually catalogued bodies.
- Voyager 1/2, Pioneer 10/11 and New Horizons are human-made objects with JPL Horizons trajectories and NASA models.
- ISS, Hubble and JWST use the same human-made layer. ISS/Hubble use short TLE windows in November 2026 without extrapolation. JWST uses a published JPL flight trajectory through November 2031. Near LOD uses local NASA GLB files. Attitude is identified as a visualization rather than telemetry.

### Stars and the Milky Way

- The reproducible bundled Gaia DR3 fixture contains 8,192 sources. The external local Gaia Sky DR3 Small pack contains 8,199,560 sources and uses the same runtime contract.
- A Worker prepares overview and leaf tiles, with a bounded LRU cache.
- Tested functions convert Gaia coordinates from ICRS into the scene frame.
- The 88 Western constellation line figures use exactly 691 Stellarium HIP nodes. Each node joins by exact HIP ID to an IAU/Bayer/Flamsteed/HD name and an independently quality-controlled distance that avoids inverting a weak parallax.
- Nearby stars transition from point sprites to physical discs and close-up photospheres.
- Point colour and brightness come from photometry. The decorative Visual surface is labelled illustrative.
- The Milky Way density model is separate from Gaia catalogue sources and labelled as inferred/derived context.
- Exact on-demand search supports Gaia DR3 `source_id`. Arbitrary cone search is still pending.

### Exoplanets

- The pinned NASA PSCompPars snapshot contains 6,488 planets linked to 4,877 unambiguously classified hosts.
- The admission policy preserves independent `real`, `modelled` and `illustrative` bases, derives missing orbit scale using Kepler's law and explicitly labels Jupiter and barycentric fallbacks.
- The active pilot materializes GJ 887 b, GJ 887 d, AU Mic d and eps Ind A b through the shared system topology. Cards disclose each parameter's origin separately.
- The full catalogue loads lazily. The 6,139 admitted records have stable IDs. Navigator searches systems, hosts and planets in a dynamically loaded snapshot. On selection, a system creates stellar components, hierarchical orbits and planet meshes on demand, and becomes a regular L2 host without manual registration.
- The refresh path separates read-only NASA TAP fetching, checksum, diff and a side-effect-free admission preview. New rows with unambiguous hosts are eligible for automatic admission. Changes, removals, duplicates and new hosts enter separate review queues.

### Local Group

- The Milky Way, LMC, SMC, M31 and M33 have measured centres, representative distances/extents and links to NASA/IPAC NED or publications.
- A procedural light profile gives galaxies their appearance and is explicitly labelled as a display reconstruction.
- Andromeda has a dedicated close Visual LOD with 131,072 statistical light particles, a 96×96×48 emission/dust volume and compact camera-facing quads that emerge on entry into the disc in place of continuous haze. The overall ring structure around 10 kpc is based on [Planck XXV](https://doi.org/10.1051/0004-6361/201424643). Thickness, width and individual clumps are modelled. The near light layer uses the same dust as the volume. Catalogue centres/sizes, Scientific and Catalogue only are preserved. The existing worker/cache limits still apply. Other galaxies' base profiles and the imported Milky Way model remain intact.
- L5↔L4 is spatial for catalogued galaxies with an extent. The host and transition use each galaxy's own centre and hysteresis independently of the selected target. The active host retains near rendering after L5 fades out. Inside a generated model (`≤0.45D`), the integrated luminous volume and analytic fallback are fully hidden. All such galaxies have a compact near layer without invented catalogue stars. The Milky Way and SMC's specialized field retain their sources. Checks covered Andromeda, M33, LMC and M81, entry/exit and WebGL/WebGPU.
- The card shows distance, size, provenance and comparison with the Milky Way.
- On approach in Visual, all 603 external galaxies in the census, including dwarf satellites and the LMC/SMC, receive deterministic volumetric light and dust reconstructions. These use disc/bulge/logarithmic arms or elliptical/irregular profiles. The universal generator also supports a bar. Imported Gaia Sky Milky Way data and generated neighbouring galaxy models share the emission/absorption renderer, particle channels and approach LOD. Centres, distances and sizes come from the catalogues. Unknown position angles, thickness, colours and internal structure are disclosed assumptions. Scientific and Catalogue only retain images/markers. At most eight volumes are active simultaneously. Observed internal populations remain a separate future layer.

## Technical foundation

- React, TypeScript, Vite and Three.js.
- WebGPU with a WebGL 2 fallback.
- Camera-relative rendering and a floating origin for large coordinates.
- A logarithmic depth buffer and adaptive near/far planes.
- Web Worker, octree tiles, cancellation and LRU for the catalogue layer.
- Vitest for unit/integration tests and Playwright for browser scenarios.
- Git tags identify each completed SemVer release for restoration.

## Known limitations in `0.37.0`

This section describes current limitations. The backlog tracks work to address them.

- The Galactic Centre catalog contains 40 objects, 39 with supported spatial orbits. Motion follows a Keplerian approximation that omits relativistic precession and light travel time. Only seven members have published individual atmosphere/evolution fits. The remaining sizes, temperatures and brightnesses are either disclosed display models or unknown.
- The new multiple systems do not yet account for proper motion. Epochs and illustrative or incomplete geometry are disclosed separately.
- Planetary positions use an approximate JPL model. They lack the precision of Horizons/SPICE ephemerides.
- The current orbital phase is illustrative for most moons. Coverage of body-fixed orientations and librations is incomplete.
- Visual mode deliberately enlarges bodies and local satellite systems while retaining their scientific center positions.
- The realism of atmospheres, rings, coronae, shadows and surfaces varies. Many use display models.
- The sky map has limited resolution.
- The Gaia snapshot covers a small local subset of Gaia DR3.
- Photometric LOD preserves the total unresolved flux and reads packed binary tiles. Per-source temporal fading is still pending.
- Observed catalogs cannot recover the precise position of every star in the Milky Way. An explicitly labeled statistical reconstruction supplements the observations.
- L5 uses a 102-entry McConnachie snapshot. Covering discoveries after the catalog date requires a source update.
- The L6 census uses a pinned UNGC release. L7 uses a bright, high-confidence VCC/FCC subset with 63 individual SBF distances and 23 explicitly labeled mean-distance fallbacks. L8 uses the first CF4 Laniakea runtime, and L9 uses the public 2MRS redshift-space pilot. The full-volume development L10 is a deterministic display model. It neither simulates the Universe at high precision nor reconstructs unobserved regions. The observed DESI EDR overlay lacks a clustering random catalog, so its footprint cannot be interpreted as a complete selection function.
- Tables, filters and AI search are available for supported local catalogs. User-defined SQL/ADQL is planned.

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

The current verification policy is documented in [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md#verification-strategy).

## Release history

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

Git commits and tags retain the full change history. The backlog tracks active work.

## Related documents

- [README.md](../README.md) outlines the product, setup and main commands.
- [ATLAS_OBJECT_TAXONOMY.md](./ATLAS_OBJECT_TAXONOMY.md) defines the canonical classification of objects, systems, structures and context layers.
- [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) describes upcoming milestones and their acceptance criteria.
- [PRODUCT_BACKLOG.md](./PRODUCT_BACKLOG.md) is the sole list of open tasks, defects and research questions.

ATNF neutron stars: 2.9.0 snapshot imported (4503 records; 4429 spatial, 74 inspection-only). Full batched catalogue markers, navigator/search, exact pulsar planet-host identity crosswalk, lazy procedural compact-remnant renderer and disclosed Visual slowdown / Scientific sweep averaging. See [NEUTRON_STAR_CATALOG.md](NEUTRON_STAR_CATALOG.md).

Compact binary integration: 354 source-backed Fortin/literature systems share the catalogue loader and topology. Existing BH identities/anchors are preserved; donor/tertiary membership, barycentric motion, accreting NS provenance and inspection-only uncertain/unsupported records are connected. Reproducible importer and admission policy: [COMPACT_BINARY_CATALOG.md](COMPACT_BINARY_CATALOG.md).

## Query domain skills: first working slice

The shared query validator/executor now supports black-hole object rows alongside planetary systems. Two English domain modules (`planetary-systems` and `black-hole-objects`) use one executable field/operator registry. The current pinned object pack includes 31 canonical catalogue objects, including admitted compact-binary imports and the two NGC 7727 components. Supported criteria include selected mass estimates, mass class, catalogue activity, distance with its basis, strict comparisons and exact source aliases. Results retain measurement notes and references and use the existing select/fly navigation.

Same-domain follow-ups preserve confirmed scope and snapshot; explicit domain changes select another fixed application dataset. Companion membership, physical-system counts, pulsars and multiple-system queries remain outside the enabled capabilities. Eight casebook entries are connected; this does not mark all 41 cases implemented. Validation evidence is recorded separately from the casebook.
