// Circular, synchronous restricted three-body problem. Separation, total mass
// and orbital angular speed are unity. The donor is at x=0 and accretor at x=1.
// +z bends downstream, +y is the orbital angular momentum.
export function rocheVolumeRadius(q: number) {
  const u = Math.cbrt(q);
  return (0.49 * u * u) / (0.6 * u * u + Math.log1p(u));
}

export function innerLagrangePoint(q: number) {
  const mu = 1 / (1 + q);
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 54; i++) {
    const x = (lo + hi) / 2;
    const force = x - mu - (1 - mu) / x ** 2 + mu / (1 - x) ** 2;
    if (force < 0) lo = x;
    else hi = x;
  }
  return (lo + hi) / 2;
}

export function rochePotential(q: number, x: number, y: number, z: number) {
  const mu = 1 / (1 + q);
  return (
    -(1 - mu) / Math.hypot(x, y, z) - mu / Math.hypot(x - 1, y, z) - ((x - mu) ** 2 + z * z) / 2
  );
}

/** First crossing of the critical equipotential along a unit ray from the donor. */
export function rocheSurface(q: number) {
  const l1 = innerLagrangePoint(q);
  const critical = rochePotential(q, l1, 0, 0);
  const volumeRadius = rocheVolumeRadius(q);
  return (x: number, y: number, z: number) => {
    let lo = 0,
      hi = l1;
    for (let i = 0; i < 32; i++) {
      const r = (lo + hi) / 2;
      if (rochePotential(q, r * x, r * y, r * z) < critical) lo = r;
      else hi = r;
    }
    return (lo + hi) / (2 * volumeRadius);
  };
}

type State = [number, number, number, number];

export function ballisticStream(q: number) {
  const mu = 1 / (1 + q);
  const diskRadius = 0.8 * rocheVolumeRadius(1 / q);
  const l1 = innerLagrangePoint(q);
  const derivative = ([x, z, vx, vz]: State): State => {
    const a = (1 - mu) / Math.hypot(x, z) ** 3;
    const b = mu / Math.hypot(x - 1, z) ** 3;
    return [vx, vz, x - mu - a * x - b * (x - 1) - 2 * vz, z * (1 - a - b) + 2 * vx];
  };
  const advance = (s: State, d: State, h: number): State => [
    s[0] + h * d[0],
    s[1] + h * d[1],
    s[2] + h * d[2],
    s[3] + h * d[3],
  ];
  let state: State = [l1, 0, 0.016, 0];
  const path = [{ x: l1, z: 0, time: 0 }];
  const h = 0.004;
  for (let i = 1; i <= 2000; i++) {
    const a = derivative(state),
      b = derivative(advance(state, a, h / 2));
    const c = derivative(advance(state, b, h / 2)),
      d = derivative(advance(state, c, h));
    const next = state.map((s, j) => s + (h * (a[j] + 2 * b[j] + 2 * c[j] + d[j])) / 6) as State;
    const r0 = Math.hypot(state[0] - 1, state[1]),
      r1 = Math.hypot(next[0] - 1, next[1]);
    if (r1 <= diskRadius) {
      const f = (r0 - diskRadius) / (r0 - r1);
      path.push({
        x: state[0] + f * (next[0] - state[0]),
        z: state[1] + f * (next[1] - state[1]),
        time: (i - 1 + f) * h,
      });
      return { l1, diskRadius, path };
    }
    path.push({ x: next[0], z: next[1], time: i * h });
    state = next;
  }
  throw new RangeError("Ballistic stream did not intersect the adopted disk");
}
