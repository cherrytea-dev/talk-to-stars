# Catalogue neutron stars

[Crab Pulsar knowledge card](../knowledge/crab-pulsar.md).

The atlas imports the complete **ATNF Pulsar Catalogue 2.9.0**, retrieved 2026-11-27:
**4503 records**, **4429 spatially eligible**, **74 inspection-only**. These are
catalogue pulsars and selected AXP/SGR/XINS entries, not a census of all neutron
stars, not a volume-complete sample, and not an accreting-neutron-star catalogue.

Source: <https://www.atnf.csiro.au/research/pulsar/psrcat/>.
Credit: Manchester, Hobbs, Teoh & Hobbs (2005), AJ 129, 1993–2006,
<https://doi.org/10.1086/428488>. Per-parameter reference codes and citations from the CSIRO deposit remain in the snapshot and the selected object's Sources.

## Reproducibility and admission

The checked-in `psrcat-2.9.0-data.tar.gz` contains measurements, formatted citations and the [CSIRO notice](../public/catalog/query/ATNF-LICENSE.txt). Its `psrcat.db` matches the database in the original 2.9.0 release byte for byte. The bibliography uses the structured `citation` table in CSIRO's SQLite database. The legacy key `e+11` and the current key `eit+11` both resolve to Esposito et al. (2011). All 1,300 previously supported reference keys remain available.

Run `node scripts/build-neutron-star-catalog.mjs --check` to verify the pinned archive and normalized snapshot offline. Omit `--check` to rebuild. Run `node scripts/build-pulsar-query-catalog.mjs` after changing the normalized input.

To prepare the source archive, download the top-level `psrcat.db` and `psrcat2.db` from [CSIRO deposit v18](https://doi.org/10.25919/qkn0-vm25). The preparation script verifies the two upstream digests and includes the notice shipped with the Atlas.

```sh
python3 scripts/prepare-atnf-data.py /path/to/psrcat.db /path/to/psrcat2.db src/features/neutron-stars/data/sources/psrcat-2.9.0-data.tar.gz
```

Positions use published ICRS/J2000 coordinates, or a documented conversion from
published J2000 ecliptic coordinates. Position and timing epochs are distinct.
No proper-motion propagation or phase-connected timing is claimed.

Distance follows the pinned ATNF `defineDistance` priority:

1. Published independent distance `DIST_A`.
2. Positive parallax with uncertainty and significance strictly above 3 sigma.
3. Published lower and upper association bounds: constrain YMW16 distance to
   those bounds, or take their midpoint when no DM distance exists.
4. Positive YMW16 dispersion-measure distance `DIST_DM`.

The UI discloses the method. A DM estimate is not a geometric measurement;
association limits are not symmetric measurement errors. Missing distances and
one-sided limits alone never create a 3D position. The 74 remaining entries stay
searchable and inspectable, with spatial navigation disabled.

Pulsar J/B aliases cross-match existing pulsar planet hosts by exact catalogue
identity. Their host IDs, system anchors and planets are retained. Angular
nearest-neighbour matching to Gaia is not used. Published binary timing metadata
does not establish an oriented companion orbit, so no companion is fabricated.

## Display contract

All spatial entries use a dedicated single-batch catalogue marker layer. These are
discoverability markers with an illustrative colour and display brightness,
not measured optical photometry. No per-star photosphere or beam is allocated
until materialization and close approach. The catalogue is a separate Neutron
stars group in L3 and the Milky Way navigator; Key mode features seven examples,
All mode exposes the full snapshot, and search accepts common/J/B names.

At L3 and the host galaxy's L4, unresolved entries use a sampled Gaussian
point spread without a flat disk, ring or separate halo. The core smoothly
shrinks from 1.6 CSS pixels in Visual L3 to 0.95 at L4 (1.25 to 0.85 in Scientific),
with lower peak intensity than the earlier disk markers. Its angular footprint
is constant across the viewport. Known-period objects blink at a symbolic 0.45–0.95 Hz display rhythm,
with stable independent phases derived from catalogue identity. Unknown-period
entries remain steady. The rhythm uses renderer time in both display modes,
including while simulation time is paused; it is not a measured optical light
curve or the physical spin frequency. Points remain selectable at pulse minimum,
fade into the same object's resolved model, and disappear beyond the galaxy
scale. These radio/high-energy catalogue cues contribute no invented optical
flux to the ordinary stellar-density reconstruction.

Curated catalogue points, promoted Gaia stars, the Sun anchor and all 4429
spatial ATNF entries share the 10,000-source stellar point budget. These stable
catalogue reservations leave the remaining slots for Gaia; blinking and viewport
motion do not reshuffle the allocation. The Gaia detail/overview cross-fade
uses one selected union, not two independent allowances. Duplicate Gaia sources
already represented by curated/constellation points are excluded. Integrated
sky images and model/density backgrounds are separate aggregate layers.

Neutron stars use the same procedural compact-remnant surface in Visual and
Scientific, never a solar texture. **12 km is a representative model radius**,
not a measurement assigned to each object; object-specific mass, radius,
temperature and optical magnitude remain unknown. The figure, pole, phase,
35-degree magnetic obliquity, 10-degree radio-beam half-angle and 12-radius
beam extent are illustrative. No GR light bending, magnetospheric simulation,
binary light-time delays, glitches or pulse-profile prediction is included.

Visual uses `max(catalogue period, 3 seconds)` and renderer time, independently
of simulation pause and time rate, with the real period and slowdown disclosed.
Scientific uses the catalogue period and simulation time; unresolved motion
cross-fades to a time-averaged sweep envelope to avoid stroboscopic false motion.
The phase is arbitrary; catalogue Pdot is evidence, not a long-term extrapolation.
AXP/magnetars, XINS, RRAT and radio-quiet NRAD entries do not receive a steady radio-lighthouse
cone by default. Cones are a schematic radio-emission overlay, not an optical
photograph or physical jet. The body itself does not blink uniformly.

Characteristic age and dipole field use the conventional ATNF formulae only
for positive period and Pdot. They remain derived assumptions: acceleration,
the Shklovskii effect and cluster gravity can contaminate observed Pdot.

The separate renderer-time selection cursor retains its existing pulse in both
display modes.

Close physical objects use an object-anchored floating origin before their
surface resolves. Camera motion remains a small local offset, separate from the
catalogue position; clearance, stellar LOD and near clipping use that local
offset. Neutron-star body and beam materials compose model/view and normal
matrices in CPU double precision before uploading camera-relative floats.
Instanced catalogue layers retain their normal rendering path. This prevents
rotating cone tips from detaching through independent GPU rounding and makes
the local frame reusable for close planets, moons and minor bodies.
