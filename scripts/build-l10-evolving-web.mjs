import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { encodeL10EvolvingWebPack } from "./l10-evolving-web-binary-codec.mjs";
import { decodeTwoMrsBinaryPack } from "./two-mrs-binary-codec.mjs";

const SPEED_OF_LIGHT_KM_PER_SECOND = 299_792.458;
const PLANCK_2018 = Object.freeze({
  hubbleConstantKmPerSecondPerMpc: 67.4,
  matterDensityParameter: 0.315,
  darkEnergyDensityParameter: 0.685,
  spectralIndex: 0.9649,
});

export const DEFAULT_EVOLVING_WEB_OPTIONS = Object.freeze({
  seed: 0x10c05a7,
  maximumRedshift: 3.5,
  statisticalParticleCount: 190_000,
  modeCount: 84,
  targetDisplacementFraction: 0.052,
  minimumBoundaryTileCount: 2,
  boundaryNside: 16,
  bridgeFullStrengthMpc: 320,
  bridgeEndMpc: 850,
});

/**
 * Builds an approximate past-light-cone density field. The outer field uses a
 * Gaussian Planck-shaped spectrum evolved with the Zel'dovich approximation;
 * optional 2MRS density tiles provide a separately tagged low-redshift bridge.
 */
export function buildL10EvolvingWeb(options = {}) {
  const config = { ...DEFAULT_EVOLVING_WEB_OPTIONS, ...options };
  const radiusMpc = comovingDistanceMpc(config.maximumRedshift);
  const radiusParsecs = radiusMpc * 1_000_000;
  const random = createRandom(config.seed);
  const modes = buildGaussianModes(random, config.modeCount, config.targetDisplacementFraction);
  const epochLookup = createEpochLookup(config.maximumRedshift);
  const statisticalPoints = buildStatisticalLightconePoints(
    config,
    radiusMpc,
    modes,
    epochLookup,
    random,
  );
  const constrainedPoints = buildConstrainedBoundaryPoints(
    config.boundaryTiles ?? [],
    config,
    radiusMpc,
    random,
  );
  const points = [...statisticalPoints, ...constrainedPoints];
  const roleCounts = points.reduce(
    (counts, point) => {
      const role =
        point.role === 0
          ? "diffuse"
          : point.role === 1
            ? "filament"
            : point.role === 2
              ? "node"
              : "constrained";
      counts[role] += 1;
      return counts;
    },
    { diffuse: 0, filament: 0, node: 0, constrained: 0 },
  );
  const pack = {
    seed: config.seed,
    radiusParsecs,
    maximumRedshift: config.maximumRedshift,
    roleCounts,
    points,
    edges: [],
  };
  const binary = encodeL10EvolvingWebPack(pack);
  const manifest = {
    schemaVersion: 2,
    snapshotId: `l10-planck-zeldovich-lightcone-v3@${config.seed.toString(16)}`,
    generatedAt: "2026-11-14",
    provenance: "hybrid-model",
    scientificStatus:
      "Approximate Planck-2018-shaped Zel'dovich display light cone registered to a separate 2MRS transition bridge; not a precision N-body simulation or a unique reconstruction of unobserved space.",
    cosmology: {
      id: "planck-2018-base-lcdm-v1",
      model: "flat-lambda-cdm",
      ...PLANCK_2018,
    },
    algorithm: {
      id: "planck18-zeldovich-lightcone-v2",
      seed: config.seed,
      description:
        "Continuous Monte Carlo volume samples displaced by Gaussian large-scale modes with a BBKS-like transfer shape, evolved radially with the normalized linear growth factor and Zel'dovich displacements.",
      modeCount: modes.length,
      statisticalParticleCount: config.statisticalParticleCount,
      sampling: "equal-volume radial stratification with independent isotropic directions",
      radialEpochMapping: "Planck-2018 flat-Lambda-CDM inverse comoving distance chi(z)",
      growthApproximation: "Carroll-Press-Turner normalized linear growth factor",
      explicitGraphEdges: false,
    },
    boundaryBridge: {
      provenance: "constrained",
      source: config.boundaryMetadata?.source ?? "2MRS bundled density tiles",
      sourceRevision: config.boundaryMetadata?.revision ?? null,
      method:
        "Observed 2MRS HEALPix/redshift-bin density kernels provide a separately tagged L9-to-L10 transition bridge; the statistical field remains continuous through the overlap and the bridge fades out after the transition.",
      fullStrengthThroughMpc: config.bridgeFullStrengthMpc,
      fadesOutAtMpc: config.bridgeEndMpc,
      inputTiles: (config.boundaryTiles ?? []).length,
      admittedSamples: constrainedPoints.length,
    },
    frame: {
      origin: "observer-centred",
      orientation: "ECLIPJ2000 axes; 2MRS Galactic anchors transformed into the same frame",
      radiusParsecs,
      maximumRedshift: config.maximumRedshift,
    },
    summary: {
      points: points.length,
      edges: 0,
      nodes: roleCounts.node,
      roleCounts,
    },
    visualMeaning: {
      near: "late-time statistical structure plus a separately tagged 2MRS transition bridge",
      far: "earlier, lower-contrast statistical structure on the observer past light cone",
      observedOverlay: "DESI EDR tracers remain a separate observed layer",
      colour: "shared L8-L9 gold family; brightness and opacity distinguish provenance and epoch",
    },
    limitations: [
      "The statistical field is approximate and is not calibrated for precision clustering measurements.",
      "The 2MRS bridge constrains only its admitted low-redshift density kernels, not unique filaments beyond the survey.",
      "No displayed ridge is an individually catalogued physical filament unless separately labelled.",
    ],
    assets: {
      renderPack: {
        path: "evolving-web.bin",
        bytes: binary.byteLength,
        sha256: createHash("sha256").update(binary).digest("hex"),
      },
    },
  };
  return { binary, manifest, pack };
}

