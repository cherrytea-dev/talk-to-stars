# Canonical celestial-system topology

Celestial systems are represented as composable topology records. The topology owns membership,
immediate dynamical centres and subsystem containment. It does not own physical appearance,
catalogue identity details, ephemeris propagation or rendering.

The model must express the same facts for the Solar System, a planetary satellite system, a
single-star planetary system, a circumbinary system, an arbitrary hierarchical multiple and a
system with no planets.

## Separation of concerns

```text
physical-object catalogues
├── names and aliases
├── physical properties
├── astrometry and provenance
└── visual-policy references

celestial topology
├── which direct members belong to a system
├── which members are child systems
├── which immediate centre each member orbits
└── how complete and well supported each relationship is

orbit and ephemeris providers
├── positions at time
├── orbit paths
└── reference frames and epochs

runtime projection
├── expands or collapses child systems
├── resolves positions recursively
└── produces the simple render plan consumed by the renderer
```

The topology is a universal data contract, not a universal physics engine and not a replacement
for the existing renderer.

## Two independent graphs

System composition and dynamical motion are related but distinct.

```text
containment
Solar System contains Saturn system

dynamics
the root of the Saturn system orbits the Solar System's chosen centre
```

A system reference is therefore a catalogue and scene-graph node. It is not a physical body. Its
resolved position is the position of the referenced child system's root in the parent frame.

## Canonical record

The final names may change during implementation, but the semantics must remain explicit.

```text
CelestialSystemTopology
├── schemaVersion
├── id
├── name
├── rootNodeId
├── spatialAnchor
│   ├── addressed physical object or topology node
│   ├── basis: real | modelled | illustrative
│   └── source reference when applicable
├── completeness: complete | partial | unresolved
├── nodes
│   ├── body
│   ├── barycentre
│   └── system-reference
└── orbits
    ├── orbiterId
    ├── centreId
    ├── binding: bound | candidate | unknown
    ├── basis: real | modelled | illustrative
    └── geometry
        ├── keplerian
        ├── projected-separation
        ├── n-body
        └── unknown
```

### Body node

A body node points to one canonical physical object. Its `bodyKind` may be a star, brown dwarf,
white dwarf, neutron star, black hole, planet, dwarf planet, moon, minor body or unknown object.
Physical radius, mass, texture, colour and catalogue prose remain properties of the referenced
object rather than the topology node.

### Barycentre node

A barycentre is a virtual dynamical centre. It has no surface, physical radius or borrowed visual
material. It may be the root of an entire system or of a nested subsystem.

### System-reference node

A system-reference node points to another `CelestialSystemTopology`. In a collapsed parent view it
represents the child system at the position of the child root. Expanding it replaces the reference
with the child's topology without duplicating the child bodies in the parent record.

The reference must not copy the child's root data. The registry resolves the referenced system and
its current root, preventing stale duplicated topology.

### Orbit relation

An orbit relation points from an immediate orbiter to its immediate centre. Both endpoints may be
a physical body, a barycentre or a system reference where composition requires it. Geometry is
independent from topology: a confirmed relationship may retain `geometry: unknown`.

## Solar and planetary composition

At the containment level the Solar System may look like this:

```text
Solar System
├── Sun body
├── Mercury body
├── Venus body
├── Earth–Moon system reference
├── Mars system reference
├── Jupiter system reference
├── Saturn system reference
├── Uranus system reference
├── Neptune system reference
├── Pluto system reference
└── minor bodies and other child systems
```

The Saturn system is an independently addressable child:

```text
Saturn system
├── root: Saturn body or explicitly modelled Saturn-system barycentre
├── Saturn
├── Titan
├── Rhea
├── Enceladus
└── remaining catalogued satellites
```

The first migration must preserve the centre and reference frame used by the existing ephemeris.
It must not introduce a new barycentre merely because a more exact physical model could exist.

Pluto is the existing strong barycentric control case:

```text
Pluto system
└── Pluto–Charon barycentre
    ├── Pluto
    ├── Charon
    ├── Styx
    ├── Nix
    ├── Kerberos
    └── Hydra
```

Planetary rings, atmospheres and surfaces are not topology nodes. Individually catalogued shepherd
moons are body nodes; ring particles are not.

## Stellar composition

TRAPPIST-1 is a simple body-centred system:

```text
TRAPPIST-1 system
└── TRAPPIST-1
    ├── b
    ├── c
    ├── d
    ├── e
    ├── f
    ├── g
    └── h
```

Kepler-16 is barycentric:

```text
Kepler-16 system
└── A/B barycentre
    ├── Kepler-16 A
    ├── Kepler-16 B
    └── Kepler-16 b
```

Alpha Centauri demonstrates nested composition:

```text
Alpha Centauri system
├── Alpha Centauri AB system reference
│   └── AB barycentre
│       ├── Alpha Centauri A
│       └── Alpha Centauri B
└── Proxima Centauri
```

