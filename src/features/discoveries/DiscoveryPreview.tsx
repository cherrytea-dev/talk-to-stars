import { useEffect, useRef } from "react";

// Lightweight procedural illustrations keep the list independent of WebGL contexts.
function paint(ctx: CanvasRenderingContext2D, id: string) {
  let seed = 812;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const tau = Math.PI * 2;
  const glow = (x: number, y: number, r: number, color: string, power = 1) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(0.24, color + "77");
    g.addColorStop(1, color + "00");
    ctx.globalAlpha = power;
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    ctx.globalAlpha = 1;
  };
  const ball = (x: number, y: number, r: number, color: string, shadow = "#080b17") => {
    const g = ctx.createRadialGradient(
      x - r * 0.58,
      y - r * 0.63,
      0,
      x - r * 0.62,
      y - r * 0.76,
      1.58 * r,
    );
    g.addColorStop(0, "#fff4d2");
    g.addColorStop(0.25, color);
    g.addColorStop(1, shadow);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fill();
  };
  ctx.save();
  ctx.fillStyle = "#040917";
  ctx.fillRect(0, 0, 600, 300);
  ctx.translate(300, 150);
  glow(70, 0, 360, "#253d65", 0.55);
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = rand() < 0.8 ? "#8cb3d46b" : "#e4faffae";
    const r = rand() ** 3 * 2 + 0.6;
    ctx.fillRect(rand() * 600 - 300, rand() * 300 - 150, r, r);
  }
  ctx.rotate(-0.29);
  ctx.globalCompositeOperation = "lighter";
  if (id === "jet" || id === "comet") {
    const jet = id === "jet";
    for (let i = 0; i < 6800; i++) {
      const u = rand(),
        x = 445 * u - 214,
        y = (rand() + rand() - 1) * (17 + u * 71) + Math.sin(23 * u) * u * 13;
      ctx.fillStyle = jet ? (rand() > 0.42 ? "#bb396754" : "#5140ca60") : "#428bb751";
      ctx.fillRect(x, y, rand() * 4, rand() * 2);
    }
    for (let i = 0; i < 6; i++)
      glow(i * 66 - 210, 0, 55 - i * 3, jet ? "#cc95fc" : "#83edff", 0.85);
    glow(-210, 0, 116, jet ? "#ff7024" : "#5fcfff");
    glow(-210, 0, 40, "#ffffff");
  } else if (id === "giant" || id === "heat" || id === "impact" || id === "2026 ED138") {
    const blue = id === "2026 ED138",
      hit = id === "impact",
      giant = id === "giant";
    glow(-60, 0, 261, blue ? "#337ace" : "#ff651c");
    ctx.globalCompositeOperation = "source-over";
    ball(-61, 0, hit ? 85 : 121, blue ? "#9fb5da" : "#ff7925", giant ? "#901c0b" : "#0b0917");
    if (hit) ball(100, 0, 70, "#ff6a29");
    ctx.globalCompositeOperation = "lighter";
    if (hit || giant)
      for (let i = 0; i < 4500; i++) {
        const a = rand() * tau,
          r = rand() ** 0.5 * (hit ? 205 : 121);
        ctx.fillStyle = "#ff803329";
        ctx.fillRect(
          (hit ? 23 : -61) + r * Math.cos(a) * (hit ? 0.33 : 1),
          r * Math.sin(a),
          rand() * 6,
          rand() * 4,
        );
      }
    if (!blue) {
      glow(hit ? 20 : 136, 0, hit ? 135 : 62, "#ff8b38");
      glow(hit ? 20 : 136, 0, 32, "#ffffff");
    }
  } else if (id === "Gaia-14 AB b" || id === "Gaia BH27" || id === "Dormant black holes") {
    glow(-78, 0, 152, "#ff921e");
    glow(-78, 0, 55, "#fffdd1");
    glow(87, 0, 93, "#6db3fd");
    glow(87, 0, 47, "#fffde4");
    if (id !== "Gaia-14 AB b") {
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#03050b";
      ctx.beginPath();
      ctx.arc(87, 0, 31, 0, tau);
      ctx.fill();
    }
  } else {
    const lens = id === "Euclid strong lenses" || id === "MG B2016+112",
      shadow = id === "eclipse";
    glow(shadow ? -114 : 0, 0, 152, "#ff9b48");
    glow(shadow ? -114 : 0, 0, 49, "#ffffff");
    if (shadow) {
      ctx.globalCompositeOperation = "source-over";
      ball(0, 0, 56, "#c79473");
      ctx.globalCompositeOperation = "lighter";
    }
    ctx.scale(1, lens ? 1 : 0.36);
    for (let i = 0; i < 175; i++) {
      const r = lens ? 96 + rand() * 22 : 64 + i * 1.14;
      ctx.strokeStyle = lens ? "#368cff15" : i % 3 ? "#ff9f6244" : "#93aaff78";
      ctx.lineWidth = lens ? 2 : rand() * 3.8;
      if (!lens && Math.cos(r * 0.114) > 0.52) continue;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, lens ? tau * 0.86 : tau);
      ctx.stroke();
    }
  }
  ctx.restore();
}
export function DiscoveryPreview({ id }: { id: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx) paint(ctx, id);
  }, [id]);
  return <canvas aria-hidden="true" width="600" height="300" ref={ref} />;
}
