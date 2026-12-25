# Catalogue of multiple star systems

Stellar systems can be catalogued independently of planet detections. The shared facade in `src/features/stellar/cataloguedStellarSystem.ts` combines the existing exoplanet catalogue, a standalone MSC/ORB6 snapshot and the S-star provider. Existing exoplanet IDs and APIs are preserved. [S-star catalogue](./GALACTIC_CENTRE_CATALOG.md)

## Sources and admission criteria

- [MSC, 2026-06-19 snapshot](https://www.ctio.noirlab.edu/~atokovin/stars/): physical systems with grade ≥ 3. Spatial navigation also requires a valid hierarchy and sufficient geometry. Other confirmed records support structure inspection and explain why flight is unavailable.
- [WDS](https://www.astro.gsu.edu/wds/): the official Gaia DR3 cross-reference identifies resolved components. Admitting a pair from WDS alone requires positive evidence of physical association (`Z`), unambiguous components and no optical-pair or doubtful flags. The absence of an optical flag alone does not establish a physical association. The current audit admitted no systems from WDS alone.
- [ORB6](https://www.astro.gsu.edu/wds/orb6/orb6.html): published grade 1–3 visual orbits matched to existing objects add further binaries. Photocentres in grade 9 astrometric orbits do not supply relative component orbits. All elements must come from a single solution. The importer excludes hyperbolic, invalid and incomplete solutions.

The snapshot and machine-readable report pin every input by SHA-256. This import matches exact HIP/HD/Gaia identifiers. Coordinate proximity alone cannot establish a match, and an HD identifier shared by several components cannot distinguish them. The importer rejects conflicting bindings and gives existing curated topology precedence.

## Reproducing the import

Download the MSC archive and WDS/ORB6 files from the URLs in the snapshot and unpack MSC. To reproduce the pinned result, use the revisions with the recorded SHA-256 hashes. The remote WDS/ORB6 files change independently of the application.

```bash
pnpm catalog:build:multiples \
  --msc-dir /path/to/msc \
  --msc-archive /path/to/newmsc-20260619.tar.gz \
  --wds /path/to/wdsweb_summ.txt \
  --wds-gaia /path/to/wds_comp_dr3.txt \
  --orb6 /path/to/orb6orbits.txt
```

Add `--check` to verify the snapshot and report byte for byte without writing files. The importer runs locally with no network requests. At runtime, the atlas works independently of the catalogue APIs. The identity map in `src/features/stellar/data/multipleStarIdentity.snapshot.json` pins 16,672 component IDs published in `v0.19.0` and is included in the SHA-256 source checksums. Adding Gaia matches preserves those IDs. Prettier skips the compact JSON so the reproducible importer controls its format.

Outputs include `src/features/stellar/data/multipleStarCatalog.snapshot.json`, the [machine-readable audit](../reports/multiple-star-import-audit.json) and the [audit summary](../reports/multiple-star-import-audit.md).

## Identity and on-demand loading

Snapshot schema 2 contains 6,120 records: 5,211 spatially navigable systems and 909 available for structure inspection. It stores component information and subsystem pairs. Graphs, meshes and orbit lines are created only for the requested system. The hierarchy supports multiplicities beyond binaries and triples, with up to eight components in current records.

`sourceBindings` connects an existing `objectId` to a topology node. A resolved star retains its object and approved appearance. An unresolved HIP source binds to its subsystem barycentre. This avoids creating an extra star or assigning its combined photometry to a single component. Search shows the system as a whole. Expanding it hides the combined light proxy while keeping the original ID available. Gaia points for materialized sources are excluded from the background layer.

The index contains 5,945 unambiguous Gaia DR3 source IDs and 568 ambiguous ones. Every selected or restored Gaia source is checked, including sources in streamed tiles and outside the initial named list. Matching uses the exact WDS code and component label. Ambiguous matches are returned explicitly, without selecting a component. Unknown source IDs remain unmatched. The index also retains 136 bindings to named object IDs. An identity conflict with an active system blocks duplicate registration and prevents an existing planet host from being silently reassigned.

Navigator preserves the hierarchy, component names and source links. Nested barycentres are selectable navigation anchors with their own approach, framing scale and orbit guides. Their address is `systemId#encodeURIComponent(nodeId)`. They add no luminous bodies. Saved and URLs preserve the selected subsystem. `catalogSystem` restores the system independently of the current camera host. Systems without spatial geometry open in a separate card showing the known hierarchy, or the published relationships when they cannot determine a unique graph. Flight is disabled for these records. Saved and the `catalogue` URL field preserve inspection without changing the physical camera target. Search and navigation work for systems without known planets. A count of zero imported planets describes only that record.

## Geometry and limitations

- The relative semimajor axis is divided between the components according to their masses. If masses are missing, equal division is identified as a model assumption. When the orbital size is missing but the period and both masses are known, Kepler's third law gives the size.
- Both components use the same phase and eccentric anomaly, with one direction rotated by 180°. This preserves the centre of mass even for nonzero eccentricity. The components never receive independent assumed phases.
- A projected separation without a period remains a static projection. An unknown plane, position angle or epoch has an `illustrative` basis.
- The position is tied to the catalogue node of the spatial anchor. A component's coordinates are not used as barycentre coordinates. The anchor offset is fixed at the J2000 display epoch. The barycentre stays still while both components move. The model omits proper motion propagation and epoch differences between external astrometric sources. Motion and orbit lines use the same transformation from the sky plane to ECLIPJ2000.
- Scientific preserves physical scales. Visual can enlarge nested subsystems through the existing layout. Both preserve stellar surfaces.
- `capabilities` and the audit's `structureOnly` section identify insufficient spatial geometry. Search and the card still expose the record without inventing coordinates or orbits. The importer excludes unconfirmed systems and those already represented by curated topology.

Missing parallax, parallax error and Gaia G photometry stay missing. Photometry retains the catalogue band. Calculated colour, radius and fallbacks are identified as display models. This import does not implement interacting N-body systems, mass transfer, tides or eclipses.

The shared contract supports provider-specific `evaluateOffsets`, `orbitPaths` and `preservePhysicalLayout`. Providers with stricter catalogue requirements can use the same renderer and Navigator. The Sgr A* system uses these hooks and retains the existing black-hole object.
