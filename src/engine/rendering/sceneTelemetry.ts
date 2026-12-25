export interface SceneTelemetryInput {
  visibleSelectableRecords: number;
  visibleResolvedCatalogRecords?: number;
  streamedCatalogRecords: number;
  streamedCatalogVisible: boolean;
  unresolvedCatalogFluxFraction: number;
  visibleAggregateLayerCount?: number;
  visibleModelSampleCounts: readonly number[];
}

export interface SceneTelemetrySummary {
  catalogRecords: number;
  aggregateLayers: number;
  unresolvedCatalogFluxFraction: number;
  modelSamples: number;
}

/**
 * Keeps individually addressable catalogue records, integrated catalogue
 * light and display-model particles as separate telemetry categories.
 */
export function summarizeSceneTelemetry(input: SceneTelemetryInput): SceneTelemetrySummary {
  const streamedRecords = input.streamedCatalogVisible
    ? nonNegativeInteger(input.streamedCatalogRecords)
    : 0;
  const unresolvedCatalogFluxFraction = input.streamedCatalogVisible
    ? clampUnit(input.unresolvedCatalogFluxFraction)
    : 0;

  return {
    catalogRecords:
      nonNegativeInteger(input.visibleSelectableRecords) +
      nonNegativeInteger(input.visibleResolvedCatalogRecords ?? 0) +
      streamedRecords,
    aggregateLayers:
      nonNegativeInteger(input.visibleAggregateLayerCount ?? 0) +
      (unresolvedCatalogFluxFraction > 0.0001 ? 1 : 0),
    unresolvedCatalogFluxFraction,
    modelSamples: input.visibleModelSampleCounts.reduce(
      (total, count) => total + nonNegativeInteger(count),
      0,
    ),
  };
}

function nonNegativeInteger(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

function clampUnit(value: number) {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}
