import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const lenses = [
  {
    name: "NGC 6505",
    detail: "Euclid · foreground z = 0.042 · source z = 0.406 · Einstein radius 2.5″",
    url: "https://arxiv.org/abs/2502.06505",
  },
  {
    name: "MG B2016+112",
    detail: "Chandra · source z = 3.273 · two active nuclei separated by 175 pc in projection",
    url: "https://arxiv.org/abs/2609.38590",
  },
];

// Inverse ray map in Einstein radii. Singular isothermal sphere with
// external shear, not a reconstruction of the measured mass distribution.
export function rayScale(radius: number) {
  return radius > 0 ? 1 - 1 / radius : 0;
}
function render(canvas: HTMLCanvasElement, pair: boolean, offset: number, source: boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const n = canvas.width;
  const image = ctx.createImageData(n, n);
  const pixels = image.data;
  const shear = pair ? 0.13 : 0.035;
  const scale = ((source ? 0.58 : 1.86) * 2) / n;
  let index = 0;
  for (let j = 0; j < n; j++) {
    const y = (j - n / 2) * scale;
    for (let i = 0; i < n; i++) {
      const x = (i - n / 2) * scale;
      const r = Math.sqrt(x * x + y * y);
      const f = rayScale(r);
      const u = source ? x : x * (f - shear) - offset;
      const v = source ? y : y * (f + shear) - offset * 0.28;
      const d = Math.sqrt(u * u + v * v * 1.65);
      const grain = ((i * 1973 + j * 9277 + i * j * 13) % 127) / 127;
      const a = source ? 0 : Math.exp(-4.3 * Math.sqrt(Math.sqrt(x * x + 1.6 * y * y))) * 2.1;
      let blue = 0,
        hot = 0;
      if (d < 1.6) {
        const spiral = Math.cos(2 * Math.atan2(v * 1.28, u) + 19 * d);
        const clumps =
          0.82 +
          0.12 * Math.sin(100 * u + 40 * v) * Math.cos(62 * v) +
          0.06 * Math.sin(134 * v - 23 * u);
        blue = Math.exp(-d * 10) * (1.55 + 0.58 * spiral) * clumps;
        if (pair) {
          const first = (u + 0.058) ** 2 + (v - 0.032) ** 2,
            second = (u - 0.058) ** 2 + (v + 0.032) ** 2;
          hot = 1.6 / (1 + first * 2700);
          blue = 0.42 * blue + 2 / (1 + second * 2700);
        } else hot = 0.78 * Math.exp(-d * 32);
      }
      const noise = grain * (4 + Math.min(1, blue + a) * 15);
      pixels[index++] = 3 + noise + 310 * a + 80 * blue + 300 * hot;
      pixels[index++] = 7 + noise + 203 * a + 188 * blue + 122 * hot;
      pixels[index++] = 16 + noise + 136 * a + 320 * blue + 65 * hot;
      pixels[index++] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  if (source && pair) {
    ctx.strokeStyle = "#c8e4ed";
    ctx.lineWidth = 1.5;
    const left = n / 2 - 0.058 / scale,
      right = n - left;
    const baseline = n * 0.64;
    ctx.beginPath();
    ctx.moveTo(left, baseline - 6);
    ctx.lineTo(left, baseline);
    ctx.lineTo(right, baseline);
    ctx.lineTo(right, baseline - 6);
    ctx.stroke();
    ctx.fillStyle = "#d6edf9";
    ctx.font = "17px monospace";
    ctx.textAlign = "center";
    ctx.fillText("175 pc", n / 2, baseline + 24);
  }
}

export function LensStudy({ initial, close }: { initial: number; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [selected, setSelected] = useState(initial);
  const [source, setSource] = useState(false);
  const [offset, setOffset] = useState(initial ? 0.21 : 0);
  const lens = lenses[selected];
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      render(canvas.current!, selected === 1, offset, source),
    );
    return () => cancelAnimationFrame(frame);
  }, [selected, offset, source]);
  return createPortal(
    <dialog className="lens-study" aria-label="Gravitational lensing" ref={ref} onCancel={close}>
      <header>
        <span>Gravitational lensing</span>
        <button aria-label="Close lens study" onClick={close}>
          ✕
        </button>
      </header>
      <nav>
        {lenses.map((l, i) => (
          <button
            key={l.name}
            aria-pressed={i === selected}
            onClick={() => {
              setSelected(i);
              setOffset(i ? 0.21 : 0);
              setSource(false);
            }}
          >
            {l.name}
          </button>
        ))}
      </nav>
      <canvas
        ref={canvas}
        width="640"
        height="640"
        aria-label={source ? "Unlensed source model" : "Lensed galaxy model"}
      />
      <nav>
        <button onClick={() => setSource(false)} aria-pressed={!source}>
          Lensed view
        </button>
        <button onClick={() => setSource(true)} aria-pressed={source}>
          Source close-up
        </button>
      </nav>
      <label>
        Source offset <output>{offset.toFixed(2)} θE</output>
        <input
          type="range"
          min="-0.85"
          max="0.85"
          step="0.01"
          value={offset}
          disabled={source}
          onChange={(event) => setOffset(Number(event.target.value))}
        />
      </label>
      <p>
        {lens.detail}.{" "}
        <a href={lens.url} target="_blank" rel="noreferrer">
          Study ↗
        </a>
      </p>
      <small>
        Illustrative ray tracing with a spherical lens and external shear. Source sizes, alignment
        and colours are modelled.
        {selected === 1 ? " Nuclear spacing is enlarged for visibility." : ""}
      </small>
    </dialog>,
    document.body,
  );
}
