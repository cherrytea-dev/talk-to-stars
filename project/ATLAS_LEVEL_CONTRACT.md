# Scientific contract for Atlas levels L0–L11

> **Purpose:** this is the authoritative reference for Atlas level semantics. It defines what each level represents, its active host frame, the data it admits and the conclusions a viewer can draw from the image.
>
> [ATLAS_TRANSITION_ARCHITECTURE.md](./ATLAS_TRANSITION_ARCHITECTURE.md) specifies how adjacent levels blend. [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) sets the implementation sequence. [PRODUCT_BACKLOG.md](./PRODUCT_BACKLOG.md) tracks outstanding work.
>
> [ATLAS_OBJECT_TAXONOMY.md](./ATLAS_OBJECT_TAXONOMY.md) defines object and structure classifications. Physical type and system membership are independent of the viewing level.

## General rules

1. A level number describes spatial and scientific scope, regardless of how familiar the object is. The Pillars of Creation are a local interstellar structure at L3. Laniakea belongs at L8.
2. Each level has a universal name and a separately displayed current host, for example L5 `Galaxy group` / `Local Group`, L7 `Galaxy cluster scale` / `Nearby cluster volume`, and L8 `Supercluster basin` / `Laniakea`. Virgo and Fornax are selectable L7 structures in an observer-centred volume. Neither hosts the other.
3. The distance ranges below are approximate. Semantic transitions depend on the selected host, its angular coverage, frame and available model. A single global distance from the Sun cannot determine them.
4. Observed catalogue objects, derived distances, inferred density/flow fields, simulated structures and illustrative appearances have their own layers and explicit provenance.
5. Navigator exposes a level once it has a reproducible pilot, working entry and exit, and a fallback that accurately reflects the data. The contract can be implemented in advance. An empty tab is insufficient.
6. Distant levels represent the past light cone. Redshift alone does not give a precise Euclidean distance. Every model-derived comoving distance must identify the adopted cosmology.

## Canonical scale

| Level    | Universal scope                               | Example current host                            | Approximate scale                                               | Main visual entities                                                 |
| -------- | --------------------------------------------- | ----------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------- |
| L0       | `Body vicinity`                               | Earth                                           | Surface to several body radii                                   | Resolved body, surface, atmosphere, rings                            |
| L1       | `Planetary system`                            | Earth–Moon system                               | Thousands to millions of kilometres                             | Body, natural satellites, local trajectories                         |
| L2       | `Stellar system`                              | Solar System, TRAPPIST-1                        | AU to the outer system boundary                                 | Star or multiple system, planets, small bodies                       |
| L3       | `Stellar neighbourhood / interstellar region` | Solar neighbourhood, Eagle Nebula               | Parsecs to local kiloparsec scales                              | Stars, clusters, nebulae, star-forming regions                       |
| L4       | `Galaxy`                                      | Milky Way, SMC and catalogued external galaxies | Kiloparsecs to the halo/turnaround scale of the selected galaxy | Structure and populations of one galaxy                              |
| L5       | `Galaxy group`                                | Local Group                                     | About 0.1–3 Mpc                                                 | Individual galaxies in one dynamical group                           |
| L6       | `Nearby galaxy volume`                        | Local Volume ≤8 Mpc                             | Several Mpc, several neighbouring groups                        | Catalogue of nearby groups and field galaxies                        |
| L7       | `Galaxy cluster scale`                        | Nearby cluster volume, Virgo and Fornax         | About 8–50 Mpc                                                  | Catalogued members of several nearby clusters                        |
| L8       | `Supercluster basin`                          | Laniakea                                        | About 50–200 Mpc                                                | Inferred basin of attraction and velocity flows                      |
| L9       | `Nearby cosmic web`                           | 2MRS low-redshift survey volume                 | Hundreds of Mpc to about 1 Gpc                                  | Redshift tracers, density tiles, nearby walls and voids              |
| L10      | `Cosmological survey / evolving web`          | DESI survey light cone                          | About 1–10 Gpc across several epochs                            | Evolving tracers, survey cones and lookback shells                   |
| L11      | `Observable universe / past light cone`       | Past light cone of the current observer event   | Out to the CMB and particle horizon                             | Cosmic-history shells, CMB, model-derived horizon                    |
| L11bonus | `Outside the universe — fictional bonus`      | Game scene outside the scientific scale         | Fictional space without a physical scale                        | Sphere representing the observable universe, with cats looking at it |

Scale can vary by orders of magnitude within a level. The Atlas level remains the same while the host frame, scientific meaning, datasets and picking rules remain the same.

## Contract by level

### L0 · Body vicinity

