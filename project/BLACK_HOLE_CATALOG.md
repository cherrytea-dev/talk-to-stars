# Black holes in the atlas

[Sagittarius A* knowledge card](../knowledge/sagittarius-a-star.md).

The curated atlas base contains sixteen black-hole destinations: the existing Sagittarius A*,
Cygnus X-1, Gaia BH1/BH2/BH3, V404 Cygni, M31*, M33 X-7, the M32 central black
hole, LMC X-1/X-3, M87*, M81*, Centaurus A, NGC 4945 and NGC 4258. The curated reference records and primary links live
in `src/features/cosmos/blackHoleCatalog.ts` (reference review: 2026-11-27).

The base is supplemented by securely classified physical targets from the reproducible [compact-binary import](COMPACT_BINARY_CATALOG.md). That adapter also supplies donor membership, barycentric display motion and V404 Cygni’s distant tertiary through the common system topology. Uncertain classifications remain inspection-only.

The separate [observed-pair adapter](BLACK_HOLE_PAIRS.md) adds the two dynamically measured NGC 7727 components to the physical-object catalogue. Both share one navigable system and static observed projection. The 0402+379 radio binary candidate is navigable as two observed radio-core markers; its model-dependent total mass is not assigned to individual components.

The [Gaia extension](./COMPACT_BINARY_CATALOG.md#recent-discoveries) makes 23 DR4 candidates navigable as hypotheses. They are excluded from the black-hole query pack. The separate Gaia BH27 record uses the preprint’s single dark companion solution.

## Navigation and evidence

- L4 Milky Way → Stellar black holes contains the five curated Galactic binaries and admitted imported targets.
- L5 Galaxy group and L6 Local Volume nest destinations below their existing
  host galaxies, including the Milky Way and its satellites.
- The selected galaxy card directly lists its black holes. At L5–L6, a selected host at least 24px across reveals its central supermassive target; View → Full black hole catalogue reveals its stellar-mass targets. Andromeda’s discovered L4 retains its full compact catalogue, including M31*. Beyond L6 only explicitly selected black holes remain marked; all catalogue destinations stay searchable.
- L6 Local Volume nests M81*, Centaurus A, NGC 4945 and NGC 4258 under their existing host identities.
- L7 Galaxy clusters → Virgo Cluster → NGC 4486 → Black holes contains M87*.
- A close approach enters a local black-hole frame inside 1 pc and retains it
  until 1.5 pc for a standalone landmark. Materialized binaries use the common system-extent frame. Shared URLs retain the target, galaxy and local frame.
- Each card lists mass, quoted uncertainty where available, measurement method,
  activity, reference coordinates/epoch, distance basis, and published binary
  period/companion where applicable. System coordinates remain at the source
  epoch; proper motion is not propagated. Materialized system components receive the separately disclosed internal orbital offsets.

Extragalactic targets adopt their **existing host's distance**. An object's
individual line-of-sight depth is unresolved; the catalogue does not invent a
3D distribution or claim an independent distance. M87* adopts the same individual
SBF host distance as NGC 4486 in the galaxy catalogue, while its reference mass
retains the EHT 2019 calibration. M31* uses a representative mass of order
100 million solar masses rather than an unjustifiably precise fit.

M33 X-7 retains the Orosz et al. 2007 reference mass of 15.65 ± 1.45 solar masses;
the card also discloses the approximately 11-solar-mass revision by Ramachandran
et al. 2022. These are model-dependent estimates, not a combined confidence
interval. The M33 nucleus has published upper limits, not a confirmed central
supermassive black hole: it is explained in the galaxy card and is not made into
a navigable black-hole destination.

## Appearance and physical scale

The existing approved Sgr A* mass, radius, orientation and appearance remain
unchanged. New horizon radii follow `Rs = 2GM/c²`; gravitational animation time
scales with the individual mass through `GM/c³`. Visual and Scientific use the
same physical black-hole size and appearance policy.

Unresolved navigation markers use an 8 CSS pixel dark core with a thin, open
asymmetric crescent: muted warm for accreting sources, faint cool for dormant
and quiescent sources. Hover/selection increases the glyph to 10px; an independent
26px invisible hit area keeps it easy to select. These edges are symbolic UI,
not observed emission. Persistent labels are limited to Sgr A* and the selected
or hovered target. The selected target alone receives the pale pulsing cursor,
whose line remains thin even around extended objects such as the Crab Nebula.

Active binaries and M87* resolve to a disclosed illustrative Schwarzschild
thin-disk model. Gaia BH1/BH2/BH3 and the quiet M31/M32 nuclei use a dark lens
without a luminous disk. Distant symbols are navigation UI. The fixed 85° disk
orientation and warm transfer palette are display hypotheses. Spin, jets,
GRMHD, measured companion surfaces, nuclear star populations and transient outbursts are
not reconstructed. Materialized binaries use catalogue periods in their disclosed display ephemerides; missing planes and phases remain illustrative.

Background lensing uses screen-space reprojection and an approximate sky
fallback, which is not a reconstructed extragalactic sky. The selection cursor
stays in the overlay pass and pulses with renderer time independently of the
simulation clock. Only one nearby ray tracer is retained at a time.

The model-view matrix for the lens patch is composed in CPU double precision before upload. This avoids float32 cancellation and whole-object jitter during an orbit without changing physical size or the reference disk. A GPU regression samples multiple orbit angles at stellar and nuclear masses on both backends.

Arrival distances are at least 30 reference Schwarzschild radii and at least
16 floating-point distance steps at the target's absolute distance. This keeps
very distant stellar-mass targets navigable without asserting a numerically
resolved horizon; their symbolic marker can remain visible on arrival.

## Verification

The focused catalogue tests cover host identity/distance reuse, source links,
mass/time scaling, non-detections, dormant appearance, representable arrivals,
local-frame hysteresis and navigator nesting. The browser checks exercise a
flight to M31*, shared-state restoration, and close views of a dormant Gaia
object, Cygnus X-1 and M33 X-7, including both display modes. Existing Sgr A*
browser checks cover its approved path on WebGL and the default backend.

The nearby-galaxy batch keeps its source mass calibrations explicit. M81* uses the 2026 JWST/NIRSpec reference of 47.8 (+0.7/−1.0) million solar masses and receives no bright thin disk. Centaurus A uses 55 ± 30 million solar masses with the published **3σ** convention. The NGC 4945 and NGC 4258 maser references retain their original distance calibrations while navigation reuses the existing host catalogue distances. Jets, maser clouds and obscuring structures are not reconstructed.
