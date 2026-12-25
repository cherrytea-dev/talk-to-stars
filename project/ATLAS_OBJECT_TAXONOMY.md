# Atlas object taxonomy

> **Role:** canonical conceptual classification for Atlas objects, systems, structures and contextual layers. Use it when designing catalogue admission, Navigator categories and scientific query semantics.
>
> This is a classification reference, not an inventory of implemented capabilities. The tree does not introduce runtime type IDs, change existing catalogue identities or grant query/executor support. Current coverage belongs in [PROJECT_STATUS.md](./PROJECT_STATUS.md); implementation work belongs in [PRODUCT_BACKLOG.md](./PRODUCT_BACKLOG.md).

## Three independent questions

1. **What is it?** Physical nature or entity kind: star, planet, black hole, gas cloud, galaxy, system, region or observation layer.
2. **What does it belong to?** Source-backed relationships: component of a multiple system, satellite of a planet, member of a cluster, or structure within a galaxy.
3. **At what scope is it being viewed?** Atlas level and active host frame, defined by [ATLAS_LEVEL_CONTRACT.md](./ATLAS_LEVEL_CONTRACT.md).

These dimensions are independent. A supermassive black hole remains a black hole when shown at galactic scale. A spacecraft remains artificial when it travels beyond a planetary system. A galaxy can be a satellite galaxy and a member of a galaxy group at the same time.

## Classification tree

The branches below organize the reference vocabulary. They are not a single inheritance hierarchy: a physical body, its containing system and a region covering that system are distinct entities. Relationships connect them without duplicating their canonical identities.

```text
Atlas
├── Stars and substellar objects
│   ├── Stars, including protostars and stellar evolutionary stages
│   └── Brown dwarfs
│
├── Compact objects
│   ├── White dwarfs
│   ├── Neutron stars
│   │   └── Pulsars, magnetars and other observational classes
│   └── Black holes
│       ├── Stellar-mass
│       ├── Intermediate-mass
│       └── Supermassive
│
├── Planets, natural satellites and small bodies
│   ├── Planets, including exoplanets
│   ├── Dwarf planets
│   ├── Natural satellites
│   ├── Asteroids
│   └── Comets
│
├── Systems and stellar groupings
│   ├── Stellar systems: single, binary and multiple
│   ├── Planetary systems
│   ├── Systems containing compact objects and their companions
│   ├── Open and globular star clusters
│   └── Stellar associations
│
├── Gas, dust and extended material structures
│   ├── Emission, reflection and dark nebulae
│   ├── Molecular clouds and star-forming regions
│   ├── Planetary nebulae
│   ├── Supernova remnants and pulsar wind nebulae
│   └── Disks, rings, small-body belts and clouds
│
├── Galaxies and their structures
│   ├── Galaxies, including dwarf and satellite galaxies
│   ├── Galactic nuclei, including active nuclei and quasars
│   └── Disks, bulges, bars, spiral arms, halos and tidal streams
│
├── Extragalactic large-scale structures
│   ├── Galaxy groups
│   ├── Galaxy clusters
│   ├── Superclusters and attraction basins
│   └── Cosmic web: filaments, walls, nodes and voids
│
└── Artificial objects
    └── Spacecraft, probes, stations and orbital observatories
```

## Classification rules and overlapping attributes

