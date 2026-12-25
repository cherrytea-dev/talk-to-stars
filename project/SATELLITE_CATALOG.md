# Satellite catalog contract

## Scope

The Solar System satellite catalog is a versioned scientific snapshot, not a list of scene
objects. The snapshot dated `2026-11-09` contains 461 planetary satellites from JPL and seven
satellites of dwarf planets and large trans-Neptunian bodies. Existing hand-curated bodies keep
their canonical visuals; imported records supply catalog identity, provenance and orbital data.

## Data pipeline

`pnpm catalog:import:satellites` reads the public JPL discovery, mean-elements and physical-
parameters tables and writes
`src/features/solar/data/jplPlanetarySatellites.snapshot.json`. The committed file makes builds
reproducible and keeps the app independent of network availability. Importing a newer snapshot is
an explicit review action because discoveries, names and orbit solutions can change.

`satelliteCatalog.ts` is the system-independent boundary exposed to the application. Every record
has a stable local id, parent id, aliases, provenance, display tier and an orbit-quality label.
The orbit model also declares its reference frame and optional frame pole instead of assuming that
all source data uses the ecliptic.

## Render contract

Catalog completeness and render complexity are deliberately separate:

- `principal` satellites use the regular resolved-object pipeline and may receive canonical visual
  assets later;
- `catalog` satellites share one point layer, so hundreds of records add one scene node and one
  draw call rather than hundreds of meshes and labels;
- the point layer appears only at the planetary-system level; the solar-system overview contains
  no individual moons;
- every catalog point remains pickable and navigable;
- orbit geometry for the catalog tier is created only for the selected satellite; labels are also
  contextual rather than permanently allocated.

Selecting any minor moon may promote only that record into the close-inspection runtime. The
inspection uses one disposable procedural mesh, not one resident mesh per catalog record. A normal
resolved fallback is hidden for the duration of inspection rather than overlapping the generated
model. Shape, surface and crater variation are deterministic for the stable object ID, so revisiting
a moon keeps the same appearance while neighbouring moons do not become copies of one asset.

Close inspection freezes simulation time and keeps the moon at its catalogue position. The camera
may use a narrow physical telephoto view to frame the moon with its real parent; the parent is never
rescaled or moved for the composition. When no observed or reconstructed appearance is registered,
the viewport and object card must say `Illustrative appearance`. Unknown radius remains `Unknown`;
the fallback inspection scale must never be presented as a measured physical radius.

Zooming outward across the L0-to-L1 projected-size boundary ends inspection and returns to the
parent planetary system without snapping the camera back to its pre-inspection position.

The selection cursor remains UI chrome and is driven by renderer time for both tiers.

## Adding another stellar system

A future system adapter should emit the same normalized records and provide its host body's world
position. It must not create renderer objects directly. The shared runtime can then apply the same
principal/catalog tiers, batched point layer, contextual picking and orbit promotion regardless of
the source catalog. Source-specific frame conversion belongs in the adapter or normalized orbit
metadata, never in the renderer.

Unknown radii and incomplete orbits must remain explicit. A fallback marker size is illustrative;
mean elements are derived orbit geometry, not a high-fidelity ephemeris; reconstructed phases are
marked `Illustrative` in the object provenance.
