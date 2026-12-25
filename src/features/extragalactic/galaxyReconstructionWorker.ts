/// <reference lib="webworker" />

import type { ProceduralGalaxyParameters } from "./proceduralGalaxyModel";
import {
  generateGalaxyReconstructionData,
  getGalaxyReconstructionTransfers,
} from "./galaxyReconstructionData";

declare const self: DedicatedWorkerGlobalScope;
self.onmessage = ({ data }: MessageEvent<{ id: number; profile: ProceduralGalaxyParameters }>) => {
  try {
    const result = generateGalaxyReconstructionData(data.profile);
    self.postMessage({ id: data.id, result }, getGalaxyReconstructionTransfers(result));
  } catch (error) {
    self.postMessage({
      id: data.id,
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