- **Host frame:** body-fixed frame of the selected object with an explicit epoch and orientation model.
- **Supported data:** shape/radius, surface maps, atmosphere/rings, landing sites and nearby spacecraft.
- **Interpretation limit:** display-enhanced atmospheres and procedural terrain do not measure the surface.
- **Primary sources:** IAU orientation standards, NASA/JPL, USGS and mission products.

### L1 · Planetary system

- **Host frame:** the centre of the selected planet, dwarf planet or other primary body. Use the barycentre where physically meaningful.
- **Supported data:** satellites, rings, local spacecraft and trajectories within the host's region of dominance.
- **Inward transition:** the selected resolved body becomes the L0 host.
- **Outward transition:** a nested planetary system becomes a component of its L2 stellar system. When the [topology](./SYSTEM_TOPOLOGY.md) has a planetary root with no supported stellar parent, L1 blends directly into L3 using the shared external system extent transition. A nearby star in projection cannot establish an L2 parent. The L0 boundary still uses the selected body's projected diameter.

### L2 · Stellar system

- **Host frame:** stellar-system barycentre. A single star is a special case.
- **Supported data:** multiple-system components, confirmed planets, small bodies, discs and spacecraft, with orbit quality disclosed.
- **Interpretation limit:** filling out a scene cannot establish the existence of an unknown planet or surface.
- **Primary sources:** JPL Horizons/SPICE, NASA Exoplanet Archive and primary orbital solutions.

### L3 · Stellar neighbourhood / interstellar region

- **Host frame:** local ICRS/Galactic frame of the selected stellar neighbourhood or named interstellar region.
- **Supported data:** Gaia stars, clusters, H II regions, molecular clouds, nebulae and star-forming regions.
- **Example:** the Eagle Nebula is an L3 host. The Pillars of Creation form a selectable substructure within it.
- **Interpretation limit:** a sky-plane survey needs individual distance constraints to support precise 3D depth.

### L4 · Galaxy

- **Host frame:** centre and orientation of the selected galaxy. Disc systems use published inclination/position angle and a separate thickness model.
- **Supported data:** resolved stars and regions, clusters, gas/dust surveys and derived morphology, each with its own provenance.
- **Outward transition:** the galaxy becomes one member of the current L5 host.
- **Interpretation limit:** a photograph taken from one direction cannot establish what the far side of the galaxy looks like from an arbitrary 3D viewpoint.

### L5 · Galaxy group

- **Host frame:** dynamical centre of the selected group, with membership from a pinned catalogue.
- **First host:** Local Group, based on McConnachie with identity and distance enrichment.
- **Supported data:** individual member galaxies, subgroup membership, direct-distance uncertainties and directional markers for objects without radial coordinates.
- **Typical count:** about a hundred entries in the current Local Group snapshot. The count does not define the level.

### L6 · Nearby galaxy volume

- **Host frame:** observer-centred nearby volume. Atlas currently uses the Local Volume with a product boundary of `≤8 Mpc`.
- **Supported data:** several nearby galaxy groups, field galaxies, group membership and spatial tiles.
- **Candidate primary sources:** UNGC `J/AJ/145/101`, NED-LVS and Cosmicflows-4 `J/ApJ/944/94`. The production snapshot selects records with qualifying distances up to the L6 boundary.
- **Membership limit:** Virgo and Fornax markers can provide context for the next scale. Their catalogue members appear only at L7.
- **Typical count:** about 400–600 galaxies including dwarfs and L5 members. The actual count depends on completeness and the distance-quality cut.

### L7 · Galaxy cluster scale

- **Host frame:** an observer-centred nearby-cluster volume. It provides the next overview after the Local Volume and can contain multiple clusters.
- **First selectable structures:** Virgo and Fornax. The Local Volume remains the nearby context. Neither cluster contains the other or the Local Volume.
- **Supported data:** catalogued cluster members, separate subcluster/foreground/background layers and labelled intracluster context. A cluster-centric detail study can be an internal L7 LOD or mode. It requires no artificial cluster-within-cluster hierarchy.
- **Production pilot:** a reproducible snapshot of 70 bright, high-confidence VCC Virgo members (`M`, `Bₜ ≤ 12.5`) and 16 definite FCC Fornax members (`Mem=1`, `Bₜ ≤ 12.5`).
- **Pilot radial-coordinate contract:** each cluster has a disclosed mean-distance display plane, `16.5 Mpc` for Virgo and `20 Mpc` for Fornax. Placement on the plane does not establish a member's individual depth in 3D.
- **Primary sources:** VCC `J/AJ/90/1681` and FCC `VII/180`. Future NGVS/Fornax Deep Survey data, NED identities and redshift-independent distances can enrich these records. Changes to source membership require an audit.
- **Interpretation limits:** the cluster mean distance cannot supply precise individual depths. A symbolic marker does not measure a diameter, and the observer-centred L7 volume has no implied gravitational binding.

