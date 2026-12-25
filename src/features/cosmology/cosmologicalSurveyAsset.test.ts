import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import type { DesiObservedCell } from "./observedDesiSurvey";
import { decodeDesiEdrBinaryPack } from "./desiEdrBinaryPack";
import { decodeEvolvingCosmicWebPack } from "./evolvingCosmicWebPack";

const ASSET_ROOT = new URL("../../../public/assets/cosmological-survey/", import.meta.url);

describe("bundled L10 cosmological survey asset", () => {
  it("matches its manifest and preserves the audited DESI source identity", () => {
    const manifest = JSON.parse(readFileSync(new URL("manifest.json", ASSET_ROOT), "utf8"));
    const binary = readFileSync(new URL("cosmological-survey.bin", ASSET_ROOT));
    const pack = decodeDesiEdrBinaryPack(binary);

    expect(manifest.publishable).toBe(true);
    expect(manifest.blockedBy).toEqual([]);
    expect(manifest.source.sha256).toBe(
      "83a4c4c4c4e8eb309e6a71459b3e6087113b82ef03edeeb09752ce368443b6d6",
    );
    expect(manifest.summary.sourceRecords).toBe(669_377);
    expect(manifest.summary.displayTracers).toBe(pack.header.tracerCount);
    expect(manifest.summary.rosettes).toBe(20);
    expect(pack.header.sourceRecordCount).toBe(669_377);
    expect(pack.header.sampleModulo).toBe(4);
    expect(pack.header.sourceSha256).toBe(manifest.source.sha256);
    expect(createHash("sha256").update(binary).digest("hex")).toBe(
      manifest.assets.renderPack.sha256,
    );
  });

  it("preserves the full source census per tracer in distinct observed cells", () => {
    const manifest = JSON.parse(readFileSync(new URL("manifest.json", ASSET_ROOT), "utf8"));
    const asset = manifest.assets.aggregatePack;
    const bytes = readFileSync(new URL(asset.file, ASSET_ROOT));
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(asset.sha256);
    const pack = JSON.parse(bytes.toString("utf8"));
    const cells: DesiObservedCell[] = pack.cells;
    expect(pack.sourceSha256).toBe(manifest.source.sha256);
    expect(pack.angular).toEqual({ frame: "ICRS", ordering: "HEALPix RING", nside: 16 });
    expect(pack.redshiftBinWidth).toBe(0.05);
    expect(cells).toHaveLength(asset.cells);
    expect(new Set(cells.map(([tracer, pixel, bin]) => [tracer, pixel, bin].join("/"))).size).toBe(
      cells.length,
    );
    const totals = { QSO: 0, ELG: 0, LRG: 0, BGS: 0 };
    for (const [tracer, , , count] of cells) totals[tracer] += count;
    expect(totals).toEqual(manifest.summary.sourceCounts);
  });

  it("contains every tracer class and the full observed rosette set", () => {
    const pack = decodeDesiEdrBinaryPack(
      readFileSync(new URL("cosmological-survey.bin", ASSET_ROOT)),
    );
    expect(new Set(pack.tracers.map(({ tracer }) => tracer))).toEqual(
      new Set(["QSO", "ELG", "LRG", "BGS"]),
    );
    expect(new Set(pack.tracers.map(({ rosette }) => rosette)).size).toBe(20);
    let minimumRedshift = Number.POSITIVE_INFINITY;
    let maximumRedshift = Number.NEGATIVE_INFINITY;
    for (const { redshift } of pack.tracers) {
      minimumRedshift = Math.min(minimumRedshift, redshift);
      maximumRedshift = Math.max(maximumRedshift, redshift);
    }
    expect(minimumRedshift).toBeGreaterThan(0.01);
    expect(maximumRedshift).toBeGreaterThan(3.49);
  });

  it("bundles a deterministic hybrid field without presenting it as observation", () => {
    const manifest = JSON.parse(
      readFileSync(new URL("evolving-web-manifest.json", ASSET_ROOT), "utf8"),
    );
    const binary = readFileSync(new URL("evolving-web.bin", ASSET_ROOT));
    const pack = decodeEvolvingCosmicWebPack(binary);

    expect(manifest.provenance).toBe("hybrid-model");
    expect(manifest.scientificStatus).toContain("not a precision N-body simulation");
    expect(manifest.algorithm.explicitGraphEdges).toBe(false);
    expect(manifest.algorithm.statisticalParticleCount).toBe(190_000);
    expect(manifest.algorithm.sampling).toContain("equal-volume");
    expect(manifest.boundaryBridge.source).toContain("2MASS Redshift Survey");
    expect(manifest.boundaryBridge.method).toContain("statistical field remains continuous");
    expect(manifest.frame.radiusParsecs).toBeGreaterThan(6_000_000_000);
    expect(pack.header.pointCount).toBe(manifest.summary.points);
    expect(pack.header.edgeCount).toBe(manifest.summary.edges);
    expect(pack.header.roleCounts).toEqual(manifest.summary.roleCounts);
    expect(pack.header.roleCounts.constrained).toBeGreaterThan(10_000);
    expect(pack.header.pointCount - pack.header.roleCounts.constrained).toBe(190_000);
    expect(pack.header.edgeCount).toBe(0);
    expect(createHash("sha256").update(binary).digest("hex")).toBe(
      manifest.assets.renderPack.sha256,
    );
  });
});
