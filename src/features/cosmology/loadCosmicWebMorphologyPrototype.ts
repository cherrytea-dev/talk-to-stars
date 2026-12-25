import {
  buildCosmicWebMorphologyPrototype,
  type CosmicWebMorphologyPrototype,
} from "./cosmicWebMorphologyPrototype";

export function loadCosmicWebMorphologyPrototype() {
  if (typeof Worker === "undefined") {
    return Promise.resolve(buildCosmicWebMorphologyPrototype());
  }
  return new Promise<CosmicWebMorphologyPrototype>((resolve, reject) => {
    const worker = new Worker(new URL("./cosmicWebMorphologyWorker.ts", import.meta.url), {
      type: "module",
      name: "l10-cosmic-web-morphology",
    });
    worker.addEventListener(
      "message",
      (event: MessageEvent<CosmicWebMorphologyPrototype>) => {
        worker.terminate();
        resolve(event.data);
      },
      { once: true },
    );
    worker.addEventListener(
      "error",
      (event) => {
        worker.terminate();
        reject(new Error(event.message || "Unable to build the L10 morphology prototype"));
      },
      { once: true },
    );
  });
}
