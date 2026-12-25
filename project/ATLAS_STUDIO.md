# Atlas Studio

Atlas Studio exports silent, vertical MP4s from the [local event catalogue](../src/features/replay/eventReplay.ts). The tool runs from a checkout. It adds no route or controls to the public app. It currently supports AT2019qiz, GW170817, V838 Mon and the 2024 eclipse. Flights through Atlas space, spacecraft, the Crab reconstruction and planet studies have different coordinate and time bases and are outside this exporter.

## Render a film

Follow the [development setup](../CONTRIBUTING.md#run-a-fresh-checkout). Install full Chromium with `pnpm exec playwright install chromium`. For MP4 output, use FFmpeg with libx264 on PATH or set `FFMPEG_PATH=/absolute/path/to/ffmpeg` in the environment or an untracked `.env.studio.local` at the repository root.

```sh
pnpm studio:preview death-of-a-star --stills 0,90,480,899
pnpm studio:preview death-of-a-star
pnpm studio:render death-of-a-star
pnpm studio:render death-of-a-star --clean
```

By default, the [runner](../scripts/studio.mjs) writes to `studio-output/<slug>/`. Pass `--out DIR` to choose another parent folder. Preview uses 540 × 960 at 30 fps. Render uses 1080 × 1920 at 60 fps. Use `--width 2160` for 2160 × 3840 on capable hardware. Width must be a multiple of 18 from 180 through 2160. Use `--fps` for integer rates from 1 through 120.

- `--stills` exports zero-based PNG frame numbers at the selected rate without encoding a movie.
- `--clean` omits all lettering and its shading. It writes a separate file with the suffix `-clean`.
- Each successful encode replaces the corresponding MP4 and writes a text file with the event source, model limits and sky credits. Keep relevant notices with the video. Check [asset-specific credits](./THIRD_PARTY.md) before distribution.
- A render uses a fresh browser context with intercepted local requests. No preview server or internet connection is needed once the tools are installed.

## Direct a new film

Copy [Death of a Star](../studio/death-of-a-star.json) for camera moves or [Light Echo](../studio/light-echo.json) and [Neutron Star Merger](../studio/neutron-star-merger.json) for preset views. Name the file `studio/<slug>.json` using lowercase letters, digits and hyphens.

- Set `scene` to the stable event ID. The optional `credit` is a short line above the captions.
- Each entry in `shots` contributes `duration` seconds of screen time. Choose durations that cover whole frames at both rates. The pair `eventTime` gives the first and last presentation seconds within the replay. Use equal values to freeze the event or descending values to rewind. A single-frame shot uses the first time.
- Use the exact catalogue `view` name or omit it for the tour. Set `alternate` to true only for events with a comparison.
- A fixed `from` pose overrides the preset camera. Add `to` for a smooth move. The `eye` and `target` triples use local scene coordinates. The vertical `fov` and optional `roll` are degrees. Use preset cameras for views whose geometry depends on the observer, such as the local eclipse sky.
- Positive `offset` moves the subject down by a fraction of frame height. Keep its absolute value at or below 0.5. Use short `caption` lines separated by `\n`.

## Frame contract

[Studio](../src/studio/capture.ts) samples existing [event actors](../src/engine/rendering/eventReplayVisual.ts) offline. There is no interactive launch, secondary animation loop or new saved-link format. The [edit list](../src/studio/timeline.ts) maps an integer frame to a seek on the [shared replay lifecycle](./SCENARIO_REPLAY.md). It waits for textures, uses the shared camera fit, lens and scene passes, and captures lossless PNGs at fixed resolution. The browser exits after the job. The runner compares the first frame byte for byte before and after a seek to the end. GPU drivers, Chromium builds and installed fonts can affect pixels across machines.

Run `pnpm test src/studio/timeline.test.ts src/engine/rendering/eventReplayVisual.test.ts` for edit boundaries, camera framing, replay coverage and backward seeks. Inspect the shot changes at delivery aspect ratio before encoding.
