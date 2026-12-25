const REPLAY_PATH = "/assets/mercury-impact/physical-run";
const REASSEMBLY_PATH = "/assets/mercury-impact/reassembly";
const MERGER_PATH = "/assets/mercury-impact/merger";
const LAYERED_PATH = "/assets/mercury-impact/layered";
const SIZE_TRIAL_PATH = "/assets/mercury-impact/layered-size-trial";
const DEEP_PATH = "/assets/mercury-impact/layered-deep";
const HANDOFF_PROGRESS = 0.62;
const LATE_TIME_SCALE_HOURS = 4;

export const IMPACT_MATERIALS = [
  { label: "Venus silicate", color: "#e25745" },
  { label: "Venus iron", color: "#8292ff" },
  { label: "Proto-Mercury silicate", color: "#ffc166" },
  { label: "Proto-Mercury iron", color: "#62ebec" },
] as const;

export const LAYERED_IMPACT_MATERIALS = [
  { layer: "mantle", label: "Venus mantle", color: "#d6724c", density: 3500, origin: 0 },
  { layer: "core", label: "Venus core", color: "#8292ff", density: 7860, origin: 0 },
  { layer: "mantle", label: "Proto-Mercury mantle", color: "#ffc166", density: 3500, origin: 1 },
  { layer: "core", label: "Proto-Mercury core", color: "#62ebec", density: 7860, origin: 1 },
  { layer: "crust", label: "Venus crust", color: "#d6a8f3", density: 2700, origin: 0 },
  { layer: "crust", label: "Proto-Mercury crust", color: "#efebce", density: 2700, origin: 1 },
] as const;

export const impactMaterialOrigin = (tag: number) => LAYERED_IMPACT_MATERIALS[tag].origin;
export const impactMaterialIsIron = (tag: number) => tag === 1 || tag === 3;
export const impactMaterialIsCrust = (tag: number) => tag >= 4;

export const DEEP_IMPACT_LAYER_COLORS = {
  core: "#797e87",
  mantle: "#817a60",
  crust: "#676068",
} as const;

export const IMPACT_FATES = [
  { label: "Largest remnant", color: "#6bb7f4" },
  { label: "Second remnant", color: "#8de1aa" },
  { label: "Outside both", color: "#c5a27d" },
] as const;

export interface MercuryImpactRunMetadata {
  version: 1 | 2 | 3 | 4 | 5;
  particleCount: number;
  frameCount: number;
  positionScale: number;
  heatReferenceJkg?: number;
  heatCeilingJkg?: number;
  timeStartHours: number;
  timeEndHours: number;
  impactAngleDegrees: number;
  impactSpeedKmS: number;
  impactSpeedEscape?: number;
  coreMassFraction: number;
  smoothingLengthKm: number;
  steps: number;
  maxRelativeEnergyDrift: number;
  relativeMomentumDrift: number;
  relativeAngularMomentumDrift: number;
  massEarthByFateAndMaterial: readonly (readonly number[])[];
  snapshotHours?: readonly number[];
  crustMassFraction?: number;
  fallbackReferenceHours?: number;
  newlyBoundMassEarth?: readonly [number, number];
  newlyBoundParticles?: readonly [number, number];
}

export interface MercuryImpactRun {
  metadata: MercuryImpactRunMetadata;
  material: Uint8Array;
  fate: Uint8Array;
  positions: Int16Array | Int32Array;
  heat?: Uint8Array;
  masses?: Float32Array;
  reassembly?: MercuryImpactReassembly;
}

export type ImpactParticleDisplay = "surface" | "density" | "material" | "iron" | "crust" | "fate";
export type ImpactParticleFocus = "all" | "largest" | "second" | "compare";

type Coordinates = readonly [number, number, number];

export interface ImpactRemnant {
  center: Coordinates;
  radius: number;
}

interface ReassemblySample {
  hours: number;
  bodies: readonly [ImpactRemnant, ImpactRemnant];
  massEarthByFateAndMaterial: MercuryImpactRunMetadata["massEarthByFateAndMaterial"];
}

export interface MercuryImpactReassemblyMetadata {
  version: 1 | 2;
  particleCount: number;
  capturedParticles: number;
  momentumDrift: number;
  samples: readonly ReassemblySample[];
  captures?: readonly ImpactCapture[];
}

export interface ImpactCapture {
  particle: number;
  body: 0 | 1;
  hours: number;
  direction: Coordinates;
  speedKmS: number;
}

export interface MercuryImpactReassembly {
  metadata: MercuryImpactReassemblyMetadata;
  positions: Float32Array;
  fate: Uint8Array;
  captureByParticle: readonly (ImpactCapture | undefined)[];
}

