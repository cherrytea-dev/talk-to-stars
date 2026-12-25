import type { DesiEdrBinaryPack, DesiEdrTracerKind } from "./desiEdrBinaryPack";

export interface SurveyFootprintRegion {
  centreIcrsDegrees: { ra: number; dec: number };
  angularRadiusDegrees: number;
}

export interface CosmicWebSyntheticTracerInput {
  wallPositions: Float32Array;
  filamentPositions: Float32Array;
  nodePositions: Float32Array;
}

export type CosmicWebMorphologyRole = "wall" | "filament" | "node";

type TracerPositions = Record<DesiEdrTracerKind, Float32Array>;
type MutableTracerPositions = Record<DesiEdrTracerKind, number[]>;

export interface CosmicWebSyntheticTracerPrototype {
  positions: TracerPositions;
  positionsByRole: Record<CosmicWebMorphologyRole, TracerPositions>;
  observedReplacementPositions: TracerPositions;
  sampleCount: number;
  excludedByFootprint: number;
  observedReplacementCount: number;
  calibration: "desi-edr-empirical-class-by-radial-rank";
}

interface RankedMorphologyPoint {
  x: number;
  y: number;
  z: number;
  radius: number;
  role: CosmicWebMorphologyRole;
}

const TRACER_KINDS: readonly DesiEdrTracerKind[] = ["QSO", "ELG", "LRG", "BGS"];

/**
 * Populates an all-sky morphology with tracer classes and radii sampled from
 * the empirical DESI display pack. Synthetic points are removed inside the
 * supplied survey footprint so exact catalogue points can occupy those areas.
 */
export function buildCosmicWebSyntheticTracerPrototype(
  morphology: CosmicWebSyntheticTracerInput,
  pack: Pick<DesiEdrBinaryPack, "tracers">,
  footprint: readonly SurveyFootprintRegion[],
  footprintGuardDegrees = 0.3,
  normalizationRadiusGlyr?: number,
): CosmicWebSyntheticTracerPrototype {
  const rankedMorphology = collectMorphologyPoints(morphology).sort(
    (left, right) => left.radius - right.radius,
  );
  const rankedTracers = [...pack.tracers]
    .filter((tracer) => [tracer.xGlyr, tracer.yGlyr, tracer.zGlyr].every(Number.isFinite))
    .sort((left, right) => tracerRadius(left) - tracerRadius(right));
  const positions = createMutableTracerPositions();
  const positionsByRole: Record<CosmicWebMorphologyRole, MutableTracerPositions> = {
    wall: createMutableTracerPositions(),
    filament: createMutableTracerPositions(),
    node: createMutableTracerPositions(),
  };
  const observedReplacementPositions = createMutableTracerPositions();
  if (rankedMorphology.length === 0 || rankedTracers.length === 0) {
    return {
      positions: createEmptyTracerPositions(),
      positionsByRole: {
        wall: createEmptyTracerPositions(),
        filament: createEmptyTracerPositions(),
        node: createEmptyTracerPositions(),
      },
      observedReplacementPositions: createEmptyTracerPositions(),
      sampleCount: 0,
      excludedByFootprint: 0,
      observedReplacementCount: 0,
      calibration: "desi-edr-empirical-class-by-radial-rank",
    };
  }

  let maximumTracerRadius = 0;
  for (const tracer of rankedTracers) {
    maximumTracerRadius = Math.max(maximumTracerRadius, tracerRadius(tracer));
  }
  const radialNormalization =
    normalizationRadiusGlyr && normalizationRadiusGlyr > 0
      ? normalizationRadiusGlyr
      : maximumTracerRadius / 0.985;
  const footprintAxes = footprint.map((region) => ({
    axis: icrsDirectionToDisplayUnit(region.centreIcrsDegrees.ra, region.centreIcrsDegrees.dec),
    cosineLimit: Math.cos(((region.angularRadiusDegrees + footprintGuardDegrees) * Math.PI) / 180),
  }));
  let excludedByFootprint = 0;

  rankedMorphology.forEach((point, index) => {
    const quantile = rankedMorphology.length === 1 ? 0 : index / (rankedMorphology.length - 1);
    const tracer = rankedTracers[Math.round(quantile * (rankedTracers.length - 1))];
    const targetRadius = Math.min(point.radius, 0.985);
    const inverseRadius = point.radius > 0 ? 1 / point.radius : 0;
    const direction = {
      x: point.x * inverseRadius,
      y: point.y * inverseRadius,
      z: point.z * inverseRadius,
    };
    if (footprintAxes.some(({ axis, cosineLimit }) => dot(direction, axis) >= cosineLimit)) {
      excludedByFootprint += 1;
      return;
    }
    const coordinates = [
      direction.x * targetRadius,
      direction.y * targetRadius,
      direction.z * targetRadius,
    ] as const;
    positions[tracer.tracer].push(...coordinates);
    positionsByRole[point.role][tracer.tracer].push(...coordinates);
  });

  for (let index = 0; index < excludedByFootprint; index += 1) {
    const quantile = excludedByFootprint === 1 ? 0.5 : (index + 0.5) / excludedByFootprint;
    const tracer =
      rankedTracers[
        Math.min(Math.floor(quantile * rankedTracers.length), rankedTracers.length - 1)
      ];
    const direction = icrsDirectionToDisplayUnit(tracer.raDegrees, tracer.decDegrees);
    const radius = Math.min(tracerRadius(tracer) / radialNormalization, 0.985);
    observedReplacementPositions[tracer.tracer].push(
      direction.x * radius,
      direction.y * radius,
      direction.z * radius,
    );
  }

  return {
    positions: toFloat32TracerPositions(positions),
    positionsByRole: {
      wall: toFloat32TracerPositions(positionsByRole.wall),
      filament: toFloat32TracerPositions(positionsByRole.filament),
      node: toFloat32TracerPositions(positionsByRole.node),
    },
    observedReplacementPositions: toFloat32TracerPositions(observedReplacementPositions),
    sampleCount:
      (positions.QSO.length + positions.ELG.length + positions.LRG.length + positions.BGS.length) /
        3 +
      excludedByFootprint,
    excludedByFootprint,
    observedReplacementCount: excludedByFootprint,
    calibration: "desi-edr-empirical-class-by-radial-rank",
  };
}

