export interface ScreenLabel {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Limit crowding near the actual anchors. Only high-priority labels may move. */
export function placeSolarLabel(
  anchor: ScreenLabel,
  placed: readonly ScreenLabel[],
  priority: number,
  viewportWidth: number,
  viewportHeight: number,
) {
  const { x, y, width, height } = anchor;
  if (x + width / 2 < 0 || x - width / 2 > viewportWidth || y < 0 || y > viewportHeight) return;
  if (
    priority > 1 &&
    placed.filter((p) => Math.abs(p.x - x) < 84 && Math.abs(p.y - y) < 45).length >= 2
  )
    return;
  for (const offset of priority <= 2 ? [0, -18, 18] : [0]) {
    const nextY = y + offset;
    if (nextY < 0 || nextY > viewportHeight) continue;
    if (
      !placed.some(
        (p) =>
          Math.abs(p.x - x) < (width + p.width) / 2 + 6 &&
          Math.abs(p.y - nextY) < (height + p.height) / 2 + 5,
      )
    )
      return nextY;
  }
}
