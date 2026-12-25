# Galactic-centre stellar catalogue

S-stars are physical catalogue objects composed through `CelestialSystemTopology`, using the
existing `sagittarius-a-star` object as the root. They share the catalogue-system loading path
with planetary hosts and multiple stars. The black hole is not duplicated as a stellar runtime.
Membership is explicitly partial. No new Atlas level, surface mapping or spectral tint for an
existing object is introduced.

The catalogue contains **40 distinct objects, 44 orbit solutions and 39 spatially reconstructed
members**. S111 remains inspectable: its nominal solution is hyperbolic and the bound elliptic
provider does not propagate it. This publication's sample includes outer clockwise-disk stars
as well as central S-stars; R34 and R44 retain their published names.

## Sources and reproduction

The initial four objects are S2, S29, S38 and S55 from **Table 1, “this paper” four-star fit** in
[GRAVITY Collaboration, A&A 657, L12 (2022)](https://arxiv.org/html/2112.07478v1#A2.T1),
DOI `10.1051/0004-6361/202142465`. No columns from the comparison publications are combined
with this fit. The original Table 1 HTML excerpt is vendored in
`src/features/galactic-centre/data/sources/gravity2022-table1.html` under the source's CC BY 4.0
license. The importer pins its SHA-256 and records the full downloaded HTML response hash.

```sh
node scripts/build-galactic-centre-catalog.mjs
node scripts/build-galactic-centre-catalog.mjs --check
```

Both commands are offline and deterministic. The second verifies the vendored source checksum
and exact generated snapshot. A source update requires reviewing the table, parser and pinned
hash together. Source decimal values, statistical uncertainties, units and table-row identifiers
are retained. There is no live refresh in the browser.

The extension imports all 40 rows of **Gillessen et al. 2017, ApJ 837, 30, Table 3**, DOI
`10.3847/1538-4357/aa5c41`, from the official
[CDS/VizieR table](https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=J/ApJ/837/30/table3&-out.all&-out.max=unlimited)
(dataset DOI `10.26093/cds/vizier.18370030`). The unmodified TSV response is vendored as
`sources/gillessen2017-table3.tsv` with a pinned SHA-256. The [original Atlas calibration record](../src/features/galactic-centre/data/sources/gillessen2017-s2-calibration.json) records the distance and mass with their formal uncertainties from Table 1, row 3, page 5 of the [authors' preprint](https://arxiv.org/pdf/1611.09144v1). The importer pins both the calibration record's digest and the source PDF's provenance hash.

Table 3 explicitly uses the **combined-S2 Keplerian potential**, not the 17-star best fit:
`M = 4.35 ± 0.13 million M☉`, `R0 = 8330 ± 120 pc` (Table 1 row 3, formal error-matrix errors).
The new solutions address this separate calibration. Their published periods and uncertainties
are retained and used for motion, rather than refitting periods from rounded elements and
potential parameters. GRAVITY solutions continue to derive periods from their own fit as before.
The importer also generates `reports/galactic-centre-import-audit.json`, including additions,
preserved priority selections, solution counts and unsupported bound-motion entries.

## Identity, solutions and admission

Object IDs (`gc-s2`, `gc-s29`, `gc-s38`, `gc-s55`) are independent of orbit-solution IDs.
Each object has an explicit selected solution; alternative solutions are source records, never
simultaneous orbit parents. Catalogue aliases require source evidence; no Gaia identity is
inferred from proximity.

The original four GRAVITY solutions remain selected and unchanged. Gillessen solutions for
those stars are alternatives on the same identities; the other 36 objects use Table 3 solutions.
CDS-supplied SIMBAD names are aliases. Added SIMBAD RA/Dec columns are deliberately not imported
as measured coordinates for moving stars.

The snapshot contains separate source and potential registries. Each solution addresses its
own publication and potential by ID; adding a publication does not replace another solution's
mass/distance calibration. Tests select a second publication while preserving the stellar ID
and rejecting accidental use of the original potential.

An admitted orbit requires angular semimajor axis, eccentricity, inclination, node, argument of
pericentre, pericentre time, supported coordinate/time conventions, and a compatible potential.
Missing phase, unsupported units/frames, invalid numbers and mixed potential IDs are rejected.
There is no hashed/random phase in this provider. Unknown geometry remains unknown independently
of physical membership. Future imports should expose admission failures rather than replace
them with invented orbital elements.

S111's `a = -12.3 ± 8.4 arcsec`, `e = 1.092 ± 0.064` and absent period are retained. Its topology
has unknown binding and unsupported geometry, with no renderable star, offset or orbit guide.
The shared `catalogueOnlyMembers` contract keeps it in the 40-member Navigator tree with disabled
flight and a source/limitation card. Selection, bookmarks and shared-link restoration use the
existing inspection path without moving the physical target to an invented location.

The initial fit has `M = 4,297,000 ± 12,000 M☉` and `R0 = 8277 ± 9 pc` (statistical errors).
Angular sizes become AU using **that fit's R0**, and periods are derived using its M and the
IAU 2015 nominal solar mass parameter. Derived periods are not presented as published measurements;
no independent parameter uncertainties or covariance are invented for them.

The atlas anchor remains the single existing Sgr A* position at 8275 pc. This global placement
and the local orbit solution's distance calibration have different roles, disclosed in the
system representation. Updating one must not silently rescale or relocate the other.
The fit's astrometric zero points and reference-frame drift are not added to the atlas anchor:
the display uses offsets relative to the central object, not an absolute reproduction of the
paper's observing frame.

## Motion and coordinate contract

The published elements are **relativistic osculating elements**, with conversion epochs near
each star's apocentre: 2010.35 (S2), 1977 (S29), 2000 (S38), 2012 (S55). Those epochs remain in
the snapshot. The first display provider is explicitly a **Keplerian approximation**, not a
reproduction of the relativistic fit. It does not model Schwarzschild precession, extended mass,
lensing, Rømer delay or relativistic spectroscopic corrections. Extrapolation is a visualization,
not an observation or a precision ephemeris. There is no claimed validity interval unsupported
by the paper.

Gillessen's classical elements have no invented osculating epoch. Their published pericentre
time and period define the phase. Reported uncertainties remain source measurements: the display
propagates nominal elements, not covariance samples or uncertainty envelopes.

Decimal source years are interpreted as Julian years relative to J2000. The table does not
specify the time scale, so the snapshot records `unspecified-in-source`; application milliseconds
are a display-time approximation. No TT/TDB/UTC precision claim is made.

Orbit angles follow the astronomical sky convention: node position angle north through east,
ascending crossing receding from the observer. Thiele–Innes projection produces local east,
north and away offsets. A tangent basis at the shared Sgr A* direction converts them into the
application's ECLIPJ2000 axes. The source angles are not treated as ecliptic angles.

`createGalacticCentreOrbitProvider` supplies both time-dependent positions and guide points
in world-axis AU relative to the centre. The materializer exposes the common `evaluateOffsets`
and `orbitPaths` hooks, with `preservePhysicalLayout: true`. Visual and Scientific keep the
same physical stellar orbit layout. A bracketed elliptic Kepler solver supports every
`0 <= e < 1` without silently clipping eccentricity.

The system is discoverable during free flight: a small catalogue anchor index loads it before
the local system handoff, or when the existing Sgr A* object is selected directly on the canvas.
Navigator search is not a prerequisite. The renderer reports new materializations to the UI so
the current host and catalogue tree agree with the scene. The original black-hole object
remains visible and selectable inside its active local system.

## Unknown physical properties

The GRAVITY table supplies no photometry, temperature or radius. Gillessen's K magnitudes and
early-/late-type population flags are retained separately as published evidence; a population
flag is not converted into a temperature or detailed spectral class. No G magnitude, BP−RP,
parallax or stellar radius is manufactured. The shared `StellarObject`
contract allows these fields to be absent. Explicit distance places the system anchor.
Static stellar RA/Dec denote that anchor, not the moving star's measured coordinates.

Rendering uses disclosed neutral colour, brightness and size proxies for these new objects.
They remain outside physical catalogue fields. K measurements have their own band, source and
row, and are disclosed through `photometryEvidence`; they do not drive optical display brightness
or G-band radius estimates. Existing stellar appearance and canonical surface assets are unchanged.

## Verification

Focused tests cover source values and provenance, strict orbit admission, membership and black-hole
identity, coexistence with the existing topology registry, absent physical measurements, axis
directions and handedness, receding-node sign, pericentre/apocentre radii, period closure,
guide/position agreement and high-eccentricity solver residuals. Shared catalogue/materialization
and visual-policy tests guard existing systems. Runtime integration belongs to the common
catalogue-system layer, so additional Galactic-centre entries do not require renderer branches.
