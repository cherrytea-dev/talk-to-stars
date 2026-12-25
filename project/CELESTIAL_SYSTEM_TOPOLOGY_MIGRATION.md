# Celestial system topology implementation brief

## Assignment

Implement a single composable topology model for every currently modelled local celestial system,
then migrate existing Solar System, stellar-system and fictional-system data to it incrementally
without changing approved visuals, scientific provenance or user-visible behaviour.

This is an architecture migration, not an exoplanet-catalogue import. Stop after current assets and
systems are represented and their consumers use topology-derived projections. Bulk host ingestion,
NASA API refresh and the addition of new exoplanets remain a separate follow-up.

Read these files before changing code:

- `AGENTS.md`
- `SYSTEM_TOPOLOGY.md`
- `VISUAL_CONTRACT.md`
- `src/features/celestial/celestialSystemTopology.ts`
- `src/features/celestial/celestialSystemTopology.test.ts`
- `src/features/stellar/stellarSystemMotionCatalog.ts`
- `src/features/stellar/stellarSystemCatalog.ts`
- `src/features/stellar/exoplanetImportPolicy.ts`
- `src/catalog/types.ts`
- `src/features/solar/solarCatalog.ts`
- `src/features/solar/satelliteCatalog.ts`
- `src/features/solar/minorOrbitCatalog.ts`
- `src/features/solar/jplApproximate.ts`
- `src/features/solar/solarScale.ts`
- `src/features/fictional/meowsaSystem.ts`
- `src/catalog/navigatorTree.ts`
- `src/engine/rendering/FlightLab.ts`
- `src/engine/rendering/localAtlasFocus.ts`
- `src/labs/FlightLabPage.tsx`
- the relevant topology, Solar, stellar, navigation and rendering tests

The foundational but incomplete topology contract was added in commit `11dd241`.

## Why this work is separate from exoplanet import

The exoplanet work has already classified 4,857 host names, but the application still lacks a
universal answer to these questions:

- Is the host a physical body, a subsystem or a barycentre?
- Which system contains it directly?
- Can a system contain another independently loadable system?
- What immediate centre does a planet, star, moon or child system orbit?
- How is a collapsed system reference expanded for navigation and rendering?

Importing thousands of planets before answering these questions would preserve the current flat
assumption and require a second migration. This task establishes that foundation while the
exoplanet crosswalk remains unchanged.

## Current state

Relationship data is currently split across several incompatible structures.

### Solar catalogue

`CatalogObject.parentId` is a flat immediate-parent field. `SOLAR_OBJECTS` combines core planets,
minor bodies, 468 satellite records and outer-system objects. It carries physical and display data
alongside the relationship.

The pinned JPL planetary-satellite snapshot currently contains:

```text
Earth       1
Mars        2
Jupiter   115
Saturn    293
Uranus     29
Neptune    16
Pluto       5
subtotal  461
```

Seven additional satellites of compact trans-Neptunian systems are curated in
`satelliteCatalog.ts` and `minorOrbitCatalog.ts`: Hiʻiaka, Namaka, S/2015 (136472) 1, Dysnomia,
Xiangliu, Weywot and Vanth. The combined runtime satellite catalogue therefore contains 468
records.

### Solar dynamics

`calculateSolarPositions()` combines several providers and assumptions:

- JPL approximate heliocentric elements for the major planets;
- a local Earth-centred Moon model;
- an explicit Pluto–Charon barycentre and four small Pluto moons;
- JPL or literature mean elements for planetary satellites;
- simplified or illustrative orbits for selected minor bodies.

This function and its focused tests are scientific controls. The topology migration must describe
their relationships but must not silently replace their mathematics or reference frames.

### Stellar catalogue

`KnownStellarSystem` is a fixed, mostly flat structure with `components[]`, one optional binary
period and `planets[]`. `ExoplanetObject` separately stores `parentId` and a two-value
`orbitCentre`. The current scientific systems are:

- Alpha Centauri: hierarchical triple, no planets currently represented;
- TRAPPIST-1: one star and seven real planets;
- Kepler-16: two stars and one circumbinary planet.

The fictional Мяуса system adds one star and one fictional planet and must remain explicitly
isolated from scientific catalogues and policies.

### Runtime and UI

`FlightLab.ts` directly consumes all of the above forms. Parent and system assumptions also appear
in:

- orbit construction and orbit-centre selection;
- target-position resolution;
- local L1 focus and `localSystemId`;
- satellite batching and inspection;
- stellar-system collapse and expansion;
- lighting for resolved planets;
- navigation trees and selected-object cards;
- labels, trails, visibility and LOD transitions.

Do not replace these consumers in one monolithic patch.

Spacecraft remain trajectory overlays referenced to celestial frames. They are not required to
become canonical members of the bound-system topology in this migration; their navigation,
trajectory and visual behaviour must nevertheless retain parity.