### L8 · Supercluster basin

- **Host frame:** supergalactic coordinates and a peculiar-velocity field. The host is a basin of attraction. It has no assumed rigid or gravitationally bound surface.
- **First host:** Laniakea, an inferred basin approximately 160 Mpc across, defined by coherent matter flows.
- **Candidate primary sources:** Cosmicflows-4 and the Laniakea methodology of Tully et al. 2014, DOI [`10.1038/nature13674`](https://doi.org/10.1038/nature13674).
- **Visual contract:** streamlines, density field and uncertainty/coverage mask. An opaque physical shell would misrepresent the basin boundary.
- **Picking:** catalogued clusters/galaxies and inferred flow cells are distinct entities.

### L9 · Nearby cosmic web

- **Host frame:** observer-centred, low-redshift comoving/redshift volume with a versioned cosmology and survey selection function. A spatial overview is still the primary view at this scale.
- **First pilot:** 2MRS nearby redshift volume. Laniakea appears within it as an independent inferred CF4 overlay. The survey implies no physical parent–child relationship.
- **Supported data:** catalogued low-redshift tracers, aggregate density tiles, inferred nearby filaments/walls/voids and named large-scale structures.
- **Candidate sources:** 2MRS for the first all-sky pilot, DESI BGS for subsequent enrichment and Cosmicflows reconstructions only for local density/velocity context.
- **Visual contract:** individual galaxies support search and selective materialization. The primary view uses HEALPix + radial/redshift tiles and statistical density.
- **Interpretation limit:** fingers of God, the survey mask and redshift-derived radial positions do not establish exact present-day 3D geometry.

### L10 · Cosmological survey / evolving web

- **Host frame:** finite, observer-centred evolving light cone with a pinned cosmology. The observed layer preserves catalogue coordinates and the redshift range of each DESI class.
- **Semantic boundary with L9:** the 2MRS density boundary provides orientation only within the shared transition zone and fades completely at full L10. The statistical field continues across the overlap. Evolution with lookback time contributes to the image, so the radial axis no longer represents primarily present-day spatial depth.
- **Supported data:** DESI/SDSS catalogued LRG, ELG, QSO and Lyα tracers, aggregate density/redshift tiles, published void/filament products and random catalogues to show the selection function.
- **Visual contract:** the shared gold palette preserves scale continuity from L8 to L10. Brightness and opacity distinguish the observed boundary, hybrid model and catalogued survey. Display edges do not establish physical filaments. The redshift scale and lookback shells represent different epochs.
- **Morphology gate:** the full-volume model must show recognizable connectivity from voids to walls, filaments and nodes both in overview and during flight inside the volume. A Voronoi-kinematic prototype is acceptable as a labelled Visual Lab study. Atlas requires a simulation-derived volume or multiscale density/Hessian classification.
- **Interpretation limits:** redshift shells correspond to different epochs. An uncovered survey region provides no evidence of a cosmic void. Model-derived comoving distances are indirect.

### L11 · Observable universe / past light cone

- **Host frame:** the current observer event and its past light cone. This is the only level without an external orbital view.
- **Visual contract:** the observer remains inside. The camera probes a fixed visualization of that observer's past light cone. Its radius selects redshift/lookback epoch and model-derived comoving distance. Moving the probe leaves the observer event fixed.
- **Interior:** beyond the DESI boundary, flight traverses explicitly model-derived statistical evolving structure and a diffuse early-epoch field out to the CMB. These layers do not supply a complete observed sky, an object catalogue or a simultaneous spatial slice.
- **Observed outer layer:** the CMB surface of last scattering, shown as a separate all-sky false-colour map with its legend and survey beam.
- **L10↔L11 transition:** the layers blend over 88–96% of the comoving radius of the visible CMB sphere (approximately 12.20–13.31 Gpc). Entry and exit retain hysteresis at progress 0.72/0.58. The wheel step gradually falls from 40% at preload to 5% at the sphere, including the region beyond the end of blending.
- **Model boundary:** the particle horizon represents an informational/causal limit. It has no material wall. For the reference ΛCDM cosmology its present-day comoving radius is approximately `46.5 Gly`, calculated from the pinned cosmology version.
- **Candidate primary sources:** Planck legacy maps via ESA/NASA LAMBDA and a pinned set of cosmological parameters, beginning with Planck 2018, DOI [`10.1051/0004-6361/201833910`](https://doi.org/10.1051/0004-6361/201833910).
- **Scientific limits:** the scene cannot place a camera outside the observable universe, imply that Earth is the physical centre of the entire universe or show objects beyond the causal horizon. Continued outward flight enters the explicitly fictional bonus described below.

#### L11bonus · Cats outside the universe

Continuing outward switches seamlessly from L11 into `L11bonus`. The observable universe contracts into a visible rotating sphere between the camera and a fixed backdrop of four giant cats. The bonus has no L12 designation, cosmological distance scale or scientific provenance. The label `FICTIONAL EASTER EGG` stays visible. Before the transition Atlas saves the full L11 snapshot. Flying back towards the sphere restores the original observer-centred past light cone, camera and scientific layers. The user-selected meme is the production backdrop. The project will replace it on a substantiated claim, preserving the composition and snapshot contract.

The camera can move out to a radius of 18 local display units from the centre of the sphere (sphere radius 1.8). The limit applies in all directions and to every form of camera movement. Inward flight and re-entry remain unrestricted. The bonus disables cosmological wheel deceleration.

## Meaning of distant transitions

| Boundary | Change in scope                                                       | Candidate canonical metric                                               |
| -------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| L5↔L6    | One group becomes part of a field of nearby groups                    | Selected group's viewport fraction + Local Volume tile coverage          |
| L6↔L7    | The Local Volume becomes the nearby context for a cluster-scale field | Heliocentric coverage: blend `7–12 Mpc`, hysteresis `10/8 Mpc`           |
| L7↔L8    | The selected cluster becomes a node in a velocity-flow basin          | Cluster region coverage relative to the supercluster flow volume         |
| L8↔L9    | A basin becomes part of the nearby low-redshift cosmic web            | Logarithmic comoving coverage and tile resolution                        |
| L9↔L10   | A nearby spatial overview becomes an evolving survey cone             | Lookback span, tracer range and survey tile resolution                   |
| L10↔L11  | The finite survey cone extends into a traversable past light cone     | Camera-probe radius in the comoving frame with redshift/lookback mapping |

Each boundary sets its exact blend, entry and exit thresholds during implementation and follows the shared checklist in [ATLAS_TRANSITION_ARCHITECTURE.md](./ATLAS_TRANSITION_ARCHITECTURE.md).

## Criteria for exposing a level in the UI

A level becomes available to users when all of the following hold:

1. An authoritative source snapshot has been selected, pinned, checksummed and licensed.
2. The host frame, units, epoch/cosmology and uncertainty policy are defined.
3. At least one host has a scientifically supported pilot.
4. Entry and exit preserve selection, breadcrumbs, the host chain in the URL and orientation.
5. Observed/catalogued layers and derived/inferred layers remain distinguishable in the UI and in picking.
6. Spatial/radial tiles work and the runtime budget has been measured.
7. Focused tests cover the transition, hysteresis, provenance and the absence of invented depth.

Before meeting these criteria a level can appear in documentation, experimental types or Visual Lab. The main atlas does not expose an empty tab for it.

## Implementation order

1. Finish L6 with a distance-qualified `≤8 Mpc` census, groups, uncertainties, spatial LOD and a stable L5↔L6 transition.
2. Extend the working Virgo/Fornax L7 pilot with individual distances, subclusters and separate intracluster context in the observer-centred host frame.
3. Implement the L8 Laniakea pilot as an inferred velocity-flow volume.
4. Implement L9 on a single versioned low-redshift 2MRS volume with separate catalogue, density and mask layers.
5. Implement L10 on a pinned DESI survey light cone with tracer-specific selection and explicit cosmic evolution.
6. Implement L11 as a full observer-centred past light cone with CMB and model-derived horizon.
7. Once L11 works, add seamless outward flight into the fictional `L11bonus` scene and restoration of the L11 snapshot on return.
8. Extend completeness and visual detail at each level after the entire L5→L11 route works.

## Resolved local structures

Non-stellar spatial regions can own the existing L3 vicinity / L2 interior scales through `AtlasHostChain.localStructureId`. The stellar-system identity is retained separately; it does not become a gas object or an invented stellar system. `resolveLocalStructureFrame` supplies radius-based hysteresis and the shared solar↔stellar / stellar↔galactic transition edges. The first provider is Crab/SITELLE, with fixed reference-coverage bounds independent of replay time. Its local Navigator tree and scale anchor belong to the remnant, and the Solar runtime stays dormant. Leaving a region clears the optional host; old host-chain links remain compatible.