- **Brown dwarfs are substellar objects.** They are not planets or stellar remnants merely because they are faint or cool. Their classification and any uncertainty follow the cited source; a mass threshold alone must not silently override catalogue evidence.
- **Compact stellar remnants and supernova remnants are different entities.** A white dwarf, neutron star or stellar-mass black hole is a compact remnant. A supernova remnant is extended ejecta and shocked material. A pulsar wind nebula is also distinct from its central neutron star and any surrounding supernova remnant.
- **Black-hole mass class and formation history are separate.** Do not classify every black hole as the remnant of one star. Supermassive black holes share the black-hole family with stellar-mass and intermediate-mass objects; their galactic hosts are relationships.
- **Observational classes can overlap.** For the neutron-star population, pulsar and magnetar labels are not a mandatory disjoint subdivision. Preserve catalogue classifications, activity indicators and their evidence separately from physical body kind. A pulsar-like label alone is insufficient to infer a neutron star.
- **Planet descriptors are separate axes.** Exoplanet describes location outside the Solar System; rocky planet or gas giant describes physical properties. A free-floating planetary-mass object has no invented stellar host, and its planet/brown-dwarf classification follows source evidence.
- **Satellite describes a relationship.** A natural satellite is a body orbiting a primary. Major/minor moon is a display or catalogue grouping, not a universal physical division. Satellite galaxy is a galaxy with a host relationship, not a planetary moon.
- **Orbital populations are not exclusive physical types.** Trans-Neptunian object, Kuiper-belt member and similar labels describe populations or orbits. A dwarf planet can also be a trans-Neptunian object. Distinguish confirmed dwarf planets from candidates.
- **Systems are distinct from components.** Preserve individual body identities, system membership, hierarchical subsystems and measured barycentres. A barycentre is a derived reference location, not an additional physical body. An unresolved source must not acquire invented resolved components or orbits.
- **A nebula is not necessarily a stellar remnant.** Gas/dust structures can trace star formation, illumination, obscuration or stellar ejecta. Planetary nebulae are associated with stellar evolution, despite their name.
- **An active galactic nucleus is not identical to its black hole.** Keep the nucleus, accretion structures, jets and central compact object distinguishable when the source supports them. Quasar is an active-nucleus classification, not a new black-hole mass class.
- **A region is not a solid body.** Belts, clouds, halos and attraction basins may have model-dependent extents. Their boundaries and individual members require separate evidence. An inferred population does not imply that each displayed particle is an observed object.
- **Classification and evidence quality are independent.** Keep observed measurements, derived quantities, inferred structure, illustrative appearance and simulated material distinguishable. Preserve uncertain and candidate classifications without promoting them to confirmations.

## Regions, boundaries, observation layers and events

Keep these entities explicit alongside the object tree; do not force them into physical-body classes:

| Entity                                | Interpretation                                                                                                                                                                                                                                 |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Local Volume                          | An observer-centred nearby-galaxy selection volume containing several groups and field galaxies. The current L6 product boundary is `≤8 Mpc`; it is not a universal physical edge.                                                             |
| Laniakea                              | An inferred attraction basin defined from peculiar-velocity flow reconstruction. It belongs to the supercluster/basin branch, with model-dependent membership and boundary; it is not a rigid shell or a single gravitationally bound cluster. |
| Great Attractor                       | A named inferred overdensity/flow context with source-dependent definition, not a compact body at a precisely known surface.                                                                                                                   |
| Boundaries and reference locations    | Examples include a heliopause model, a sphere of influence or a barycentre. Scientific meaning and provenance remain explicit; conceptual inclusion does not imply a selectable runtime object.                                                |
| Constellations and sky figures        | Sky regions and observer-dependent projected figures. Their stars do not thereby form one physical stellar system or cluster.                                                                                                                  |
| Survey volumes and footprints         | Observation coverage, selection functions and catalogue samples; survey membership is distinct from physical group membership.                                                                                                                 |
| Density and velocity fields           | Observed-derived, inferred or simulated fields, with their reconstruction method and uncertainty disclosed.                                                                                                                                    |
| Cosmic microwave background (CMB)     | An observed radiation field associated with the past light cone; its display shell is not a material wall.                                                                                                                                     |
| Observable horizon and epoch shells   | Model-derived observer-event context, not ordinary catalogue bodies or an edge of the entire universe.                                                                                                                                         |
| Transient events and replay scenarios | A supernova explosion, outburst or replay is an event or presentation of evolution. Keep the event, progenitor, surviving compact object and extended remnant distinct.                                                                        |

Fictional entities and `L11bonus` remain outside the scientific taxonomy. Their presentation must preserve that distinction.

## Relationship to Atlas levels

