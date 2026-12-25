export interface CosmicWebMorphologyScale {
  nucleusCount: number;
  candidateCount: number;
  filamentThreshold: number;
  nodeThreshold: number;
  wallThreshold: number;
  wallSampleRate: number;
  farRetention: number;
}

export interface CosmicWebMorphologyOptions {
  seed?: number;
  scales?: readonly CosmicWebMorphologyScale[];
}

export interface CosmicWebMorphologyPrototype {
  seed: number;
  wallPositions: Float32Array;
  filamentPositions: Float32Array;
  nodePositions: Float32Array;
  scaleCount: number;
}

const DEFAULT_SEED = 0x10c0_5a7;
const DEFAULT_SCALES: readonly CosmicWebMorphologyScale[] = Object.freeze([
  {
    nucleusCount: 28,
    candidateCount: 200_000,
    filamentThreshold: 0.18,
    nodeThreshold: 0.18,
    wallThreshold: 0.05,
    wallSampleRate: 0.62,
    farRetention: 0.78,
  },
  {
    nucleusCount: 88,
    candidateCount: 300_000,
    filamentThreshold: 0.16,
    nodeThreshold: 0.16,
    wallThreshold: 0.042,
    wallSampleRate: 0.52,
    farRetention: 0.38,
  },
]);

/**
 * Builds a deterministic Voronoi-kinematic morphology study for Visual Lab.
 * It is a cellular topology prototype, not a cosmological simulation or survey.
 */
export function buildCosmicWebMorphologyPrototype(
  options: CosmicWebMorphologyOptions = {},
): CosmicWebMorphologyPrototype {
  const seed = options.seed ?? DEFAULT_SEED;
  const scales = options.scales ?? DEFAULT_SCALES;
  const walls: number[] = [];
  const filaments: number[] = [];
  const nodes: number[] = [];

  scales.forEach((scale, scaleIndex) => {
    const random = createRandom(seed + Math.imul(scaleIndex + 1, 0x9e37_79b1));
    const nuclei = buildNuclei(scale.nucleusCount, random);
    const cellSpacing = Math.cbrt(1 / scale.nucleusCount);

    for (let candidateIndex = 0; candidateIndex < scale.candidateCount; candidateIndex += 1) {
      const candidate = randomPointInSphere(random, 0.985);
      const nearest = findNearestFourDistances(candidate, nuclei);
      const filamentGap = (Math.sqrt(nearest[2]) - Math.sqrt(nearest[0])) / cellSpacing;
      const nodeGap = (Math.sqrt(nearest[3]) - Math.sqrt(nearest[0])) / cellSpacing;
      const wallGap = (Math.sqrt(nearest[1]) - Math.sqrt(nearest[0])) / cellSpacing;
      const radius = vectorLength(candidate);
      const epochFade = smootherstep(0.48, 0.98, radius);
      const retention = 1 - epochFade * (1 - scale.farRetention);
      if (random() > retention) continue;

      if (nodeGap <= scale.nodeThreshold) {
        nodes.push(candidate.x, candidate.y, candidate.z);
      } else if (filamentGap <= scale.filamentThreshold) {
        filaments.push(candidate.x, candidate.y, candidate.z);
      } else if (wallGap <= scale.wallThreshold && random() <= scale.wallSampleRate) {
        walls.push(candidate.x, candidate.y, candidate.z);
      }
    }
  });

  return {
    seed,
    wallPositions: new Float32Array(walls),
    filamentPositions: new Float32Array(filaments),
    nodePositions: new Float32Array(nodes),
    scaleCount: scales.length,
  };
}

function buildNuclei(count: number, random: () => number) {
  return Array.from({ length: count }, () => randomPointInSphere(random, 0.9));
}

function randomPointInSphere(random: () => number, maximumRadius: number) {
  const z = random() * 2 - 1;
  const azimuth = random() * Math.PI * 2;
  const planarRadius = Math.sqrt(Math.max(0, 1 - z * z));
  const radius = maximumRadius * Math.cbrt(random());
  return {
    x: Math.cos(azimuth) * planarRadius * radius,
    y: z * radius,
    z: Math.sin(azimuth) * planarRadius * radius,
  };
}

function findNearestFourDistances(
  point: { x: number; y: number; z: number },
  nuclei: readonly { x: number; y: number; z: number }[],
) {
  const nearest = [
    Number.POSITIVE_INFINITY,
    Number.POSITIVE_INFINITY,
    Number.POSITIVE_INFINITY,
    Number.POSITIVE_INFINITY,
  ];
  for (const nucleus of nuclei) {
    const x = point.x - nucleus.x;
    const y = point.y - nucleus.y;
    const z = point.z - nucleus.z;
    const distanceSquared = x * x + y * y + z * z;
    if (distanceSquared >= nearest[3]) continue;
    nearest[3] = distanceSquared;
    for (let index = 3; index > 0 && nearest[index] < nearest[index - 1]; index -= 1) {
      [nearest[index - 1], nearest[index]] = [nearest[index], nearest[index - 1]];
    }
  }
  return nearest;
}

function vectorLength(vector: { x: number; y: number; z: number }) {
  return Math.hypot(vector.x, vector.y, vector.z);
}

function smootherstep(minimum: number, maximum: number, value: number) {
  const normalized = Math.min(Math.max((value - minimum) / (maximum - minimum), 0), 1);
  return normalized ** 3 * (normalized * (normalized * 6 - 15) + 10);
}

function createRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b_79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}