function buildStatisticalLightconePoints(config, radiusMpc, modes, epochLookup, random) {
  const points = [];
  for (let index = 0; index < config.statisticalParticleCount; index += 1) {
    const direction = randomUnitVector(random);
    const stratifiedVolume = (index + random()) / config.statisticalParticleCount;
    const lagrangianRadius = 0.985 * Math.cbrt(stratifiedVolume);
    const q = {
      x: direction.x * lagrangianRadius,
      y: direction.y * lagrangianRadius,
      z: direction.z * lagrangianRadius,
    };
    const epoch = epochLookup(lagrangianRadius);
    const field = sampleGaussianField(q, modes);
    const position = {
      x: q.x + field.displacement.x * epoch.growthFactor,
      y: q.y + field.displacement.y * epoch.growthFactor,
      z: q.z + field.displacement.z * epoch.growthFactor,
    };
    const displacedRadius = vectorLength(position);
    if (displacedRadius > 0.995) {
      const scale = 0.995 / displacedRadius;
      position.x *= scale;
      position.y *= scale;
      position.z *= scale;
    }
    const evolvedContrast = field.delta * epoch.growthFactor;
    const density = 1 / (1 + Math.exp(-1.35 * evolvedContrast));
    const role = density > 0.68 ? 2 : density > 0.52 ? 1 : 0;
    points.push({ ...position, density, redshift: epoch.redshift, role });
  }
  return points;
}

