import {
  remnantVolumeMorph,
  type impactEvolutionSeeds,
} from "../../features/solar/mercuryImpactEvolution";
import type { ImpactDensityGeometry } from "./mercuryImpactDensityField";

type RemnantSurface = Pick<ImpactDensityGeometry, "positions" | "normals" | "state">;

export function splitRemnantSurface(surface: RemnantSurface) {
  const { positions, normals, state } = surface;
  const triangles = positions.length / 9;
  const parent = Int32Array.from({ length: triangles }, (_, i) => i);
  const owners = new Map<string, number>();
  const root = (triangle: number) => {
    while (parent[triangle] !== triangle) {
      parent[triangle] = parent[parent[triangle]];
      triangle = parent[triangle];
    }
    return triangle;
  };
  for (let triangle = 0; triangle < triangles; triangle++) {
    for (let j = triangle * 9; j < triangle * 9 + 9; j += 3) {
      const key = `${Math.round(positions[j] * 1e5)},${Math.round(positions[j + 1] * 1e5)},${Math.round(positions[j + 2] * 1e5)}`;
      const owner = owners.get(key);
      if (owner === undefined) owners.set(key, triangle);
      else parent[root(triangle)] = root(owner);
    }
  }
  const groups = new Map<number, number[]>();
  for (let i = 0; i < triangles; i++) {
    const key = root(i);
    const group = groups.get(key);
    if (group) group.push(i);
    else groups.set(key, [i]);
  }
  if (groups.size <= 1) return [surface];
  return [...groups.values()]
    .map((group) => {
      const part = {
        positions: new Float32Array(group.length * 9),
        normals: new Float32Array(group.length * 9),
        state: new Float32Array(group.length * 9),
      };
      group.forEach((i, j) => {
        part.positions.set(positions.subarray(i * 9, i * 9 + 9), j * 9);
        part.normals.set(normals.subarray(i * 9, i * 9 + 9), j * 9);
        part.state.set(state.subarray(i * 9, i * 9 + 9), j * 9);
      });
      return { part, radius: remnantVolumeMorph(part.positions, 1).sphereRadius };
    })
    .sort((a, b) => b.radius - a.radius)
    .map(({ part }) => part);
}

export function recenterDebrisClump(
  surface: RemnantSurface,
  seed: ReturnType<typeof impactEvolutionSeeds>[number],
) {
  const radius = remnantVolumeMorph(surface.positions, 1).sphereRadius;
  if (radius < 0.027) return;
  const center = [0, 0, 0];
  const velocity = [0, 0, 0];
  for (let i = 0; i < surface.positions.length; i++) center[i % 3] += surface.positions[i];
  for (let axis = 0; axis < 3; axis++) center[axis] /= surface.positions.length / 3;
  let weight = 0;
  let closest = 0;
  let minDistance = Infinity;
  const reach = 1.6 * radius;
  for (let i = 0; i < seed.masses.length; i++) {
    const distance = Math.hypot(
      seed.positions[i * 3] - center[0],
      seed.positions[i * 3 + 1] - center[1],
      seed.positions[i * 3 + 2] - center[2],
    );
    if (distance < minDistance) {
      minDistance = distance;
      closest = i;
    }
    if (distance >= reach) continue;
    const mass = seed.masses[i] * (1 - distance / reach) ** 2;
    for (let axis = 0; axis < 3; axis++) velocity[axis] += seed.velocities[i * 3 + axis] * mass;
    weight += mass;
  }
  for (let axis = 0; axis < 3; axis++) {
    velocity[axis] = weight > 0 ? velocity[axis] / weight : seed.velocities[closest * 3 + axis];
  }
  for (let i = 0; i < surface.positions.length; i++) surface.positions[i] -= center[i % 3];
  return { position: center.map((value, axis) => value + seed.center[axis]), velocity };
}
