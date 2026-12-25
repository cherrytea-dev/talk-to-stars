# Nearby brown and white dwarf pilot

Knowledge cards: [Luhman 16 AB](../knowledge/luhman-16.md) and [Sirius B](../knowledge/sirius-b.md).

The Navigator exposes 20 brown-dwarf records and 10 white-dwarf records in the
Stellar neighbourhood and Milky Way scopes. This is a nearby pilot, not a complete
census or a uniform spectroscopic confirmation sample. It adds 27 spatial records;
Sirius B and 40 Eridani B retain their existing multiple-system identities, geometry
and approved appearance. Van Maanen's Star also retains its existing object ID and
appearance, with a new partial catalogue-system descriptor. The brown-dwarf list includes one unresolved pair, so
record counts are not counts of individually resolved bodies.

## Source and reproduction

- Kirkpatrick et al. (2024), _The Initial Mass Function Based on the Full-sky
  20-pc Census of ~3,600 Stars and Brown Dwarfs_, ApJS 271, 55.
- [NASA Exoplanet Archive contributed census](https://exoplanetarchive.ipac.caltech.edu/docs/20pcCensus.html).
- The original Table 4 CSV is pinned as
  `src/features/stellar/data/sources/kirkpatrick2024-20pc.csv.gz`; the importer
  checks its SHA-256. The generated snapshot retains original row numbers, source
  names, system codes, astrometry and spectral reference codes, and source notes.
- Run `node scripts/build-nearby-dwarf-catalog.mjs` to rebuild, or append `--check`
  to verify the committed snapshot offline. Exact Gaia identity links use the
  pinned multiple-star crosswalk; ambiguous assignments are excluded.

Selection takes the nearest 20 operational L/T/Y records, plus the explicitly
reviewed WISE 0855 selection within that quota, and the nearest 10 D-class white
dwarfs with usable published coordinates and parallax S/N >= 5. Combined rows are
excluded except the explicitly reviewed Luhman 16 AB source. No missing component
coordinates are copied from a primary, and no angular nearest-neighbour match is
used. L/T/Y classification alone is not proof of a measured substellar mass.

## Evidence and display

- Distances use inverse positive high-significance parallax. Positions stay at
  their published coordinate epoch; proper-motion propagation is not implemented.
- Luhman 16 AB has one unresolved anchor and one combined representation. Its two
  component positions and orbit are not invented. It has unresolved topology.
- WISE 0855 retains an unknown measured spectral type. The source adopts 250 K and
  notes an extrapolated ~Y4 type; the extrapolation is not promoted to spectroscopy.
- Gaia G and BP−RP are used where published. WISE/2MASS magnitudes remain infrared
  evidence; they never fill an optical G field or drive optical brightness.
- Missing optical colour uses an explicitly labelled display proxy. Census
  temperatures are adopted estimates. The new bodies use representative display
  radii of 0.1 solar radii (brown) or 0.012 (white), not measured radii.
- Explicit brown dwarfs use the approved SBS Gaseous 05 banded atmosphere with
  brown/copper belts and temperature-graded scarlet cloud wisps in both display
  modes. Cold/unknown-temperature objects have no thermal glow; inspection
  exposure is enhanced. This is an illustrative cloud model, not magma, a resolved
  observation or an infrared view. White dwarfs, ordinary stars and planets retain
  their prior mappings; the selection cursor remains independent. The four-way
  comparison and palette controls are at `/lab/visuals?group=brown-dwarfs`.
- New systems have partial membership, no fabricated companion orbits, and no
  imported planet census. An empty planet list does not establish absence.
- Search, selection, Fly to, Saved, shared URL restoration and cold approach use
  the existing catalogue system lifecycle. New Gaia sources retain exact source
  IDs and component bindings; existing systems take precedence.

The next catalogue expansion can add broader volume samples, object-specific
radius evidence and additional confirmed classifications independently of any
future visual work. A mass white-dwarf layer is outside this pilot.
