export const STELLAR_SURFACES = [
  { id: "better-sun", name: "Better Sun Shader 3D", note: "Animated plasma · CC0" },
  { id: "photosphere", name: "Photosphere", note: "Convection cells · MIT" },
  { id: "scope-4k", name: "Solar System Scope", note: "4096 × 2048 · CC BY 4.0" },
  { id: "atlas", name: "Legacy Atlas Sun", note: "Reference · 2048 × 1024" },
] as const;

export type StellarSurfaceId = (typeof STELLAR_SURFACES)[number]["id"];
export const LAB_SUN_MAP = "/assets/stellar-surface-lab/solar-system-scope-sun-4k.jpg";

export type LabCoronaMode = "atlas" | "rim" | "volume";
