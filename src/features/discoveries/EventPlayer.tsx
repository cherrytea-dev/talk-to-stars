import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EARTH, heatRise, reading, ringLight, TOUR, type EventStory } from "./events";
import type { createEventRenderer } from "./eventRenderer";
import "./eventPlayer.css";

function Signal({ heat, t }: { heat: boolean; t: number }) {
  const line = useMemo(
    () =>
      Array.from({ length: 161 }, (_, i) => {
        const x = i / 160,
          y = heat ? heatRise(x) / 610 : ringLight(x);
        return `${100 * x},${19 - y * 17}`;
      }).join(" "),
    [heat],
  );
  return (
    <figure className="event-signal">
      <figcaption>{heat ? "Temperature rise" : "Starlight"} · model</figcaption>
      <svg viewBox="0 0 100 21" preserveAspectRatio="none" aria-hidden="true">
        <polygon points={"0,21 " + line + " 100,21"} fill="currentColor" opacity=".12" />
        <polyline points={line} fill="none" stroke="currentColor" strokeWidth=".8" />
        <path d={`M${100 * t} 0v21`} stroke="white" strokeWidth=".6" />
      </svg>
    </figure>
  );
}

export function EventPlayer({
  story,
  initial,
  close,
  fly,
}: {
  story: EventStory;
  initial: string;
  close: () => void;
  fly?: () => void;
}) {
  const { id, views } = story;
  const dialog = useRef<HTMLDialogElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof createEventRenderer> | null>(null);
  const [view, setView] = useState(initial);
  const [angle, setAngle] = useState(initial === EARTH ? 17 : 90);
  const [observed, setObserved] = useState(initial === EARTH);
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(!matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [t, setT] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const isJet = id === "jet";
  const orbit = view !== EARTH && view !== TOUR && view !== "Follow planet" && !isJet;
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    let closed = false;
    void import("./eventRenderer")
      .then(({ createEventRenderer }) => {
        if (closed) return;
        scene.current = createEventRenderer(canvas.current!, id);
        setStatus("ready");
      })
      .catch(() => {
        if (!closed) setStatus("failed");
      });
    return () => {
      closed = true;
      scene.current?.dispose();
      scene.current = null;
      el.close();
    };
  }, [id]);
  const refresh = useEffectEvent(() => scene.current?.draw({ view, t, angle, observed }));
  useEffect(() => {
    if (status !== "ready") return;
    let last = performance.now(),
      frame = 0;
    function tick(now: number) {
      if (now - last >= 1000 / 40) {
        const dt = Math.min(0.12, (now - last) / 1000);
        last = now;
        if (playing) setT((old) => (old >= 1 ? 0 : Math.min(1, old + (dt * speed) / 24)));
        else refresh();
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [status, playing, speed]);
  useEffect(() => {
    if (status === "ready") scene.current?.draw({ view, t, angle, observed }, true);
  }, [status, t, view, angle, observed]);
  const seek = (x: number) => {
    setPlaying(false);
    setT(x);
  };
  function select(v: string) {
    scene.current?.reset();
    setView(v);
    if (isJet) {
      setAngle(v === EARTH ? 17 : 90);
      setObserved(v === EARTH);
    }
    if (v === TOUR) {
      setT(0);
      setPlaying(true);
    }
  }
  return createPortal(
    <dialog
      className="event-player"
      ref={dialog}
      aria-label={story.title}
      onCancel={close}
      style={{ "--accent": story.color } as React.CSSProperties}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.code === "Space" && e.target === dialog.current) {
          e.preventDefault();
          setPlaying(!playing);
        }
      }}
    >
      <header>
        <div>
          <small>
            {story.title} · {story.status}
          </small>
          <h2>{story.headline}</h2>
        </div>
        <button onClick={close} aria-label="Close event">
          ✕
        </button>
      </header>
      <section className="event-stage">
        <canvas ref={canvas} aria-label={story.title + " 3D reconstruction"} />
        <output>{reading(id, t, angle, observed)}</output>
        {(id === "eclipse" || id === "heat") && <Signal heat={id === "heat"} t={t} />}
        {status !== "ready" && (
          <span role="status">
            {status === "failed"
              ? "Unable to start the WebGL scene. Close and reopen to retry."
              : "Preparing 3D scene…"}
          </span>
        )}
        {orbit && <small>Drag to orbit · Scroll or pinch to zoom</small>}
      </section>
      <div className="event-controls">
        <nav aria-label="Viewpoints">
          {views.map((v) => (
            <button key={v} onClick={() => select(v)} aria-pressed={v === view}>
              {v}
            </button>
          ))}
          {fly && (
            <button
              className="event-fly"
              onClick={() => {
                close();
                fly();
              }}
            >
              Fly to Atlas ↗
            </button>
          )}
        </nav>
        {isJet && view !== TOUR && (
          <div className="event-angle">
            <button aria-pressed={!observed} onClick={() => setObserved(false)}>
              Physical
            </button>
            <button aria-pressed={observed} onClick={() => setObserved(true)}>
              Apparent
            </button>
            <label>
              Angle{" "}
              <input
                type="range"
                min="1"
                max="90"
                value={angle}
                onChange={(e) => {
                  setAngle(Number(e.target.value));
                  setView("Custom");
                }}
              />{" "}
              {angle}°
            </label>
          </div>
        )}
        <div className="event-time">
          <button onClick={() => setPlaying(!playing)}>{playing ? "Pause" : "Play"}</button>
          <input
            aria-label="Event timeline"
            type="range"
            min="0"
            max="1"
            step=".001"
            value={t}
            onChange={(e) => seek(Number(e.target.value))}
          />
          <select
            value={speed}
            aria-label="Playback speed"
            onChange={(e) => setSpeed(Number(e.target.value))}
          >
            {[0.25, 0.5, 1, 2, 4].map((v) => (
              <option key={v} value={v}>
                {v}×
              </option>
            ))}
          </select>
        </div>
        <div className="event-stops">
          {story.moments.map(([pos, name]) => (
            <button key={name} onClick={() => seek(pos)}>
              {name}
            </button>
          ))}
        </div>
        <p>
          {story.model}{" "}
          <a href={story.url} target="_blank" rel="noreferrer">
            {story.source} ↗
          </a>
          {id === "giant" && (
            <>
              {" "}
              ·{" "}
              <a
                href="https://science.nasa.gov/missions/hubble/nasa-hubble-helps-detect-wake-of-betelgeuses-elusive-companion-star/"
                target="_blank"
                rel="noreferrer"
              >
                Hubble ↗
              </a>
            </>
          )}
        </p>
      </div>
    </dialog>,
    document.body,
  );
}
