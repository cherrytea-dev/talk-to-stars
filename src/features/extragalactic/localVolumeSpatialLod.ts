export interface LocalVolumeSpatialLodCandidate {
  id: string;
  raDegrees: number;
  decDegrees: number;
  absoluteBMagnitude: number | null;
  representation: "observed-cutout" | "published-diameter-marker" | "catalogue-marker";
}

const RA_CELL_DEGREES = 30;
const DEC_CELL_DEGREES = 30;

/**
 * Returns a progressive brightness-and-coverage order. Each pass contributes
 * at most one galaxy per coarse sky cell, so early LODs retain all-sky context
 * instead of collapsing into the brightest nearby association.
 */
export function rankLocalVolumeBySkyCoverage(
  candidates: readonly LocalVolumeSpatialLodCandidate[],
) {
  const cells = new Map<string, LocalVolumeSpatialLodCandidate[]>();
  for (const candidate of candidates) {
    const key = skyCell(candidate.raDegrees, candidate.decDegrees);
    const cell = cells.get(key) ?? [];
    cell.push(candidate);
    cells.set(key, cell);
  }
  for (const cell of cells.values()) cell.sort(compareScientificPriority);

  const ordered: LocalVolumeSpatialLodCandidate[] = [];
  const maximumDepth = Math.max(0, ...[...cells.values()].map((cell) => cell.length));
  for (let depth = 0; depth < maximumDepth; depth += 1) {
    const layer = [...cells.values()].flatMap((cell) => (cell[depth] ? [cell[depth]] : []));
    layer.sort(compareScientificPriority);
    ordered.push(...layer);
  }
  return new Map(ordered.map((candidate, rank) => [candidate.id, rank]));
}

export function getLocalVolumeSpatialBudget(localVolumeWeight: number) {
  if (localVolumeWeight < 0.12) return 64;
  if (localVolumeWeight < 0.45) return 160;
  if (localVolumeWeight < 0.8) return 320;
  return Number.POSITIVE_INFINITY;
}

export function shouldShowLocalVolumeLabel(spatialLodRank: number, selected: boolean) {
  return selected || spatialLodRank < 32;
}

function skyCell(raDegrees: number, decDegrees: number) {
  const ra = ((raDegrees % 360) + 360) % 360;
  const dec = Math.max(-90, Math.min(90, decDegrees));
  return `${Math.floor(ra / RA_CELL_DEGREES)}:${Math.min(
    Math.floor((dec + 90) / DEC_CELL_DEGREES),
    5,
  )}`;
}

function compareScientificPriority(
  left: LocalVolumeSpatialLodCandidate,
  right: LocalVolumeSpatialLodCandidate,
) {
  const observedDelta =
    Number(right.representation === "observed-cutout") -
    Number(left.representation === "observed-cutout");
  if (observedDelta !== 0) return observedDelta;
  const magnitudeDelta =
    (left.absoluteBMagnitude ?? Number.POSITIVE_INFINITY) -
    (right.absoluteBMagnitude ?? Number.POSITIVE_INFINITY);
  return magnitudeDelta || left.id.localeCompare(right.id);
}
