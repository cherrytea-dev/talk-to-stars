# Exoplanet catalogue pipeline

The exoplanet feature is an additive, provenance-preserving pipeline. Host identity, system
topology, planet normalization, admission and rendering remain separate layers so a catalogue
record is never discarded merely because the current renderer cannot display it.

## Data flow

```text
NASA PSCompPars
├── host identity crosswalk
│   └── lazy host catalogue + host topology registry
└── pinned planet snapshot
    └── NASA normalizer
        └── admission policy
            ├── additions
            └── reviewed rejections
```

The audited host snapshot contains 4,877 hosts and the names of 6,488 planets. The host runtime
catalogue assigns every host a stable system ID and exposes independent capability flags for 3D
position, navigation, physical-object resolution, visualization and automatic planet admission.
For the 437 hosts reported as multiple, a reproducible MSC/WDS enrichment resolves 273 physical
topologies and 259 planet centres. Confirmed members of one WDS hierarchy share one system ID;
unmatched and ambiguous hosts remain explicit rather than receiving an invented architecture.

The pinned planet source snapshot stores only the NASA columns required by normalization. It is
lazy-loaded with the host catalogue and does not enter the initial application bundle.

## Current pinned cohort

The 2026-12-22 NASA PSCompPars snapshot pins 6,488 planets with no deferred rows.
The admission policy identifies 6,139 lazy additions and 349 reviewed rejections.
The [query audit](../reports/query-data-audit.md) covers the entire pinned cohort.
See the [discovery notes](./COMPACT_BINARY_CATALOG.md#recent-discoveries) for the
Gaia-14 system and the PDS 70 dust model.

### Historical admission baseline

The November 2026 dry run is recorded in:

- `reports/exoplanet-admission-2026-11-12.md`
- `reports/exoplanet-admission-2026-11-12.json`

Four representative records are now materialized in the active topology and renderer. The dry-run
therefore produces 6,119 remaining additions and 345 reviewed rejections, including 12 planets that
already exist in the curated or pilot catalogue. Automatic admission requires an unambiguous
physical host object, so 19 positionable but unresolved host records remain review-only. Admitted
visualization geometry is classified as `real`, `modelled` or `illustrative`; individual radius,
semimajor-axis, period and eccentricity values retain their own basis. Resolving component and
subsystem centres changes 334 admitted planets from `illustrative` to `modelled`; it does not relabel
projected or inferred geometry as measured.

## Active vertical slice

The active pilot deliberately covers the admission policy rather than selecting four visually
similar ideal records:

- GJ 887 b keeps catalogue geometry with a `real` basis;
- AU Mic d derives its missing semimajor axis from the measured period and host mass and is
  `modelled`;
- GJ 887 d uses an `illustrative` circular eccentricity fallback;
- eps Ind A b keeps its catalogue geometry but uses the system barycentre as an `illustrative`
  unresolved orbit centre.

AU Mic is materialized from its exact Gaia DR3 source. The other two host stars reuse their existing
curated Gaia objects. Planet cards disclose the overall basis and each affected value independently.
The pilot uses the existing generic simulated-colour exoplanet material; it does not add or change a
surface asset.

## Admission semantics

Automatic admission is additive only:

- an existing external planet ID is never overwritten;
- duplicate rows are rejected;
- a host must exist in the host catalogue and pass the automatic-import capability gate;
- explicit circumbinary centres must resolve in the same system;
- unknown centres fall back to the system barycentre with an illustrative basis;
- a missing radius falls back to Jupiter's radius;
- a missing semimajor axis or period is derived with Kepler's law when possible;
- if neither orbital scale is available, the Jupiter orbit is used illustratively;
- missing eccentricity becomes an illustrative circular orbit;
- phase is deterministic but illustrative.

Source removals, changed classifications and changed measured values are review operations. A
future refresh must not delete or mutate an existing runtime record solely because the upstream API
changed.

## Refresh boundary

A future one-button refresh must run the same pipeline in this order:

1. fetch a new NASA source snapshot;
2. compare host identities before evaluating planets;
3. rebuild or extend the host crosswalk for new hosts;
4. normalize all planet rows with the checked-in schema;
5. produce an admission diff;
6. automatically add only new records that pass every gate;
7. retain all other differences for review;
8. pin the source timestamp and checksum in the resulting snapshot.

Network access and UI orchestration must not be embedded in the topology or admission modules. The
checked-in snapshot and a future API response use the same pure normalizer and admission policy.

The data boundary is now implemented: an injected read-only TAP transport fetches and fingerprints
the NASA CSV, while a pure preview compares it with the pinned cohort. Only new rows with an already
resolved host are returned as `automaticAdditions`. Changed rows, removed rows, duplicate keys, new
hosts and rejected additions are retained as explicit review queues. Fetching, previewing and
applying remain separate operations; preview has no catalogue or topology side effects.

## Lazy bulk catalogue

The 6,139 remaining admitted records are available behind the optional catalogue loader with stable
object IDs, nullable mass, per-value basis and source provenance. They are grouped by system, but no
planet mesh and no cloned system graph is allocated eagerly. A requested system topology is compiled
from its host topology on demand. MSC hierarchies preserve nested barycentres, while WDS/Gaia pairs
preserve component identity and projected geometry. If a multiple host still needs an unresolved
system centre, the compiler adds an explicit illustrative barycentre rather than silently attaching
the planet to one star. The full matching audit is recorded in
`reports/exoplanet-multiple-topology-2026-11-12.md`.

Navigator searches that lazy catalogue at system, host-alias and planet-name level. The bulk
snapshot is loaded only after a stellar-scope query of at least two characters. Selecting or flying
to a result materializes exactly one system in the renderer, including nested barycentres, stellar
components, component orbits and admitted planets. The selected catalogue system then participates
in the same L3-to-L2 host handoff and URL host chain as curated systems. Namespaced NASA and WDS
system IDs remain opaque throughout that path; no per-system registration is required.

KELT-4 and PH1 are regression fixtures for the generic path rather than curated exceptions. KELT-4
checks a planet attached to one component of a hierarchical triple, while PH1 checks a planet
attached to an inner binary barycentre inside a quadruple.

## Remaining implementation phases

Search and on-demand renderer materialization are implemented. The remaining product phase is the
reviewed refresh workflow: expose the existing fetch/preview diff, let the user inspect changed,
removed, duplicate, new-host and rejected rows, and persist only explicitly accepted snapshot
changes. Paging or broader discovery filters can be added independently; they are not required for
opening a known system by name, alias or planet.
