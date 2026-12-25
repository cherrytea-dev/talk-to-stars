/** Reuse two time samples and interpolate corresponding deterministic particles. */
export class DustInterpolation {
  private samples = new Map<number, Float32Array>();
  private output: Float32Array | null = null;

  constructor(private readonly sample: (time: number) => Float32Array | null) {}

  at(time: number, step: number, minimum: number, maximum: number): Float32Array | null {
    if (!Number.isFinite(time) || time < minimum || time > maximum || step <= 0) return null;
    const start = Math.max(minimum, Math.floor(time / step) * step);
    const end = Math.min(maximum, Math.floor(time / step) * step + step);
    const read = (t: number) => {
      let value = this.samples.get(t);
      if (!value) {
        value = this.sample(t) ?? undefined;
        if (value) this.samples.set(t, value);
      }
      return value;
    };
    const a = read(start),
      b = read(end);
    if (!a || !b || a.length !== b.length) return null;
    for (const key of this.samples.keys())
      if (key !== start && key !== end) this.samples.delete(key);
    if (!this.output || this.output.length !== a.length) this.output = new Float32Array(a.length);
    const t = end === start ? 0 : (time - start) / (end - start);
    for (let i = 0; i < a.length; i++) this.output[i] = a[i] + (b[i] - a[i]) * t;
    return this.output;
  }
}