function collectMorphologyPoints(morphology: CosmicWebSyntheticTracerInput) {
  const points: RankedMorphologyPoint[] = [];
  for (const component of [
    { positions: morphology.wallPositions, role: "wall" },
    { positions: morphology.filamentPositions, role: "filament" },
    { positions: morphology.nodePositions, role: "node" },
  ] as const) {
    for (let index = 0; index < component.positions.length; index += 3) {
      const x = component.positions[index];
      const y = component.positions[index + 1];
      const z = component.positions[index + 2];
      const radius = Math.hypot(x, y, z);
      if (radius > 0) points.push({ x, y, z, radius, role: component.role });
    }
  }
  return points;
}

function createMutableTracerPositions(): MutableTracerPositions {
  return { QSO: [], ELG: [], LRG: [], BGS: [] };
}

function createEmptyTracerPositions(): TracerPositions {
  return Object.fromEntries(
    TRACER_KINDS.map((tracer) => [tracer, new Float32Array()]),
  ) as TracerPositions;
}

function toFloat32TracerPositions(positions: MutableTracerPositions): TracerPositions {
  return {
    QSO: new Float32Array(positions.QSO),
    ELG: new Float32Array(positions.ELG),
    LRG: new Float32Array(positions.LRG),
    BGS: new Float32Array(positions.BGS),
  };
}

function tracerRadius(tracer: { xGlyr: number; yGlyr: number; zGlyr: number }) {
  return Math.hypot(tracer.xGlyr, tracer.yGlyr, tracer.zGlyr);
}

function icrsDirectionToDisplayUnit(raDegrees: number, decDegrees: number) {
  const ra = (raDegrees * Math.PI) / 180;
  const dec = (decDegrees * Math.PI) / 180;
  const obliquity = (23.4392911 * Math.PI) / 180;
  const equatorialX = Math.cos(dec) * Math.cos(ra);
  const equatorialY = Math.cos(dec) * Math.sin(ra);
  const equatorialZ = Math.sin(dec);
  const eclipticY = Math.cos(obliquity) * equatorialY + Math.sin(obliquity) * equatorialZ;
  const eclipticZ = -Math.sin(obliquity) * equatorialY + Math.cos(obliquity) * equatorialZ;
  return { x: equatorialX, y: eclipticZ, z: -eclipticY };
}

function dot(
  left: { x: number; y: number; z: number },
  right: { x: number; y: number; z: number },
) {
  return left.x * right.x + left.y * right.y + left.z * right.z;
}
