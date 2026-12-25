import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Group,
  MathUtils,
  Mesh,
  Points,
  Vector3,
} from "three";

import {
  createImpactEmberMaterial,
  createImpactFlowMaterial,
  createImpactVaporMaterial,
  IMPACT_VOLUME_KNOTS,
} from "./mercuryImpactMaterials";
import type { MercuryImpactFrame } from "./mercuryImpactModel";

const TAU = 2 * Math.PI;
const RINGS = 84;
const SIDES = 14;

interface Strand {
  path: number;
  offset: number;
  breadth: number;
  depth: number;
  strength: number;
  twist: number;
}

const strands: readonly Strand[] = [
  { path: 0, offset: -0.07, breadth: 0.61, depth: 0.65, strength: 0.91, twist: 1.2 },
  { path: 0, offset: 0.24, breadth: 0.3, depth: 0.71, strength: 1.56, twist: 3.4 },
  { path: 0, offset: -0.33, breadth: 0.27, depth: 0.86, strength: 1.12, twist: 4.7 },
  { path: 1, offset: 0.08, breadth: 0.71, depth: 0.51, strength: 0.99, twist: 0.7 },
  { path: 1, offset: -0.47, breadth: 0.24, depth: 0.71, strength: 1.52, twist: 4.1 },
  { path: 1, offset: 0.4, breadth: 0.33, depth: 0.76, strength: 1.32, twist: 5.7 },
  { path: 1, offset: 0.61, breadth: 0.17, depth: 0.88, strength: 1.2, twist: 7.9 },
  { path: 2, offset: 0, breadth: 0.87, depth: 1.1, strength: 1.6, twist: 1.6 },
];

