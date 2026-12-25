export type ProceduralGalaxyMorphology =
  "spiral" | "barred-spiral" | "lenticular" | "elliptical" | "irregular";

/** Dimensionless structure; orientation, position and catalogue identity live in the host adapter. */
export interface ProceduralGalaxyParameters {
  morphology: ProceduralGalaxyMorphology;
  seed: number;
  bulgeFraction: number;
  armCount: number;
  pitchDegrees: number;
  barFraction?: number;
  barAngleDegrees?: number;
  dustStrength?: number;
  minorAxisRatio?: number;
  depthAxisRatio?: number;
  bulgeRadius?: number;
  /** Dimensionless, statistical young-light ring; never an observed region map. */
  starFormingRing?: { radius: number; width: number; fraction: number };
}

export const GALAXY_MORPHOLOGY_PRESETS: Readonly<
  Record<ProceduralGalaxyMorphology, Omit<ProceduralGalaxyParameters, "seed" | "morphology">>
> = {
  spiral: { bulgeFraction: 0.2, armCount: 2, pitchDegrees: 20, dustStrength: 1 },
  "barred-spiral": {
    bulgeFraction: 0.14,
    barFraction: 0.1,
    barAngleDegrees: 27,
    armCount: 4,
    pitchDegrees: 12,
    dustStrength: 1,
  },
  lenticular: { bulgeFraction: 0.55, armCount: 2, pitchDegrees: 15, dustStrength: 0.15 },
  elliptical: { bulgeFraction: 1, armCount: 2, pitchDegrees: 15, dustStrength: 0 },
  irregular: { bulgeFraction: 0.025, armCount: 2, pitchDegrees: 25, dustStrength: 0.4 },
};

export function createGalaxyParameters(
  morphology: ProceduralGalaxyMorphology,
  seed: number,
  overrides: Partial<Omit<ProceduralGalaxyParameters, "morphology" | "seed">> = {},
): ProceduralGalaxyParameters {
  return { ...GALAXY_MORPHOLOGY_PRESETS[morphology], ...overrides, morphology, seed };
}

export interface GalaxyDensitySamples {
  positions: Float32Array;
  colors: Float32Array;
  /** 0: diffuse light, 1: bulge, 2: young arms/complexes, 3: bar; these are light parcels. */
  components: Uint8Array;
}

export interface GalaxyOpticalMedium {
  width: number;
  height: number;
  depth: number;
  depthRatio: number;
  emissive: Uint8Array;
  occlusive: Uint8Array;
}

/** A source-independent model that feeds the same optical renderer as Gaia Sky media. */
export function generateProceduralGalaxy(
  profile: ProceduralGalaxyParameters,
  options: { sampleCount?: number; resolution?: number } = {},
) {
  const samples = sampleProceduralGalaxy(profile, options.sampleCount);
  return { samples, medium: createGalaxyOpticalMedium(profile, samples, options.resolution) };
}

