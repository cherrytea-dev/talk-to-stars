import {
  getExoplanetOffset,
  getExoplanetRadiusDisplayUnits,
} from "../features/stellar/stellarSystemCatalog";
import { STORM_58, type ExomoonCandidate } from "../features/stellar/exomoonCatalog";

// Parallel rays along +X in the catalogue's illustrative conjunction frame.
// Uniform host and opaque satellite. This is a geometric proxy, not JWST photometry.
export function blockedFraction(separation: number, radius: number) {
  const d = separation,
    r = radius;
  if (d >= 1 + r) return 0;
  if (d <= 1 - r) return r * r;
  const x = (1 + d * d - r * r) / (2 * d);
  const chord = Math.sqrt(Math.max(0, 1 - x * x));
  return (
    (Math.acos(Math.min(1, x)) +
      r * r * Math.acos(Math.min(1, Math.max(-1, (d - x) / r))) -
      d * chord) /
    Math.PI
  );
}

export function transitDepth(moon: ExomoonCandidate, ms: number) {
  const pos = getExoplanetOffset(moon, ms);
  if (pos.x <= 0) return 0;
  return blockedFraction(
    Math.hypot(pos.y, pos.z) / getExoplanetRadiusDisplayUnits(STORM_58),
    moon.radiusEarth / STORM_58.radiusEarth,
  );
}

export function plotTransit(
  ctx: CanvasRenderingContext2D,
  moon: ExomoonCandidate,
  ms: number,
  range: number[],
) {
  const [start, end] = range;
  const x = (u: number) => 128 + u * 790;
  const y = (t: number) => 1468 + transitDepth(moon, t) * 950;
  const u = (ms - start) / (end - start);
  ctx.save();
  ctx.scale(ctx.canvas.width / 1080, ctx.canvas.height / 1920);
  ctx.strokeStyle = "#f1debe";
  ctx.fillStyle = "#ffdfae";
  ctx.font = "500 23px Arial";
  ctx.letterSpacing = "3px";
  ctx.fillText("MODEL LIGHT CURVE", 128, 1420);
  ctx.textAlign = "right";
  ctx.fillText(moon.name.toUpperCase() + "  •  CANDIDATE", 918, 1420);
  for (const past of [false, true]) {
    ctx.beginPath();
    for (let i = 0; i <= 200; i++) {
      const n = (i / 200) * (past ? u : 1);
      ctx.lineTo(x(n), y(start + n * (end - start)));
    }
    ctx.lineWidth = past ? 4 : 3;
    ctx.globalAlpha = past ? 1 : 0.38;
    ctx.stroke();
  }
  ctx.shadowBlur = 14;
  ctx.shadowColor = "#ffb476";
  ctx.beginPath();
  ctx.arc(x(u), y(ms), 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
