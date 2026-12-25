export const LANIAKEA_DENSITY_VISUAL = Object.freeze({
  representation: "density-points",
  lowDensityColor: "#968675",
  highDensityColor: "#fff1db",
  pointSize: 0.032,
  baseOpacity: 0.8,
  intensityFloor: 0.2,
  intensityExponent: 0.72,
});

export function getLaniakeaDensityPointStrength(intensity: number) {
  const strength = Math.min(255, Math.max(0, intensity)) / 255;
  return (
    LANIAKEA_DENSITY_VISUAL.intensityFloor +
    (1 - LANIAKEA_DENSITY_VISUAL.intensityFloor) *
      Math.pow(strength, LANIAKEA_DENSITY_VISUAL.intensityExponent)
  );
}

export function getLaniakeaDensityPointOpacity(layerWeight: number) {
  return LANIAKEA_DENSITY_VISUAL.baseOpacity * Math.min(1, Math.max(0, layerWeight));
}