export function decodeMercuryImpactRun(metadata: MercuryImpactRunMetadata, binary: ArrayBuffer) {
  const { version, particleCount, frameCount, positionScale } = metadata;
  const materialCount = version >= 4 ? LAYERED_IMPACT_MATERIALS.length : IMPACT_MATERIALS.length;
  const heatCount = version >= 2 ? particleCount * frameCount : 0;
  const coordinateCount = particleCount * frameCount * 3;
  const coordinateBytes = coordinateCount * (version === 5 ? 3 : 2);
  const massBytes = version >= 3 ? particleCount * 4 : 0;
  if (
    (version !== 1 && version !== 2 && version !== 3 && version !== 4 && version !== 5) ||
    !Number.isInteger(particleCount) ||
    !Number.isInteger(frameCount) ||
    particleCount < 1 ||
    frameCount < 2 ||
    !(positionScale > 0) ||
    !Number.isFinite(metadata.timeStartHours) ||
    !(metadata.timeEndHours > metadata.timeStartHours) ||
    !Number.isFinite(metadata.timeEndHours) ||
    (metadata.impactSpeedEscape !== undefined &&
      (!Number.isFinite(metadata.impactSpeedEscape) || metadata.impactSpeedEscape <= 0)) ||
    metadata.massEarthByFateAndMaterial?.length !== IMPACT_FATES.length ||
    metadata.massEarthByFateAndMaterial.some(
      (row) =>
        row.length !== materialCount || row.some((mass) => !Number.isFinite(mass) || mass < 0),
    ) ||
    (version >= 2 &&
      !(
        (metadata.heatReferenceJkg ?? 0) > 0 &&
        (metadata.heatCeilingJkg ?? 0) > (metadata.heatReferenceJkg ?? 0)
      )) ||
    binary.byteLength !== particleCount * 2 + coordinateBytes + heatCount + massBytes
  ) {
    throw new Error("Invalid Mercury impact replay");
  }
  if (version >= 4) {
    const {
      snapshotHours,
      crustMassFraction,
      fallbackReferenceHours,
      newlyBoundMassEarth,
      newlyBoundParticles,
    } = metadata;
    if (
      !Array.isArray(snapshotHours) ||
      snapshotHours.length !== frameCount ||
      snapshotHours[0] !== metadata.timeStartHours ||
      snapshotHours.at(-1) !== metadata.timeEndHours ||
      snapshotHours.some(
        (hours, i) => !Number.isFinite(hours) || (i > 0 && hours <= snapshotHours[i - 1]),
      ) ||
      !(
        crustMassFraction !== undefined &&
        crustMassFraction > 0 &&
        crustMassFraction + metadata.coreMassFraction < 1
      ) ||
      fallbackReferenceHours === undefined ||
      !snapshotHours.includes(fallbackReferenceHours) ||
      fallbackReferenceHours >= metadata.timeEndHours ||
      !Array.isArray(newlyBoundMassEarth) ||
      newlyBoundMassEarth.length !== 2 ||
      newlyBoundMassEarth.some((mass) => !Number.isFinite(mass) || mass < 0) ||
      !Array.isArray(newlyBoundParticles) ||
      newlyBoundParticles.length !== 2 ||
      newlyBoundParticles.some(
        (count) => !Number.isInteger(count) || count < 0 || count > particleCount,
      )
    )
      throw new Error("Invalid three-layer impact metadata");
  }
  const material = new Uint8Array(binary, 0, particleCount);
  const fate = new Uint8Array(binary, particleCount, particleCount);
  if (
    material.some((value) => value >= materialCount) ||
    fate.some((value) => value >= IMPACT_FATES.length)
  ) {
    throw new Error("Invalid particle tags");
  }

  // The format stores little-endian signed positions in frame/particle/XYZ order.
  const source = new DataView(binary, particleCount * 2, coordinateBytes);
  const positions = version === 5 ? new Int32Array(coordinateCount) : new Int16Array(coordinateCount);
  if (version === 5) {
    for (let i = 0; i < positions.length; i++) {
      const offset = i * 3;
      positions[i] = source.getUint16(offset, true) | (source.getInt8(offset + 2) << 16);
    }
  } else {
    for (let i = 0; i < positions.length; i++) positions[i] = source.getInt16(i * 2, true);
  }
  const heat =
    heatCount > 0
      ? new Uint8Array(binary, particleCount * 2 + coordinateBytes, heatCount)
      : undefined;
  let masses: Float32Array | undefined;
  if (massBytes > 0) {
    const source = new DataView(binary, particleCount * 2 + coordinateBytes + heatCount, massBytes);
    masses = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      const mass = source.getFloat32(i * 4, true);
      if (!Number.isFinite(mass) || mass <= 0) throw new Error("Invalid SPH particle mass");
      masses[i] = mass;
    }
  }
  return { metadata, material, fate, positions, heat, masses } satisfies MercuryImpactRun;
}

