# Celestial system topology migration

All six phases of the original migration are complete. This record describes the transition from duplicated relationships to a shared topology. Use [the current topology contract](../project/SYSTEM_TOPOLOGY.md) for new changes.

## Outcome

The [celestial domain](../src/features/celestial) now owns the shared registry, projections and selectors. The migration removed duplicate catalogue parents, stellar membership and interface data. The old stellar topology facade was retired. Component motion has its own model.

A separate host-catalogue import then assigned all 4,857 audited NASA hosts to systems. It reused three curated systems and generated 4,854 partial or unresolved topologies.

## What changed

Catalogue records still own body identity and appearance. Topology describes membership, containment and immediate dynamical centres. Motion providers keep their existing epochs, frames and propagation models. The runtime projects these relationships into selectors for navigation, lighting and orbit guides.

See the [exoplanet import pipeline](../project/EXOPLANET_IMPORT_PIPELINE.md) for later catalogue work.
