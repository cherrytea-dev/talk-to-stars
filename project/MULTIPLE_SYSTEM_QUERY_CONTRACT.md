# Multiple stellar systems, component populations and extrema

Status: implemented local development capability, 2026-11-28. The user explicitly chose an inclusive default: **ordinary stars, white dwarfs, neutron stars, black holes and brown dwarfs** count as system components.

## Source scope and counting policy

`multiple_systems` uses the pinned `atlas-multiple-systems` pack: 6,384 canonical catalogue system rows from MSC/ORB6/WDS, reviewed curated outer topologies, secure compact-binary records and the nearby-dwarf pair pilot. The compiler owns the multiple-system population (`component_count >= 2`). No network request or renderer enumeration supplies counts.

`component_count` is the **source-reported catalogue component count**, including substellar components. It is not a complete census of physical companions. `resolved_component_count` independently counts distinct identified physical source leaves. Aggregate light, barycentres, inner subsystem nodes, planets and repeated source references cannot inflate either field. Contradictory source counts stay unknown.

Controls:

- The pinned MSC leader is WDS 11596-7813, with 8 reported components. This is a local source oracle, not a hard-coded query answer or a claim about the Universe.
- Castor has 7 reported components, 10 raw source component rows and 7 identified leaves. These numbers have different meanings.
- The reviewed Alpha Centauri outer topology includes the AB child and Proxima once. Its WDS AB entry and referenced inner topology are not separate outer-system rows.
- Epsilon Indi has 3 listed components, including 2 reviewed brown dwarfs. Planets are excluded.
- Luhman 16 AB has 2 reported components but only one unresolved combined source identity in this pilot. No pair of artificial component IDs or positions is invented.
- V404 Cygni has one black hole and two stellar companions in the normalized source membership. The outer triple cannot become a binary by dropping its tertiary.

Known source identities and reviewed boundaries are reused. The adapter does not deduplicate unrelated systems by sky proximity, a name prefix or a shared galaxy. ATNF timing-model labels alone do not establish companion membership. Candidate compact binaries, optical pairs and galaxy-nucleus associations without the required physical binding evidence are outside this projection.

## Types, unknowns and completeness

`component_kinds` records verified known kinds using `contains`. It permits a presence query even when another companion is unclassified. It cannot establish physical absence from a partial source.

`ordinary_star_count`, `white_dwarf_count`, `brown_dwarf_count`, `neutron_star_count`, `black_hole_count` and `without_brown_dwarf_count` are separate fields. They remain null unless every reported component has a supported separate classification. Missing spectra, uncertain WD?, composite spectra and an L spectrum alone do not become an ordinary star, a brown dwarf or zero. Reviewed census classifications retain their source reference.

`classification_complete` describes classification of the reported members. `membership_complete` describes whether the source hierarchy accounts for its reported components. Neither flag proves an exhaustive companion census in nature. Strict absence questions require both flags and the relevant typed zero count. Distances use source system anchors, with null for unavailable measurements. Navigation availability is independent of scientific existence.

## Shared numeric extrema

The existing QuerySpec v1 adds an optional numeric `extremum`:

```json
{
  "schemaVersion": 1,
  "from": "multiple_systems",
  "extremum": { "field": "component_count", "kind": "max" }
}
```

Execution order is population/where filtering, numeric extremum, every tied row, stable ordering, then pagination. Minima use `kind: "min"`. Unknown rank values are excluded and counted in execution metadata; an entirely unknown population returns no ranked rows and a null extremum. Descending sort with limit 1 is not equivalent to all maximum ties. Explicit top-N requests retain ordinary sorting and pagination without an extremum.

Extrema work through the shared validator and Worker, rather than an AI-only endpoint. Only registered numeric scalar fields qualify. Query hashes and cursors include the extremum and pinned snapshot; cursors cannot be reused after changing the ranking rule.

Contextual refinements retain applicable filters and the snapshot. Changing the requested component population changes the ranked field and recomputes the maximum. Complete questions about another registered domain discard the previous ranking. Counts, maximum values, candidate/unknown counts and result IDs come from execution, never model-written totals.

## Chat, results and limits

The English `multiple-systems` domain skill uses the executable registry. Public help updates from that registry. Answers follow the user language, while reusable UI and factual traces stay English. The common result table shows the relevant count, source/member evidence and Fly. Table-only source records remain available; historical answers retain their system navigation callbacks.

Supported examples:

- Find all multiple systems tied at the most catalogue components, including brown dwarfs.
- Find the maximum number of ordinary stars only.
- Find the most stars and remnants excluding brown dwarfs.
- Show systems containing a known black hole, or both a neutron star and a white dwarf.
- Find systems with at least four reported components, sort the nearest systems within 20 pc, or show the top three by component count.

Count and known-kind filters compose with AND in the same projection. For example, a request for four components including a black hole uses `component_count = 4` and `component_kinds contains black-hole`; it needs no component-mass join. An existential “one of them” permits more than one black hole. Explicit “exactly one” instead requires `black_hole_count = 1`, retaining null behavior for incomplete classifications. A supported combination with no matches returns an empty local ResultSet and a clear coverage explanation, rather than an unsupported outcome.

Detailed two-plus-two hierarchy-shape queries, joins to confirmed planet membership, component mass/radius/orbital constraints and pulsar/double-pulsar memberships remain unsupported. A neutron-star component is not automatically a pulsar. The planner must reject an unsupported required qualifier for the whole request, rather than silently returning a simpler subset.

## Reproduction and verification

```sh
node scripts/build-multiple-system-query-catalog.mjs --check
node scripts/audit-query-domain-cases.mjs --check
```

The builder uses only checked-in source snapshots and reviewed topology/identity policies. The ~4.46 MB pack stays below the existing 5 MiB Worker budget and pins a full-content SHA-256. Source references and classification crosswalk evidence are retained.

Focused tests cover raw rows versus identified leaves, nested-system identity, brown dwarfs, remnants, uncertain classification, source integrity, filtering before ranking, all ties across pages, unknown values, invalid extrema, follow-up scope and domain changes. The development live measurement records source fingerprints and semantic/result checks separately from dialogue and navigation checks. It is not a full-regression or held-out accuracy claim. See [the verification report](../reports/ai-multiple-systems-live-2026-11-28.md).
