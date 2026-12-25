# Query data audit: pinned scientific inputs

Offline report; source retrieval: 2026-12-22T00:00:00.000Z. Regenerate with `node scripts/audit-query-data.mjs`; verify without writes with `node scripts/audit-query-data.mjs --check`.

## Scope and counts

- Source population at retrieval: 6488; pinned rows: 6488; deferred rows: 0.
- Unique planet IDs: 6488; duplicate rows: 0; missing host bindings: 0.
- Atlas system groups: 4871; established boundaries: 4707; unresolved boundaries: 164.
- Exact four within the pinned cohort and established boundary: 82; table-only: 0.
- Unresolved groups listing four planets, excluded from exact-system selection: 1.
- Published NASA `sy_pnum` available: false.

These are catalogue counts in a dated cohort, not the true population of discovered and undiscovered planets. Unmatched multiple hosts remain source-host groups with a null exact system count. Rendering admission, meshes and loaded tiles do not filter scientific existence.

## Systems with four catalogued confirmed planets

| Native host names | Atlas system ID             | Count | Navigation capability |
| ----------------- | --------------------------- | ----: | --------------------- |
| AU Mic            | `nea:system:au mic`         |     4 | yes                   |
| Barnard's star    | `nea:system:barnard's star` |     4 | yes                   |
| DMPP-1            | `nea:system:dmpp-1`         |     4 | yes                   |
| GJ 3293           | `nea:system:gj 3293`        |     4 | yes                   |
| GJ 876            | `nea:system:gj 876`         |     4 | yes                   |
| GJ 887            | `nea:system:gj 887`         |     4 | yes                   |
| HD 141399         | `nea:system:hd 141399`      |     4 | yes                   |
| HD 160691         | `nea:system:hd 160691`      |     4 | yes                   |
| HD 164922         | `nea:system:hd 164922`      |     4 | yes                   |
| HD 20794          | `nea:system:hd 20794`       |     4 | yes                   |
| HD 215152         | `nea:system:hd 215152`      |     4 | yes                   |
| HD 3167           | `nea:system:hd 3167`        |     4 | yes                   |
| HR 8799           | `nea:system:hr 8799`        |     4 | yes                   |
| K2-133            | `nea:system:k2-133`         |     4 | yes                   |
| K2-187            | `nea:system:k2-187`         |     4 | yes                   |
| K2-285            | `nea:system:k2-285`         |     4 | yes                   |
| K2-72             | `nea:system:k2-72`          |     4 | yes                   |
| Kepler-100        | `nea:system:kepler-100`     |     4 | yes                   |
| Kepler-106        | `nea:system:kepler-106`     |     4 | yes                   |
| Kepler-107        | `nea:system:kepler-107`     |     4 | yes                   |
| Kepler-138        | `nea:system:kepler-138`     |     4 | yes                   |
| Kepler-1388       | `nea:system:kepler-1388`    |     4 | yes                   |
| Kepler-1542       | `nea:system:kepler-1542`    |     4 | yes                   |
| Kepler-164        | `nea:system:kepler-164`     |     4 | yes                   |
| Kepler-172        | `nea:system:kepler-172`     |     4 | yes                   |
| Kepler-176        | `nea:system:kepler-176`     |     4 | yes                   |
| Kepler-1987       | `nea:system:kepler-1987`    |     4 | yes                   |
| Kepler-208        | `nea:system:kepler-208`     |     4 | yes                   |
| Kepler-215        | `nea:system:kepler-215`     |     4 | yes                   |
| Kepler-220        | `nea:system:kepler-220`     |     4 | yes                   |
| Kepler-221        | `nea:system:kepler-221`     |     4 | yes                   |
| Kepler-223        | `nea:system:kepler-223`     |     4 | yes                   |
| Kepler-224        | `nea:system:kepler-224`     |     4 | yes                   |
| Kepler-235        | `nea:system:kepler-235`     |     4 | yes                   |
| Kepler-24         | `nea:system:kepler-24`      |     4 | yes                   |
| Kepler-245        | `nea:system:kepler-245`     |     4 | yes                   |
| Kepler-247        | `nea:system:kepler-247`     |     4 | yes                   |
| Kepler-251        | `nea:system:kepler-251`     |     4 | yes                   |
| Kepler-256        | `nea:system:kepler-256`     |     4 | yes                   |
| Kepler-26         | `nea:system:kepler-26`      |     4 | yes                   |
| Kepler-265        | `nea:system:kepler-265`     |     4 | yes                   |
| Kepler-279        | `nea:system:kepler-279`     |     4 | yes                   |
| Kepler-282        | `nea:system:kepler-282`     |     4 | yes                   |
| Kepler-286        | `nea:system:kepler-286`     |     4 | yes                   |
| Kepler-289        | `nea:system:kepler-289`     |     4 | yes                   |
| Kepler-299        | `nea:system:kepler-299`     |     4 | yes                   |
| Kepler-304        | `nea:system:kepler-304`     |     4 | yes                   |
| Kepler-305        | `nea:system:kepler-305`     |     4 | yes                   |
| Kepler-306        | `nea:system:kepler-306`     |     4 | yes                   |
| Kepler-324        | `nea:system:kepler-324`     |     4 | yes                   |
| Kepler-338        | `nea:system:kepler-338`     |     4 | yes                   |
| Kepler-341        | `nea:system:kepler-341`     |     4 | yes                   |
| Kepler-342        | `nea:system:kepler-342`     |     4 | yes                   |
| Kepler-37         | `nea:system:kepler-37`      |     4 | yes                   |
| Kepler-402        | `nea:system:kepler-402`     |     4 | yes                   |
| Kepler-49         | `nea:system:kepler-49`      |     4 | yes                   |
| Kepler-51         | `nea:system:kepler-51`      |     4 | yes                   |
| Kepler-58         | `nea:system:kepler-58`      |     4 | yes                   |
| Kepler-65         | `nea:system:kepler-65`      |     4 | yes                   |
| Kepler-758        | `nea:system:kepler-758`     |     4 | yes                   |
| Kepler-79         | `nea:system:kepler-79`      |     4 | yes                   |
| Kepler-85         | `nea:system:kepler-85`      |     4 | yes                   |
| LHS 1903          | `nea:system:lhs 1903`       |     4 | yes                   |
| TOI-1203          | `nea:system:toi-1203`       |     4 | yes                   |
| TOI-1246          | `nea:system:toi-1246`       |     4 | yes                   |
| TOI-2076          | `nea:system:toi-2076`       |     4 | yes                   |
| TOI-4010          | `nea:system:toi-4010`       |     4 | yes                   |
| TOI-500           | `nea:system:toi-500`        |     4 | yes                   |
| TOI-561           | `nea:system:toi-561`        |     4 | yes                   |
| TOI-5789          | `nea:system:toi-5789`       |     4 | yes                   |
| TOI-700           | `nea:system:toi-700`        |     4 | yes                   |
| WASP-47           | `nea:system:wasp-47`        |     4 | yes                   |
| V1298 Tau         | `wds:system:04052+2008`     |     4 | yes                   |
| XO-2 N / XO-2 S   | `wds:system:07481+5013:ab`  |     4 | yes                   |
| K2-266            | `wds:system:10317+0056:ab`  |     4 | yes                   |
| GJ 676 A          | `wds:system:17302-5138:ab`  |     4 | yes                   |
| Kepler-132        | `wds:system:18529+4121:ab`  |     4 | yes                   |
| Kepler-411        | `wds:system:19104+4931:ab`  |     4 | yes                   |
| Kepler-68         | `wds:system:19241+4902:ab`  |     4 | yes                   |
| Kepler-167        | `wds:system:19306+3821:ab`  |     4 | yes                   |
| Kepler-197        | `wds:system:19409+5034:ab`  |     4 | yes                   |
| KOI-94            | `wds:system:19493+4153:ab`  |     4 | yes                   |

## Field coverage

| NASA column   | Non-null source rows |
| ------------- | -------------------: |
| `pl_name`     |                 6488 |
| `hostname`    |                 6488 |
| `sy_snum`     |                 6488 |
| `cb_flag`     |                 6488 |
| `pl_rade`     |                 6438 |
| `pl_bmasse`   |                 6457 |
| `st_mass`     |                 6476 |
| `pl_orbsmax`  |                 5982 |
| `pl_orbper`   |                 6130 |
| `pl_orbeccen` |                 5414 |

Positive published radii: 6438; missing: 50; invalid: 0. No Jupiter-radius or other display fallback is used. Per-value observation/derivation, limit flags and uncertainties are not retained by this snapshot and cannot be invented from a finite number.

## Galaxy comparison readiness

Local Group: 102 source records, 98 stellar masses, 93 half-light radii. Local Volume: 561 source records, 553 A26 linear major diameters, no stellar/total-mass field; maximum distance 8 Mpc. These overlapping source rows are not a deduplicated galaxy census.

"500 times bigger" requires a quantity and comparison operator. Half-light radius and A26 diameter are different definitions; H I mass is not stellar mass or total mass. The machine-readable report records available Milky Way source values; selecting a reference policy remains a separate gate.

Input file checksums, planet IDs for selected systems and membership breakdown are in [query-data-audit.json](./query-data-audit.json). Scientific definitions and limitations: [QUERY_DATA_CONTRACT.md](../project/QUERY_DATA_CONTRACT.md).
