import { impactMotionTangent, type MercuryImpactRun } from "./mercuryImpactPhysics";

export const DEBRIS_FLIGHT_HOURS = 2;
const STEPS_PER_HOUR = 40;
const EARTH_RADIUS_KM = 6371;
const GM = (398_600.44 * 3600 ** 2) / EARTH_RADIUS_KM ** 3;

export interface ImpactDebrisSeeds {
  bodies: Array<{ position: number[]; velocity: number[]; radius: number; mass: number }>;
  positions: Float64Array;
  velocities: Float64Array;
  heat: Float32Array;
  particleMass?: Float64Array;
}

interface ImpactAccretion {
  bodyFrames: Float64Array;
  finalMass: Float64Array;
  finalVelocity: Float64Array;
  capturedBy: Int8Array;
}

export function impactEndVelocities(run: MercuryImpactRun) {
  const { particleCount, frameCount, positionScale, snapshotHours } = run.metadata;
  if (!snapshotHours) throw new Error("Missing SPH sample times for debris flight");
  const dt = snapshotHours[frameCount - 1] - snapshotHours[frameCount - 2];
  const previousDt =
    frameCount >= 3 ? snapshotHours[frameCount - 2] - snapshotHours[frameCount - 3] : dt;
  const stride = particleCount * 3;
  const start = stride * (frameCount - 1);
  return Float64Array.from({ length: stride }, (_, index) => {
    const offset = start + index;
    const a = run.positions[offset];
    const b = run.positions[offset - stride];
    const c = frameCount >= 3 ? run.positions[offset - 2 * stride] : 2 * b - a;
    const recent = (a - b) / dt;
    const previous = (b - c) / previousDt;
    return (recent + (dt / (dt + previousDt)) * (recent - previous)) / positionScale;
  });
}

export function impactDebrisSeeds(run: MercuryImpactRun, radii: readonly number[]): ImpactDebrisSeeds {
  const { particleCount, frameCount, positionScale } = run.metadata;
  if (!run.masses) throw new Error("Missing SPH particle masses for debris flight");
  const endVelocities = impactEndVelocities(run);
  const stride = particleCount * 3;
  const start = stride * (frameCount - 1);
  const bodies = radii.map((radius) => ({
    position: [0, 0, 0],
    velocity: [0, 0, 0],
    radius,
    mass: 0,
  }));
  const positions: number[] = [];
  const velocities: number[] = [];
  const heat: number[] = [];
  const debrisMass = run.metadata.version === 5 ? [] as number[] : undefined;
  for (let i = 0; i < particleCount; i++) {
    const body = bodies[run.fate[i]];
    const mass = run.masses[i];
    if (body) body.mass += mass;
    else {
      heat.push((run.heat?.[particleCount * (frameCount - 1) + i] ?? 0) / 255);
      debrisMass?.push(mass);
    }
    for (let axis = 0; axis < 3; axis++) {
      const offset = start + i * 3 + axis;
      const position = run.positions[offset] / positionScale;
      const velocity = endVelocities[i * 3 + axis];
      if (body) {
        body.position[axis] += position * mass;
        body.velocity[axis] += velocity * mass;
      } else {
        positions.push(position);
        velocities.push(velocity);
      }
    }
  }
  for (const body of bodies) {
    if (body.mass === 0) continue;
    body.position = body.position.map((value) => value / body.mass);
    body.velocity = body.velocity.map((value) => value / body.mass);
  }
  return {
    bodies,
    positions: Float64Array.from(positions),
    velocities: Float64Array.from(velocities),
    heat: Float32Array.from(heat),
    particleMass: debrisMass && Float64Array.from(debrisMass),
  };
}