function buildConstrainedBoundaryPoints(tiles, config, radiusMpc, random) {
  const maximumCount = Math.max(1, ...tiles.map((tile) => tile.count));
  const points = [];
  for (const tile of tiles) {
    if (tile.count < config.minimumBoundaryTileCount || tile.meanCzKmPerSecond <= 0) continue;
    const redshift = tile.meanCzKmPerSecond / SPEED_OF_LIGHT_KM_PER_SECOND;
    const distanceMpc = comovingDistanceMpc(redshift);
    if (distanceMpc >= config.bridgeEndMpc) continue;
    const constraintWeight =
      1 - smootherstep(config.bridgeFullStrengthMpc, config.bridgeEndMpc, distanceMpc);
    const baseSamples = Math.min(7, Math.max(1, Math.round(Math.sqrt(tile.count))));
    const sampleCount = Math.max(1, Math.round(baseSamples * (0.35 + 0.65 * constraintWeight)));
    const centre = galacticToEclipticNormalized(
      tile.galacticLongitudeDegrees ?? tile.centroidGalacticDegrees?.longitude,
      tile.galacticLatitudeDegrees ?? tile.centroidGalacticDegrees?.latitude,
      distanceMpc / radiusMpc,
    );
    const lowerCz =
      tile.lowerCzKmPerSecond ?? tile.radialCoordinate?.lowerInclusiveKmPerSecond ?? 0;
    const upperCz =
      tile.upperCzKmPerSecond ?? tile.radialCoordinate?.upperExclusiveKmPerSecond ?? 0;
    const lowerDistance =
      lowerCz > 0 ? comovingDistanceMpc(lowerCz / SPEED_OF_LIGHT_KM_PER_SECOND) : 0;
    const upperDistance =
      upperCz > 0 ? comovingDistanceMpc(upperCz / SPEED_OF_LIGHT_KM_PER_SECOND) : distanceMpc;
    const angularCellRadians = Math.sqrt(
      (4 * Math.PI) / (12 * config.boundaryNside * config.boundaryNside),
    );
    const kernelMpc = clamp(
      Math.max(distanceMpc * angularCellRadians, Math.abs(upperDistance - lowerDistance)) * 0.32,
      1.5,
      22,
    );
    const kernel = kernelMpc / radiusMpc;
    const density =
      clamp(Math.log1p(tile.count) / Math.log1p(maximumCount), 0, 1) * constraintWeight;
    for (let sample = 0; sample < sampleCount; sample += 1) {
      const position = addVector(centre, randomGaussianVector(random, kernel));
      points.push({ ...position, density, redshift, role: 3 });
    }
  }
  return points;
}

function buildGaussianModes(random, count, targetDisplacementFraction) {
  const modes = [];
  for (let index = 0; index < count; index += 1) {
    const waveNumber = Math.exp(Math.log(0.8) + random() * Math.log(18 / 0.8));
    const direction = randomUnitVector(random);
    const transfer = bbksTransfer(waveNumber / 3.8);
    const densityAmplitude = waveNumber ** (PLANCK_2018.spectralIndex / 2) * transfer;
    modes.push({
      waveNumber,
      direction,
      phase: random() * Math.PI * 2,
      densityAmplitude,
      displacementAmplitude: densityAmplitude / Math.max(waveNumber, 0.2),
    });
  }
  const densityRms = Math.sqrt(
    modes.reduce((sum, mode) => sum + mode.densityAmplitude ** 2 / 2, 0),
  );
  const displacementRms = Math.sqrt(
    modes.reduce((sum, mode) => sum + mode.displacementAmplitude ** 2 / 2, 0),
  );
  return modes.map((mode) => ({
    ...mode,
    densityAmplitude: mode.densityAmplitude / densityRms,
    displacementAmplitude:
      (mode.displacementAmplitude / displacementRms) * targetDisplacementFraction,
  }));
}

function sampleGaussianField(position, modes) {
  let delta = 0;
  const displacement = { x: 0, y: 0, z: 0 };
  for (const mode of modes) {
    const argument = Math.PI * mode.waveNumber * dotVector(mode.direction, position) + mode.phase;
    delta += mode.densityAmplitude * Math.cos(argument);
    const displacementScale = mode.displacementAmplitude * Math.sin(argument);
    displacement.x += mode.direction.x * displacementScale;
    displacement.y += mode.direction.y * displacementScale;
    displacement.z += mode.direction.z * displacementScale;
  }
  return { delta, displacement };
}

function bbksTransfer(q) {
  const safeQ = Math.max(q, 1e-6);
  const first = Math.log(1 + 2.34 * safeQ) / (2.34 * safeQ);
  const second = 1 + 3.89 * safeQ + (16.1 * safeQ) ** 2 + (5.46 * safeQ) ** 3 + (6.71 * safeQ) ** 4;
  return first * second ** -0.25;
}

