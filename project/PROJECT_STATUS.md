# What works in Talk to Stars

The latest recorded release is **1.2.0**. This page describes the checked-out application. The [release history](../reports/release-history.md) records earlier versions and their checks. The [backlog](./PRODUCT_BACKLOG.md) tracks open questions and changes. See [production](./PRODUCTION.md) for how to identify a deployed build.

In **Death of a star**, compare disruption, a deep encounter and a wide flyby. The central black hole of NGC 4945 provides the setting for a model. The replay follows gas for up to one year, with a fixed 70 AU ruler during the late expansion.

On a phone, tap near a target or its label to select it. Tap again to cycle through nearby objects or hold and slide to use the magnifier. Choose **Fly to** in the bottom bar to travel. Use the back arrow to restore your previous view.

## Things to try

| Start here           | What you can do                                                                                                                                                                | Where the data comes from                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Navigator → Explore  | Find a planet, a star, a multiple system or a galaxy. Open Object for details, fly to a spatial target or share the selection. Some catalogue entries support inspection only. | [System membership](./SYSTEM_TOPOLOGY.md) and [stellar catalogues](./MULTIPLE_STAR_IMPORT_PIPELINE.md) |
| Navigator → Queries  | Filter systems by confirmed planet count and planet radius. Inspect rows, follow available targets and reopen a query from its URL.                                            | [Query engine](./QUERY_ENGINE.md) and [measurement definitions](./QUERY_DATA_CONTRACT.md)              |
| Talk to Stars        | Ask about supported catalogue fields, stars in constellation figures or pulsars. Inspect how the planner interpreted your question. Chat needs a configured server.            | [Chat setup and coverage](../ai/AI_QUERY_CHAT.md)                                                      |
| Navigator → Playable | Explore a tidal disruption, a light echo, a neutron star merger or the 2024 solar eclipse. Use Time and Camera to revisit a phase from different viewpoints.                   | [Scenario models and coverage](./SCENARIO_REPLAY.md)                                                   |
| Search → M1          | Compare the Earth view with the reconstructed gas and replay the expansion. Early motion is extrapolated.                                                                      | [Crab Nebula](./CRAB_NEBULA.md)                                                                        |

## Limitations

- Catalogue coverage varies. A missing measurement, a missing 3D position and a measured zero mean different things. No local selection describes every object in the sky.
- Queries run against supported snapshots. Free-form SQL and ADQL are unavailable. A planetary system can have more confirmed planets than the current 3D model shows.
- Planetary positions are approximate. Many moon phases are illustrative. Stellar orbits can omit proper motion, relativistic precession or light travel time. Check the source and epoch for each object.
- Visual mode can enlarge bodies and their satellite systems. Scientific mode preserves the same object centres. Surface detail, gas, light and reconstructed populations can still be modelled.
- Survey coverage is incomplete. Smooth density fields outside a measured footprint illustrate a model. [How to interpret each scale](./ATLAS_LEVEL_CONTRACT.md)

## Atlas level coverage

| Level | Scope                                 | Current implementation                                                                                 | Status                             |
| ----- | ------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| L0    | Body and immediate vicinity           | Surface, atmosphere/rings as display layers, protection against flight inside the body                 | Working, limited detail            |
| L1    | Planetary system                      | System centre, major/minor satellite classes, batched full-catalogue layer, contextual labels/picking  | Working for the snapshot catalogue |
| L2    | Stellar system                        | Sun, planets, small bodies, Pluto system, Kuiper/Oort/heliosphere and spacecraft                       | Working for the Solar System       |
| L3    | Stellar neighbourhood                 | Nearby stars and Gaia sample, with the local system reduced to its star                                | Working                            |
| L4    | Galaxy                                | Host-relative entry/exit, Gaia/SMC populations and a near statistical layer for external galaxies      | First working implementation       |
| L5    | Galaxy group                          | 102 McConnachie records with subgroup, uncertainties and markers/models reflecting the data            | Working catalogue implementation   |
| L6    | Nearby galaxy volume                  | 604 distinct McConnachie + UNGC objects, environment evidence, uncertainties and progressive scene LOD | Catalogue criteria met             |
| L7    | Galaxy cluster scale                  | 86 VCC/FCC galaxies with 3D models, 63 individual SBF distances and 23 cluster-mean estimates          | First working implementation       |
| L8    | Supercluster basin                    | CF4 watershed/density/velocity pack, Laniakea Navigator/selection/URL and L7↔L8 blending               | First working implementation       |
| L9    | Nearby cosmic web                     | Public 2MRS tracers/tiles plus tunable adaptive density and inferred 3D filament scaffold              | Experimental reconstruction        |
| L10   | Cosmological survey / evolving web    | Multiscale web in Visual with optional DESI colours and beams, survey geometry in Scientific           | Survey and model pilot             |
| L11   | Observable universe / past light cone | Planck CMB, matter volume, controls, URL state and L10↔L11 runtime transition                          | Working pilot                      |

L0↔L11 transitions use a camera-relative scene and one `AtlasTransition` with canonical `from/to/progress/fromWeight/toWeight`. The atlas level changes UI semantics, data selection, labels and picking. Visual layers blend smoothly with hysteresis. [ATLAS_LEVEL_CONTRACT.md](./ATLAS_LEVEL_CONTRACT.md) records the scientific meaning of L0–L11, and [ATLAS_TRANSITION_ARCHITECTURE.md](./ATLAS_TRANSITION_ARCHITECTURE.md) defines the shared boundary mechanism.