This is a scope summary, not a type-to-level restriction. The active frame and transitions remain governed by [ATLAS_LEVEL_CONTRACT.md](./ATLAS_LEVEL_CONTRACT.md), including resolved local structures that can own vicinity/interior frames.

| Level | Scope                                       | Typical entities or context                                                                          |
| ----- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| L0    | Body vicinity                               | Resolved body, surface, atmosphere, rings, local spacecraft                                          |
| L1    | Planetary system                            | Primary body, natural satellites and local trajectories                                              |
| L2    | Stellar system / supported local interior   | Stellar components, planets, compact-object systems; supported non-stellar local-structure interiors |
| L3    | Stellar neighbourhood / interstellar region | Stars, substellar objects, compact objects, star clusters, nebulae and local-structure vicinity      |
| L4    | Galaxy                                      | Galaxy structure, stellar populations, nuclei and internal landmarks                                 |
| L5    | Galaxy group                                | Member galaxies; Local Group is the current reference host                                           |
| L6    | Nearby galaxy volume                        | Several groups and field galaxies; current Local Volume `≤8 Mpc`                                     |
| L7    | Galaxy cluster scale                        | Nearby cluster volume, including Virgo and Fornax as separate structures                             |
| L8    | Supercluster basin                          | Laniakea and inferred velocity/attraction context                                                    |
| L9    | Nearby cosmic web                           | Low-redshift tracers, density fields, filaments, walls and voids                                     |
| L10   | Cosmological survey / evolving web          | Survey light cones and evolving large-scale structure                                                |
| L11   | Observable universe / past light cone       | Cosmic-history context, CMB and model-derived horizon                                                |

For example, the Crab pulsar and Crab Nebula are separate compact and extended entities. Their physical association and local frame do not make the gas a star or create a new Atlas level. Likewise, Sgr A* is a supermassive black hole inside the Milky Way, while its surrounding S-star system is a related system with separate components.

## Use in implementation and queries

- Use this vocabulary to explain categories and relationships; use existing canonical IDs and runtime types until an explicit implementation change is made.
- A Navigator category is a view over entities. It need not reproduce the entire tree or imply exclusive membership. Keep host navigation separate from classification filters.
- Keep localized names and user questions separate from scientific semantics. The English reference vocabulary does not require an intermediate translation call or rename existing multilingual fixtures.
- Before exposing a class or relationship to queries, verify that the catalogue, field/operator registry, executor and evaluations support it under [AI_QUERY_ARCHITECTURE.md](../ai/AI_QUERY_ARCHITECTURE.md). Documentation alone does not enable a capability.
- Add or revise category meanings here when extending the conceptual classification. Track catalogue completeness, implementation tasks and releases in their existing documents rather than maintaining a second inventory here.
- Changes to classification do not authorize surface assets, material mappings or resolved-object appearance changes; [VISUAL_CONTRACT.md](../VISUAL_CONTRACT.md) continues to govern those choices.

## Scientific references

- [NASA Universe glossary](https://science.nasa.gov/universe/glossary/) — stellar remnants, substellar objects and related terminology.
- [NASA: What Makes Brown Dwarfs Unique?](https://science.nasa.gov/mission/webb/science-overview/science-explainers/what-makes-brown-dwarfs-unique/) — brown dwarfs as a distinct substellar population.
- [NASA/Hubble: Nebulae](https://science.nasa.gov/mission/hubble/science/universe-uncovered/hubble-nebulae/) — nebula families, planetary nebulae and supernova remnants.
- [NASA: Types of Black Holes](https://science.nasa.gov/universe/black-holes/types/) — stellar-mass, intermediate-mass and supermassive classes.
- [Tully et al. 2014: The Laniakea supercluster of galaxies](https://doi.org/10.1038/nature13674) — flow-based basin definition used by the Atlas level contract.
- [Dupuy & Courtois 2023: Dynamic cosmography of the local Universe](https://doi.org/10.1051/0004-6361/202346802) — reconstructed watershed superclusters and their model-dependent definitions.
