import { MeshBasicMaterial } from "three";
import { MarchingCubes } from "three/addons/objects/MarchingCubes.js";

import {
  LAYERED_IMPACT_MATERIALS,
  impactMaterialIsCrust,
  impactMaterialIsIron,
  impactMaterialOrigin,
  type MercuryImpactRunMetadata,
} from "../../features/solar/mercuryImpactPhysics";

const BRICK_CELLS = 12;
// One ghost node beyond each end of the brick keeps gradients continuous at seams.
const BRICK_NODES = BRICK_CELLS + 3;
export const IMPACT_SURFACE_FILL = 0.5;
const EARTH_DENSITY_UNIT = 5.9722e24 / 6.371e6 ** 3;

export function impactDensityGrid(metadata: MercuryImpactRunMetadata) {
  const smoothingLength = metadata.smoothingLengthKm / 6371;
  return {
    smoothingLength,
    gridSpacing: smoothingLength * (metadata.version === 5 ? 0.38 : 0.47),
  };
}

export interface ImpactDensityInput {
  positions: Float32Array;
  heat: Float32Array;
  velocities?: Float32Array;
}

export interface ImpactDensityGeometry {
  positions: Float32Array<ArrayBuffer>;
  normals: Float32Array<ArrayBuffer>;
  state: Float32Array<ArrayBuffer>;
  velocity: Float32Array<ArrayBuffer>;
  skin?: Float32Array<ArrayBuffer>;
  mercurySkin?: Float32Array<ArrayBuffer>;
  motionBinding?: Float32Array<ArrayBuffer>;
  // XYZ at reconstruction time, with the supporting particles' heat in W for weighted transport.
  motionOrigin?: Float32Array<ArrayBuffer>;
  motionSecondary?: Float32Array<ArrayBuffer>;
}

interface Brick {
  x: number;
  y: number;
  z: number;
  candidates: number[];
  upperBound: number;
}

export function impactParticleVolumes(
  masses: Float32Array,
  materials: Uint8Array,
  layered = false,
) {
  return Float32Array.from(
    masses,
    (mass, i) =>
      (mass * EARTH_DENSITY_UNIT) /
      (layered
        ? LAYERED_IMPACT_MATERIALS[materials[i]].density
        : impactMaterialIsIron(materials[i])
          ? 7860
          : 2700),
  );
}

export function impactCrustReference(
  positions: Int16Array | Int32Array,
  materials: Uint8Array,
  masses: Float32Array,
  includeInterior = false,
) {
  const centers = [new Float64Array(3), new Float64Array(3)];
  const totals = [0, 0];
  for (let i = 0; i < masses.length; i++) {
    const origin = impactMaterialOrigin(materials[i]);
    totals[origin] += masses[i];
    for (let axis = 0; axis < 3; axis++)
      centers[origin][axis] += masses[i] * positions[i * 3 + axis];
  }
  centers.forEach((center, origin) =>
    center.forEach((value, axis) => (center[axis] = value / totals[origin])),
  );
  const reference = new Float32Array(masses.length * 3);
  for (let i = 0; i < masses.length; i++) {
    if (!includeInterior && !impactMaterialIsCrust(materials[i])) continue;
    const [cx, cy, cz] = centers[impactMaterialOrigin(materials[i])];
    const x = positions[i * 3] - cx;
    const y = positions[i * 3 + 1] - cy;
    const z = positions[i * 3 + 2] - cz;
    const radius = Math.max(1e-8, Math.hypot(x, y, z));
    reference.set([x / radius, y / radius, z / radius], i * 3);
  }
  return reference;
}

function stitch(chunks: Float32Array[], length: number) {
  const values = new Float32Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    values.set(chunk, offset);
    offset += chunk.length;
  }
  return values;
}