## Target architecture

The canonical architecture has four layers.

```text
object catalogues
        ↓ object references
celestial topology registry
        ↓ validated recursive composition
pure runtime projection
        ↓ simple flattened plan for one view
renderer, navigation and UI
```

### Object catalogues remain authoritative for bodies

Keep body identity, aliases, physical radius, mass, descriptive content, provenance and visual
policy in their existing or future object catalogues. A topology body node references the canonical
object ID; it does not copy these fields.

### Topology is authoritative for relationships

Once a system is migrated, topology becomes the canonical source for:

- direct system membership;
- child-system containment;
- immediate orbit centres;
- roots and barycentres;
- topology completeness and relationship provenance.

Legacy `parentId`, `components[]`, `planets[]` and `orbitCentre` values may remain temporarily as
adapter outputs, but there must not be two independently edited canonical relationship graphs.

### Ephemeris providers remain authoritative for motion

Do not turn topology into a position solver. Existing functions may be adapted to consume
topology-derived centres, but JPL elements, simplified orbits, epochs and frames remain in the
appropriate Solar or stellar dynamics modules.

### Runtime projection shields the renderer

Add pure selectors or a compiler that accepts a topology registry, a selected system and an
expansion policy, then emits a simple runtime plan. The renderer should consume that plan rather
than recursively interpreting registry details throughout `FlightLab.ts`.

The projection should eventually provide at least:

- expanded physical body IDs;
- collapsed child-system references;
- resolved immediate centres;
- recursive membership and ancestry;
- system-root and spatial-anchor resolution;
- orbit relations relevant to the selected view;
- luminous stellar bodies for local lighting;
- stable navigation groupings.

## Required schema correction

The current `StellarSystemTopology` is a useful prototype but not the final contract.

### Rename the domain

Rename the public model to `CelestialSystemTopology` and move it to a domain-neutral module such as
`src/features/celestial` or another well-justified shared catalogue location. A temporary
compatibility re-export is acceptable while callers migrate.

### Add composition

The node union must contain:

```text
body
barycentre
system-reference
```

A system-reference identifies a child topology. It is a proxy for that child root in the parent
frame and has no physical surface or radius. Do not copy the child root into the parent record.

### Separate containment and dynamics

Containment is expressed by the system-reference node. Dynamics is expressed by the orbit relation
that places that reference, or another direct member, relative to a centre in the parent system.

For example:

```text
containment: Solar System contains Saturn system reference
dynamics:    Saturn system reference orbits the current Solar centre
resolution:  reference position equals the Saturn child root position
```

### Resolve nested spatial anchors

The current local `spatialAnchor.nodeId` cannot address Alpha Centauri A if the top-level Alpha
Centauri system contains an AB child-system reference rather than duplicating A directly.

Choose and document one stable addressing strategy:

- globally unique topology-node IDs, or
- explicit `{ systemId, nodeId }` addresses.

The registry validator must resolve anchors through child systems and reject stale or missing
addresses. Do not solve this by duplicating the anchored body in every ancestor.

### Add registry validation

Retain local graph validation and add registry-level checks for:

- missing child systems;
- direct and indirect containment cycles;
- root resolution;
- nested spatial-anchor resolution;
- duplicate canonical physical-object membership;
- collapsed/expanded root-position equivalence;
- incompatible simultaneous parent solutions.

Partial systems may preserve explicitly unresolved relationships. Complete systems must satisfy all
connectivity invariants in `SYSTEM_TOPOLOGY.md`.

## Migration strategy

Work in small local commits. Each phase must leave the application working and tested. Do not begin
the next phase while the previous one has an unresolved parity failure.

### Phase 1: finalise the contract and registry

Deliverables:

- domain-neutral topology types;
- system-reference nodes;
- local and registry validators;
- stable node and system addressing;
- pure lookup helpers;
- documentation of containment versus dynamics;
- no production catalogue or renderer migration yet.

Required tests:

- one free-floating root body;
- one single-star system without planets;
- a body-centred planet and moon chain;
- a circumbinary planet;
- a directly represented six-star hierarchy;
- the same six-star hierarchy composed from child-system references;
- a partial unresolved system;
- missing references, containment cycles, orbit cycles and duplicate membership;
- a spatial anchor inside a nested child system.

### Phase 2: add the runtime projection and legacy adapters

Create pure projection functions before touching renderer behaviour.

The projection must support:

- collapsed child systems represented by their roots;
- expansion to a requested depth;
- deterministic traversal order;
- ancestry and direct-parent queries;
- body-to-system and system-to-body lookup;
- immediate orbit-centre lookup;
- no mutation of the registry;
- no Three.js dependency.