export async function loadMercuryImpactRun(signal?: AbortSignal) {
  const [early, late] = await Promise.all([
    fetchReplay(REPLAY_PATH, signal),
    fetchReplay(REASSEMBLY_PATH, signal),
  ]);
  const run = decodeMercuryImpactRun(early.metadata as MercuryImpactRunMetadata, early.binary);
  const reassembly = decodeMercuryImpactReassembly(
    late.metadata as MercuryImpactReassemblyMetadata,
    late.binary,
    run,
  );
  return { ...run, reassembly };
}

export async function loadMercuryMergerRun(signal?: AbortSignal) {
  const { metadata, binary } = await fetchReplay(MERGER_PATH, signal);
  return decodeMercuryImpactRun(metadata as MercuryImpactRunMetadata, binary);
}

export async function loadMercuryLayeredRun(signal?: AbortSignal) {
  const { metadata, binary } = await fetchReplay(LAYERED_PATH, signal);
  return decodeMercuryImpactRun(metadata as MercuryImpactRunMetadata, binary);
}

export async function loadMercurySizeTrial(signal?: AbortSignal) {
  const { metadata, binary } = await fetchReplay(SIZE_TRIAL_PATH, signal);
  return decodeMercuryImpactRun(metadata as MercuryImpactRunMetadata, binary);
}

export async function loadMercuryDeepRun(signal?: AbortSignal) {
  const { metadata, binary } = await fetchReplay(DEEP_PATH, signal);
  return decodeMercuryImpactRun(metadata as MercuryImpactRunMetadata, binary);
}

async function fetchReplay(path: string, signal?: AbortSignal) {
  const [metaResponse, binaryResponse] = await Promise.all([
    fetch(`${path}.json`, { signal }),
    fetch(`${path}.bin`, { signal }),
  ]);
  if (!metaResponse.ok || !binaryResponse.ok) throw new Error("Could not load the SPH run");
  const [metadata, binary] = await Promise.all([metaResponse.json(), binaryResponse.arrayBuffer()]);
  return { metadata, binary };
}

export function interpolateMercuryImpactPositions(
  data: MercuryImpactRun,
  progress: number,
  output: Float32Array,
  heatOutput?: Float32Array,
  velocityOutput?: Float32Array,
  smoothMotion = false,
) {
  const { particleCount, positionScale } = data.metadata;
  const hours = mercuryImpactTimeHours(data.metadata, Math.min(1, Math.max(0, progress)));
  const { first, start, span } = impactSnapshotInterval(data.metadata, hours);
  const next = first + 1;
  const fraction = Math.min(1, Math.max(0, (hours - start) / span));
  const stride = particleCount * 3;
  const offset = first * stride;
  const nextOffset = next * stride;
  const source = data.positions;
  if (smoothMotion) {
    const snapshotHours = data.metadata.snapshotHours;
    const hasPrevious = first > 0;
    const hasFollowing = next + 1 < data.metadata.frameCount;
    const previousSpan = snapshotHours && hasPrevious ? start - snapshotHours[first - 1] : span;
    const followingSpan = snapshotHours && hasFollowing ? snapshotHours[next + 1] - snapshotHours[next] : span;
    const t = fraction;
    const t2 = t * t;
    const leftBasis = t * (1 - t) ** 2;
    const rightBasis = t2 * (t - 1);
    for (let i = 0; i < stride; i++) {
      const a = source[offset + i];
      const b = source[nextOffset + i];
      const chord = b - a;
      const secant = chord / span;
      const before = hasPrevious ? (a - source[offset - stride + i]) / previousSpan : secant;
      const after = hasFollowing ? (source[nextOffset + stride + i] - b) / followingSpan : secant;
      const left = impactMotionTangent(before, secant, previousSpan, span) - secant;
      const right = impactMotionTangent(secant, after, span, followingSpan) - secant;
      output[i] = (a + chord * t + span * (leftBasis * left + rightBasis * right)) / positionScale;
      if (velocityOutput) {
        velocityOutput[i] = (secant + (1 - 4 * t + 3 * t2) * left + (3 * t2 - 2 * t) * right) / positionScale;
      }
    }
  } else {
    const unitsPerHour = 1 / (span * positionScale);
    for (let i = 0; i < stride; i++) {
      const a = source[offset + i];
      const delta = source[nextOffset + i] - a;
      output[i] = (a + delta * fraction) / positionScale;
      if (velocityOutput) velocityOutput[i] = delta * unitsPerHour;
    }
  }
  if (heatOutput && data.heat) {
    for (let i = 0; i < particleCount; i++) {
      const a = data.heat[first * particleCount + i];
      const b = data.heat[next * particleCount + i];
      heatOutput[i] = (a + (b - a) * fraction) / 255;
    }
  }
}

