export function getSolarBodyNaturalMaterialColor(catalogColor: string, hasSurfaceTexture: boolean) {
  return hasSurfaceTexture ? "#ffffff" : catalogColor;
}

export function getSolarOrbitTrailColor(catalogColor: string) {
  return catalogColor;
}
