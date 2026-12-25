import { describe, expect, it } from "vitest";
import { EVENT_REPLAYS } from "../features/replay/eventReplay";
import pilot from "../../studio/death-of-a-star.json";
import merger from "../../studio/neutron-star-merger.json";
import echo from "../../studio/light-echo.json";
import { compileMovie } from "./timeline";

const shot = { duration: 1, eventTime: [0, 1] as [number, number] };
describe("Atlas Studio", () => {
  it.each([
    [pilot, 30],
    [merger, 22],
    [echo, 23],
  ] as const)("samples $scene at preview and delivery rates", (movie, duration) => {
    for (const fps of [30, 60]) {
      const film = compileMovie(movie, fps);
      expect(film.frames).toBe(duration * fps);
      const first = film.sample(0);
      for (let n = 0; n < film.frames; n++) film.sample(n);
      expect(film.sample(0)).toEqual(first);
      expect(film.sample(film.frames - 1).timeMs).toBe(film.event.endTimeMs);
      expect(() => film.sample(film.frames)).toThrow();
    }
  });
  it.each(EVENT_REPLAYS)("resolves all $id presets and comparisons from the catalogue", (event) => {
    const film = compileMovie(
      {
        scene: event.id,
        shots: event.views.map((view) => ({ ...shot, view, alternate: !!event.comparison })),
      },
      30,
    );
    event.views.forEach((_, i) =>
      expect(film.sample(i * 30)).toMatchObject({ view: i, alternate: !!event.comparison }),
    );
    if (!event.comparison)
      expect(() =>
        compileMovie({ scene: event.id, shots: [{ ...shot, alternate: true }] }, 30),
      ).toThrow();
  });
  it("cuts on the exact frame, including a reverse seek and an eased camera move", () => {
    const film = compileMovie(
      {
        scene: "at2019qiz",
        shots: [
          {
            ...shot,
            eventTime: [10, 5],
            from: { eye: [0, 0, 5], target: [0, 0, 0], fov: 60 },
            to: { eye: [0, 0, 9], target: [2, 0, 0], fov: 40, roll: 30 },
          },
          { ...shot, eventTime: [2, 2] },
        ],
      },
      5,
    );
    expect(film.sample(1).pose?.eye[2]).toBe(5.625);
    expect(film.sample(2)).toMatchObject({
      timeMs: 7500,
      pose: { eye: [0, 0, 7], target: [1, 0, 0], fov: 50, roll: 15 },
    });
    expect(film.sample(4).timeMs).toBe(5000);
    expect(film.sample(5)).toMatchObject({ timeMs: 2000, pose: undefined });
  });
  it("rejects bad input before export", () => {
    for (const change of [
      { duration: 0.01 },
      { eventTime: [0, 24] },
      { eventTime: [-1, 1] },
      { view: "missing" },
      { from: { eye: [0] } },
      { offset: 2 },
    ]) {
      expect(() =>
        compileMovie({ scene: "at2019qiz", shots: [{ ...shot, ...change }] }, 30),
      ).toThrow(/shot 1/);
    }
    expect(() => compileMovie({ scene: "unknown", shots: [shot] }, 30)).toThrow();
  });
});
