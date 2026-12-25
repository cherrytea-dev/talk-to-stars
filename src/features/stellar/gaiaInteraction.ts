export type GaiaInteractionIntent = "hover" | "activate";

/** Hover is a read-only catalogue preview; activation creates a persistent navigable object. */
export function shouldMaterializeGaiaSource(intent: GaiaInteractionIntent) {
  return intent === "activate";
}

/** Streamed and materialized catalogue points must not change apparent size at the same LOD. */
export function getGaiaPointSizePixels(visual: boolean) {
  return visual ? 1.45 : 1;
}
