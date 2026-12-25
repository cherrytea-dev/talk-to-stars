const DEFAULT_CELL_SIZE_PX = 32;

/**
 * A small bilinear screen-density field for the rich catalogue layer. Each
 * point is splatted into four cells, so camera motion does not expose grid
 * boundaries as visible brightness steps.
 */
export class RichCatalogueCrowdingGrid {
  private readonly cellSizePixels: number;
  private columns = 0;
  private rows = 0;
  private values = new Float32Array(0);

  constructor(cellSizePixels = DEFAULT_CELL_SIZE_PX) {
    this.cellSizePixels = Math.max(cellSizePixels, 1);
  }

  reset(viewportWidthPixels: number, viewportHeightPixels: number) {
    const columns = Math.max(2, Math.ceil(viewportWidthPixels / this.cellSizePixels) + 2);
    const rows = Math.max(2, Math.ceil(viewportHeightPixels / this.cellSizePixels) + 2);
    if (columns !== this.columns || rows !== this.rows) {
      this.columns = columns;
      this.rows = rows;
      this.values = new Float32Array(columns * rows);
    } else {
      this.values.fill(0);
    }
  }

  add(screenX: number, screenY: number, energy: number) {
    if (!Number.isFinite(screenX) || !Number.isFinite(screenY) || energy <= 0) return;
    const sample = this.getSampleCoordinates(screenX, screenY);
    if (!sample) return;
    const { x0, y0, tx, ty } = sample;
    this.addCell(x0, y0, energy * (1 - tx) * (1 - ty));
    this.addCell(x0 + 1, y0, energy * tx * (1 - ty));
    this.addCell(x0, y0 + 1, energy * (1 - tx) * ty);
    this.addCell(x0 + 1, y0 + 1, energy * tx * ty);
  }

  sampleNeighbours(screenX: number, screenY: number, ownEnergy: number) {
    const sample = this.getSampleCoordinates(screenX, screenY);
    if (!sample) return 0;
    const { x0, y0, tx, ty } = sample;
    const w00 = (1 - tx) * (1 - ty);
    const w10 = tx * (1 - ty);
    const w01 = (1 - tx) * ty;
    const w11 = tx * ty;
    const density =
      this.getCell(x0, y0) * w00 +
      this.getCell(x0 + 1, y0) * w10 +
      this.getCell(x0, y0 + 1) * w01 +
      this.getCell(x0 + 1, y0 + 1) * w11;
    const ownContribution =
      Math.max(ownEnergy, 0) * (w00 * w00 + w10 * w10 + w01 * w01 + w11 * w11);
    return Math.max(0, density - ownContribution);
  }

  private getSampleCoordinates(screenX: number, screenY: number) {
    if (this.columns === 0 || this.rows === 0) return null;
    const gridX = screenX / this.cellSizePixels + 1;
    const gridY = screenY / this.cellSizePixels + 1;
    const x0 = Math.floor(gridX);
    const y0 = Math.floor(gridY);
    if (x0 < 0 || y0 < 0 || x0 + 1 >= this.columns || y0 + 1 >= this.rows) return null;
    return { x0, y0, tx: gridX - x0, ty: gridY - y0 };
  }

  private addCell(x: number, y: number, value: number) {
    this.values[y * this.columns + x] += value;
  }

  private getCell(x: number, y: number) {
    return this.values[y * this.columns + x] ?? 0;
  }
}
