export const DEEP_SPACE_BACKGROUND_CUBE_FACES = ["px", "nx", "py", "ny", "pz", "nz"] as const;

export const DEEP_SPACE_BACKGROUND_ASSET_ID = "2mass-xsc-modelled";

export const DEEP_SPACE_BACKGROUND_CUBE_URLS = DEEP_SPACE_BACKGROUND_CUBE_FACES.map(
  (face) => `/assets/cosmic-background-lab/${DEEP_SPACE_BACKGROUND_ASSET_ID}-cube-${face}.png`,
);

export const L8_WORLD_SPHERE_ASSET_ID = "derived-deep-galaxy";

export const L8_WORLD_SPHERE_CUBE_URLS = DEEP_SPACE_BACKGROUND_CUBE_FACES.map(
  (face) => `/assets/cosmic-background-lab/${L8_WORLD_SPHERE_ASSET_ID}-cube-${face}.png`,
);

export const L8_WORLD_SPHERE_BRIGHTNESS = 0.48;
export const L8_WORLD_SPHERE_OPACITY = 0.38;

export function shouldUseL8WorldSphere(atlasLevel: string) {
  return atlasLevel === "supercluster-basin" || atlasLevel === "nearby-cosmic-web";
}