/** Normalized host-local density samples, not a catalogue of invented stars. */
export function sampleProceduralGalaxy(profile: ProceduralGalaxyParameters, count = 32_768) {
  const random = seededRandom(profile.seed);
  if (!Number.isInteger(count) || count < 0 || count > 262_144)
    throw new RangeError("Invalid galaxy light-sample budget");
  if (
    ![
      profile.seed,
      profile.bulgeFraction,
      profile.armCount,
      profile.pitchDegrees,
      profile.barFraction ?? 0,
      profile.barAngleDegrees ?? 0,
      profile.dustStrength ?? 1,
      profile.minorAxisRatio ?? 0.8,
      profile.depthAxisRatio ?? 0.65,
      profile.bulgeRadius ?? 0.18,
      profile.starFormingRing?.radius ?? 0.2,
      profile.starFormingRing?.width ?? 0.02,
      profile.starFormingRing?.fraction ?? 0,
    ].every(Number.isFinite) ||
    profile.bulgeFraction < 0 ||
    profile.bulgeFraction > 1 ||
    profile.armCount < 1 ||
    (profile.minorAxisRatio ?? 0.8) <= 0 ||
    (profile.depthAxisRatio ?? 0.65) <= 0 ||
    (profile.bulgeRadius ?? 0.18) <= 0 ||
    profile.pitchDegrees <= 0 ||
    profile.pitchDegrees >= 89 ||
    (profile.starFormingRing != null &&
      (profile.starFormingRing.radius <= 0 ||
        profile.starFormingRing.radius >= 0.45 ||
        profile.starFormingRing.width <= 0 ||
        profile.starFormingRing.width > 0.1 ||
        profile.starFormingRing.fraction < 0 ||
        profile.starFormingRing.fraction > 1)) ||
    (profile.barFraction ?? 0) < 0 ||
    profile.bulgeFraction + (profile.barFraction ?? 0) > 1
  )
    throw new RangeError("Invalid galaxy morphology parameters");
  const components = new Uint8Array(count);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const phase = random() * Math.PI * 2;
  const gaussian = () =>
    Math.sqrt(-2 * Math.log(Math.max(1e-9, random()))) * Math.cos(2 * Math.PI * random());
  const irregular =
    profile.morphology === "irregular" ? createIrregularSampler(profile, random, gaussian) : null;
  for (let index = 0; index < count; index++) {
    const component = random();
    const bulge = component < profile.bulgeFraction;
    const bar = !bulge && component < profile.bulgeFraction + (profile.barFraction ?? 0);
    let x: number, y: number, z: number;
    let young = false;
    if (bulge) {
      const radius = profile.bulgeRadius ?? (profile.morphology === "elliptical" ? 0.18 : 0.065);
      x = gaussian() * radius;
      y =
        gaussian() *
        radius *
        (profile.minorAxisRatio ?? (profile.morphology === "elliptical" ? 0.8 : 1));
      z = gaussian() * radius * (profile.depthAxisRatio ?? 0.65);
    } else if (bar) {
      const angle = ((profile.barAngleDegrees ?? 0) * Math.PI) / 180;
      const along = gaussian() * 0.075;
      const across = gaussian() * 0.016;
      x = along * Math.cos(angle) - across * Math.sin(angle);
      y = along * Math.sin(angle) + across * Math.cos(angle);
      z = gaussian() * 0.009;
    } else if (irregular) {
      ({ x, y, z, young } = irregular());
    } else {
      // Truncated exponential disk (Gamma k=2), with broad inter-arm light.
      let radius: number;
      do {
        radius = -Math.log(Math.max(1e-9, random() * random())) * 0.105;
      } while (radius > 0.49);
      let angle = random() * Math.PI * 2;
      young =
        (profile.morphology === "spiral" || profile.morphology === "barred-spiral") &&
        random() < 0.55;
      const ring = profile.starFormingRing;
      if (young && ring && random() < ring.fraction) {
        // Broad statistical annulus rather than a solid luminous hoop. Its
        // sampled parcels and width are display assumptions, not recovered sources.
        radius = Math.min(0.49, Math.max(0.025, ring.radius + gaussian() * ring.width));
        // Keep azimuth sampling uniform. Warping angle by sin(7*angle)
        // folds its derivative through zero, concentrating parcels into seven
        // radial caustics that look like luminous needles during approach.
      } else if (young)
        angle =
          phase +
          (Math.floor(random() * profile.armCount) * 2 * Math.PI) / profile.armCount +
          Math.log(Math.max(0.025, radius) / 0.05) /
            Math.tan((profile.pitchDegrees * Math.PI) / 180) +
          gaussian() * 0.19;
      x = radius * Math.cos(angle);
      y = radius * Math.sin(angle);
      z = gaussian() * (young ? 0.009 : 0.022);
      z += 0.02 * (radius / 0.5) ** 2 * Math.sin(angle + phase);
    }
    const length = Math.hypot(x, y, z);
    const scale = length > 0.5 ? 0.5 / length : 1;
    components[index] = bulge ? 1 : bar ? 3 : young ? 2 : 0;
    positions.set([x * scale, y * scale, z * scale], index * 3);
    const light = 0.65 + random() * 0.35;
    const color = bulge || bar ? [1, 0.72, 0.46] : young ? [0.48, 0.68, 1] : [0.85, 0.86, 1];
    colors.set(
      color.map((value) => value * light),
      index * 3,
    );
  }
  return { positions, colors, components };
}

