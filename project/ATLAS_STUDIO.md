# Atlas Studio

Atlas Studio exports silent, vertical MP4s using the [local event catalogue](../src/features/replay/eventReplay.ts) and [dated Atlas scenes](../src/studio/atlasScenes.ts). The tool runs from a checkout. It adds no route or controls to the public app. Supported local events include Death of a star (`tidal-encounter`), AT2019qiz, GW170817, V838 Mon and the 2024 eclipse. Dated shots use the Crab reconstruction, Galactic Centre system or STORM 58. Studio does not export arbitrary Atlas navigation or spacecraft missions.

## Render a film

Follow the [development setup](../CONTRIBUTING.md#run-a-fresh-checkout). Install full Chromium with `pnpm exec playwright install chromium`. For MP4 output, use FFmpeg with libx264 on PATH or set `FFMPEG_PATH=/absolute/path/to/ffmpeg` in the environment or an untracked `.env.studio.local` at the repository root.

```sh
pnpm studio:preview death-of-a-star --stills 0,90,480,899
pnpm studio:preview death-of-a-star
pnpm studio:render death-of-a-star
pnpm studio:render death-of-a-star --clean
pnpm studio:render crab-flight --fps 30
pnpm studio:render invisible-centre --fps 30
pnpm studio:render first-exomoons --fps 30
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
- Use the exact catalogue `view` name or omit it for the tour. Set `alternate` to true only for events with a comparison. The numeric option index is also accepted. For `tidal-encounter` use 0 for disruption, 1 for the deep pass and 2 for the wide flyby. The existing `death-of-a-star` movie file still targets `at2019qiz`.
- A fixed `from` pose overrides the preset camera. Add `to` for a smooth move. The `eye` and `target` triples use local scene coordinates. The vertical `fov` and optional `roll` are degrees. Use preset cameras for views whose geometry depends on the observer, such as the local eclipse sky.
- Positive `offset` moves the subject down by a fraction of frame height. Keep its absolute value at or below 0.5. Use short `caption` lines separated by `\n`.

## Timed narration drafts

Russian subtitle masters for [Invisible centre](../studio/subtitles/invisible-centre.ru.srt), [Crab flight](../studio/subtitles/crab-flight.ru.srt) and [First exomoons?](../studio/subtitles/first-exomoons.ru.srt) use UTF-8 SubRip timestamps relative to the first frame. Pair these with the corresponding `--clean` master to avoid overlapping the English labels or graph. The cues follow the edit and may need retiming after voice recording. A change to shot durations or order requires reviewing the cues. The movies remain silent until a voice track is added.

To mux a selectable track without re-encoding the video, run the following from the repository root with FFmpeg on PATH.

```sh
pnpm studio:render first-exomoons --fps 30 --clean
ffmpeg -i studio-output/first-exomoons/render-clean.mp4 -i studio/subtitles/first-exomoons.ru.srt -map 0:v -map 1:s -c:v copy -c:s mov_text -metadata:s:s:0 language=rus studio-output/first-exomoons/ru.mp4
```

## Film a dated Atlas scene

Use `epochs` with two UTC timestamps in ISO format ending in `Z` in place of `eventTime`. Include a `from` pose in every dated shot. The shot duration sets the compression of astronomical time. The camera eases in and out by default. Choose `travel: "linear"` for a constant rate or `travel: "log"` to interpolate the logarithm of the distance to the target. Times, camera units and scientific limits are specific to the source.

For a continuous move, set `travel: "spline"` on adjacent dated shots of at least two frames each. Match the view, epoch and camera pose at each join. Studio samples the shared key once and uses monotone cubic interpolation for time, aim, direction components, log distance, field of view and roll. The camera can turn while its distance reaches a minimum. A cut or a change of view starts a new curve.

- [Crab flight](../studio/crab-flight.json) uses the [Crab model](./CRAB_NEBULA.md) from 1054 through the SITELLE reference epoch. Gas poses are in field widths relative to the expansion centre, along the registered image axes. Offline export recomputes the optical medium for every distinct evolving epoch. The shared interactive replay retains its fixed observer and refresh limit. After the fly-through, the edit cuts across the gap in scale to the separately positioned ATNF J0534+2200 at the reference epoch. Pulsar poses use the same axes and represent distances in model neutron-star radii from the pulsar. Studio captures a six-face environment at the pulsar once at that epoch, before adding the star and beams. Escaping rays sample this environment even outside the camera frame. This neglects small parallax across the pulsar close-up. The illustrative beam phase follows film seconds. The explosion, gas depth, apparent colours and beam orientation are model assumptions.
- [Invisible centre](../studio/invisible-centre.json) uses AU relative to Sagittarius A* in Atlas world axes. The [orbital catalogue](./GALACTIC_CENTRE_CATALOG.md) supplies 39 admitted stellar trajectories. Unresolved points use the shared stellar colours and compressed exposure. Each fading trail samples up to 1,180 days of past motion. The opening pairs the S39 and S14 passages in 2000. Orbital time advances throughout the approach. Trails stay in the overlay pass and soften locally where lensing separates the star image from its geometric position. The illustrative disc phase follows the same epoch at 1/30,000 of the orbital rate to avoid flicker. The orbit providers do not put stars next to the horizon.
- [First exomoons?](../studio/first-exomoons.json) uses STORM 58 radii relative to its planetary host. The three objects remain candidates. Use `transit` with a satellite ID for an individual model light curve. The [calculation](../src/studio/transit.ts) uses projected disc overlap for a distant observer along +X, with an opaque satellite, uniform host and illustrative orbit. The cinematic camera is much closer. There is no measured photometry in the graph. Use `--clean` to omit both captions and curves.

The offline scene uses a fixed 1920-pixel reference height for visibility transitions across output sizes. A soft light-scatter pass affects only the exported image. Retain the source notes beside each MP4.

## Frame contract

[Studio](../src/studio/capture.ts) samples existing [event actors](../src/engine/rendering/eventReplayVisual.ts) and Atlas models offline. There is no interactive launch, secondary animation loop or new saved-link format. The [edit list](../src/studio/timeline.ts) maps an integer frame to a seek on the [shared replay lifecycle](./SCENARIO_REPLAY.md). It waits for textures, uses the shared camera fit, lens and scene passes, and captures lossless PNGs at fixed resolution. The browser exits after the job. The runner compares the first frame byte for byte before and after a seek to the end. GPU drivers, Chromium builds and installed fonts can affect pixels across machines.

Run `pnpm test src/studio src/engine/rendering/eventReplayVisual.test.ts` for edit boundaries, camera framing, replay coverage and backward seeks. Inspect the shot changes at delivery aspect ratio before encoding.
