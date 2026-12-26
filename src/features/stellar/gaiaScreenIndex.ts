import type { GaiaTileRecord } from "./gaiaTileCatalog";

interface ScreenRecord {
  record: GaiaTileRecord;
  x: number;
  y: number;
}

export class GaiaScreenIndex {
  private readonly cells = new Map<string, ScreenRecord[]>();

  constructor(private readonly cellSize = 16) {}

  rebuild(records: readonly ScreenRecord[]) {
    this.cells.clear();
    for (const item of records) {
      const key = this.key(Math.floor(item.x / this.cellSize), Math.floor(item.y / this.cellSize));
      const cell = this.cells.get(key);
      if (cell) cell.push(item);
      else this.cells.set(key, [item]);
    }
  }

  pick(x: number, y: number, radius = 8) {
    let best: GaiaTileRecord | undefined;
    let bestScore = Number.POSITIVE_INFINITY;
    this.forEachNear(x, y, radius, ({ record }, distance) => {
      const score = distance * 100 + record[11];
      if (score >= bestScore) return;
      bestScore = score;
      best = record;
    });
    return best;
  }

  forEachNear(
    x: number,
    y: number,
    radius: number,
    visit: (item: ScreenRecord, distance: number) => void,
  ) {
    const minimumX = Math.floor((x - radius) / this.cellSize);
    const maximumX = Math.floor((x + radius) / this.cellSize);
    const minimumY = Math.floor((y - radius) / this.cellSize);
    const maximumY = Math.floor((y + radius) / this.cellSize);
    for (let cellX = minimumX; cellX <= maximumX; cellX += 1) {
      for (let cellY = minimumY; cellY <= maximumY; cellY += 1) {
        for (const item of this.cells.get(this.key(cellX, cellY)) ?? []) {
          const pixelDistance = Math.hypot(x - item.x, y - item.y);
          if (pixelDistance > radius) continue;
          visit(item, pixelDistance);
        }
      }
    }
  }

  private key(x: number, y: number) {
    return `${x}:${y}`;
  }
}
