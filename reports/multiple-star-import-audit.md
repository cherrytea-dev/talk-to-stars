# Multiple-star import audit

The [machine-readable report](./multiple-star-import-audit.json) records the pinned source revisions and all reasons for exclusion. The [import guide](../project/MULTIPLE_STAR_IMPORT_PIPELINE.md) describes the admission rules and reproduction command.

| Result                                                    | Count |
| --------------------------------------------------------- | ----: |
| Systems in the MSC input                                  | 6,937 |
| MSC systems with confirmed multiplicity, grade ≥ 3        | 6,079 |
| MSC catalogue entries after excluding two curated systems | 6,077 |
| Additional binaries from ORB6                             |    43 |
| Standalone pairs admitted through the WDS physical flag   |     0 |
| Total standalone catalogue entries                        | 6,120 |
| Systems with spatial navigation                           | 5,211 |
| Systems available for structure inspection only           |   909 |
| Named object ID bindings                                  |   136 |
| Unambiguous Gaia DR3 source IDs                           | 5,945 |
| Ambiguous Gaia DR3 source IDs                             |   568 |

Some confirmed systems lack enough data for a spatial view. The catalogue records the reason, such as an incomplete hierarchy, a missing scale, an unsupported orbit or conflicting identifiers. Confirmed records remain available in search, Saved and the structure card. Flight is disabled when coordinates are unavailable. For a damaged source graph, the view shows the components and published relationships. Unconfirmed systems and the two curated systems remain excluded from this import.

Exact Gaia matches are available for any selected source ID, including those in streamed tiles. Ambiguous bindings require review. The ID registry from `v0.19.0` preserves the identities of 16,672 published components. All 5,211 previously navigable records retain their anchors, physical component properties and orbital parameters.

Available destinations include `Castor`, `Algol`, `Rigel`, `Mizar`, `Polaris` and `Sirius system`. The catalogue reuses the existing `Sirius B` object and preserves the HIP identity of `Rigel`. In this MSC snapshot, `Castor` expands to seven components, and the source identifier `HIP 36850` refers to the unresolved A subsystem. Known exoplanets remain connected through the existing catalogue with their IDs and orbit centres intact.

The total counts standalone MSC/ORB6 entries. To count unique systems across the exoplanet catalogue as well, the shared interface merges matching `systemId` values and retains the planetary data.