export function integrateImpactDebris(
  seeds: ImpactDebrisSeeds,
  durationHours = DEBRIS_FLIGHT_HOURS,
  guide?: ImpactAccretion,
) {
  const steps = Math.max(1, Math.ceil(durationHours * STEPS_PER_HOUR));
  const stepHours = durationHours / steps;
  const { bodies, heat, particleMass } = seeds;
  const stride = seeds.positions.length;
  const positions = seeds.positions.slice();
  const velocities = seeds.velocities.slice();
  const frames = new Float32Array((steps + 1) * stride);
  const stop = new Float32Array(stride / 3).fill(Infinity);
  const center = new Float64Array(bodies.length * 3);
  const followingCenter = new Float64Array(center.length);
  const masses = Float64Array.from(bodies, ({ mass }) => mass);
  const dynamic: ImpactAccretion | undefined = particleMass && {
    bodyFrames: new Float64Array((steps + 1) * center.length),
    finalMass: masses,
    finalVelocity: Float64Array.from(bodies.flatMap(({ velocity }) => velocity)),
    capturedBy: new Int8Array(particleMass.length).fill(-1),
  };
  const bodyVelocity = dynamic?.finalVelocity;
  const halfMu = stepHours * 0.5 * GM;
  const updateCenters = (hours: number, output: Float64Array) => {
    bodies.forEach((body, i) =>
      body.position.forEach((value, axis) => {
        output[3 * i + axis] = value + body.velocity[axis] * hours;
      }),
    );
  };
  const kickBodies = (at: Float64Array) => {
    if (!bodyVelocity) return;
    for (let a = 0; a < bodies.length; a++) {
      for (let b = a + 1; b < bodies.length; b++) {
        const left = 3 * a, right = 3 * b;
        const dx = at[right] - at[left], dy = at[right + 1] - at[left + 1], dz = at[right + 2] - at[left + 2];
        const minRadius = bodies[a].radius + bodies[b].radius;
        const r2 = Math.max(dx * dx + dy * dy + dz * dz, minRadius * minRadius, 1e-10);
        const force = halfMu / (r2 * Math.sqrt(r2));
        bodyVelocity[left] += force * masses[b] * dx;
        bodyVelocity[left + 1] += force * masses[b] * dy;
        bodyVelocity[left + 2] += force * masses[b] * dz;
        bodyVelocity[right] -= force * masses[a] * dx;
        bodyVelocity[right + 1] -= force * masses[a] * dy;
        bodyVelocity[right + 2] -= force * masses[a] * dz;
      }
    }
  };
  const kick = (index: number, at: Float64Array) => {
    for (const [body, { radius }] of bodies.entries()) {
      const mass = masses[body];
      if (!mass) continue;
      const j = body * 3;
      const dx = at[j] - positions[index];
      const dy = at[j + 1] - positions[index + 1];
      const dz = at[j + 2] - positions[index + 2];
      const r2 = Math.max(dx * dx + dy * dy + dz * dz, radius * radius, 1e-10);
      const impulse = halfMu / (r2 * Math.sqrt(r2));
      velocities[index] += dx * impulse * mass;
      velocities[index + 1] += dy * impulse * mass;
      velocities[index + 2] += dz * impulse * mass;
      if (bodyVelocity && particleMass) {
        const backReaction = impulse * particleMass[index / 3];
        bodyVelocity[j] -= dx * backReaction;
        bodyVelocity[j + 1] -= dy * backReaction;
        bodyVelocity[j + 2] -= dz * backReaction;
      }
    }
  };
  frames.set(positions);
  updateCenters(0, center);
  dynamic?.bodyFrames.set(center);
  for (let step = 1; step <= steps; step++) {
    if (bodyVelocity) {
      kickBodies(center);
      for (let i = 0; i < stride; i += 3) {
        if (!Number.isFinite(stop[i / 3])) kick(i, center);
      }
      for (let i = 0; i < center.length; i++) followingCenter[i] = center[i] + bodyVelocity[i] * stepHours;
    } else if (guide) {
      // Detached polygon clumps are massless proxies; their motion shares the
      // same already integrated moving surfaces as the physical particles.
      followingCenter.set(guide.bodyFrames.subarray(step * center.length, (step + 1) * center.length));
    } else updateCenters(step * stepHours, followingCenter);
    for (let i = 0; i < stride; i += 3) {
      if (Number.isFinite(stop[i / 3])) continue;
      if (!bodyVelocity) kick(i, center);
      const x = positions[i],
        y = positions[i + 1],
        z = positions[i + 2];
      const dx = velocities[i] * stepHours,
        dy = velocities[i + 1] * stepHours,
        dz = velocities[i + 2] * stepHours;
      let fraction = 1;
      let accretor = -1;
      for (const [body, { radius }] of bodies.entries()) {
        if (!masses[body]) continue;
        const j = body * 3;
        const rx = x - center[j],
          ry = y - center[j + 1],
          rz = z - center[j + 2];
        const vx = dx - followingCenter[j] + center[j];
        const vy = dy - followingCenter[j + 1] + center[j + 1];
        const vz = dz - followingCenter[j + 2] + center[j + 2];
        const a = vx * vx + vy * vy + vz * vz;
        const b = rx * vx + ry * vy + rz * vz;
        const c = rx * rx + ry * ry + rz * rz - radius * radius;
        const discriminant = b * b - a * c;
        const cross = c <= 0 ? 0
          : a > 0 && b < 0 && discriminant >= 0 ? c / (-b + Math.sqrt(discriminant)) : 1;
        if (cross < fraction) {
          fraction = cross;
          accretor = body;
        }
      }
      positions[i] = x + dx * fraction;
      positions[i + 1] = y + dy * fraction;
      positions[i + 2] = z + dz * fraction;
      if (accretor !== -1) {
        stop[i / 3] = step - 1 + fraction;
        if (dynamic && bodyVelocity && particleMass) {
          const incoming = particleMass[i / 3];
          const combined = masses[accretor] + incoming;
          const j = accretor * 3;
          for (let axis = 0; axis < 3; axis++)
            bodyVelocity[j + axis] += (velocities[i + axis] - bodyVelocity[j + axis]) * incoming / combined;
          masses[accretor] = combined;
          dynamic.capturedBy[i / 3] = accretor;
        }
      } else if (!bodyVelocity) kick(i, followingCenter);
    }
    if (bodyVelocity) {
      kickBodies(followingCenter);
      for (let i = 0; i < stride; i += 3) {
        if (!Number.isFinite(stop[i / 3])) kick(i, followingCenter);
      }
    }
    frames.set(positions, step * stride);
    center.set(followingCenter);
    dynamic?.bodyFrames.set(center, step * center.length);
  }
  return { frames, stop, heat, bodies, steps, accretion: dynamic };
}