/** Occupancy is the SPH cubic spline convolved with reference material volumes. */
export class ImpactDensityField {
  readonly spacing: number;
  private readonly polygonizerMaterial = new MeshBasicMaterial();
  private readonly polygonizer = new MarchingCubes(
    BRICK_NODES,
    this.polygonizerMaterial,
    false,
    true,
    BRICK_CELLS ** 3 * 5,
  );
  private readonly heat = new Float32Array(BRICK_NODES ** 3);
  private readonly iron = new Float32Array(BRICK_NODES ** 3);
  private readonly velocity = new Float32Array(BRICK_NODES ** 3 * 3);
  private readonly crustVolume?: Float32Array;
  private readonly crustCoordinates?: Float32Array;
  private readonly mercuryCoordinates?: Float32Array;
  private readonly motion?: { weights: Float32Array; particles: Int32Array };
  private readonly secondaryMotion?: { weights: Float32Array; particles: Int32Array };
  private readonly weights: Float32Array;
  private readonly support: number;

  constructor(
    private readonly materials: Uint8Array,
    volumes: Float32Array,
    smoothingLength: number,
    gridSpacing = smoothingLength * 0.47,
    private readonly crustReference?: Float32Array,
    trackMotion: boolean | "weighted" = false,
  ) {
    this.spacing = gridSpacing;
    this.support = (2 * smoothingLength) / gridSpacing;
    this.weights = Float32Array.from(
      volumes,
      (volume) => volume / (Math.PI * smoothingLength ** 3),
    );
    this.polygonizer.isolation = IMPACT_SURFACE_FILL;
    if (trackMotion) {
      this.motion = { weights: new Float32Array(BRICK_NODES ** 3), particles: new Int32Array(BRICK_NODES ** 3) };
    }
    if (trackMotion === "weighted") {
      this.secondaryMotion = { weights: new Float32Array(BRICK_NODES ** 3), particles: new Int32Array(BRICK_NODES ** 3) };
      if (crustReference) this.mercuryCoordinates = new Float32Array(BRICK_NODES ** 3 * 4);
    }
    if (crustReference || materials.some(impactMaterialIsCrust)) {
      this.crustVolume = new Float32Array(BRICK_NODES ** 3);
    }
    if (crustReference) {
      // Initial unit direction (XYZ) and Mercury's contribution to the crust (W).
      this.crustCoordinates = new Float32Array(BRICK_NODES ** 3 * 4);
    }
  }

  build(input: ImpactDensityInput): ImpactDensityGeometry {
    const bricks = this.findBricks(input.positions);
    const positions: Float32Array[] = [];
    const normals: Float32Array[] = [];
    const state: Float32Array[] = [];
    const velocity: Float32Array[] = [];
    const skin: Float32Array[] = [];
    const mercurySkin: Float32Array[] = [];
    const motionBinding: Float32Array[] = [];
    const motionOrigin: Float32Array[] = [];
    const motionSecondary: Float32Array[] = [];
    const polygonizer = this.polygonizer;
    let length = 0;
    for (const brick of bricks.values()) {
      if (brick.upperBound < IMPACT_SURFACE_FILL || !this.fillBrick(brick, input)) continue;
      polygonizer.update();
      const count = polygonizer.count * 3;
      if (count === 0) continue;
      const coords = polygonizer.positionArray.slice(0, count);
      const attributes = this.sampleAttributes(coords, input);
      velocity.push(attributes.velocity);
      if (attributes.skin) skin.push(attributes.skin);
      if (attributes.mercurySkin) mercurySkin.push(attributes.mercurySkin);
      if (attributes.motionBinding && attributes.motionOrigin) {
        motionBinding.push(attributes.motionBinding);
        motionOrigin.push(attributes.motionOrigin);
      }
      if (attributes.motionSecondary) motionSecondary.push(attributes.motionSecondary);
      const offsets = [
        brick.x * BRICK_CELLS - 1,
        brick.y * BRICK_CELLS - 1,
        brick.z * BRICK_CELLS - 1,
      ];
      for (let i = 0; i < count; i++) {
        coords[i] = ((coords[i] + 1) * (BRICK_NODES / 2) + offsets[i % 3]) * this.spacing;
      }
      positions.push(coords);
      normals.push(polygonizer.normalArray.slice(0, count));
      state.push(polygonizer.colorArray.slice(0, count));
      length += count;
    }
    return {
      positions: stitch(positions, length),
      normals: stitch(normals, length),
      state: stitch(state, length),
      velocity: stitch(velocity, length),
      skin: this.crustReference ? stitch(skin, (length / 3) * 4) : undefined,
      mercurySkin: this.mercuryCoordinates ? stitch(mercurySkin, length) : undefined,
      motionBinding: this.motion ? stitch(motionBinding, length) : undefined,
      motionOrigin: this.motion
        ? stitch(motionOrigin, this.secondaryMotion ? (length / 3) * 4 : length)
        : undefined,
      motionSecondary: this.secondaryMotion ? stitch(motionSecondary, (length / 3) * 4) : undefined,
    };
  }

