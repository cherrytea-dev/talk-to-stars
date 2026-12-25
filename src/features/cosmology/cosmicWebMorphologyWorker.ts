/// <reference lib="webworker" />

import {
  buildCosmicWebMorphologyPrototype,
  type CosmicWebMorphologyScale,
} from "./cosmicWebMorphologyPrototype";

const productionScales: readonly CosmicWebMorphologyScale[] = [
  {
    nucleusCount: 28,
    candidateCount: 35_000,
    filamentThreshold: 0.2,
    nodeThreshold: 0.2,
    wallThreshold: 0.06,
    wallSampleRate: 0.75,
    farRetention: 0.78,
  },
  {
    nucleusCount: 88,
    candidateCount: 55_000,
    filamentThreshold: 0.18,
    nodeThreshold: 0.18,
    wallThreshold: 0.05,
    wallSampleRate: 0.65,
    farRetention: 0.38,
  },
];

const prototype = buildCosmicWebMorphologyPrototype({ scales: productionScales });

self.postMessage(prototype, {
  transfer: [
    prototype.wallPositions.buffer,
    prototype.filamentPositions.buffer,
    prototype.nodePositions.buffer,
  ],
});
