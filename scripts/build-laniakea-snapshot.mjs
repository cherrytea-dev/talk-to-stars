import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const sourceDirectory = path.resolve(process.argv[2] ?? "/private/tmp/laniakea-cf4-audit");
const outputDirectory = path.resolve(process.argv[3] ?? "public/assets/laniakea-cf4");
const snapshotPath = path.resolve(
  process.argv[4] ?? "src/features/cosmology/data/laniakeaCf4.snapshot.json",
);
const basinPath = path.join(sourceDirectory, "CF4_new_128-z008_BoA.fits");
const densityPath = path.join(sourceDirectory, "CF4_new_64-z008_delta.fits");
const velocityPath = path.join(sourceDirectory, "CF4_new_64-z008_velocity.fits");
const HUBBLE_PARAMETER_H = 0.74;

const [basin, density, velocity] = await Promise.all([
  readFits(basinPath),
  readFits(densityPath),
  readFits(velocityPath),
]);
assertDimensions(basin, [128, 128, 128], "basin");
assertDimensions(density, [64, 64, 64], "density");
assertDimensions(velocity, [3, 64, 64, 64], "velocity");

const basinMask = new Uint8Array(128 ** 3);
const occupied = [];
for (let index = 0; index < basin.data.length; index += 1) {
  if (basin.data[index] !== 1) continue;
  basinMask[index] = 1;
  occupied.push(indexToCoordinates(index, 128));
}
if (occupied.length === 0) throw new Error("Laniakea basin label 1 is empty");

const lower = [0, 1, 2].map((axis) => Math.min(...occupied.map((point) => point[axis])));
const upper = [0, 1, 2].map((axis) => Math.max(...occupied.map((point) => point[axis])));
const side = Math.max(...upper.map((value, axis) => value - lower[axis] + 1)) + 8;
const centre = lower.map((value, axis) => (value + upper[axis]) / 2);
const cubeLower = centre.map((value) => clamp(Math.floor(value - side / 2), 0, 128 - side));
const cubeUpper = cubeLower.map((value) => value + side - 1);
const cubeCentre = cubeLower.map((value, axis) => (value + cubeUpper[axis]) / 2);
const displayExtentMpcH = (side * 1_000) / 128;

const boundaryBytes = buildBoundaryField(basinMask, cubeLower, cubeUpper);
const densityPayload = buildDensityPayload(basinMask, density.data, cubeCentre, side);
const velocityPayload = buildVelocityPayload(basinMask, velocity.data, cubeCentre, side);

await mkdir(outputDirectory, { recursive: true });
const assetBuffers = {
  boundary: Buffer.from(boundaryBytes),
  density: densityPayload.buffer,
  velocity: velocityPayload.buffer,
};
const assetPaths = Object.fromEntries(
  await Promise.all(
    Object.entries(assetBuffers).map(async ([name, buffer]) => {
      const assetPath = path.join(outputDirectory, `${name}.bin`);
      await writeFile(assetPath, buffer);
      return [
        name,
        {
          url: `/assets/laniakea-cf4/${name}.bin`,
          sha256: createHash("sha256").update(buffer).digest("hex"),
        },
      ];
    }),
  ),
);

