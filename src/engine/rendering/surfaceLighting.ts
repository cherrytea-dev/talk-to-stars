import {
  Color,
  type ColorRepresentation,
  MeshStandardMaterial,
  type Texture,
  type MeshStandardNodeMaterial,
} from "three/webgpu";

interface SurfaceLightingOptions {
  color: ColorRepresentation | Color;
  texture: Texture | null;
  shadowsVisible: boolean;
}

const BLACK = new Color(0x000000);

/** Keeps the same surface texture while switching between directional and fully lit display. */
export function applySurfaceLighting(
  material: MeshStandardMaterial | MeshStandardNodeMaterial,
  { color, texture, shadowsVisible }: SurfaceLightingOptions,
) {
  const surfaceColor = color instanceof Color ? color : new Color(color);
  const nextEmissiveMap = shadowsVisible ? null : texture;
  const shaderVariantChanged = material.emissiveMap !== nextEmissiveMap;

  material.color.copy(shadowsVisible ? surfaceColor : BLACK);
  material.emissive.copy(shadowsVisible ? BLACK : surfaceColor);
  material.emissiveMap = nextEmissiveMap;
  if (shaderVariantChanged) material.needsUpdate = true;
}
