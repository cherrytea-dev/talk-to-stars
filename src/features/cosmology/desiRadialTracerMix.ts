import type { DesiEdrBinaryPack, DesiEdrTracerKind } from "./desiEdrBinaryPack";

const TRACER_KINDS: readonly DesiEdrTracerKind[] = ["QSO", "ELG", "LRG", "BGS"];

export interface DesiRadialTracerMixOptions {
  binCount?: number;
  smoothingSigmaBins?: number;
}

export interface DesiRadialTracerMix {
  binCount: number;
  fractions: Record<DesiEdrTracerKind, Float32Array>;
  normalizationRadiusGlyr: number;
  sampleCount: number;
  smoothingSigmaBins: number;
}

/**
 * Summarises the observed DESI tracer-class mix by comoving radius. This is a
 * selection-weighted display calibration, not an estimate of physical galaxy
 * population fractions outside the survey footprint.
 */
export function buildDesiRadialTracerMix(
  pack: Pick<DesiEdrBinaryPack, "tracers">,
  normalizationRadiusGlyr: number,
  options: DesiRadialTracerMixOptions = {},
): DesiRadialTracerMix {
  if (!Number.isFinite(normalizationRadiusGlyr) || normalizationRadiusGlyr <= 0) {
    throw new Error("DESI radial tracer mix requires a positive normalization radius");
  }
  const binCount = Math.max(2, Math.floor(options.binCount ?? 64));
  const smoothingSigmaBins = Math.max(0.25, options.smoothingSigmaBins ?? 2.5);
  const counts = createBins(binCount, (size) => new Float64Array(size));
  let sampleCount = 0;

  for (const tracer of pack.tracers) {
    const radius = Math.hypot(tracer.xGlyr, tracer.yGlyr, tracer.zGlyr);
    if (!Number.isFinite(radius)) continue;
    const normalizedRadius = Math.min(Math.max(radius / normalizationRadiusGlyr, 0), 1);
    const bin = Math.min(Math.floor(normalizedRadius * binCount), binCount - 1);
    counts[tracer.tracer][bin] += 1;
    sampleCount += 1;
  }

  const fractions = createBins(binCount, (size) => new Float32Array(size));
  for (let targetBin = 0; targetBin < binCount; targetBin += 1) {
    const smoothedCounts: Record<DesiEdrTracerKind, number> = {
      QSO: 0,
      ELG: 0,
      LRG: 0,
      BGS: 0,
    };
    let total = 0;
    for (let sourceBin = 0; sourceBin < binCount; sourceBin += 1) {
      const distance = (targetBin - sourceBin) / smoothingSigmaBins;
      const weight = Math.exp(-0.5 * distance * distance);
      for (const tracer of TRACER_KINDS) {
        const weightedCount = counts[tracer][sourceBin] * weight;
        smoothedCounts[tracer] += weightedCount;
        total += weightedCount;
      }
    }
    for (const tracer of TRACER_KINDS) {
      fractions[tracer][targetBin] = total > 0 ? smoothedCounts[tracer] / total : 0.25;
    }
  }

  return {
    binCount,
    fractions,
    normalizationRadiusGlyr,
    sampleCount,
    smoothingSigmaBins,
  };
}

export function sampleDesiRadialTracerMix(mix: DesiRadialTracerMix, normalizedRadius: number) {
  const location = Math.min(Math.max(normalizedRadius, 0), 1) * (mix.binCount - 1);
  const lower = Math.floor(location);
  const upper = Math.min(lower + 1, mix.binCount - 1);
  const blend = location - lower;
  return Object.fromEntries(
    TRACER_KINDS.map((tracer) => [
      tracer,
      mix.fractions[tracer][lower] * (1 - blend) + mix.fractions[tracer][upper] * blend,
    ]),
  ) as Record<DesiEdrTracerKind, number>;
}

function createBins<T extends Float32Array | Float64Array>(
  binCount: number,
  create: (size: number) => T,
) {
  return Object.fromEntries(TRACER_KINDS.map((tracer) => [tracer, create(binCount)])) as Record<
    DesiEdrTracerKind,
    T
  >;
}
