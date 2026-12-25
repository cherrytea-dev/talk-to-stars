import { buildCosmicWebMorphologyPrototype } from "./cosmicWebMorphologyPrototype";
import {
  L10_DESI_PILOT_MAXIMUM_DISTANCE_MPC,
  L11_LAST_SCATTERING_DISTANCE_MPC,
  L11_REIONIZATION_MIDPOINT_DISTANCE_MPC,
} from "./observableUniverseTransition";

export interface ObservableUniverseFlightVolumeBuffers {
  wallPositionsMpc: Float32Array;
  wallColors: Float32Array;
  filamentPositionsMpc: Float32Array;
  filamentColors: Float32Array;
  structurePositionsMpc: Float32Array;
  structureColors: Float32Array;
  earlyUniversePositionsMpc: Float32Array;
  earlyUniverseColors: Float32Array;
}

const EARLY_UNIVERSE_SAMPLE_COUNT = 14_000;

/** Illustrative cellular matter and diffuse early epochs, never observed survey coverage. */
export function buildObservableUniverseFlightVolume(
  seed = 0x11c05a7,
): ObservableUniverseFlightVolumeBuffers {
  // Use the same cellular morphology as L10. Observer-centred radial strands
  // imply a privileged centre and look like a wire cage.
  const morphology = buildCosmicWebMorphologyPrototype({
    seed,
    scales: [
      {
        nucleusCount: 88,
        candidateCount: 240_000,
        filamentThreshold: 0.18,
        nodeThreshold: 0.18,
        wallThreshold: 0.05,
        wallSampleRate: 0.6,
        farRetention: 1,
      },
    ],
  });
  const walls = buildMatterShell(morphology.wallPositions, [0.22, 0.13, 0.04]);
  const filaments = buildMatterShell(morphology.filamentPositions, [0.58, 0.34, 0.08]);
  const nodes = buildMatterShell(morphology.nodePositions, [0.78, 0.55, 0.2]);
  const earlyUniversePositionsMpc = new Float32Array(EARLY_UNIVERSE_SAMPLE_COUNT * 3);
  const earlyUniverseColors = new Float32Array(earlyUniversePositionsMpc.length);
  const random = createRandom(seed);
  const minimum = L11_REIONIZATION_MIDPOINT_DISTANCE_MPC * 0.94;
  const maximum = L11_LAST_SCATTERING_DISTANCE_MPC * 0.998;
  for (let offset = 0; offset < earlyUniversePositionsMpc.length; offset += 3) {
    const progress = random();
    const radius = Math.cbrt(minimum ** 3 + (maximum ** 3 - minimum ** 3) * progress);
    const z = random() * 2 - 1;
    const azimuth = random() * Math.PI * 2;
    const planar = Math.sqrt(1 - z * z);
    earlyUniversePositionsMpc.set(
      [Math.cos(azimuth) * planar * radius, z * radius, Math.sin(azimuth) * planar * radius],
      offset,
    );
    const brightness = 1 - progress * 0.6;
    earlyUniverseColors.set([0.22 * brightness, 0.16 * brightness, 0.1 * brightness], offset);
  }
  return {
    wallPositionsMpc: walls.positions,
    wallColors: walls.colors,
    filamentPositionsMpc: filaments.positions,
    filamentColors: filaments.colors,
    structurePositionsMpc: nodes.positions,
    structureColors: nodes.colors,
    earlyUniversePositionsMpc,
    earlyUniverseColors,
  };
}

function buildMatterShell(normalized: Float32Array, colour: readonly number[]) {
  const positions: number[] = [];
  const colors: number[] = [];
  const maximum = L11_REIONIZATION_MIDPOINT_DISTANCE_MPC / 0.985;
  for (let offset = 0; offset < normalized.length; offset += 3) {
    const x = normalized[offset] * maximum;
    const y = normalized[offset + 1] * maximum;
    const z = normalized[offset + 2] * maximum;
    const radius = Math.hypot(x, y, z);
    // A small overlap avoids a visible seam at the end of the L10 survey.
    if (radius < L10_DESI_PILOT_MAXIMUM_DISTANCE_MPC * 0.96) continue;
    const fade = Math.min(
      Math.max((radius / L11_REIONIZATION_MIDPOINT_DISTANCE_MPC - 0.88) / 0.12, 0),
      1,
    );
    const brightness = 1 - fade * fade * (3 - 2 * fade) * 0.88;
    positions.push(x, y, z);
    colors.push(colour[0] * brightness, colour[1] * brightness, colour[2] * brightness);
  }
  return { positions: new Float32Array(positions), colors: new Float32Array(colors) };
}

function createRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}