function createEpochLookup(maximumRedshift, sampleCount = 2048) {
  const samples = Array.from({ length: sampleCount + 1 }, (_, index) => {
    const redshift = (index / sampleCount) * maximumRedshift;
    return { redshift, distanceMpc: comovingDistanceMpc(redshift) };
  });
  const maximumDistance = samples.at(-1).distanceMpc;
  return (normalizedRadius) => {
    const target = clamp(normalizedRadius, 0, 1) * maximumDistance;
    let lower = 0;
    let upper = samples.length - 1;
    while (upper - lower > 1) {
      const middle = Math.floor((lower + upper) / 2);
      if (samples[middle].distanceMpc < target) lower = middle;
      else upper = middle;
    }
    const from = samples[lower];
    const to = samples[upper];
    const span = to.distanceMpc - from.distanceMpc;
    const amount = span > 0 ? (target - from.distanceMpc) / span : 0;
    const redshift = from.redshift + (to.redshift - from.redshift) * amount;
    return { redshift, growthFactor: normalizedLinearGrowth(redshift) };
  };
}

export function getEpochAtRadius(normalizedRadius, maximumRedshift = 3.5) {
  const radius = clamp(normalizedRadius, 0, 1);
  const targetDistance = radius * comovingDistanceMpc(maximumRedshift);
  const redshift = redshiftAtComovingDistance(targetDistance, maximumRedshift);
  return { redshift, growthFactor: normalizedLinearGrowth(redshift) };
}

function comovingDistanceMpc(redshift) {
  if (redshift <= 0) return 0;
  const intervals = 256;
  const step = redshift / intervals;
  let weightedSum = inverseExpansionRate(0) + inverseExpansionRate(redshift);
  for (let index = 1; index < intervals; index += 1) {
    weightedSum += (index % 2 === 0 ? 2 : 4) * inverseExpansionRate(index * step);
  }
  return (
    (SPEED_OF_LIGHT_KM_PER_SECOND / PLANCK_2018.hubbleConstantKmPerSecondPerMpc) *
    ((weightedSum * step) / 3)
  );
}

function redshiftAtComovingDistance(distanceMpc, maximumRedshift) {
  if (distanceMpc <= 0) return 0;
  let lower = 0;
  let upper = maximumRedshift;
  for (let iteration = 0; iteration < 28; iteration += 1) {
    const middle = (lower + upper) / 2;
    if (comovingDistanceMpc(middle) < distanceMpc) lower = middle;
    else upper = middle;
  }
  return (lower + upper) / 2;
}

function inverseExpansionRate(redshift) {
  return (
    1 /
    Math.sqrt(
      PLANCK_2018.matterDensityParameter * (1 + redshift) ** 3 +
        PLANCK_2018.darkEnergyDensityParameter,
    )
  );
}

function normalizedLinearGrowth(redshift) {
  const scaleFactor = 1 / (1 + redshift);
  const e2 =
    PLANCK_2018.matterDensityParameter / scaleFactor ** 3 + PLANCK_2018.darkEnergyDensityParameter;
  const omegaMatter = PLANCK_2018.matterDensityParameter / (scaleFactor ** 3 * e2);
  const omegaLambda = PLANCK_2018.darkEnergyDensityParameter / e2;
  const suppression =
    (2.5 * omegaMatter) /
    (omegaMatter ** (4 / 7) - omegaLambda + (1 + omegaMatter / 2) * (1 + omegaLambda / 70));
  const presentSuppression =
    (2.5 * PLANCK_2018.matterDensityParameter) /
    (PLANCK_2018.matterDensityParameter ** (4 / 7) -
      PLANCK_2018.darkEnergyDensityParameter +
      (1 + PLANCK_2018.matterDensityParameter / 2) *
        (1 + PLANCK_2018.darkEnergyDensityParameter / 70));
  return (scaleFactor * suppression) / presentSuppression;
}

