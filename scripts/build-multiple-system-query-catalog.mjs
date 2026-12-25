import { createServer } from "vite";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
if (process.argv.slice(2).some((a) => a !== "--check"))
  throw new Error("Use --check or no arguments.");
const server = await createServer({
  root: fileURLToPath(new URL("../", import.meta.url)),
  configFile: false,
  cacheDir: "/private/tmp/atlas-multiple-query-vite",
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
});
try {
  const { projectMultipleStarRecord } = await server.ssrLoadModule(
    "/src/features/query/multipleSystemQueryAdapter.ts",
  );
  const { componentCounts, MULTIPLE_SYSTEM_QUERY_DATASET_ID, validateMultipleSystemQueryDataset } =
    await server.ssrLoadModule("/src/features/query/multipleSystemQueryDataset.ts");
  const { MULTIPLE_STAR_SNAPSHOT } = await server.ssrLoadModule(
    "/src/features/stellar/multipleStarCatalog.ts",
  );
  const { COMPACT_BINARY_RECORDS, COMPACT_BINARY_SOURCES } = await server.ssrLoadModule(
    "/src/features/compact-objects/compactBinarySnapshot.ts",
  );
  const { COMPACT_BINARY_SYSTEMS } = await server.ssrLoadModule(
    "/src/features/compact-objects/compactBinarySystems.ts",
  );
  const { SCIENTIFIC_STELLAR_SYSTEM_TOPOLOGIES } = await server.ssrLoadModule(
    "/src/features/stellar/knownStellarSystemTopologies.ts",
  );
  const { STELLAR_OBJECTS_BY_ID, getStellarDistance } = await server.ssrLoadModule(
    "/src/features/stellar/stellarCatalog.ts",
  );
  const { KNOWN_STELLAR_SYSTEMS_BY_ID } = await server.ssrLoadModule(
    "/src/features/stellar/stellarSystemCatalog.ts",
  );
  const { NEARBY_DWARF_RECORDS, NEARBY_DWARF_SOURCE } = await server.ssrLoadModule(
    "/src/features/stellar/nearbyDwarfObjects.ts",
  );
  const references = Object.fromEntries(
    Object.entries(MULTIPLE_STAR_SNAPSHOT.sources)
      .filter(([, ref]) => ref.url.startsWith("https://"))
      .map(([key, ref]) => [key, { label: key, url: ref.url }]),
  );
  for (const key of ["msc", "orb6", "wds"])
    references[key] = references[key === "msc" ? "mscComponents" : key];
  references.msc.label = "Multiple Star Catalog (MSC)";
  references.wds.label = "Washington Double Star Catalog (WDS)";
  references.orb6.label = "Sixth Catalog of Orbits of Visual Binary Stars (ORB6)";
  for (const s of COMPACT_BINARY_SOURCES) references[s.id] = { label: s.label, url: s.url };
  references.dwarfs = { label: NEARBY_DWARF_SOURCE.label, url: NEARBY_DWARF_SOURCE.url };
  references.curated = {
    label: "Atlas reviewed stellar-system topologies",
    url: "https://exoplanetarchive.ipac.caltech.edu/",
  };
  const reviewed = new Map(NEARBY_DWARF_RECORDS.map((r) => [r.id, r.bodyKind]));
  for (const t of SCIENTIFIC_STELLAR_SYSTEM_TOPOLOGIES)
    for (const n of t.nodes)
      if (
        n.kind === "body" &&
        n.objectId &&
        ["star", "brown-dwarf", "white-dwarf", "neutron-star", "black-hole"].includes(n.bodyKind)
      )
        reviewed.set(n.objectId, n.bodyKind);
  const rows = new Map(
    MULTIPLE_STAR_SNAPSHOT.systems.map((r) => {
      const row = projectMultipleStarRecord(r, reviewed);
      if (r.components.some((c) => NEARBY_DWARF_RECORDS.some((d) => d.id === c.objectId)))
        row.evidence.referenceKeys = ["dwarfs"];
      return [row.id, row];
    }),
  );
  const add = (row) => {
    if (rows.has(row.id)) throw new Error(`Unreviewed source identity collision: ${row.id}`);
    rows.set(row.id, row);
  };
  const topologies = new Map(SCIENTIFIC_STELLAR_SYSTEM_TOPOLOGIES.map((t) => [t.id, t]));
  const children = new Set(
    SCIENTIFIC_STELLAR_SYSTEM_TOPOLOGIES.flatMap((t) =>
      t.nodes.filter((n) => n.kind === "system-reference").map((n) => n.systemId),
    ),
  );
  for (const t of topologies.values()) {
    if (children.has(t.id)) continue;
    const members = new Map();
    const visited = new Set();
    function visit(system) {
      if (visited.has(system.id)) return;
      visited.add(system.id);
      for (const n of system.nodes) {
        if (n.kind === "system-reference") {
          const child = topologies.get(n.systemId);
          if (!child) throw new Error("Missing physical descendant");
          visit(child);
        } else if (
          n.kind === "body" &&
          ["star", "brown-dwarf", "white-dwarf", "neutron-star", "black-hole"].includes(n.bodyKind)
        )
          members.set(n.objectId ?? `${system.id}:${n.id}`, n.bodyKind);
      }
    }
    visit(t);
    const list = [...members];
    if (list.length < 2) continue;
    const descriptor = KNOWN_STELLAR_SYSTEMS_BY_ID.get(t.id);
    const anchorSystem = topologies.get(t.spatialAnchor.address.systemId);
    const anchorNode = anchorSystem?.nodes.find((n) => n.id === t.spatialAnchor.address.nodeId);
    const anchorStar =
      anchorNode?.kind === "body" && anchorNode.objectId
        ? STELLAR_OBJECTS_BY_ID.get(anchorNode.objectId)
        : undefined;
    const distance = anchorStar ? getStellarDistance(anchorStar).parsecs : null;
    const sourceKey = `curated:${t.id}`;
    references[sourceKey] = { label: descriptor.sourceLabel, url: descriptor.sourceUrl };
    // The reviewed Alpha Centauri outer topology includes its AB child and Proxima.
    // Its WDS AB entry is an inner boundary, not a second outer-system result.
    if (t.id === "alpha-centauri") rows.delete("wds:system:14396-6050:ab");
    add({
      id: t.id,
      name: descriptor?.name ?? t.name,
      aliases: [
        ...(descriptor?.aliases ?? []),
        ...(t.id === "alpha-centauri" ? ["Rigil Kentaurus system"] : []),
      ],
      navigable: true,
      component_count: list.length,
      ...componentCounts(list, list.length),
      membership_complete: true,
      distance_pc: distance,
      evidence: {
        sourceKey,
        sourceRecord: t.id,
        declaredCount: list.length,
        members: list,
      },
    });
  }
  for (let i = 0; i < COMPACT_BINARY_RECORDS.length; i++) {
    const r = COMPACT_BINARY_RECORDS[i],
      d = COMPACT_BINARY_SYSTEMS[i];
    if (r.confidence !== "secure" || !["black-hole", "neutron-star"].includes(r.compactKind))
      continue;
    const memberIds = d.sourceObjectIds;
    const members = [
      [memberIds[0], r.compactKind],
      [`${r.id}:donor`, r.companionKind],
      ...(r.tertiary ? [[`${r.id}:tertiary`, "star"]] : []),
    ];
    add({
      id: d.id,
      name: d.name,
      aliases: [...d.aliases],
      navigable: d.capabilities.spatialNavigation,
      component_count: members.length,
      ...componentCounts(members, members.length),
      membership_complete: false,
      distance_pc: r.distanceParsecs ?? null,
      evidence: {
        sourceKey: r.sourceId,
        sourceRecord: r.sourceRow,
        declaredCount: members.length,
        members,
      },
    });
  }
  for (const r of NEARBY_DWARF_RECORDS) {
    if (r.existingSystem || rows.has(r.systemId) || r.componentCount < 2) continue;
    // The census reports an unresolved pair, not two resolved positions or two invented objects.
    const members = [[r.id, r.bodyKind]];
    add({
      id: r.systemId,
      name: r.name,
      aliases: [...r.aliases],
      navigable: true,
      component_count: r.componentCount,
      ...componentCounts(members, r.componentCount),
      membership_complete: false,
      distance_pc: 1000 / r.parallaxMas,
      evidence: {
        sourceKey: "dwarfs",
        sourceRecord: `${r.sourceRow}`,
        declaredCount: r.componentCount,
        members,
      },
    });
  }
  const multipleSystems = [...rows.values()].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
  const digest = (x) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
  const data = {
    schemaVersion: 1,
    datasetId: MULTIPLE_SYSTEM_QUERY_DATASET_ID,
    snapshotId: "pending",
    sources: {
      systemCounts: "Local source-declared outer stellar-system components",
      catalogueRevision: `sha256:${digest(multipleSystems)}`,
      contractVersion: 1,
      policyVersion: "catalogued-stellar-components:1",
      coverage:
        "Pinned MSC/ORB6/WDS multiple systems, reviewed curated outer systems, secure local compact binaries and the nearby-dwarf pair pilot. Counts include stars, stellar remnants and brown dwarfs; exclude planets, barycentres, subsystem light and navigation containers. Catalogue-reported membership, not a complete census of physical companions or the Universe. Typed counts are null when classifications are incomplete. Unverified ATNF companion graphs, optical pairs, galaxy nuclei and candidate compact binaries are excluded.",
      references,
    },
    multipleSystems,
  };
  validateMultipleSystemQueryDataset(data);
  data.snapshotId = `${data.datasetId}@sha256:${digest(data)}`;
  const content = JSON.stringify(data) + "\n";
  if (Buffer.byteLength(content) > 5 * 1024 * 1024)
    throw new Error(`Pack exceeds Worker budget: ${Buffer.byteLength(content)}`);
  const output = new URL("../public/catalog/query/multiple-systems-v1.json", import.meta.url);
  if (process.argv.includes("--check")) {
    if ((await readFile(output, "utf8")) !== content)
      throw new Error("Multiple-system pack is stale.");
  } else await writeFile(output, content);
  console.log(
    JSON.stringify({
      rows: rows.size,
      bytes: Buffer.byteLength(content),
      maximum: Math.max(...multipleSystems.map((r) => r.component_count ?? 0)),
      snapshotId: data.snapshotId,
    }),
  );
} finally {
  await server.close();
}
