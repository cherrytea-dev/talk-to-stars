import assert from "node:assert/strict";
import test from "node:test";

import { buildL10EvolvingWeb, getEpochAtRadius } from "./build-l10-evolving-web.mjs";
import { decodeL10EvolvingWebPack } from "./l10-evolving-web-binary-codec.mjs";

const fixtureOptions = {
  seed: 42,
  statisticalParticleCount: 2_000,
  modeCount: 12,
  boundaryNside: 16,
  boundaryTiles: [
    {
      count: 8,
      meanCzKmPerSecond: 18_000,
      galacticLongitudeDegrees: 120,
      galacticLatitudeDegrees: 25,
      lowerCzKmPerSecond: 16_000,
      upperCzKmPerSecond: 20_000,
    },
  ],
};

test("builds a deterministic full-volume evolving web", () => {
  const first = buildL10EvolvingWeb(fixtureOptions);
  const second = buildL10EvolvingWeb(fixtureOptions);
  assert.deepEqual(first.binary, second.binary);
  assert.equal(first.manifest.provenance, "hybrid-model");
  assert.equal(first.manifest.algorithm.sampling.includes("equal-volume"), true);
  assert.ok(first.pack.points.some((point) => point.role === 0));
  assert.ok(first.pack.points.some((point) => point.role === 1));
  assert.ok(first.pack.points.some((point) => point.role === 3));
  assert.equal(first.pack.edges.length, 0);
  assert.ok(first.pack.radiusParsecs > 6_000_000_000);
});

test("keeps the statistical field continuous through the L9 bridge radius", () => {
  const built = buildL10EvolvingWeb(fixtureOptions);
  const statistical = built.pack.points.filter((point) => point.role !== 3);
  assert.equal(statistical.length, fixtureOptions.statisticalParticleCount);

  const equalVolumeShells = [0, 0, 0, 0];
  for (const point of statistical) {
    const normalizedRadiusCubed = Math.min(
      0.999_999,
      (point.x ** 2 + point.y ** 2 + point.z ** 2) ** 1.5,
    );
    equalVolumeShells[Math.floor(normalizedRadiusCubed * equalVolumeShells.length)] += 1;
  }
  for (const shellCount of equalVolumeShells) {
    assert.ok(shellCount > fixtureOptions.statisticalParticleCount * 0.12);
  }
});

test("maps larger radius to earlier epochs and weaker growth", () => {
  const nearby = getEpochAtRadius(0.1);
  const distant = getEpochAtRadius(0.9);
  assert.ok(distant.redshift > nearby.redshift);
  assert.ok(distant.growthFactor < nearby.growthFactor);
});

test("round-trips model roles, bridge counts and frame metadata", () => {
  const built = buildL10EvolvingWeb(fixtureOptions);
  const decoded = decodeL10EvolvingWebPack(built.binary);
  assert.equal(decoded.header.seed, fixtureOptions.seed);
  assert.equal(decoded.header.pointCount, built.pack.points.length);
  assert.equal(decoded.header.edgeCount, built.pack.edges.length);
  assert.deepEqual(decoded.header.roleCounts, built.pack.roleCounts);
  assert.equal(decoded.points[0].role, built.pack.points[0].role);
  assert.equal(decoded.header.roleCounts.constrained, built.pack.roleCounts.constrained);
});