function createStrand(spec: Strand) {
  const count = (RINGS + 1) * (SIDES + 1);
  const position = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
  const normal = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
  const uv = new BufferAttribute(new Float32Array(count * 2), 2);
  const indices: number[] = [];
  for (let ring = 0; ring <= RINGS; ring++) {
    for (let side = 0; side <= SIDES; side++) {
      const index = ring * (SIDES + 1) + side;
      uv.setXY(index, ring / RINGS, side / SIDES);
      if (ring < RINGS && side < SIDES) {
        const followingRing = index + SIDES + 1;
        indices.push(index, index + 1, followingRing, index + 1, followingRing + 1, followingRing);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position", position);
  geometry.setAttribute("normal", normal);
  geometry.setAttribute("uv", uv);
  const mesh = new Mesh(geometry, createImpactFlowMaterial(spec.path, spec.twist));
  mesh.frustumCulled = false;
  return { mesh, spec, position, normal };
}

function cubic(a: number, b: number, c: number, d: number, t: number) {
  const m0 = 0.5 * (c - a);
  const m1 = 0.5 * (d - b);
  return ((2 * b - 2 * c + m0 + m1) * t + 3 * c - 3 * b - 2 * m0 - m1) * t * t + m0 * t + b;
}

function sampleWake(knots: Vector3[], u: number, output: Vector3) {
  const t = MathUtils.clamp(u, 0, 1) * 3;
  const section = Math.min(2, Math.floor(t));
  const a = knots[Math.max(0, section - 1)];
  const b = knots[section];
  const c = knots[section + 1];
  const d = knots[Math.min(3, section + 2)];
  const fraction = t - section;
  return output.set(
    cubic(a.x, b.x, c.x, d.x, fraction),
    cubic(a.y, b.y, c.y, d.y, fraction),
    Math.max(0, cubic(a.z, b.z, c.z, d.z, fraction)),
  );
}

function createSparks() {
  let seed = 0x31a558;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const embers = Array.from({ length: 1_800 }, () => ({
    path: random() < 0.29 ? 0 : 1,
    along: random(),
    drift: random(),
    angle: random() * TAU,
    radius: Math.sqrt(random()),
    brightness: 0.19 + random() ** 2.8 * 0.81,
  }));
  const count = embers.length;
  const position = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
  const glow = new BufferAttribute(new Float32Array(count), 1).setUsage(DynamicDrawUsage);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", position);
  geometry.setAttribute("brightness", glow);
  geometry.setAttribute(
    "scale",
    new BufferAttribute(
      Float32Array.from(embers, ({ brightness }) => 0.014 + 0.113 * brightness ** 2.7),
      1,
    ),
  );
  const points = new Points(geometry, createImpactEmberMaterial());
  points.frustumCulled = false;
  points.renderOrder = 20;
  return { points, embers, position, glow };
}

export class MercuryImpactEjecta {
  readonly root = new Group();
  private readonly ribbons = strands.map(createStrand);
  private readonly sparks = createSparks();
  private readonly vapor = new Mesh(new BoxGeometry(1, 1, 1), createImpactVaporMaterial());
  private readonly volumeKnot = new Vector3();
  private readonly samples = Array.from({ length: 3 }, () =>
    Array.from({ length: RINGS + 1 }, () => new Vector3()),
  );
  private readonly emberCenter = new Vector3();
  private readonly emberTangent = new Vector3();

  constructor() {
    this.vapor.renderOrder = 3;
    this.vapor.frustumCulled = false;
    this.root.add(this.vapor, ...this.ribbons.map(({ mesh }) => mesh), this.sparks.points);
  }

  update(frame: MercuryImpactFrame, progress: number) {
    this.root.visible = frame.wakeEnergy > 0;
    if (!this.root.visible) return;
    this.updateVapor(frame, progress);
    this.samples.forEach((wake, path) => {
      wake.forEach((point, index) => sampleWake(frame.wakes[path], index / RINGS, point));
    });

    for (const { mesh, spec, position, normal } of this.ribbons) {
      const lateFade = MathUtils.smoothstep(progress, 0.7, 1);
      const cooling = spec.path === 0 ? 0.31 : spec.path === 1 ? 0.6 : 0.22;
      const pathEnergy = Math.min(1, frame.wakeEnergy * 1.65) * (1 - cooling * lateFade);
      mesh.material.uniforms.pace.value = progress;
      mesh.material.uniforms.strength.value = pathEnergy * spec.strength;
      mesh.renderOrder = 5 + spec.path;
      const samples = this.samples[spec.path];
      for (let ring = 0; ring <= RINGS; ring++) {
        const point = samples[ring];
        const from = samples[Math.max(0, ring - 1)];
        const to = samples[Math.min(RINGS, ring + 1)];
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const length = Math.hypot(dx, dy) || 1;
        const nx = -dy / length;
        const ny = dx / length;
        const u = ring / RINGS;
        const curl = spec.twist + u * (4.8 + spec.twist * 0.32) - progress * (3 + spec.twist);
        const eddy = MathUtils.smoothstep(u, 0.4, 0.74);
        const coiling = u * (8.5 + 13.0 * eddy) - progress * (4 + spec.twist) + spec.twist;
        const offset = point.z * spec.offset * (0.48 + 0.59 * Math.cos(coiling));
        const centerDepth =
          point.z * (0.15 * Math.sin(curl) + 0.66 * spec.offset * Math.sin(coiling));
        const radius = Math.max(0.001, point.z * spec.breadth);
        for (let side = 0; side <= SIDES; side++) {
          const index = ring * (SIDES + 1) + side;
          const angle = (side / SIDES) * TAU;
          const turbulence =
            1 + 0.11 * Math.sin(curl + angle * 3) + 0.065 * Math.cos(curl * 2 + angle * 5);
          const across = Math.cos(angle);
          const depth = Math.sin(angle);
          const sideOffset = offset + radius * across * turbulence;
          position.setXYZ(
            index,
            point.x + sideOffset * nx,
            point.y + sideOffset * ny,
            centerDepth + radius * depth * turbulence * spec.depth,
          );
          normal.setXYZ(index, nx * across, ny * across, depth / spec.depth);
        }
      }
      position.needsUpdate = true;
      normal.needsUpdate = true;
    }

    const { points, embers, position, glow } = this.sparks;
    points.material.uniforms.fade.value = Math.min(1, frame.wakeEnergy * 1.7);
    embers.forEach((fragment, i) => {
      const { along, drift, angle, radius, brightness, path } = fragment;
      const u = Math.min(1, along + (progress - 0.35) * drift * 0.44);
      const wake = frame.wakes[path];
      const center = sampleWake(wake, u, this.emberCenter);
      const tangent = sampleWake(wake, u < 0.98 ? u + 0.02 : u - 0.02, this.emberTangent).sub(
        center,
      );
      const length = Math.hypot(tangent.x, tangent.y) || 1;
      const twist = angle + progress * (3 + drift * 5) + u * 3.4;
      const edge = center.z * radius;
      const cross = Math.cos(twist) * edge;
      position.setXYZ(
        i,
        center.x - (tangent.y / length) * cross,
        center.y + (tangent.x / length) * cross,
        Math.sin(twist) * edge * 0.9,
      );
      const taper = MathUtils.smoothstep(u, 0.03, 0.15) * (1 - MathUtils.smoothstep(u, 0.9, 1));
      glow.setX(i, brightness * taper * (0.75 + 0.25 * Math.sin(twist * 1.4)));
    });
    position.needsUpdate = true;
    glow.needsUpdate = true;
  }

  private updateVapor(frame: MercuryImpactFrame, progress: number) {
    const { low, high, targetWake, silicateWake, pace, energy } = this.vapor.material.uniforms;
    const min = low.value as Vector3;
    const max = high.value as Vector3;
    min.set(Infinity, Infinity, Infinity);
    max.set(-Infinity, -Infinity, -Infinity);
    for (let path = 0; path < 2; path++) {
      const wake = frame.wakes[path];
      const volume = path === 0 ? targetWake.value : silicateWake.value;
      for (let i = 0; i < IMPACT_VOLUME_KNOTS; i++) {
        const u = i / (IMPACT_VOLUME_KNOTS - 1);
        const point = sampleWake(wake, u, this.volumeKnot);
        const depth = point.z * 0.11 * Math.sin(u * 7 - progress * 5 + path * 2);
        volume[i].set(point.x, point.y, depth, point.z);
        const margin = 1.38 * point.z + 0.025;
        min.x = Math.min(min.x, point.x - margin);
        min.y = Math.min(min.y, point.y - margin);
        min.z = Math.min(min.z, depth - margin);
        max.x = Math.max(max.x, point.x + margin);
        max.y = Math.max(max.y, point.y + margin);
        max.z = Math.max(max.z, depth + margin);
      }
    }
    this.vapor.position.copy(min).lerp(max, 0.5);
    this.vapor.scale.copy(max).sub(min);
    pace.value = progress;
    energy.value = frame.wakeEnergy;
  }

  setPixelScale(scale: number) {
    this.sparks.points.material.uniforms.pixelScale.value = scale;
  }

  dispose() {
    for (const { mesh } of this.ribbons) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.sparks.points.geometry.dispose();
    this.sparks.points.material.dispose();
    this.vapor.geometry.dispose();
    this.vapor.material.dispose();
  }
}
