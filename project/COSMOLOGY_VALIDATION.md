# Validating cosmological scales

Use these checks for changes to survey data, distance mappings or flight across the outer levels. The [level contract](./ATLAS_LEVEL_CONTRACT.md) defines the scientific meaning and the [transition contract](./ATLAS_TRANSITION_ARCHITECTURE.md) defines the handoffs. [Historical source measurements](../reports/cosmic-web-pilots-2026-11.md) refer to the original pilots.

## L8 basin and boundary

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

For the original choice of inputs, see the [snapshot credits](../public/assets/laniakea-cf4/ATTRIBUTION.md). When reviewing a new snapshot, distinguish these sources:

1. [Cosmicflows-4](https://arxiv.org/abs/2209.11238) provides observed distance/group records and the basis for peculiar velocities. These can serve as sampled tracers. They do not on their own define a 3D field or the boundary of Laniakea.
2. [Dupuy & Courtois 2023](https://doi.org/10.1051/0004-6361/202346802) is the main candidate for the reconstructed velocity field, watershed labels, attractor and contemporary CF4-based Laniakea geometry.
3. [Tully et al. 2014](https://doi.org/10.1038/nature13674) is a methodological and historical reference. Keep its CF2 geometry separate from the CF4 release.

Check the following before accepting a new grid.

- Record the authoritative URL, publication/DOI, license and terms, retrieval date, original filenames, byte size and SHA-256.
- Verify that numerical grids, labels and field products are available. Screenshots, video frames and illustrations in the paper cannot serve as the scientific data asset.
- Record grid dimensions, voxel spacing, axes and order, origin, source units, `H0`/`h`, smoothing and reconstruction method, mask and sentinel values.
- Check the published volume, bounding extent, attractor position and several reference slices without manual fitting.
- Check the license and redistribution rights for derived binary packs independently.
- If the numerical product cannot be reproduced or redistribution rights are missing, keep L8 as research, outside the main Navigator.

### What to inspect

Check that the aggregate host `laniakea` is marked as inferred. A watershed boundary has no physical surface or collision volume. Exclude reconstructed field cells from catalogue counts. Keep observations, derived annotations and estimated flows distinct. Existing L7 structures must keep their IDs, selection and picking priority over the underlying field.

### Canonical L7↔L8 boundary

Use one monotonic physical transition metric, `viewCoverageMpc`: the transverse extent of the observer-centered region covered by the current frustum on the reference plane. It accounts for FOV and is independent of network payload readiness. Raw camera distance, layer opacity and selection of Virgo/Fornax cannot independently switch levels.

Before setting constants, use a separate calibration on the reference route `Local Volume → Virgo/Fornax context → Laniakea framing` to measure:

- The start of blending, when L7 cluster scale remains readable and flow context begins to aid orientation.
- The end of blending, when the L8 density/flow representation stably covers the frame.
- Nested enter/exit thresholds for semantic hysteresis.
- Memory and frame budgets at both ends of the overlap.

Compare calibrated values with the [transition table](./ATLAS_TRANSITION_ARCHITECTURE.md#current-l0l11-adapters) and [boundary helpers](../src/features/atlas/atlasLevels.ts). Pure helpers use only `createAtlasTransition("galaxy-cluster", "supercluster-basin", progress)` and `updateSuperclusterBasinLevel(...)`. The renderer reads the resulting weights. Data can preload without advancing progress. When the L8 payload is unavailable, keep L7 as the last available level and show an explicit data error.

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

### Required verification matrix

| Contract         | Minimum check                                                                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source snapshot  | Checksum/schema/license metadata, reproducible builder, bounds, volume and reference slices                                                          |
| Coordinates      | SG round trip, handedness and axis reference points, explicit `h` conversion, no `NaN/Infinity`                                                      |
| Transition       | Endpoints, monotonicity, complementary weights, damping, hysteresis and matching weights in both directions                                          |
| Host/URL         | Round trip the current host chain, check legacy 4/5/6-field decoding, preservation of `clusterScaleId` and selection                                 |
| Provenance       | Distinct labels, cards and pick kinds for observed L7 data, observed CF4 tracer, inferred cell and aggregate basin                                   |
| Renderer         | Camera-relative precision, LOD continuity, mask visibility, bounded resources, WebGL fallback                                                        |
| L0–L7 regression | Existing `atlasLevels`, `atlasHostChain`, `urlState`, Navigator, object-data, selection cursor and L6↔L7 tests pass against their existing baselines |
| E2E              | One round trip L0→L8→L0, reload at L8 and selection of an L7 structure in the overlap                                                                |

## L9 galaxy tracers

### Scientific contract

- L9 is an observer-centered low-redshift survey volume. Its position after Laniakea in the navigation sequence implies no gravitational binding.
- The first source is 2MRS `NASA HEASARC twomassrsc` and its scientific publication `J/ApJS/199/26`. Retain the catalogued redshift tracers, flux/sky selection and Zone of Avoidance as data without procedural infill.
- Use CF4 density/velocity in the overlap only as inferred L8 context. Preserve observed L9 tracers as a separate population.
- `catalogued tracer`, `aggregate density tile`, `inferred named structure` and `survey coverage/mask` have distinct provenance and pick kinds.
- Redshift/cz gives no precise present-day depth by itself. Compute comoving distance only with a pinned cosmology version and disclose its model-derived status.
- 2MRS supplies the first nearby-web pilot. Calibrate the L9↔L10 exit separately against a deep cosmological survey light cone.

## L10 survey and evolving web

### What L10 shows

- A full-volume statistical field, continuous from the observer to the outer boundary. The 2MRS connection preserves orientation only during the L9→L10 transition and fades out of the center of the completed L10 view.
- Observed DESI objects (LRG, ELG, QSO and BGS) within the source catalogue's redshift range.
- Lookback/redshift shells for comparing several observed cosmic epochs.
- Individual catalogue positions nearby and distant counts binned by sky cell, redshift and class.
- Published or explicitly inferred filaments/voids only as a separate layer with its own provenance and pick kind.
- The local L9 volume as dimmed nearby context in the overlap, without implying it is coeval with all the distant shells.

L11 covers the “outside the universe” question, the CMB and the particle horizon. At L10, distinguish model-derived comoving distance from direct measurements, survey holes from cosmic voids and a range of redshifts from a simultaneous spatial slice.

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

## L11 observer and horizon

- L11 never presents the scientific scene from an exterior orbital viewpoint.
- The CMB, horizon and cosmic-history shells have distinct provenance and a clear legend.
- Switching radial mode preserves the observer event and the data represented by the geometry.
- Camera flight drives the L10→L11→L11bonus route without a separate reveal condition or manual gateway.
- On the release candidate, verify a flight from L6 through L10 to the CMB and back without reloading. Check restoration of the observer event and layers from saved state and disclosure of the redshift/lookback method and uncertainty.
- The horizon is recognizable as an informational limit, and Earth has no implied status as the physical center of the universe.
- The full release suite passes on the pinned candidate snapshot.
