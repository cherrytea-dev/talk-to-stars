import { describe, expect, it } from "vitest";
import { LOCAL_GROUP_OBJECTS_BY_ID } from "../cosmos/localGroupCatalog";
import { getGalaxyReconstructionProfile } from "./galaxyReconstruction";
import { createGalaxyParameters, sampleProceduralGalaxy } from "./proceduralGalaxyModel";
import {
  generateGalaxyReconstructionData,
  getGalaxyReconstructionTransfers,
} from "./galaxyReconstructionData";

describe("worker galaxy preparation", () => {
  it("prepares M31's finer dust volume and a bounded near population in the worker", () => {
    const profile = getGalaxyReconstructionProfile(
      LOCAL_GROUP_OBJECTS_BY_ID.get("andromeda-galaxy")!,
    )!;
    const data = generateGalaxyReconstructionData(profile);
    expect(data.sampleCount).toBe(131_072);
    expect(data.medium).toMatchObject({ width: 96, height: 96, depth: 48 });
    expect(data.channels.reduce((count, channel) => count + channel.positions.length / 3, 0)).toBe(
      data.sampleCount,
    );
    expect(data.medium.occlusive.some((value) => value > 0)).toBe(true);
    const transfers = getGalaxyReconstructionTransfers(data);
    const received = structuredClone(data, { transfer: transfers });
    expect(data.channels[0].positions.byteLength).toBe(0);
    expect(received.sampleCount).toBe(131_072);
  });
  it.each(["spiral", "irregular"] as const)(
    "preserves every %s light parcel and transfers independent buffers",
    (morphology) => {
      const profile = createGalaxyParameters(morphology, 42);
      const prepared = generateGalaxyReconstructionData(profile);
      const samples = sampleProceduralGalaxy(profile);
      const offsets = [0, 0];
      for (let i = 0; i < samples.components.length; i++) {
        const channel = samples.components[i] === 2 && i % 5 === 0 ? 1 : 0;
        const offset = offsets[channel]++ * 3;
        expect(prepared.channels[channel].positions.subarray(offset, offset + 3)).toEqual(
          samples.positions.subarray(i * 3, i * 3 + 3),
        );
      }
      expect(prepared.sampleCount).toBe(samples.components.length);
      expect(offsets.reduce((a, b) => a + b)).toBe(prepared.sampleCount);
      const transfers = getGalaxyReconstructionTransfers(prepared);
      expect(new Set(transfers).size).toBe(transfers.length);
      const received = structuredClone(prepared, { transfer: transfers });
      expect(prepared.medium.emissive.byteLength).toBe(0);
      expect(received.medium.emissive.byteLength).toBe(48 * 48 * 24 * 4);
      expect(received.channels[0].positions.length + received.channels[1].positions.length).toBe(
        received.sampleCount * 3,
      );
    },
  );
});