/** Monotone cubic tangent for two consecutive position secants. */
export function impactMotionTangent(before: number, after: number, beforeSpan = 1, afterSpan = 1) {
  if (before * after <= 0) return 0;
  const leftWeight = 2 * afterSpan + beforeSpan;
  const rightWeight = afterSpan + 2 * beforeSpan;
  return (leftWeight + rightWeight) / (leftWeight / before + rightWeight / after);
}

export function impactSnapshotInterval(metadata: MercuryImpactRunMetadata, hours: number) {
  const { snapshotHours, frameCount, timeStartHours, timeEndHours } = metadata;
  if (!snapshotHours) {
    const span = (timeEndHours - timeStartHours) / (frameCount - 1);
    const first = Math.min(
      frameCount - 2,
      Math.max(0, Math.floor((hours - timeStartHours) / span)),
    );
    return { first, start: timeStartHours + first * span, span };
  }

  let first = 0;
  let last = snapshotHours.length - 1;
  while (last - first > 1) {
    const mid = Math.floor((first + last) / 2);
    if (snapshotHours[mid] <= hours) first = mid;
    else last = mid;
  }
  const start = snapshotHours[first];
  return { first, start, span: snapshotHours[last] - start };
}

export function mercuryImpactTimeHours(metadata: MercuryImpactRunMetadata, progress: number) {
  return metadata.timeStartHours + progress * (metadata.timeEndHours - metadata.timeStartHours);
}

export function mercuryImpactProgressAt(metadata: MercuryImpactRunMetadata, hours: number) {
  return (hours - metadata.timeStartHours) / (metadata.timeEndHours - metadata.timeStartHours);
}

export function decodeMercuryImpactReassembly(
  metadata: MercuryImpactReassemblyMetadata,
  binary: ArrayBuffer,
  original: MercuryImpactRun,
): MercuryImpactReassembly {
  const { version, particleCount, samples } = metadata;
  if (
    (version !== 1 && version !== 2) ||
    particleCount !== original.metadata.particleCount ||
    !Array.isArray(samples) ||
    samples.length < 2 ||
    samples[0].hours !== original.metadata.timeEndHours ||
    samples.some(
      (sample: ReassemblySample, index) =>
        !Number.isFinite(sample.hours) ||
        (index > 0 && sample.hours <= samples[index - 1].hours) ||
        sample.bodies.length !== 2 ||
        sample.bodies.some(
          (body) =>
            body.center.length !== 3 ||
            body.center.some((value) => !Number.isFinite(value)) ||
            !(body.radius > 0),
        ),
    ) ||
    binary.byteLength !== samples.length * particleCount * 13
  ) {
    throw new Error("Invalid Mercury impact reassembly");
  }
  const source = new DataView(binary);
  const fate = new Uint8Array(particleCount * samples.length);
  const positions = new Float32Array(fate.length * 3);
  for (let frame = 0; frame < samples.length; frame++) {
    const offset = frame * particleCount;
    const byteOffset = offset * 13;
    for (let i = 0; i < particleCount; i++) {
      const current = source.getUint8(byteOffset + i);
      const previous = frame === 0 ? original.fate[i] : fate[offset + i - particleCount];
      if (
        current > 2 ||
        (previous !== 2 && current !== previous) ||
        (frame === 0 && current !== previous)
      ) {
        throw new Error("Invalid particle capture sequence");
      }
      fate[offset + i] = current;
    }
    for (let i = 0; i < particleCount * 3; i++) {
      const value = source.getFloat32(byteOffset + particleCount + i * 4, true);
      if (!Number.isFinite(value)) throw new Error("Invalid reassembly position");
      positions[offset * 3 + i] = value;
    }
  }
  const captureByParticle = new Array<ImpactCapture | undefined>(particleCount);
  if (version === 2) {
    const captures = metadata.captures;
    const last = samples.at(-1)!;
    if (!captures || captures.length !== metadata.capturedParticles)
      throw new Error("Missing capture times");
    for (const hit of captures) {
      const { particle, body, hours, direction, speedKmS } = hit;
      if (
        !Number.isInteger(particle) ||
        particle < 0 ||
        particle >= particleCount ||
        (body !== 0 && body !== 1) ||
        captureByParticle[particle] ||
        original.fate[particle] !== 2 ||
        fate[fate.length - particleCount + particle] !== body ||
        !(hours >= samples[0].hours && hours <= last.hours) ||
        direction.length !== 3 ||
        !(Math.abs(Math.hypot(...direction) - 1) < 0.01) ||
        !Number.isFinite(speedKmS) ||
        speedKmS < 0
      ) {
        throw new Error("Invalid debris capture");
      }
      captureByParticle[particle] = hit;
    }
  }
  return { metadata, positions, fate, captureByParticle };
}