function galacticToEclipticNormalized(longitudeDegrees, latitudeDegrees, radius) {
  const longitude = (longitudeDegrees * Math.PI) / 180;
  const latitude = (latitudeDegrees * Math.PI) / 180;
  const galacticX = radius * Math.cos(latitude) * Math.cos(longitude);
  const galacticY = radius * Math.cos(latitude) * Math.sin(longitude);
  const galacticZ = radius * Math.sin(latitude);
  const equatorialX =
    -0.0548755604 * galacticX + 0.4941094279 * galacticY - 0.867666149 * galacticZ;
  const equatorialY = -0.8734370902 * galacticX - 0.44482963 * galacticY - 0.1980763734 * galacticZ;
  const equatorialZ =
    -0.4838350155 * galacticX + 0.7469822445 * galacticY + 0.4559837762 * galacticZ;
  const obliquity = (23.4392911 * Math.PI) / 180;
  const eclipticY = Math.cos(obliquity) * equatorialY + Math.sin(obliquity) * equatorialZ;
  const eclipticZ = -Math.sin(obliquity) * equatorialY + Math.cos(obliquity) * equatorialZ;
  return { x: equatorialX, y: eclipticZ, z: -eclipticY };
}

function randomUnitVector(random) {
  const z = random() * 2 - 1;
  const phase = random() * Math.PI * 2;
  const radius = Math.sqrt(1 - z * z);
  return { x: Math.cos(phase) * radius, y: z, z: Math.sin(phase) * radius };
}

function randomGaussianVector(random, standardDeviation) {
  return {
    x: gaussian(random) * standardDeviation,
    y: gaussian(random) * standardDeviation,
    z: gaussian(random) * standardDeviation,
  };
}

function gaussian(random) {
  const first = Math.max(random(), Number.EPSILON);
  return Math.sqrt(-2 * Math.log(first)) * Math.cos(2 * Math.PI * random());
}

function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function addVector(left, right) {
  return { x: left.x + right.x, y: left.y + right.y, z: left.z + right.z };
}

function dotVector(left, right) {
  return left.x * right.x + left.y * right.y + left.z * right.z;
}

function vectorLength(vector) {
  return Math.hypot(vector.x, vector.y, vector.z);
}

function smootherstep(minimum, maximum, value) {
  if (minimum === maximum) return value < minimum ? 0 : 1;
  const normalized = clamp((value - minimum) / (maximum - minimum), 0, 1);
  return normalized ** 3 * (normalized * (normalized * 6 - 15) + 10);
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

async function main() {
  const outputArgument = process.argv.indexOf("--output");
  const outputDirectory = path.resolve(
    outputArgument >= 0 ? process.argv[outputArgument + 1] : "public/assets/cosmological-survey",
  );
  const nearbyAsset = await readFile("public/assets/nearby-cosmic-web/nearby-cosmic-web.bin");
  const nearbyManifest = JSON.parse(
    await readFile("public/assets/nearby-cosmic-web/manifest.json", "utf8"),
  );
  const nearbyPack = decodeTwoMrsBinaryPack(nearbyAsset);
  const { binary, manifest } = buildL10EvolvingWeb({
    boundaryTiles: nearbyPack.densityTiles,
    boundaryNside: nearbyPack.header.nside,
    boundaryMetadata: {
      source: nearbyManifest.source.catalogue,
      revision: nearbyManifest.source.revision,
    },
  });
  await mkdir(outputDirectory, { recursive: true });
  await Promise.all([
    writeFile(path.join(outputDirectory, "evolving-web.bin"), binary),
    writeFile(
      path.join(outputDirectory, "evolving-web-manifest.json"),
      `${JSON.stringify(manifest, null, 2)}\n`,
    ),
  ]);
  console.log(
    `Built ${manifest.summary.points.toLocaleString()} L10 light-cone samples (${manifest.summary.roleCounts.constrained.toLocaleString()} constrained bridge; no explicit graph edges)`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