An arbitrary planet-free sextuple is composed without a multiplicity limit:

```text
ABCDEF system
├── ABCD system reference
│   ├── AB system reference
│   │   ├── star A
│   │   └── star B
│   └── CD system reference
│       ├── star C
│       └── star D
└── EF system reference
    ├── star E
    └── star F
```

Multiplicity is derived by recursively counting stellar body nodes. It is not a fixed schema field
and has no maximum value.

## Exotic and incomplete systems

The same contract covers:

- a pulsar as a neutron-star body;
- a black-hole or white-dwarf host;
- a microlensing lens with an unknown body kind, modelled spatial anchor and projected separation;
- a free-floating planet as a root body without an orbit relation;
- a directly imaged companion with projected-separation geometry;
- a partially discovered multiple with unresolved or disconnected nodes while completeness is
  explicitly `partial`.

Unknown information remains unknown. Importers must not invent a companion, barycentre or orbital
centre merely to make a record complete.

## Catalogue orbit providers and non-stellar anchors

The Galactic-centre S-star system uses the existing Sagittarius A* catalogue object as its
black-hole root. Physical membership remains a partial topology; the black hole is not copied
into the stellar catalogue or rendered as a second star. A materialized catalogue system supplies
an explicit spatial anchor independently of the root body's kind or the presence of planets.

`KeplerianOrbitGeometry.referenceFrame` may explicitly identify `observer-sky` elements. Those
angles require a reference-frame-aware provider; the default display evaluator rejects them
rather than interpreting sky-plane inclinations as ecliptic angles. Existing records with an
omitted frame retain their established display reconstruction.

The shared materialization contract accepts `evaluateOffsets`, `orbitPaths` and
`preservePhysicalLayout`. Providers return node offsets and centre-relative guide points in
world-axis AU. Rendering, picking and navigation consume those positions without repeating the
source-coordinate conversion. The common `icrsSkyOffsetToWorld` transform is used by both
Galactic-centre and multiple-star providers. This extends the existing topology/provider
boundary rather than introducing a separate S-star scene model.

Discoverable catalogue anchors also have a compact spatial index. Approaching an anchor or
selecting its existing physical object on the canvas loads the system independently of Navigator
search. Registration reconciles the renderer and Navigator once; physical root bodies participate
in host resolution alongside stellar components and planets. Atlas retains ownership of the
screen-size transition thresholds. The Galactic-centre adapter derives its prefetch extent from
the admitted stellar apocentres, without allocating distant stellar scenes or scanning the full
multiple-star catalogue on each frame.

Materialized systems may also supply `catalogueOnlyMembers`: source-backed entries displayed in
the same Navigator tree through the shared structure-inspection/capability path. They carry no
renderer object or fallback position. The Galactic-centre catalogue uses this for the published
hyperbolic S111 solution while its other 39 members use the common orbit provider. Infrared
`photometryEvidence` is disclosed independently of optical rendering inputs.

Catalogue objects, published solutions and potential calibrations have independent IDs.
Alternative solutions remain source records; only the explicitly selected solution becomes
an active orbit. Missing geometry does not gain a random phase or a fabricated position.
See [GALACTIC_CENTRE_CATALOG.md](./GALACTIC_CENTRE_CATALOG.md) for the pinned source,
admission rules, unknown physical properties and Keplerian-approximation limitations.

## Local topology invariants

Every topology record must satisfy these rules:

- node and orbit IDs are unique within their required namespace;
- the root exists and has no parent inside the same system;
- an active canonical solution gives a node at most one immediate orbit centre;
- orbit-centre cycles are forbidden;
- every referenced orbiter and centre exists;
- a complete topology connects every direct member to the root;
- a complete barycentre has at least two direct dynamical members;
- system-reference nodes do not carry body visuals or duplicate child members.

## Registry invariants

Validation across the complete registry must additionally guarantee:

- every system reference resolves to an existing child system;
- system containment has no direct or indirect cycles;
- a child system resolves to exactly one canonical root;
- a physical object has one canonical immediate membership, while higher-level membership is
  transitive;
- expanding and collapsing a system reference preserves its root position;
- spatial-anchor addressing can resolve a body inside a descendant system without copying it into
  every ancestor;
- no active topology contains two incompatible alternative solutions at once.

Alternative scientific solutions belong in separately identified solutions or source data, not as
simultaneous parents in the canonical graph.

## Spatial anchoring

The dynamical root and the observed astrometric anchor are independent. A Gaia component may place
an entire multiple system in the atlas without becoming its root or the parent of every planet.

Composition uses the explicit `{ systemId, nodeId }` address implemented by
`TopologyNodeAddress`. Node IDs are stable only inside their owning system; the system ID makes an
address unambiguous without forcing existing catalogue IDs into a new global node namespace. A
spatial anchor may address its own system or any referenced descendant. Registry validation rejects
missing nodes, stale systems and addresses outside that containment tree.