Add adapters that can still supply the legacy shapes needed by current consumers. The initial
adapter should make topology additive rather than forcing a flag-day rewrite.

Test projection output with exact small fixtures. Avoid snapshots so large that structural errors
become invisible.

### Phase 3: migrate the Solar System data

Use the existing Solar dynamics as parity controls. Recommended order:

1. Pluto system, because it already has a real explicit barycentre and focused tests.
2. Earth–Moon, preserving the current Earth-centred Moon model during migration.
3. Saturn, exercising a child system with 293 catalogued satellites.
4. Jupiter, Uranus, Neptune and Mars satellite systems.
5. Compact systems of dwarf planets and trans-Neptunian objects.
6. The complete Solar System parent topology.

Important constraints:

- Do not create a new Earth–Moon or planetary barycentric ephemeris as a migration side effect.
- Preserve all 468 pinned satellite records and their classification/render tiers.
- Preserve Pluto and Charon's mass-balanced external barycentre.
- Preserve JPL and literature reference frames and epochs.
- Preserve unknown radii as unknown; display fallbacks remain display fallbacks.
- Keep ring structures attached to visual profiles rather than topology.
- Do not replace `calculateSolarPositions()` until a topology-driven alternative has demonstrated
  numerical parity; it may remain the motion provider behind the new projection.

During the transition, derive legacy `parentId` from topology where practical. Do not hand-maintain
both representations after an object has migrated.

Solar parity tests must cover:

- deterministic positions at existing control epochs;
- finite positions for every satellite record;
- major-planet and representative-moon distances within current tolerances;
- Pluto–Charon weighted barycentre and small-moon radii;
- orbit guide closure and reference-frame orientation;
- all satellite counts and IDs;
- local L1 focus for planets, dwarf planets and their moons;
- navigator membership and breadcrumbs.

### Phase 4: migrate current stellar and fictional systems

Recommended order:

1. TRAPPIST-1: simplest star-centred planetary fixture.
2. Kepler-16: binary barycentre plus circumbinary planet.
3. Alpha Centauri: nested AB subsystem plus Proxima.
4. Мяуса: explicit fictional exception after the scientific path is proven.

Do not use this phase to add new exoplanets.

Preserve:

- all current IDs and aliases;
- the seven TRAPPIST-1 planets and Kepler-16 b;
- existing displayed orbital sizes, periods, eccentricities and phases;
- Alpha Centauri's current navigation identity and L2/L3 collapse behaviour;
- stellar spatial anchors and atlas placement;
- local-system lighting and circumbinary dual illumination;
- the fictional flags, Andromeda placement, procedural cat features and isolated material path for
  Мяуса and Planet Kotika.

Alpha Centauri's current orbit approximation should be represented honestly. Do not silently turn
it into a new high-precision total-system barycentric solution during structural migration.

Required parity tests include:

- TRAPPIST planets remain in orbital order and at the same offsets;
- Kepler-16 A and B remain mass-balanced around their current barycentre;
- Kepler-16 b keeps the barycentre as its immediate centre;
- Alpha Centauri's AB and Proxima hierarchy resolves consistently;
- system collapse chooses the same visible representative outside local detail;
- active-system lights are unchanged;
- Мяуса remains excluded from scientific catalogues and policies.

### Phase 5: migrate consumers incrementally

Replace direct relationship assumptions with topology selectors in small groups.

Suggested order:

1. catalogue lookup and parent/ancestry helpers;
2. navigator tree construction;
3. `localAtlasFocus` and selected L1 system resolution;
4. information cards and breadcrumbs;
5. orbit-centre lookup and guide grouping;
6. system position and target-position resolution;
7. stellar-system collapse/expansion and extent calculation;
8. local lights;
9. remaining labels, trails and visibility checks in `FlightLab.ts`.

Extract pure policy functions when touching `FlightLab.ts`; do not grow another parallel set of
inline topology conditions.

Keep compatibility adapters until all existing callers are migrated and covered. Remove legacy
fields only in a dedicated cleanup commit after repository-wide search confirms that no production
consumer uses them.

### Phase 6: retire duplicated relationship models

Only after parity is established:

- remove or narrow `KnownStellarSystem`, `StellarSystemComponent` and legacy `orbitCentre` data;
- stop treating `CatalogObject.parentId` as canonical input;
- retain a derived parent field only where a simple consumer contract still justifies it;
- update documentation to identify the topology registry as the relationship authority;
- remove compatibility exports and obsolete tests.

Run the complete affected test set, typecheck, lint, production build and relevant end-to-end tests
at this boundary.

## Behaviour that must not change

This migration is not authorised to change:

