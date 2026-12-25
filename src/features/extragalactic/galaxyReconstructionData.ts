import {
  generateProceduralGalaxy,
  type GalaxyOpticalMedium,
  type ProceduralGalaxyParameters,
} from "./proceduralGalaxyModel";

export interface GalaxyReconstructionData {
  sampleCount: number;
  medium: GalaxyOpticalMedium;
  channels: Array<{ positions: Float32Array; colors: Float32Array }>;
}

/** Pure worker-side preparation, including channel packing. No particle loops
 * or optical-medium generation are left on the rendering thread.
 */
export function generateGalaxyReconstructionData(
  profile: ProceduralGalaxyParameters & { detailLevel?: "high" },
): GalaxyReconstructionData {
  const { samples, medium } = generateProceduralGalaxy(
    profile,
    profile.detailLevel === "high" ? { sampleCount: 131_072, resolution: 96 } : {},
  );
  const count = samples.components.length;
  const channelOf = (i: number) => (samples.components[i] === 2 && i % 5 === 0 ? 1 : 0);
  const counts = [0, 0];
  for (let i = 0; i < count; i++) counts[channelOf(i)]++;
  const channels = counts.map((size) => ({
    positions: new Float32Array(size * 3),
    colors: new Float32Array(size * 3),
  }));
  const offsets = [0, 0];
  for (let i = 0; i < count; i++) {
    const channel = channelOf(i),
      offset = offsets[channel]++ * 3;
    for (let axis = 0; axis < 3; axis++) {
      channels[channel].positions[offset + axis] = samples.positions[i * 3 + axis];
      channels[channel].colors[offset + axis] =
        channel === 1 ? [1, 0.28, 0.38][axis] : samples.colors[i * 3 + axis];
    }
  }
  return { sampleCount: count, medium, channels };
}

export function getGalaxyReconstructionTransfers(data: GalaxyReconstructionData): ArrayBuffer[] {
  return [
    data.medium.emissive,
    data.medium.occlusive,
    ...data.channels.flatMap((channel) => [channel.positions, channel.colors]),
  ].map((array) => array.buffer as ArrayBuffer);
}