/** A diffuse old population plus unequal, off-centre young complexes. These
 * are seeded statistical light structures, never observed individual regions.
 * Match the mixture's expected sky covariance before applying catalogue axes:
 * random complexes must not rotate or stretch the published host ellipse.
 */
function createIrregularSampler(
  profile: ProceduralGalaxyParameters,
  random: () => number,
  gaussian: () => number,
) {
  const diffuseFraction = 0.58;
  const dispersion = 0.15;
  const complexes = Array.from({ length: 5 + Math.floor(random() * 4) }, () => {
    const angle = random() * Math.PI * 2;
    const radius = 0.1 + random() * 0.18;
    const orientation = random() * Math.PI;
    const major = 0.025 + random() * 0.035;
    const minor = major * (0.45 + random() * 0.4);
    return {
      x: radius * Math.cos(angle),
      y: radius * Math.sin(angle),
      z: (random() - 0.5) * 0.05,
      cos: Math.cos(orientation),
      sin: Math.sin(orientation),
      major,
      minor,
      weight: 0.4 + random() * 1.2,
    };
  });
  const totalWeight = complexes.reduce((sum, knot) => sum + knot.weight, 0);
  let meanX = 0,
    meanY = 0;
  let xx = diffuseFraction * dispersion ** 2,
    yy = xx,
    xy = 0;
  for (const knot of complexes) {
    knot.weight *= (1 - diffuseFraction) / totalWeight;
    meanX += knot.weight * knot.x;
    meanY += knot.weight * knot.y;
    xx += knot.weight * (knot.x ** 2 + (knot.cos * knot.major) ** 2 + (knot.sin * knot.minor) ** 2);
    yy += knot.weight * (knot.y ** 2 + (knot.sin * knot.major) ** 2 + (knot.cos * knot.minor) ** 2);
    xy +=
      knot.weight * (knot.x * knot.y + knot.cos * knot.sin * (knot.major ** 2 - knot.minor ** 2));
  }
  xx -= meanX ** 2;
  yy -= meanY ** 2;
  xy -= meanX * meanY;
  const xScale = dispersion / Math.sqrt(xx);
  const shear = xy / xx;
  const yScale = dispersion / Math.sqrt(yy - xy * shear);
  const minor = profile.minorAxisRatio ?? 0.7;
  const depth = profile.depthAxisRatio ?? 1;
  return () => {
    let x: number, y: number, z: number, young: boolean;
    // Reject the faint tails, rather than clamping samples onto a bright shell.
    do {
      let choice = random() - diffuseFraction;
      const knot =
        choice > 0 ? complexes.find((candidate) => (choice -= candidate.weight) <= 0) : undefined;
      if (knot) {
        const along = gaussian() * knot.major,
          across = gaussian() * knot.minor;
        x = knot.x + along * knot.cos - across * knot.sin;
        y = knot.y + along * knot.sin + across * knot.cos;
        z = knot.z + gaussian() * 0.024;
      } else {
        x = gaussian() * dispersion;
        y = gaussian() * dispersion;
        z = gaussian() * 0.07;
      }
      young = random() < (knot ? 0.65 : 0.06);
      const centredX = x - meanX;
      x = centredX * xScale;
      y = (y - meanY - shear * centredX) * yScale;
    } while (Math.hypot(x, y, z) > 0.48);
    return { x, y: y * minor, z: z * depth, young };
  };
}

function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
    return seed / 0x1_0000_0000;
  };
}

/** Deposits the same light parcels into an emissive medium and a thinner dust layer.
 * Nothing here creates addressable stars or changes the host's measured extent.
 */