A collapsed `system-reference` resolves through the registry to the referenced system's current
root address. Expanding that reference begins at the same resolved address, so containment never
copies a child root and cannot drift from it. The reference's orbit in the parent remains a separate
dynamical relation.

## Runtime projection

Consumers should not interpret the full recursive registry independently. Pure selectors compile a
chosen system and expansion depth into a simple runtime plan:

```text
topology registry
        ↓ validate and resolve references
selected system plus expansion policy
        ↓ compile
runtime bodies, centres, orbit relations, lights and navigation groups
        ↓
existing renderer and UI
```

This keeps the renderer specialised and prevents the universal data model from becoming a universal
physics or scene engine.

### Visual projection of nested orbits

Topology and physical orbit evaluation always retain catalogue distances. The stellar renderer may
apply a separate, deterministic display transform in Visual mode:

- the outer stellar architecture remains at its physical scale;
- planets around a root star receive one shared minimum-readable orbit factor;
- every nested planetary or stellar sibling group receives one shared factor derived from its
  parent's orbit radius;
- phases, eccentricity, orientation and relative sibling-orbit proportions remain unchanged;
- Scientific mode uses the unmodified physical offsets and orbit geometry.

The transform is camera-independent, so navigation targets do not move as the camera approaches.
It belongs to runtime projection rather than topology or ephemeris data. The Solar System keeps its
existing, separate Visual policy for bodies and satellite systems.

## Scope boundaries

The topology must not absorb:

- surface assets, textures, materials, rings or atmospheres;
- body-specific physical and descriptive catalogue fields;
- ephemeris integration or an N-body solver;
- atlas scale and LOD policy;
- selection-cursor behaviour;
- spacecraft trajectory ownership or attitude frames;
- galaxies or resolved stellar populations;
- exoplanet source normalization, admission policy or host crossmatching.

Those systems may consume topology-derived membership and centres, but remain independent modules.

## Current implementation status

The domain-neutral contract and indexed registry live under `src/features/celestial`. They support
body, barycentre and system-reference nodes, local and cross-system validation, explicit nested
addresses, deterministic runtime projection and pure lookup/root-resolution helpers. The current
registry composes the Solar System, all 468 catalogued satellites, TRAPPIST-1, Kepler-16, nested
Alpha Centauri AB and the explicitly fictional Мяуса system. Navigation, local focus, renderer
membership, collapse representatives, exoplanet centres and active-system lights consume topology
selectors.

The lazy generated exoplanet-host layer assigns all 4,857 audited NASA hosts to stable system IDs.
Its on-demand registry reuses the curated Kepler-16, TRAPPIST-1 and Alpha Centauri systems and adds
partial or unresolved host topologies for the remaining records. The 434 NASA hosts reported as
multiple are enriched from the Multiple Star Catalog and the WDS Gaia DR3 cross-reference: 273 now
have a recursive or binary physical topology and 259 have a resolved stellar, subsystem-barycentre
or system-barycentre planet centre. Hosts belonging to the same accepted WDS hierarchy share a
system topology. Keeping these registries behind explicit loaders prevents the multi-megabyte audit
snapshots from entering the initial application bundle. Catalogue existence, 3D navigation,
physical-object resolution, visualization eligibility and automatic planet-import eligibility are
separate capabilities; a system is not discarded merely because it cannot yet be rendered.

## Compatibility boundaries

Topology is the only relationship authority. `CatalogObject` and the stellar-system descriptor no
longer carry membership, parent, anchor, component or planet lists. Stellar component ephemerides
live in a separate `StellarSystemMotionModel`; topology selects which component models belong to a
system before the motion layer evaluates them. The deprecated stellar-topology re-export has been
removed.

`SimplifiedOrbit.parentId` and satellite source-record `parentId` remain intentionally. In those
source and ephemeris records the field identifies the frame origin used to calculate motion; it is
not a catalogue parent or a renderer/navigation relationship. A future rename to `frameOriginId`
may clarify that meaning, but the information itself is not migration debt.

The [migration record](../reports/system-topology-migration.md) summarises the changes and the boundaries retained between catalogues, topology and motion.

## Catalogue navigation capabilities

The independent MSC/ORB6 snapshot contains 6,120 records: 5,211 spatial systems
and 909 structure-only records. Capabilities distinguish spatial navigation from
complete, partial or unresolved topology. Unresolved records expose published
components and pair relations without inventing a rooted tree or 3D coordinates.

Nested barycentres are selectable navigation references addressed as
`systemId#encodeURIComponent(nodeId)`, with descendant-based arrival extents and
orbit guides. They never create luminous bodies. Saved targets and URL state
preserve these addresses; catalogue inspection is independent of the camera target.

An offline WDS/Gaia identity index resolves any selected Gaia source to a body or
unresolved subsystem, reports ambiguity explicitly and keeps published canonical
object IDs stable. Source aliases reuse topology nodes and suppress the matching
background point. Conflicting identities across active systems block registration
instead of silently moving an existing planet host.
