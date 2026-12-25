import { AdditiveBlending, PointsMaterial } from "three";

export type CometDisplayMode = "scientific" | "visual";

/** Only changes presentation: never modifies particle positions or orientation. */
export function applyDustAppearance(
  core: PointsMaterial,
  haze: PointsMaterial,
  mode: CometDisplayMode,
  visibility: number,
) {
  core.size = mode === "scientific" ? 0.14 : 0.32;
  core.opacity = visibility * (mode === "scientific" ? 0.95 : 0.14);
  haze.size = 1.25;
  haze.opacity = mode === "visual" ? visibility * 0.025 : 0;
  core.blending = AdditiveBlending;
  haze.blending = AdditiveBlending;
}