const milkyWay = normalizedDisplayPosition([63.5, 63.5, 63.5], cubeCentre, side);
const snapshot = {
  schemaVersion: 1,
  snapshotId: "laniakea-cf4-ungrouped-z008-v1",
  generatedAt: new Date().toISOString().slice(0, 10),
  basin: {
    id: "laniakea",
    label: 1,
    name: "Laniakea",
    representation: "inferred-watershed",
    volumeMpcH3: 1_900_000,
  },
  frame: {
    name: "supergalactic",
    spatialAxisOrder: ["SGZ", "SGY", "SGX"],
    vectorComponentOrder: ["SGZ", "SGY", "SGX"],
    cubeSideMpcH: 1_000,
    watershedResolution: [128, 128, 128],
    fieldResolution: [64, 64, 64],
    hubbleParameterH: HUBBLE_PARAMETER_H,
  },
  attractor: {
    id: "great-attractor",
    name: "Great Attractor",
    supergalacticMpcH: [-62, -8, 39],
    status: "inferred",
  },
  display: {
    pointCount: densityPayload.pointCount,
    sourceVoxelCount: occupied.length,
    displayExtentMpcH: round(displayExtentMpcH, 1),
    milkyWay,
    densityLow: round(densityPayload.low, 5),
    densityHigh: round(densityPayload.high, 5),
    boundaryResolution: 64,
    boundaryScale: (64 * (side - 1)) / (63 * side),
    boundaryOffset: (64 * (side - 1)) / (63 * side) - (side - 1) / side,
    flowPointCount: velocityPayload.pointCount,
    flowPositionBytes: velocityPayload.positionBytes,
    flowOffsets: velocityPayload.offsets,
    flowSpeedLowKmS: round(velocityPayload.speedLow, 1),
    flowSpeedHighKmS: round(velocityPayload.speedHigh, 1),
    densityPositionBytes: densityPayload.positionBytes,
  },
  assets: assetPaths,
  rights: {
    status: "source-site-citation-request",
    note: "The public Cosmicflows download page requests citation but does not state a standard redistribution licence. This pack contains only a compact derived display representation.",
    sourceTermsUrl: "https://projets.ip2i.in2p3.fr/cosmicflows/",
  },
  sources: [
    {
      title:
        "Dynamic cosmography of the local Universe: Laniakea and five more watershed superclusters",
      url: "https://doi.org/10.1051/0004-6361/202346802",
      role: "watershed and attractor",
    },
    {
      title: "Gravity in the local Universe: Density and velocity fields using CosmicFlows-4",
      url: "https://doi.org/10.1051/0004-6361/202245331",
      role: "density and velocity reconstruction",
    },
    {
      title: "Cosmicflows public data release",
      url: "https://projets.ip2i.in2p3.fr/cosmicflows/",
      role: "public FITS grids",
    },
  ],
};
await mkdir(path.dirname(snapshotPath), { recursive: true });
await writeFile(snapshotPath, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(
  JSON.stringify(
    {
      snapshot: snapshotPath,
      pointCount: densityPayload.pointCount,
      flowPointCount: velocityPayload.pointCount,
      sourceVoxelCount: occupied.length,
      displayExtentMpcH: snapshot.display.displayExtentMpcH,
    },
    null,
    2,
  ),
);

async function readFits(filePath) {
  const bytes = await readFile(filePath);
  const values = {};
  let offset = 0;
  let ended = false;
  while (!ended) {
    const block = bytes.subarray(offset, offset + 2_880);
    if (block.length !== 2_880) throw new Error(`Incomplete FITS header: ${filePath}`);
    offset += 2_880;
    for (let cardOffset = 0; cardOffset < block.length; cardOffset += 80) {
      const card = block.toString("ascii", cardOffset, cardOffset + 80);
      const key = card.slice(0, 8).trim();
      if (key === "END") {
        ended = true;
        break;
      }
      if (card.slice(8, 10) === "= ") values[key] = card.slice(10, 30).trim();
    }
  }
  const bitpix = Number(values.BITPIX);
  const axisCount = Number(values.NAXIS);
  const fitsDimensions = Array.from({ length: axisCount }, (_, index) =>
    Number(values[`NAXIS${index + 1}`]),
  );
  const dimensions = fitsDimensions.reverse();
  const count = dimensions.reduce((total, value) => total * value, 1);
  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, bytes.byteLength - offset);
  const data = new Float32Array(count);
  const bytesPerValue = Math.abs(bitpix) / 8;
  for (let index = 0; index < count; index += 1) {
    data[index] =
      bitpix === -64
        ? view.getFloat64(index * bytesPerValue, false)
        : view.getFloat32(index * bytesPerValue, false);
  }
  return { dimensions, data };
}

function buildBoundaryField(mask, cubeLower, cubeUpper) {
  const field = new Float32Array(64 ** 3);
  for (let z = 0; z < 64; z += 1) {
    const sourceZ = Math.round(lerp(cubeLower[0], cubeUpper[0], z / 63));
    for (let y = 0; y < 64; y += 1) {
      const sourceY = Math.round(lerp(cubeLower[1], cubeUpper[1], y / 63));
      for (let x = 0; x < 64; x += 1) {
        const sourceX = Math.round(lerp(cubeLower[2], cubeUpper[2], x / 63));
        field[index3(z, y, x, 64)] = mask[index3(sourceZ, sourceY, sourceX, 128)];
      }
    }
  }
  let expanded = field;
  for (let pass = 0; pass < 1; pass += 1) {
    const next = expanded.slice();
    forEachVoxel(64, (z, y, x, index) => {
      let maximum = expanded[index];
      for (let dz = -1; dz <= 1; dz += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            maximum = Math.max(maximum, sampleScalar(expanded, z + dz, y + dy, x + dx, 64, 0));
          }
        }
      }
      next[index] = maximum;
    });
    expanded = next;
  }
  for (let pass = 0; pass < 2; pass += 1) {
    const next = new Float32Array(expanded.length);
    forEachVoxel(64, (z, y, x, index) => {
      let total = 0;
      for (let dz = -1; dz <= 1; dz += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            total += sampleScalar(expanded, z + dz, y + dy, x + dx, 64, expanded[index]);
          }
        }
      }
      next[index] = total / 27;
    });
    expanded = next;
  }
  return Uint8Array.from(expanded, (value) => Math.round(clamp(value, 0, 1) * 255));
}

