export interface ProjectedStellarComponent {
  id: string;
  screenX: number;
  screenY: number;
  apparentMagnitude: number;
  selected: boolean;
}

const SYSTEM_OVERVIEW_RADIUS_MULTIPLIER = 3.5;

export function getStellarSystemOverviewArrivalDistance(
  systemRadiusDisplayUnits: number,
  outerPlanetRadiusDisplayUnits: number,
  minimumDistance = 2,
) {
  return Math.max(
    systemRadiusDisplayUnits * SYSTEM_OVERVIEW_RADIUS_MULTIPLIER,
    outerPlanetRadiusDisplayUnits * 1.35,
    minimumDistance,
  );
}

/**
 * Keeps one stable representative for components that cannot yet be separated
 * on screen. This prevents coincident point/glow layers from depth-fighting;
 * the hidden components become visible automatically after a closer approach.
 */
export function getVisibleStellarComponentIds(
  components: readonly ProjectedStellarComponent[],
  minimumSeparationPixels: number,
) {
  const separationSquared = Math.max(minimumSeparationPixels, 0) ** 2;
  const ranked = [...components].sort(
    (left, right) =>
      Number(right.selected) - Number(left.selected) ||
      left.apparentMagnitude - right.apparentMagnitude ||
      left.id.localeCompare(right.id),
  );
  const visible: ProjectedStellarComponent[] = [];

  for (const component of ranked) {
    if (
      !Number.isFinite(component.screenX) ||
      !Number.isFinite(component.screenY) ||
      visible.every(
        (candidate) =>
          (component.screenX - candidate.screenX) ** 2 +
            (component.screenY - candidate.screenY) ** 2 >=
          separationSquared,
      )
    ) {
      visible.push(component);
    }
  }

  return new Set(visible.map(({ id }) => id));
}
