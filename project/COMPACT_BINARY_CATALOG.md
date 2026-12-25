# Compact binary catalogue

Compact binaries use the existing `CelestialSystemTopology`, catalogue loader, navigation tree and orbit evaluator. Black holes keep their physical-object IDs and specialized renderer. The materialized system's optional `landmarks` collection resolves these bodies alongside `stars` and `planets`; one position dispatcher updates all body kinds by object ID.

## Sources and reproduction

- Fortin et al. (2024), [LMXBwebcat](https://binary-revolution.github.io/LMXBwebcat/), v2024-01: 339 source rows.
- Fortin et al. (2023), [HMXBwebcat](https://binary-revolution.github.io/HMXBwebcat/), v2024-08: 164 source rows.
- Explicit literature excerpts supplement the dormant Gaia BH1/BH2/BH3 binaries, LMC X-1/X-3, M33 X-7, the Cygnus X-1 classification/radius, and V404 Cygni's tertiary. Each excerpt records its publication and table/section. These sources are intentionally separate from the Fortin snapshots.

The downloaded VOTables are pinned by SHA-256 in `scripts/build-compact-binary-catalog.mjs`. The small checked-in literature extraction is source input, not a renderer exception. Reproduce offline:

```sh
node scripts/build-compact-binary-catalog.mjs
node scripts/build-compact-binary-catalog.mjs --check
node --test scripts/lib/compact-binaries.test.mjs
```

The generated snapshot and [import audit](../reports/compact-binary-import-audit.json) contain **354 distinct systems**. Rows lacking any compact-object classification are omitted; ambiguous classifications remain inspection-only. Original field flags and bibliographic references are retained. The websites request acknowledgement: this work has made use of the LMXB and HMXB catalogues maintained by the Binary rEvolution team. LMXBwebcat is distributed under CC BY-SA 4.0; see its [credits](https://binary-revolution.github.io/LMXBwebcat/).

## Identity and admission

- Canonical source system IDs are preserved. Across catalogues, merging requires a published canonical-name/alias association corroborated by the same Gaia counterpart, without an uncertain Gaia association flag. Generic shared aliases, host-cluster names and angular proximity do not establish membership.
- Gaia IDs are strings. Their counterpart flags remain distinct from compact-object classification confidence. Uncertain Gaia-only distances do not admit spatial navigation. Historical associations are not silently promoted to unique component bindings.
- Existing atlas black-hole IDs, anchors, masses and activity models take precedence over catalogue approximations. The original eight binaries therefore keep saved-target compatibility.
- Securely classified black holes with positive source mass, coordinates and distance may become new physical targets. Candidate/model-dependent black holes remain inspectable; their classification is not promoted to a confirmed object.
- The same adapter imports neutron-star systems. Exact ATNF name matches reuse the existing object ID; other accreting neutron stars disclose Fortin provenance. Their existing representative 12 km surface is reused, with no radio beams inferred from X-ray pulsations.
- White-dwarf donors and components lacking supported geometry remain visible in the catalogue structure. No ordinary-star surface or invented offset is assigned to an unsupported remnant.

## Geometry and scope

Binary separation follows Kepler's third law using the adopted component masses and period. Both components receive opposite barycentric offsets. Missing eccentricity, orientation and epoch phase are disclosed assumptions; uncertainty flags remain attached to values. This is a display ephemeris, not a full fitted orbit or an accretion simulation.

V404 Cygni has an inner-pair barycentre and a distinct outer membership reference. Its tertiary uses the published approximate 3500 AU **projected separation**; no outer period or 3D orbit is invented. The actual outer barycentre/recoil is unresolved.

Materialization is lazy. Search, selection of an existing black-hole marker, saved-state restoration and proximity to the black-hole system anchor all use the shared catalogue path. Membership-only components remain inspectable without a fabricated scene position. Existing approved stellar and black-hole surface assets remain unchanged.

This catalogue is separate from the versioned scientific query dataset; importing a system does not silently change the NASA/Solar query cohort or its counts.

Projected-separation guides connect the actual evaluated display endpoints, including custom coordinate-frame providers and Visual layouts. They are dashed and labelled as projected distances. Close-ups hide the connection when an endpoint is outside the viewport, so an unresolved outer orbit never becomes an unexplained ray. Close-pair barycentric trajectories remain physical.

## Binary mass transfer

A materialized system can carry directed mass-transfer relations. Each relation binds a stellar donor and an accretor to object IDs, orbit nodes and their common orbital centre. The source table in `binaryMassTransfer.ts` admits mechanisms by canonical catalogue record. Additional compact binaries with supported geometry and one of the existing mechanisms require a literature entry and a catalogue test. Activity class alone does not establish a mechanism.

| Pair                      | Mechanism            | Evidence                                                               |
| ------------------------- | -------------------- | ---------------------------------------------------------------------- |
| V404 Cygni inner pair     | Roche-lobe overflow  | [King 1993](https://academic.oup.com/mnras/article/260/1/L5/1010809)   |
| XTE J1118+480             | Roche-lobe overflow  | [Khargharia et al. 2013](https://doi.org/10.1088/0004-6256/145/1/21)   |
| Cygnus X-1 and HDE 226868 | Focused stellar wind | [Miškovičová et al. 2010](https://ntrs.nasa.gov/citations/20110007118) |

**View transferring pair** frames the inner barycentre. The overview and close-up share the same gas volume. Each mechanism selects a published particle snapshot. A single rotation and uniform scale map its accretor to the catalogue black hole and its donor-facing launch point to the pair’s L1 or wind photosphere. The stream, impact region and outer disk retain their relative offsets and vertical structure. For wind this registration fixes the near surface only. The reference donor radius and far-side wind need not coincide with those of the target.

| Mechanism | Snapshot and attribution                                                                                                                                                                                                              | Registration in the source                                       |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Overflow  | [FITDisk, Dolence, Wood & Simpson](https://faculty.tamuc.edu/mwood/fitdisk.html), `FITDisk/Auxillary Files/startup` in [FITDisk.zip](https://faculty.tamuc.edu/mwood/fitdisk/FITDisk.zip), 25,000 particles from a cataclysmic binary | Inner boundary centre and cusp of the supplied donor outline     |
| Wind      | [Malfait, Siess & Decin, CC BY 4.0](https://zenodo.org/records/13224218), `Accretion disk models (Sect. 4)/v10e00/wind_00584` in `Malfait+2024a.zip`, 582,509 active particles from the circular slow AGB-wind calculation            | Companion sink and nearest point on the donor’s effective radius |

To reproduce the derived density fields, run `python scripts/build-binary-flow-volumes.py /path/to/startup /path/to/wind_00584` with NumPy. The importer checks both original SHA-256 hashes, projects equal-mass particles into the pair frame, deposits them on a grid, smooths, crops and log-encodes relative density. The Phantom projection groups particles by their supplied smoothing lengths. A second channel carries the mass-weighted relative thermal display value from FITDisk or the specific internal energy from Phantom. Both channels load on demand by mechanism.

The scaled fields are morphological analogues. Mass ratio, wind acceleration, cooling and radiation differ between the reference simulations and the catalogue pairs. Colours and opacity are display quantities. In particular the Cygnus X-1 view uses a slow giant wind as a proxy for a supergiant wind. Inside the unresolved sink the volume fades into a single illustrative disk extending to the Schwarzschild ISCO at three Schwarzschild radii. Near the horizon, Schwarzschild rays sample the same outer density field and inner disk emissivity. Each finite ray segment accumulates emission and absorption in order up to the donor’s photosphere, an opaque disk crossing or capture. Escaping rays sample the sky with the remaining transmission. The donor uses its catalogue photosphere material and the critical Roche surface for overflow systems or a sphere for the wind system. A background donor can therefore produce distorted images wherever intervening gas transmits its light.

The mass transfer study offers oblique, face-on, edge-on, inner-disk and near-conjunction views. The outer snapshot stays fixed in the rotating pair frame. Playback controls the inner emission pattern.

## Recent discoveries

Navigator offers a dated, manually curated selection. Fly & play uses the
shared clock and frames a complete system. For the [Gaia DR4 candidates](../public/catalog/gaia-dr4/PROVENANCE.md)
the lens illustrates the dark companion hypothesis. The confirmed black hole
query excludes those 23 candidates. The separate [Gaia BH27 preprint](https://arxiv.org/abs/2612.05617)
supplies the joint solution in Table 2. Atlas adopts the single dark mass
interpretation. Both bodies share a periastron epoch and have opposing apsides.
Sky offsets are converted to the Atlas ecliptic frame for guides and motion.

The [NASA archive](https://exoplanetarchive.ipac.caltech.edu/docs/exonews_archive.html)
snapshot of 22 December 2026 has 6,488 confirmed planets. It adds 26 planets
to the previous pinned selection and drops Gliese 48 b and Kepler-1541 b.
Existing host associations and appearance evidence remain pinned for retained
identities. Newly listed hosts use NASA positions and identifiers. The
MSC/WDS cross-match has no new associations. The dedicated Gaia-14 solution
uses the component masses and periods from [Gaia, section 6.4](https://arxiv.org/abs/2612.06171)
to derive the relative axes. The raw outer reflex axis of 0.0336 au remains
in the source snapshot. The displayed orbital phases are illustrative.

The PDS 70 dust model follows the [ALMA radial profile](https://arxiv.org/abs/1902.07639)
with a peak at 74 au and a possible shoulder at 60 au. Density texture, colour,
disk thickness, inner dust and common display plane are artistic choices.
The lens viewer uses an isothermal sphere with external shear for two
illustrations based on [NGC 6505](https://arxiv.org/abs/2502.06505) and
[MG B2016+112](https://arxiv.org/abs/2609.38590). The source plane is shown
at higher magnification. Neither panel is a telescope image or a fitted mass map.