function buildDensityPayload(mask, density, cubeCentre, side) {
  const samples = [];
  for (let z = 0; z < 64; z += 1) {
    for (let y = 0; y < 64; y += 1) {
      for (let x = 0; x < 64; x += 1) {
        if (!mask[index3(z * 2 + 1, y * 2 + 1, x * 2 + 1, 128)]) continue;
        const value = density[index3(z, y, x, 64)];
        if (Number.isFinite(value)) samples.push({ z, y, x, value });
      }
    }
  }
  const sorted = samples.map(({ value }) => value).sort((a, b) => a - b);
  const low = quantile(sorted, 0.12);
  const high = quantile(sorted, 0.98);
  const random = createRandom(170);
  const positions = [];
  const intensities = [];
  for (const sample of samples) {
    const strength = clamp((sample.value - low) / Math.max(high - low, 1e-6), 0, 1);
    const count = 1 + Math.round(46 * Math.max((strength - 0.08) / 0.92, 0) ** 1.55);
    let kept = 0;
    for (let index = 0; index < count; index += 1) {
      const source = [
        sample.z * 2 + 1 + (random() - 0.5) * 1.88,
        sample.y * 2 + 1 + (random() - 0.5) * 1.88,
        sample.x * 2 + 1 + (random() - 0.5) * 1.88,
      ];
      const rounded = source.map((value) => clamp(Math.round(value), 0, 127));
      if (!mask[index3(rounded[0], rounded[1], rounded[2], 128)]) continue;
      positions.push(...normalizedDisplayPosition(source, cubeCentre, side));
      intensities.push(Math.round(clamp(54 + 201 * strength ** 0.72, 0, 255)));
      kept += 1;
    }
    if (kept === 0) {
      positions.push(
        ...normalizedDisplayPosition(
          [sample.z * 2 + 1, sample.y * 2 + 1, sample.x * 2 + 1],
          cubeCentre,
          side,
        ),
      );
      intensities.push(Math.round(clamp(54 + 201 * strength ** 0.72, 0, 255)));
    }
  }
  const pointCount = positions.length / 3;
  const positionBytes = pointCount * 3 * 4;
  const buffer = Buffer.allocUnsafe(positionBytes + pointCount);
  positions.forEach((value, index) => buffer.writeFloatLE(value, index * 4));
  Uint8Array.from(intensities).forEach((value, index) => {
    buffer[positionBytes + index] = value;
  });
  return { buffer, pointCount, positionBytes, low, high };
}

function buildVelocityPayload(mask, velocity, cubeCentre, side) {
  let integrationMask = mask.slice();
  for (let pass = 0; pass < 4; pass += 1) integrationMask = dilateMask(integrationMask, 128);
  const positions = [];
  const rawSpeeds = [];
  const offsets = [0];
  for (let z = 0; z < 64; z += 1) {
    for (let y = 0; y < 64; y += 1) {
      for (let x = 0; x < 64; x += 1) {
        if (!mask[index3(z * 2 + 1, y * 2 + 1, x * 2 + 1, 128)]) continue;
        const line = integrateVelocity([z, y, x], velocity, integrationMask);
        if (line.points.length < 8) continue;
        for (let index = 0; index < line.points.length; index += 3) {
          positions.push(
            ...normalizedDisplayPosition(
              line.points[index].map((value) => value * 2 + 1),
              cubeCentre,
              side,
            ),
          );
          rawSpeeds.push(line.speeds[index]);
        }
        if ((line.points.length - 1) % 3 !== 0) {
          const index = line.points.length - 1;
          positions.push(
            ...normalizedDisplayPosition(
              line.points[index].map((value) => value * 2 + 1),
              cubeCentre,
              side,
            ),
          );
          rawSpeeds.push(line.speeds[index]);
        }
        offsets.push(rawSpeeds.length);
      }
    }
  }
  const speedSorted = [...rawSpeeds].sort((a, b) => a - b);
  const speedLow = quantile(speedSorted, 0.05);
  const speedHigh = quantile(speedSorted, 0.95);
  const pointCount = rawSpeeds.length;
  const positionBytes = positions.length * 4;
  const buffer = Buffer.allocUnsafe(positionBytes + pointCount);
  positions.forEach((value, index) => buffer.writeFloatLE(value, index * 4));
  rawSpeeds.forEach((value, index) => {
    buffer[positionBytes + index] = Math.round(
      clamp((value - speedLow) / Math.max(speedHigh - speedLow, 1e-6), 0, 1) * 255,
    );
  });
  return { buffer, pointCount, positionBytes, offsets, speedLow, speedHigh };
}

