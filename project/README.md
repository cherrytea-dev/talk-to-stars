# Project documentation

Start with [Contributing](../CONTRIBUTING.md) to run the atlas or pick a task. See [current capabilities and limits](./PROJECT_STATUS.md), [open work](./PRODUCT_BACKLOG.md) and [release history](../reports/release-history.md).

## Find your way through the code

| I want to…                        | Read first                                                 | Then check                                                                                                       |
| --------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Find a component or run its tests | [Architecture map](./ARCHITECTURE.md)                      | [Development and tests](./DEVELOPMENT.md)                                                                        |
| Add a catalogue object            | [Object taxonomy and evidence](./ATLAS_OBJECT_TAXONOMY.md) | [Membership and orbital centres](./SYSTEM_TOPOLOGY.md) and the [source-specific guides](#catalogues-and-imports) |
| Change flight or zoom             | [Atlas levels](./ATLAS_LEVEL_CONTRACT.md)                  | [Level transitions](./ATLAS_TRANSITION_ARCHITECTURE.md) and [cosmology checks](./COSMOLOGY_VALIDATION.md)        |
| Change what an object looks like  | [Visual contract](../VISUAL_CONTRACT.md)                   | [Satellite display](./SATELLITE_DISPLAY_POLICY.md) and [shared galaxy model](./UNIVERSAL_GALAXY_MODEL.md)        |
| Add an event or replay            | [Scene selection and interaction](./PLAYABLE_CONTRACT.md)  | [Scenario runtime](./SCENARIO_REPLAY.md)                                                                         |
| Extend a search or chat question  | [Local query engine](./QUERY_ENGINE.md)                    | [Measurement definitions](./QUERY_DATA_CONTRACT.md) and [AI architecture](../ai/AI_QUERY_ARCHITECTURE.md)        |

See [Atlas Studio](./ATLAS_STUDIO.md) to render a vertical video from an event replay.

## Catalogues and imports

- **Solar System** — [satellites](./SATELLITE_CATALOG.md) and [comet shapes, activity and trajectories](./COMET_VISUAL_STUDY.md).
- **Stars and planets** — [Gaia measurements](./GAIA_DR4_IMPORT.md), [nearby dwarfs](./NEARBY_DWARF_CATALOG.md), [multiple stars](./MULTIPLE_STAR_IMPORT_PIPELINE.md) and [exoplanets](./EXOPLANET_IMPORT_PIPELINE.md).
- **Stellar remnants** — [neutron stars](./NEUTRON_STAR_CATALOG.md), [compact binaries](./COMPACT_BINARY_CATALOG.md) and [the Crab Nebula](./CRAB_NEBULA.md).
- **Black holes** — [catalogue](./BLACK_HOLE_CATALOG.md), [observed pairs](./BLACK_HOLE_PAIRS.md) and [Galactic Centre orbits](./GALACTIC_CENTRE_CATALOG.md).
- **Galaxies** — [source selection](./EXTRAGALACTIC_SOURCE_PILOT.md), [cluster distances](./CLUSTER_DISTANCES.md), [resolved stars in the Small Magellanic Cloud](./SMC_RESOLVED_SOURCE_PILOT.md) and [Magellanic neutral hydrogen](./MAGELLANIC_HI_SOURCE_PILOT.md).

## Scientific queries

See the definitions for [constellation figures](./CONSTELLATION_QUERY_CONTRACT.md), [multiple-system counts](./MULTIPLE_SYSTEM_QUERY_CONTRACT.md) and [pulsar measurements](./PULSAR_QUERY_CONTRACT.md). [Extension criteria](./QUERY_EXTENSIONS.md) cover proposals beyond the current engine. The [AI guide](../ai/README.md) includes setup, query examples and evaluation cases.

## Writing and maintenance

- [Astronomy knowledge](../knowledge/README.md) holds source-backed editorial notes. [Reports](../reports/README.md) preserve dated investigations, measurements and comparisons.
- [Documentation policy](./DOCUMENTATION_POLICY.md) explains what belongs where. [Third-party notices](./THIRD_PARTY.md) link to credits and terms.
- [Production](./PRODUCTION.md) covers release verification, hosting and CI for maintainers.