- planet or star surface assets;
- material-selection rules or spectral tints;
- Visual versus Scientific appearance provenance;
- ring assets or ring visibility rules;
- resolved-object LOD baselines;
- Solar or satellite orbit values and phases except for an explicitly reviewed bug fix;
- the selection cursor's continuous renderer-time pulse;
- atlas navigation scale thresholds unless topology parity requires a narrowly documented mapping;
- fictional/scientific separation;
- catalogue source claims.

Follow the repository visual contract and run its focused tests after any renderer-facing phase.

## Explicit non-goals

Do not include these in the task:

- bulk import of the 4,857 exoplanet hosts;
- adding the remaining NASA exoplanets;
- live NASA API refresh or UI buttons;
- further Gaia, CNS5 or SIMBAD crossmatching;
- manual resolution of the remaining exoplanet-host ambiguities;
- a new N-body integrator;
- replacement of JPL or literature ephemerides;
- migration of spacecraft trajectories or attitude frames into topology;
- galaxy or star-cluster topology;
- new textures, models, procedural surfaces or visual redesign;
- deployment, publishing or pushing a remote branch.

The existing exoplanet crosswalk, reports and import-policy files should remain untouched unless a
small type-only compatibility adjustment is unavoidable. If one is needed, isolate it and explain
why it cannot wait for the later exoplanet phase.

## Performance and loading requirements

The universal model must not force every child system to be expanded or rendered simultaneously.

- Registry lookup should be indexed by system and node ID.
- Projection should expand only the requested system depth.
- Saturn's 293 satellites must remain compatible with the current resolved-versus-batched render
  tiers.
- Recursive queries must avoid repeated full-registry scans.
- Registry and containment validation may be build-time or test-time work; do not put expensive
  whole-registry validation in the animation loop.
- Topology records should remain serialisable and source-neutral.

Do not optimise prematurely by coupling the topology to Three.js objects or mutable runtime state.

## Data and provenance requirements

- Keep `real`, `modelled` and `illustrative` on relationships or values where the distinction is
  scientifically meaningful.
- Topology completeness and orbital-geometry completeness are independent.
- A measured membership relation may have unknown geometry.
- A modelled spatial anchor must not be presented as measured.
- A catalogue body with unknown radius remains a real body with an unknown radius.
- System references do not create new astronomical objects or new source claims.
- Preserve source IDs needed to audit derived relationships.

## Working-tree and commit discipline

The repository may contain unrelated staged and unstaged work. Preserve it.

- Inspect `git status` before every phase.
- Stage only files belonging to the phase.
- Use local Conventional Commit-style commits.
- Prefer one commit per independently validated migration boundary.
- Run focused tests and `git diff --check` before each commit.
- Do not reset, clean, overwrite or include unrelated changes.
- Do not push, publish or deploy.

## Definition of done

The architecture migration is complete when all of the following are true:

- `CelestialSystemTopology` supports bodies, barycentres and system references.
- A validated registry rejects local graph errors and cross-system containment errors.
- Nested spatial anchors resolve without object duplication.
- A pure runtime projection expands and collapses child systems deterministically.
- The Solar System and every currently catalogued satellite are represented through topology.
- Pluto–Charon, Saturn and at least one compact dwarf-planet system exercise real child systems.
- TRAPPIST-1, Kepler-16 and Alpha Centauri use the same topology contract.
- Мяуса uses the same structural contract while remaining explicitly fictional.
- Navigation, positions, orbits, lighting, LOD and visuals retain tested parity.
- Legacy relationship fields are removed or clearly documented as derived compatibility output.
- No bulk exoplanet-host or planet import has been performed.
- Relevant unit, integration and end-to-end checks pass.
- Documentation identifies topology as the canonical relationship source.

## Expected final handoff

The implementing agent should report:

- the final type and registry design;
- how system references resolve to child roots;
- the chosen nested-node addressing strategy;
- every migrated system family;
- remaining compatibility fields and why they remain;
- focused and full checks run;
- performance implications;
- any scientific or behavioural difference that could not preserve parity;
- the local commits created.

If a phase reveals that parity requires a scientific or visual change outside this assignment, stop
that phase, document the blocker and request a separate decision rather than broadening scope.

## Implementation outcome

The six migration phases are implemented in the domain-neutral `features/celestial` contract,
current-system registry, projections and selectors. `SYSTEM_TOPOLOGY.md` records the final addressing
strategy, migrated system families and intentionally retained ephemeris boundaries. The follow-up
cleanup removed catalogue parents, duplicate stellar membership/UI payloads and the deprecated
stellar topology facade; component motion now has its own model. No bulk exoplanet-host import or
visual/scientific baseline change is part of the implementation.

A later, separately committed host-catalogue phase now consumes this contract: all 4,857 audited
NASA hosts have stable system assignments, with three curated-system reuses and 4,854 generated
partial/unresolved topologies. Planet records and their visualization remain subsequent phases.
