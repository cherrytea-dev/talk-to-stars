import { describe, expect, it } from "vitest";

import { summarizeSceneTelemetry } from "./sceneTelemetry";

describe("scene telemetry", () => {
  it("keeps resolved records, aggregate light and model samples separate", () => {
    expect(
      summarizeSceneTelemetry({
        visibleSelectableRecords: 24,
        streamedCatalogRecords: 9_976,
        streamedCatalogVisible: true,
        unresolvedCatalogFluxFraction: 0.42,
        visibleModelSampleCounts: [24_000, 4_800],
      }),
    ).toEqual({
      catalogRecords: 10_000,
      aggregateLayers: 1,
      unresolvedCatalogFluxFraction: 0.42,
      modelSamples: 28_800,
    });
  });

  it("does not report hidden streamed records or their unresolved flux", () => {
    expect(
      summarizeSceneTelemetry({
        visibleSelectableRecords: 7,
        streamedCatalogRecords: 10_000,
        streamedCatalogVisible: false,
        unresolvedCatalogFluxFraction: 0.8,
        visibleModelSampleCounts: [],
      }),
    ).toEqual({
      catalogRecords: 7,
      aggregateLayers: 0,
      unresolvedCatalogFluxFraction: 0,
      modelSamples: 0,
    });
  });

  it("counts visible resolved population records without treating them as model samples", () => {
    expect(
      summarizeSceneTelemetry({
        visibleSelectableRecords: 1,
        visibleResolvedCatalogRecords: 4_158,
        streamedCatalogRecords: 0,
        streamedCatalogVisible: false,
        unresolvedCatalogFluxFraction: 0,
        visibleModelSampleCounts: [],
      }),
    ).toMatchObject({ catalogRecords: 4_159, modelSamples: 0 });
  });

  it("counts a PPV survey as an aggregate layer without inventing catalogue records", () => {
    expect(
      summarizeSceneTelemetry({
        visibleSelectableRecords: 3,
        streamedCatalogRecords: 0,
        streamedCatalogVisible: false,
        unresolvedCatalogFluxFraction: 0,
        visibleAggregateLayerCount: 1,
        visibleModelSampleCounts: [],
      }),
    ).toMatchObject({ catalogRecords: 3, aggregateLayers: 1, modelSamples: 0 });
  });
});