export type ImpactDebrisFlight = ReturnType<typeof integrateImpactDebris>;

export function sampleImpactDebrisBody(
  flight: ImpactDebrisFlight,
  fraction: number,
  body: number,
  target: { set(x: number, y: number, z: number): unknown },
) {
  const frames = flight.accretion?.bodyFrames;
  if (!frames) return false;
  const frame = Math.min(flight.steps, Math.max(0, fraction * flight.steps));
  const first = Math.min(Math.floor(frame), flight.steps - 1);
  const stride = 3 * flight.bodies.length;
  const start = first * stride + 3 * body;
  const t = frame - first;
  const axis = (i: number) => frames[start + i] * (1 - t) + frames[start + stride + i] * t;
  target.set(axis(0), axis(1), axis(2));
  return true;
}

export function sampleImpactDebris(
  flight: Pick<ImpactDebrisFlight, "frames" | "stop" | "steps">,
  fraction: number,
  positions: Float32Array,
  activity: Float32Array,
) {
  const frame = Math.min(flight.steps, Math.max(0, fraction * flight.steps));
  const first = Math.min(Math.floor(frame), flight.steps - 1);
  const stride = positions.length;
  for (let i = 0; i < activity.length; i++) {
    const stop = flight.stop[i];
    activity[i] = frame <= stop ? 1 : 0;
    const t = Math.min(1, (frame - first) / Math.max(1e-6, Math.min(1, stop - first)));
    const useTangents = stop >= first + 2;
    for (let axis = 0; axis < 3; axis++) {
      const offset = first * stride + i * 3 + axis;
      const a = flight.frames[offset];
      const b = flight.frames[offset + stride];
      const chord = b - a;
      let position = a + chord * t;
      if (useTangents) {
        // Avoid velocity jumps at stored frames without overshooting a turning point.
        const before = first === 0 ? chord : a - flight.frames[offset - stride];
        const after = first + 2 > flight.steps ? chord : flight.frames[offset + 2 * stride] - b;
        position += t * (1 - t) * (
          (1 - t) * (impactMotionTangent(before, chord) - chord) +
          t * (chord - impactMotionTangent(chord, after))
        );
      }
      positions[i * 3 + axis] = position;
    }
  }
}