  private findBricks(positions: Float32Array) {
    const bricks = new Map<string, Brick>();
    const h = this.support;
    for (let i = 0; i < this.weights.length; i++) {
      const x = positions[i * 3] / this.spacing;
      const y = positions[i * 3 + 1] / this.spacing;
      const z = positions[i * 3 + 2] / this.spacing;
      const minBrick = (coordinate: number) =>
        Math.ceil((Math.ceil(coordinate - h) - BRICK_CELLS - 1) / BRICK_CELLS);
      const maxBrick = (coordinate: number) =>
        Math.floor((Math.floor(coordinate + h) + 1) / BRICK_CELLS);
      const xEnd = maxBrick(x),
        yEnd = maxBrick(y),
        zEnd = maxBrick(z);
      for (let bz = minBrick(z); bz <= zEnd; bz++) {
        for (let by = minBrick(y); by <= yEnd; by++) {
          for (let bx = minBrick(x); bx <= xEnd; bx++) {
            const key = `${bx},${by},${bz}`;
            let brick = bricks.get(key);
            if (!brick) {
              brick = { x: bx, y: by, z: bz, candidates: [], upperBound: 0 };
              bricks.set(key, brick);
            }
            brick.candidates.push(i);
            brick.upperBound += this.weights[i];
          }
        }
      }
    }
    return bricks;
  }

  private fillBrick(brick: Brick, input: ImpactDensityInput) {
    const { field, palette } = this.polygonizer;
    this.polygonizer.reset();
    this.heat.fill(0);
    this.iron.fill(0);
    this.velocity.fill(0);
    const { crustVolume, crustCoordinates, crustReference, mercuryCoordinates, motion, secondaryMotion } = this;
    motion?.weights.fill(0);
    secondaryMotion?.weights.fill(0);
    crustVolume?.fill(0);
    crustCoordinates?.fill(0);
    mercuryCoordinates?.fill(0);
    const h = this.support;
    const supportSquared = h * h;
    const x0 = brick.x * BRICK_CELLS - 1;
    const y0 = brick.y * BRICK_CELLS - 1;
    const z0 = brick.z * BRICK_CELLS - 1;
    let reachesSurface = false;

    for (const i of brick.candidates) {
      const x = input.positions[3 * i] / this.spacing - x0;
      const y = input.positions[3 * i + 1] / this.spacing - y0;
      const z = input.positions[3 * i + 2] / this.spacing - z0;
      const xEnd = Math.min(BRICK_NODES - 1, Math.floor(x + h));
      const yEnd = Math.min(BRICK_NODES - 1, Math.floor(y + h));
      const zEnd = Math.min(BRICK_NODES - 1, Math.floor(z + h));
      const xStart = Math.max(0, Math.ceil(x - h));
      const yStart = Math.max(0, Math.ceil(y - h));
      const warmth = input.heat[i];
      const material = this.materials[i];
      const isIron = impactMaterialIsIron(material);
      const isCrust = impactMaterialIsCrust(material);
      const surfaceCoordinates = mercuryCoordinates && impactMaterialOrigin(material) === 1
        ? mercuryCoordinates
        : crustCoordinates;
      const weight = this.weights[i];
      const vx = input.velocities?.[3 * i] ?? 0;
      const vy = input.velocities?.[3 * i + 1] ?? 0;
      const vz = input.velocities?.[3 * i + 2] ?? 0;
      for (let nz = Math.max(0, Math.ceil(z - h)); nz <= zEnd; nz++) {
        const dz = (nz - z) ** 2;
        for (let ny = yStart; ny <= yEnd; ny++) {
          const dyz = (ny - y) ** 2 + dz;
          const row = (nz * BRICK_NODES + ny) * BRICK_NODES;
          for (let nx = xStart; nx <= xEnd; nx++) {
            const r2 = (nx - x) ** 2 + dyz;
            if (r2 >= supportSquared) continue;
            const q = (2 * Math.sqrt(r2)) / h;
            const contribution =
              weight * (q < 1 ? 1 - 1.5 * q * q + 0.75 * q ** 3 : 0.25 * (2 - q) ** 3);
            const cell = row + nx;
            if (motion) {
              if (contribution > motion.weights[cell]) {
                if (secondaryMotion) {
                  secondaryMotion.weights[cell] = motion.weights[cell];
                  secondaryMotion.particles[cell] = motion.particles[cell];
                }
                motion.weights[cell] = contribution;
                motion.particles[cell] = i;
              } else if (secondaryMotion && contribution > secondaryMotion.weights[cell]) {
                secondaryMotion.weights[cell] = contribution;
                secondaryMotion.particles[cell] = i;
              }
            }
            field[cell] += contribution;
            if (field[cell] >= IMPACT_SURFACE_FILL) reachesSurface = true;
            this.heat[cell] += warmth * contribution;
            if (isIron) this.iron[cell] += contribution;
            this.velocity[3 * cell] += vx * contribution;
            this.velocity[3 * cell + 1] += vy * contribution;
            this.velocity[3 * cell + 2] += vz * contribution;
            if (isCrust && crustVolume) crustVolume[cell] += contribution;
            if ((isCrust || mercuryCoordinates) && surfaceCoordinates && crustReference) {
              const skin = 4 * cell;
              surfaceCoordinates[skin] += crustReference[3 * i] * contribution;
              surfaceCoordinates[skin + 1] += crustReference[3 * i + 1] * contribution;
              surfaceCoordinates[skin + 2] += crustReference[3 * i + 2] * contribution;
              if (mercuryCoordinates || material === 5) surfaceCoordinates[skin + 3] += contribution;
            }
          }
        }
      }
    }

    if (!reachesSurface) return false;
    for (let i = 0; i < field.length; i++) {
      if (field[i] === 0) continue;
      palette[i * 3] = this.heat[i] / field[i];
      palette[i * 3 + 1] = this.iron[i] / field[i];
      if (crustVolume) palette[i * 3 + 2] = crustVolume[i] / field[i];
    }
    return true;
  }

