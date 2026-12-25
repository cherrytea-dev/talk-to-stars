/** Adjust only backing resolution. Camera, picking and LOD use CSS pixels. */
export class AdaptivePixelRatio {
  private readonly ratios: number[];
  private index = 0;
  private frames = 0;
  private elapsed = 0;
  private slowWindows = 0;
  private fastWindows = 0;

  constructor(devicePixelRatio: number) {
    const maximum = Math.min(devicePixelRatio, 1.75);
    this.ratios = [maximum, ...[1.25, 1].filter((ratio) => ratio < maximum)];
  }

  get current() {
    return this.ratios[this.index];
  }

  /** Return true only if the renderer needs a new drawing buffer. */
  sample(frameMs: number, hidden: boolean) {
    if (this.ratios.length === 1) return false;
    if (hidden || frameMs > 500) {
      this.frames = this.elapsed = this.slowWindows = this.fastWindows = 0;
      return false;
    }
    if (frameMs <= 0) return false;

    // Bound the influence of a single compilation or asset upload.
    this.elapsed += Math.min(frameMs, 100);
    this.frames++;
    if (this.elapsed < 1_000) return false;

    const meanMs = this.elapsed / this.frames;
    this.frames = this.elapsed = 0;
    this.slowWindows = meanMs > 35 ? this.slowWindows + 1 : 0;
    this.fastWindows = meanMs < 24 ? this.fastWindows + 1 : 0;
    if (this.slowWindows >= 2 && this.index < this.ratios.length - 1) {
      this.index++;
    } else if (this.fastWindows >= 8 && this.index > 0) {
      this.index--;
    } else {
      return false;
    }
    this.slowWindows = this.fastWindows = 0;
    return true;
  }
}
