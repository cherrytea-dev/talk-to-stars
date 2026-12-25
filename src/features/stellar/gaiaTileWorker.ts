/// <reference lib="webworker" />

import {
  parseGaiaSkyBinaryTile,
  selectPhotometricRecords,
  mirrorGaiaRecordZ,
  type GaiaTileRecord,
} from "./gaiaTileCatalog";

declare const self: DedicatedWorkerGlobalScope;

const controllers = new Map<string, AbortController>();

self.addEventListener(
  "message",
  async (
    event: MessageEvent<{
      type: "update";
      generation: number;
      activeIds: string[];
      tiles: Array<{
        id: string;
        url: string;
        maxRecords: number;
        mirrorLegacyJsonZ: boolean;
      }>;
    }>,
  ) => {
    if (event.data.type !== "update") return;
    const active = new Set(event.data.activeIds);
    for (const [id, controller] of controllers) {
      if (active.has(id)) continue;
      controller.abort();
      controllers.delete(id);
    }
    await Promise.all(
      event.data.tiles.map(async ({ id, url, maxRecords, mirrorLegacyJsonZ }) => {
        controllers.get(id)?.abort();
        const controller = new AbortController();
        controllers.set(id, controller);
        try {
          const response = await fetch(url, { signal: controller.signal });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const sourceRecords = url.endsWith(".bin")
            ? parseGaiaSkyBinaryTile(await response.arrayBuffer())
            : ((await response.json()) as GaiaTileRecord[]);
          const parsedRecords =
            mirrorLegacyJsonZ && !url.endsWith(".bin")
              ? sourceRecords.map(mirrorGaiaRecordZ)
              : sourceRecords;
          const records =
            parsedRecords.length > maxRecords
              ? selectPhotometricRecords(parsedRecords, maxRecords).records
              : parsedRecords;
          self.postMessage({ type: "loaded", id, generation: event.data.generation, records });
        } catch (error) {
          if (!(error instanceof DOMException && error.name === "AbortError")) {
            self.postMessage({ type: "error", id, generation: event.data.generation });
          }
        } finally {
          if (controllers.get(id) === controller) controllers.delete(id);
        }
      }),
    );
  },
);

export {};
