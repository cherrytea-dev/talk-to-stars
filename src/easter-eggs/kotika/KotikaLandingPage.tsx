import { useEffect, useRef, useState } from "react";

import { KotikaLandingScene } from "./KotikaLandingScene";
import { createAtlasReturnHref } from "./kotikaLandingRoute";
import "./kotikaLanding.css";

export function KotikaLandingPage() {
  const sceneHostRef = useRef<HTMLDivElement>(null);
  const [sceneFailed, setSceneFailed] = useState(false);
  const sceneRef = useRef<KotikaLandingScene | null>(null);
  const [hearts, setHearts] = useState<{ left: string; top: string }[]>([]);
  const [waves, setWaves] = useState(0);
  const [handVisible, setHandVisible] = useState(false);

  useEffect(() => {
    const host = sceneHostRef.current;
    if (!host) return;

    let failureTimer = 0;
    try {
      sceneRef.current = new KotikaLandingScene(host);
    } catch {
      failureTimer = window.setTimeout(() => setSceneFailed(true), 0);
    }

    return () => {
      window.clearTimeout(failureTimer);
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  return (
    <main className="kotika-landing">
      <div
        ref={sceneHostRef}
        className="kotika-landing__scene"
        aria-label="Закат у уютной хижины на Планете Котика"
      />
      <div className="kotika-landing__sunset-glow" aria-hidden="true" />
      {handVisible && (
        <div
          key={`hand-${waves}`}
          className="kotika-landing__hand-entrance"
          aria-hidden="true"
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setHandVisible(false);
          }}
        >
          <svg className="kotika-landing__hand" viewBox="0 0 220 310">
            <path
              d="M65 310 72 237c2-20-4-31-13-45L28 144c-8-13 8-24 18-13l25 29L48 75c-4-15 17-21 22-6l24 66L82 39c-2-16 20-19 23-3l16 92 3-99c0-16 22-16 23 0l2 103 15-74c3-15 24-11 22 5l-11 103 15-23c9-13 27-3 20 11l-30 61c-8 17-17 27-20 45l-5 50Z"
              fill="#e9ad83"
              stroke="#784b40"
              strokeWidth="5"
              strokeLinejoin="round"
            />
            <path d="M73 255c26 9 57 11 89 2l-5 53H66Z" fill="#805a65" />
            <path d="M73 255c26 9 57 11 89 2" fill="none" stroke="#f3d7bd" strokeWidth="7" />
          </svg>
        </div>
      )}
      <div key={waves} className="kotika-landing__hearts" aria-hidden="true">
        {hearts.map((position, index) => (
          <span
            key={index}
            style={position}
            onAnimationEnd={index === hearts.length - 1 ? () => setHearts([]) : undefined}
          >
            ♥
          </span>
        ))}
      </div>
      <header className="kotika-landing__title">
        <p>СЕМЕЙНАЯ ПАСХАЛКА · ПОВЕРХНОСТЬ</p>
        <h1>Планета Котика</h1>
        <span>Вечер у дома · погода мурчательная</span>
      </header>

      <section className="kotika-landing__message" aria-label="Приветствие жителей">
        <p>Два местных котика машут тебе лапками.</p>
        <strong aria-live="polite">
          {waves ? "Котики заметили твой привет!" : "Кажется, тебя ждали."}
        </strong>
      </section>

      <nav className="kotika-landing__actions" aria-label="Действия на Планете Котика">
        <button
          type="button"
          onClick={() => {
            setHearts(sceneRef.current?.getGreetingPositions() ?? []);
            setWaves((count) => count + 1);
            setHandVisible(true);
          }}
        >
          <span key={waves} className={waves ? "kotika-wave" : undefined} aria-hidden="true">
            👋
          </span>
          Помахать в ответ
        </button>
        <a href={createAtlasReturnHref(window.location.search)}>Назад к звёздам</a>
      </nav>

      {sceneFailed && (
        <p className="kotika-landing__fallback" role="status">
          Закат спрятался за облаками, но котики всё равно машут.
        </p>
      )}
    </main>
  );
}
