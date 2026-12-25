import { NEUTRON_STAR_MODEL } from "./neutronStarCatalog";

export function getNeutronStarFrame(
  periodSeconds: number | null,
  visual: boolean,
  rendererSeconds: number,
  simulationSeconds: number,
  exposureSeconds: number,
) {
  if (periodSeconds === null || !Number.isFinite(periodSeconds) || periodSeconds <= 0)
    return { phase: 0, beamWeight: 0, envelopeWeight: 0, slowdown: null };
  const displayedPeriod = visual
    ? Math.max(periodSeconds, NEUTRON_STAR_MODEL.visualPeriodSeconds)
    : periodSeconds;
  const seconds = visual ? rendererSeconds : simulationSeconds;
  const turns = seconds / displayedPeriod;
  // A full-sweep envelope replaces unresolved rapid motion, rather than aliasing
  // a fast pulsar into an apparently slow or reversed rotating beam.
  const sweeps = visual ? 0 : Math.abs(exposureSeconds) / periodSeconds;
  const envelopeWeight = Math.min(1, Math.max(0, (sweeps - 0.125) / 0.375));
  return {
    phase: (((turns % 1) + 1) % 1) * Math.PI * 2,
    beamWeight: 1 - envelopeWeight,
    envelopeWeight,
    slowdown: displayedPeriod / periodSeconds,
  };
}

export function shouldShowNeutronStarBeams(typeCodes: string) {
  // RRAT pulses are intermittent and XINS thermal modulation is not a radio cone.
  return !/AXP|XINS|RRAT|NRAD/.test(typeCodes);
}