export function createGalaxyOpticalMedium(
  profile: ProceduralGalaxyParameters,
  samples: GalaxyDensitySamples,
  resolution = 48,
): GalaxyOpticalMedium {
  if (!Number.isInteger(resolution) || resolution < 8 || resolution > 128)
    throw new RangeError("Invalid galaxy medium resolution");
  const width = resolution,
    height = resolution,
    depth = Math.max(16, Math.floor(resolution / 2));
  const depthRatio =
    profile.morphology === "elliptical" ? 1 : profile.morphology === "irregular" ? 0.64 : 0.4;
  const voxels = width * height * depth;
  const channels = 5;
  let field = new Float32Array(voxels * channels);
  const dustStrength =
    profile.dustStrength ?? GALAXY_MORPHOLOGY_PRESETS[profile.morphology].dustStrength ?? 0;
  const splat = (x: number, y: number, z: number, sample: number, dust: boolean) => {
    const fx = (x + 0.5) * (width - 1),
      fy = (y + 0.5) * (height - 1),
      fz = (z / depthRatio + 0.5) * (depth - 1);
    if (fx < 0 || fx >= width - 1 || fy < 0 || fy >= height - 1 || fz < 0 || fz >= depth - 1)
      return;
    const ix = Math.floor(fx),
      iy = Math.floor(fy),
      iz = Math.floor(fz);
    for (let dz = 0; dz < 2; dz++)
      for (let dy = 0; dy < 2; dy++)
        for (let dx = 0; dx < 2; dx++) {
          const weight =
            (dx ? fx - ix : 1 - fx + ix) *
            (dy ? fy - iy : 1 - fy + iy) *
            (dz ? fz - iz : 1 - fz + iz);
          const offset = (((iz + dz) * height + iy + dy) * width + ix + dx) * channels;
          if (dust) field[offset + 4] += weight * dustStrength;
          else {
            field[offset] += samples.colors[sample * 3] * weight;
            field[offset + 1] += samples.colors[sample * 3 + 1] * weight;
            field[offset + 2] += samples.colors[sample * 3 + 2] * weight;
            field[offset + 3] += weight;
          }
        }
  };
  const count = samples.positions.length / 3;
  if (
    !Number.isInteger(count) ||
    samples.colors.length !== count * 3 ||
    samples.components.length !== count
  )
    throw new RangeError("Inconsistent galaxy density buffers");
  for (let index = 0; index < count; index++) {
    const [x, y, z] = samples.positions.subarray(index * 3, index * 3 + 3);
    splat(x, y, z, index, false);
    if (dustStrength > 0 && samples.components[index] !== 1)
      splat(x, y, profile.morphology === "irregular" ? z : z * 0.18, index, true);
  }
  // Separable compact Gaussian kernel removes sampling speckle without inventing arms.
  for (const stride of [channels, width * channels, width * height * channels]) {
    const smoothed = new Float32Array(field.length);
    for (let z = 1; z < depth - 1; z++)
      for (let y = 1; y < height - 1; y++)
        for (let x = 1; x < width - 1; x++) {
          const offset = ((z * height + y) * width + x) * channels;
          for (let channel = 0; channel < channels; channel++)
            smoothed[offset + channel] =
              (field[offset + channel - stride] +
                field[offset + channel] * 2 +
                field[offset + channel + stride]) *
              0.25;
        }
    field = smoothed;
  }
  const emissive = new Uint8Array(voxels * 4);
  const occlusive = new Uint8Array(voxels * 4);
  const normalization = voxels / Math.max(1, count) / 10;
  for (let index = 0; index < voxels; index++) {
    const density = field[index * channels + 3];
    if (density > 0) {
      for (let channel = 0; channel < 3; channel++)
        emissive[index * 4 + channel] = Math.round(
          255 * Math.min(1, field[index * channels + channel] / density),
        );
      emissive[index * 4 + 3] = Math.round(255 * (1 - Math.exp(-density * normalization)));
    }
    occlusive[index * 4 + 3] = Math.round(
      255 * (1 - Math.exp(-field[index * channels + 4] * normalization * 0.4)),
    );
  }
  return { width, height, depth, depthRatio, emissive, occlusive };
}