export function mercuryImpactReplayHours(run: MercuryImpactRun, progress: number) {
  const last = run.reassembly?.metadata.samples.at(-1)?.hours;
  if (last == null) return mercuryImpactTimeHours(run.metadata, progress);
  if (progress <= HANDOFF_PROGRESS) {
    return mercuryImpactTimeHours(run.metadata, progress / HANDOFF_PROGRESS);
  }
  const start = run.metadata.timeEndHours;
  const span = Math.log1p((last - start) / LATE_TIME_SCALE_HOURS);
  return (
    start +
    LATE_TIME_SCALE_HOURS *
      Math.expm1((span * (progress - HANDOFF_PROGRESS)) / (1 - HANDOFF_PROGRESS))
  );
}

export function mercuryImpactReplayProgress(run: MercuryImpactRun, hours: number) {
  const last = run.reassembly?.metadata.samples.at(-1)?.hours;
  if (last == null) return mercuryImpactProgressAt(run.metadata, hours);
  const start = run.metadata.timeEndHours;
  if (hours <= start) return HANDOFF_PROGRESS * mercuryImpactProgressAt(run.metadata, hours);
  const span = Math.log1p((last - start) / LATE_TIME_SCALE_HOURS);
  return (
    HANDOFF_PROGRESS +
    ((1 - HANDOFF_PROGRESS) * Math.log1p((hours - start) / LATE_TIME_SCALE_HOURS)) / span
  );
}

export function reassemblyInterval(reassembly: MercuryImpactReassembly, hours: number) {
  const { samples } = reassembly.metadata;
  const match = samples.findIndex((sample) => sample.hours >= hours);
  const next = match === -1 ? samples.length - 1 : Math.max(1, match);
  const first = next - 1;
  const before = samples[first];
  const after = samples[next];
  const fraction = Math.min(1, Math.max(0, (hours - before.hours) / (after.hours - before.hours)));
  return {
    first,
    next,
    before,
    after,
    fraction,
    hours: Math.min(after.hours, Math.max(before.hours, hours)),
  };
}

export function interpolateReassemblyPositions(
  reassembly: MercuryImpactReassembly,
  interval: ReturnType<typeof reassemblyInterval>,
  output: Float32Array,
  activity: Float32Array,
) {
  const n = reassembly.metadata.particleCount;
  const { first, next, fraction, hours } = interval;
  const { positions, fate } = reassembly;
  for (let i = 0; i < n; i++) {
    const before = first * n + i;
    const after = next * n + i;
    const freeBefore = fate[before] === 2;
    const freeAfter = fate[after] === 2;
    const hit = freeBefore && !freeAfter ? reassembly.captureByParticle[i] : undefined;
    if (hit && hit.hours >= interval.before.hours && hit.hours <= interval.after.hours) {
      activity[i] = hours < hit.hours ? 1 : 0;
      const start = interval.before.bodies[hit.body];
      const end = interval.after.bodies[hit.body];
      const surfaceFraction =
        (hit.hours - interval.before.hours) / (interval.after.hours - interval.before.hours);
      const incomingFraction = Math.min(
        1,
        (hours - interval.before.hours) / Math.max(1e-10, hit.hours - interval.before.hours),
      );
      const radius = start.radius + (end.radius - start.radius) * surfaceFraction;
      for (let axis = 0; axis < 3; axis++) {
        const contact =
          start.center[axis] +
          (end.center[axis] - start.center[axis]) * surfaceFraction +
          hit.direction[axis] * radius;
        const a = positions[before * 3 + axis];
        output[i * 3 + axis] = a + (contact - a) * incomingFraction;
      }
      continue;
    }
    activity[i] = freeBefore ? (freeAfter ? 1 : 1 - fraction) : 0;
    for (let axis = 0; axis < 3; axis++) {
      const a = positions[before * 3 + axis];
      const b = positions[after * 3 + axis];
      output[i * 3 + axis] = a + (b - a) * fraction;
    }
  }
}
