# Knowledge files and the existing object panel

Date: 2026-12-01. Scope: the five Markdown knowledge files present on this date, their linked Atlas records and the existing selected-object panel. This is a source-code and snapshot review, not a browser validation or an independent remeasurement of the objects.

## How the panel gets its content

[FlightLabPage](../src/labs/FlightLabPage.tsx) selects object records and renders their existing summary, values and display notes using the landmark, stellar or neutron-star components. [objectDataSources](../src/labs/objectDataSources.ts) builds the additional data-source and model-assumption sections. The data comes from application records and pinned catalogues. The reviewed panel and chat paths do not ingest the `knowledge/` Markdown files.

## Comparison

| Object | Panel and data sources | Overlap and distinction |
| --- | --- | --- |
| Crab Nebula | [Crab constants](../src/features/cosmos/crabNebula.ts), [landmark summary](../src/features/cosmos/galacticLandmarks.ts), and landmark data sections. | The knowledge file repeats the adopted 2,000 pc distance, approximately 11 light-year extent, image epoch and reconstruction limits. The panel additionally reports the 1054 event and rendering model. No discrepancy was found in the compared values. |
| Sagittarius A* | [Landmark record](../src/features/cosmos/galacticLandmarks.ts) and the landmark component. | Both use the Atlas model mass of 4.3 million solar masses. The knowledge file also cites an ESO description rounded to about four million; it explicitly distinguishes the two. This is a source/precision distinction, not evidence that the underlying estimates are identical. |
| Crab Pulsar | [ATNF snapshot](../src/features/neutron-stars/data/neutronStarCatalog.snapshot.json), [catalogue adapter](../src/features/neutron-stars/neutronStarCatalog.ts), [neutron-star panel](../src/features/neutron-stars/NeutronStarCard.tsx) and data sections. | The snapshot supplies the period, timing epoch and 2,000 pc adopted distance in the knowledge file; the panel formats the period to fewer digits and labels the timing epoch and display assumptions. The knowledge file includes association bounds and supernova context beyond the visible numeric fields reviewed. |
| Luhman 16 AB | [Nearby-dwarf snapshot](../src/features/stellar/data/nearbyDwarfCatalog.snapshot.json), [object adapter](../src/features/stellar/nearbyDwarfObjects.ts) and [system adapter](../src/features/stellar/nearbyDwarfCatalog.ts). | The snapshot supplies the parallax repeated in the knowledge file. Both describe the Atlas representation as an unresolved pair, without claiming the astronomical binary is unresolvable. The panel's object and system views use different adapters; exact displayed fields depend on selection. |
| Sirius B | The [nearby-dwarf snapshot](../src/features/stellar/data/nearbyDwarfCatalog.snapshot.json) includes a spectral type and rounded parallax, while the existing [stellar catalogue](../src/features/stellar/stellarCatalog.ts) retains the component's own higher-precision Gaia values. The [nearby-dwarf adapter](../src/features/stellar/nearbyDwarfObjects.ts) excludes records with existing systems from newly generated objects. | The snapshot parallax, 374.4896 ± 0.2313 mas, is a rounded version of the existing stellar record's 374.48958852876103 ± 0.2313347 mas. The knowledge file accurately attributes its figures to the snapshot; do not assume every snapshot field or its rounding is what the selected object panel displays. |

## Recommended ownership

`knowledge/` is an internal, source-linked research and editorial reference. It is not the authoritative runtime catalogue and does not by itself define website content or AI context. For numbers, identities and implemented capabilities, inspect the particular runtime record and its source rather than copying Markdown into code or assuming every object uses the same adapter. Source citations and scientific context in a knowledge file can help future review, but repeated values can become stale; compare them again whenever the corresponding data or source changes. Distinguish model values, original measurements and rounded summaries.

Any future reuse in a user interface or AI chat requires an explicit product and technical decision; this audit does not authorize or implement either integration. As the corpus grows, consider a documented review process or automated consistency checks against specific fields, after defining which values should match and what rounding or epoch is acceptable.