function integrateVelocity(seed, field, mask) {
  const points = [[...seed]];
  const initial = normalizedVelocity(field, seed);
  if (!initial) return { points: [], speeds: [] };
  const speeds = [initial.speed];
  let current = [...seed];
  const step = 0.34;
  for (let index = 0; index < 110; index += 1) {
    const k1 = normalizedVelocity(field, current);
    if (!k1) break;
    const k2 = normalizedVelocity(field, addVector(current, k1.vector, step / 2));
    if (!k2) break;
    const k3 = normalizedVelocity(field, addVector(current, k2.vector, step / 2));
    if (!k3) break;
    const k4 = normalizedVelocity(field, addVector(current, k3.vector, step));
    if (!k4) break;
    const next = current.map(
      (value, axis) =>
        value +
        (step * (k1.vector[axis] + 2 * k2.vector[axis] + 2 * k3.vector[axis] + k4.vector[axis])) /
          6,
    );
    const source = next.map((value) => Math.round(value * 2 + 1));
    if (
      source.some((value) => value < 0 || value >= 128) ||
      !mask[index3(source[0], source[1], source[2], 128)]
    ) {
      break;
    }
    const sampled = normalizedVelocity(field, next);
    if (!sampled) break;
    points.push(next);
    speeds.push(sampled.speed);
    current = next;
  }
  return { points, speeds };
}

function normalizedVelocity(field, point) {
  const lower = point.map(Math.floor);
  if (lower.some((value) => value < 0 || value >= 63)) return null;
  const fraction = point.map((value, axis) => value - lower[axis]);
  const vector = [0, 0, 0];
  for (let dz = 0; dz <= 1; dz += 1) {
    for (let dy = 0; dy <= 1; dy += 1) {
      for (let dx = 0; dx <= 1; dx += 1) {
        const weight =
          (dz ? fraction[0] : 1 - fraction[0]) *
          (dy ? fraction[1] : 1 - fraction[1]) *
          (dx ? fraction[2] : 1 - fraction[2]);
        const scalarIndex = index3(lower[0] + dz, lower[1] + dy, lower[2] + dx, 64);
        for (let axis = 0; axis < 3; axis += 1) {
          vector[axis] += field[axis * 64 ** 3 + scalarIndex] * weight * 52;
        }
      }
    }
  }
  const speed = Math.hypot(...vector);
  if (!Number.isFinite(speed) || speed < 35) return null;
  return { vector: vector.map((value) => value / speed), speed };
}

function dilateMask(mask, size) {
  const next = mask.slice();
  forEachVoxel(size, (z, y, x, index) => {
    if (mask[index]) return;
    next[index] =
      sampleScalar(mask, z - 1, y, x, size, 0) ||
      sampleScalar(mask, z + 1, y, x, size, 0) ||
      sampleScalar(mask, z, y - 1, x, size, 0) ||
      sampleScalar(mask, z, y + 1, x, size, 0) ||
      sampleScalar(mask, z, y, x - 1, size, 0) ||
      sampleScalar(mask, z, y, x + 1, size, 0)
        ? 1
        : 0;
  });
  return next;
}

function normalizedDisplayPosition([z, y, x], cubeCentre, side) {
  return [
    (x - cubeCentre[2]) / (side / 2),
    (z - cubeCentre[0]) / (side / 2),
    -(y - cubeCentre[1]) / (side / 2),
  ];
}

function indexToCoordinates(index, size) {
  const z = Math.floor(index / size ** 2);
  const remainder = index - z * size ** 2;
  const y = Math.floor(remainder / size);
  return [z, y, remainder - y * size];
}

function index3(z, y, x, size) {
  return (z * size + y) * size + x;
}

function forEachVoxel(size, callback) {
  for (let z = 0; z < size; z += 1) {
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) callback(z, y, x, index3(z, y, x, size));
    }
  }
}

function sampleScalar(values, z, y, x, size, fallback) {
  if (z < 0 || y < 0 || x < 0 || z >= size || y >= size || x >= size) return fallback;
  return values[index3(z, y, x, size)];
}

function quantile(sorted, fraction) {
  if (sorted.length === 0) return 0;
  const index = (sorted.length - 1) * fraction;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  return lerp(sorted[lower], sorted[upper], index - lower);
}

function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4_294_967_296;
  };
}

function addVector(point, direction, scale) {
  return point.map((value, axis) => value + direction[axis] * scale);
}

function assertDimensions(value, expected, label) {
  if (value.dimensions.join(",") !== expected.join(",")) {
    throw new Error(`Unexpected ${label} dimensions: ${value.dimensions.join("×")}`);
  }
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function lerp(from, to, progress) {
  return from + (to - from) * progress;
}

function round(value, digits) {
  return Number(value.toFixed(digits));
}