  private sampleAttributes(coords: Float32Array, { positions, heat }: ImpactDensityInput) {
    const field = this.polygonizer.field;
    const velocity = new Float32Array(coords.length);
    const { crustVolume, crustCoordinates, mercuryCoordinates, motion, secondaryMotion } = this;
    const skin = crustCoordinates && new Float32Array((coords.length / 3) * 4);
    const mercurySkin = mercuryCoordinates && new Float32Array(coords.length);
    const motionBinding = motion && new Float32Array(coords.length);
    const originStride = secondaryMotion ? 4 : 3;
    const motionOrigin = motion && new Float32Array((coords.length / 3) * originStride);
    const motionSecondary = secondaryMotion && new Float32Array((coords.length / 3) * 4);
    for (let i = 0; i < coords.length; i += 3) {
      // Marching Cubes emits vertices along grid edges. Interpolate occupied
      // volume and volume-weighted motion with the same edge fraction.
      const x = ((coords[i] + 1) * BRICK_NODES) / 2;
      const y = ((coords[i + 1] + 1) * BRICK_NODES) / 2;
      const z = ((coords[i + 2] + 1) * BRICK_NODES) / 2;
      const ix = Math.round(x);
      const iy = Math.round(y);
      const iz = Math.round(z);
      const dx = Math.abs(x - ix);
      const dy = Math.abs(y - iy);
      const dz = Math.abs(z - iz);
      let a = (iz * BRICK_NODES + iy) * BRICK_NODES + ix;
      let step: number;
      let fraction: number;
      if (dx >= dy && dx >= dz) {
        step = 1;
        a += Math.floor(x) - ix;
        fraction = x - Math.floor(x);
      } else if (dy >= dz) {
        step = BRICK_NODES;
        a += (Math.floor(y) - iy) * step;
        fraction = y - Math.floor(y);
      } else {
        step = BRICK_NODES ** 2;
        a += (Math.floor(z) - iz) * step;
        fraction = z - Math.floor(z);
      }
      const b = a + step;
      const weightA = 1 - fraction;
      const volume = field[a] * weightA + field[b] * fraction;
      const vertex = (i / 3) * 4;
      const origin = (i / 3) * originStride;
      if (motion && motionBinding && motionOrigin) {
        const massA = motion.weights[a] * weightA;
        const massB = motion.weights[b] * fraction;
        const first = massA > 0 ? motion.particles[a] : motion.particles[b];
        const second = massB > 0 ? motion.particles[b] : first;
        const primaryMass = massA + massB;
        const blend = primaryMass > 0 ? massB / primaryMass : 0;
        motionBinding[i] = first;
        motionBinding[i + 1] = second;
        motionBinding[i + 2] = blend;
        let third = first, fourth = second, secondaryBlend = 0, secondaryShare = 0;
        if (secondaryMotion && motionSecondary) {
          const extraA = secondaryMotion.weights[a] * weightA;
          const extraB = secondaryMotion.weights[b] * fraction;
          const secondaryMass = extraA + extraB;
          if (secondaryMass > 0) {
            third = extraA > 0 ? secondaryMotion.particles[a] : secondaryMotion.particles[b];
            fourth = extraB > 0 ? secondaryMotion.particles[b] : third;
            secondaryBlend = extraB / secondaryMass;
            secondaryShare = secondaryMass / (primaryMass + secondaryMass);
          }
          motionSecondary[vertex] = third;
          motionSecondary[vertex + 1] = fourth;
          motionSecondary[vertex + 2] = secondaryBlend;
          motionSecondary[vertex + 3] = secondaryShare;
          const primaryHeat = heat[first] * (1 - blend) + heat[second] * blend;
          const extraHeat = heat[third] * (1 - secondaryBlend) + heat[fourth] * secondaryBlend;
          motionOrigin[origin + 3] = primaryHeat * (1 - secondaryShare) + extraHeat * secondaryShare;
        }
        for (let axis = 0; axis < 3; axis++) {
          const primary = positions[first * 3 + axis] * (1 - blend) + positions[second * 3 + axis] * blend;
          const secondary = positions[third * 3 + axis] * (1 - secondaryBlend) + positions[fourth * 3 + axis] * secondaryBlend;
          motionOrigin[origin + axis] = primary * (1 - secondaryShare) + secondary * secondaryShare;
        }
      }
      for (let axis = 0; axis < 3; axis++) {
        velocity[i + axis] =
          (this.velocity[a * 3 + axis] * weightA + this.velocity[b * 3 + axis] * fraction) / volume;
      }
      if (skin && crustCoordinates && mercurySkin && mercuryCoordinates) {
        const venus = crustCoordinates[a * 4 + 3] * weightA + crustCoordinates[b * 4 + 3] * fraction;
        const mercury = mercuryCoordinates[a * 4 + 3] * weightA + mercuryCoordinates[b * 4 + 3] * fraction;
        for (let axis = 0; axis < 3; axis++) {
          if (venus > 0) skin[vertex + axis] =
            (crustCoordinates[a * 4 + axis] * weightA + crustCoordinates[b * 4 + axis] * fraction) / venus;
          if (mercury > 0) mercurySkin[i + axis] =
            (mercuryCoordinates[a * 4 + axis] * weightA + mercuryCoordinates[b * 4 + axis] * fraction) / mercury;
        }
        skin[vertex + 3] = mercury / volume;
      } else if (skin && crustVolume && crustCoordinates) {
        const crust = crustVolume[a] * weightA + crustVolume[b] * fraction;
        if (crust > 0) {
          for (let channel = 0; channel < 4; channel++) {
            skin[vertex + channel] =
              (crustCoordinates[a * 4 + channel] * weightA +
                crustCoordinates[b * 4 + channel] * fraction) /
              crust;
          }
        }
      }
    }
    return { velocity, skin, mercurySkin, motionBinding, motionOrigin, motionSecondary };
  }

  dispose() {
    this.polygonizer.geometry.dispose();
    this.polygonizerMaterial.dispose();
  }
}
