# Scenario replay

Replay uses the existing application clock: `simulationTimeMs`, `timePaused` and `timeRate` in `FlightLab`. Actors do not advance private clocks. The shared Time panel is the date, speed and Play/Pause interface for spacecraft missions and historical reconstructions.

## Runtime and ownership

`features/replay/replayDirector.ts` owns event windows, pacing directives and advancement to the next event boundary or endpoint. `scenarioPlayback.ts` provides the common positioning → settling → playing → complete lifecycle. Both spacecraft and Crab use it. Actor code supplies its coverage, presentation-rate policy, events, initial view and evaluated visual state.

Preparation waits for the camera and required actor assets. Play/Pause retains the scenario, including during preparation. Choosing a speed switches to manual pacing without cancelling the scenario. A date seek pauses at the requested covered epoch. Automatic Crab pacing derives from the common date, so restoring a middle-phase link does not replay the initial slow pacing.

Crab remains active at its endpoint for inspection. Spacecraft completion returns to ordinary paused time, preserving the existing mission behavior. A manual orbit transfers camera ownership to the user without ending the scenario. The selection cursor always uses renderer time, independent of this clock.

Historical sessions retain a return-context snapshot, not a second advancing clock. Exiting restores the prior date, rate, pause state and view; selecting another object restores the prior clock before its navigation. Solar ephemerides continue to use the saved covered epoch while Crab's historical session is active, rather than evaluating the JPL approximation in 1054. A shared historical view has no preceding session to restore, so exiting it returns to a covered present-day reference.

## Persistence and compatibility

Historical links use `scenario=crab-nebula` plus the existing `time`, `rate`, camera and target fields. They open paused. Legacy `crabYear` links are translated into the same date and scenario identity on read, and are never emitted. There is no `CrabEvolutionState`, private timeline widget or `advanceCrabEvolution` loop.

Ordinary spacecraft links retain their existing date and pose behavior; they do not persist the cinematic director session. The public mission entry point delegates to the shared scenario entry point.

## Actor evaluation

The Crab evaluator receives the common epoch and returns a deterministic visual frame. It advects copies of the source parcels, updates their emission field and evaluates the flash. Original source buffers and the static image registration are immutable. The reference endpoint must exactly reproduce the source gas positions. Its trajectories reverse a nonlinear collapse of the reference snapshot, with monotone outward radii and no seed shell. The optical-filament mean expansion ratio anchors the endpoint velocity gradient; its historical extrapolation and differential profile remain kinematic assumptions. Source display colours stay fixed, and a fixed observer inside the reference extent lets the gas expand around the camera. The flash brightness is illustrative, not a hydrodynamic solution or recovered historical movie; see [CRAB_NEBULA.md](./CRAB_NEBULA.md).

A new actor should supply coverage, evaluation and camera/pacing policy to this runtime. It must not add another clock, alternate Play/Pause controls or an independent animation loop.

## Local event demonstrations

[Event definitions](../src/features/replay/eventReplay.ts) supply the Playable and Explore search entries, sources, camera options and timeline cues. A demonstration is an event, independent of the selected catalogue ID and host chain. A declared arrival anchor locates the demonstration without assigning a surviving object, physical level or comparison radius. Legacy unanchored demonstrations still open directly. The [event layer](../src/engine/rendering/eventReplayVisual.ts) uses the Atlas scene, renderer, camera controller and shared lifecycle. During the draw it suppresses unrelated Atlas layers. The underlying selection and clock resume on exit.

As in formation playback, the timeline measures presentation seconds from zero. The common time field encodes that offset. A shared link restores the event paused, keeping the return pose in the ordinary position and quaternion. The optional event pose stores the manually adjusted local eye, quaternion and orbit focus. Choosing a camera preset resumes directed framing. Object and the Time information button identify the observational evidence and the illustrative parts.

- [AT2019qiz](https://www.eso.org/public/news/eso2018/) motivates an illustrative stellar encounter. The close and wide passes share the same cue times. The wide pass doubles the model minimum separation. The shared Schwarzschild lens evaluates the disc and background. Stream motion and the accretion history are schematic.
- [V838 Monocerotis](https://science.nasa.gov/mission/hubble/science/science-highlights/seeing-light-echoes/) uses stationary procedural dust with excess travel distance `length(position) - z` for the distant observer along +Z. Turning the camera exposes surfaces of equal delay while retaining that observer.
- [GW170817](https://www.eso.org/public/news/eso1733/) uses a fourth-root inspiral truncated at contact, illustrative wave guides and expanding ejecta. The timeline compresses days of colour evolution. It supplies neither a detector waveform nor a numerical relativity solution.
- The [8 April 2024 eclipse](https://eclipse.gsfc.nasa.gov/SEbeselm/SEbeselm2001/SE2024Apr08Tbeselm.html) uses a first-order approximation around 18 TDT from Fred Espenak, NASA GSFC. Only the Earth view uses that projected shadow track. Alignment compresses distances and the local sky demonstrates the angular size ratio near greatest eclipse. This does not change ordinary lunar ephemerides or provide local contact predictions.

## Death of a star

**Identity and arrival.** `tidal-encounter` uses the existing central black hole of NGC 4945 as an illustrative setting. Its representative maser mass is 1.4 million solar masses at the source calibration. The [catalogue](./BLACK_HOLE_CATALOG.md) supplies its position and adopted host distance. The model has a non-spinning black hole of one million solar masses and a one-solar-mass star. No flare is asserted in NGC 4945. The separate `at2019qiz` demonstration and Studio shots keep their original timings. [Nicholl et al.](https://academic.oup.com/mnras/article/499/1/482/5920142) found a partial disruption compatible with AT2019qiz.

**Required experience.** In 120 presentation seconds the tour covers approximately seven hours before pericentre through the first year. The default tour keeps the hole centred and the orbital frame fixed. Cut between fixed physical scales for the approach, close pass, outgoing stream, fallback and annual overview. There is no radius tracking or continuous zoom in the overview. Hold one scale across the whole final sequence from day 30. A projected ruler in AU measures distances in the focal plane. Users can lock any of the six scales for the entire replay, including when gas moves out of frame. Fixed scales use additional saved view IDs after the existing presets. Tracking and inner-flow close-ups require explicit view selection. The default geometry shows the horizon, a minimum-size locator, the red sink boundary when resolved and a single neutral tone for the gas. Lensing is opt-in via the replay control or `observer=1`. The edge-on preset shows vertical extent. Users can take over the camera, pause, scrub and compare three passes at the same time. The shared clock maps to approximate physical offsets using piecewise interpolation of asinh(time / 300 s). A visibility halo marks an unresolved star. Free orbit remains local.

**Scene decision.** A fails because the hypothetical stellar trajectory and the model mass are independent of the catalogue frame. B requires no continuous trip out of the model. C is skipped. Use **Local scene** (`local`).

**Model and limits.** The [Price et al. calculations](https://arxiv.org/html/2404.09381v2) provide the initial particle distribution and nine later snapshots per run. See the [data credit and conversion](../public/assets/tidal/ATTRIBUTION.md). Nominal β is the tidal radius divided by the Newtonian pericentre. From the initial direction, Atlas approximates early motion with equatorial Schwarzschild test particles. The centre has unit specific energy. Across the star an illustrative energy spread sets the shortest Newtonian return period to 26 days, based on the shallow run. For β = 5, match the 99th percentile of the outgoing radius at the first monthly dump to the same percentile of the initial stellar coordinate distribution. Mirror this fitted spread to the bound side. The resulting roughly 16-day shortest period is an estimate. Angular momentum varies across the stellar cross-section.

Independently, show the cumulative particle count at the numerical sink (5 GM/c², outside the horizon) from each run’s event logs through the first month. Hold the last recorded count between samples. Time zero approximates pericentre from peak kinetic energy in the first twelve hours. No trajectory is inferred from this count. The deformation and mapping of the initial sphere onto these orbits omit pressure, shocks and stellar self-gravity. The β = 0.4 control assumes survival throughout and uses no disrupted snapshots.

At 26–30 days the two disruptions transition to the first post-encounter snapshot. Shift dump epochs by the same pericentre estimate as the sink clock. Between dumps, linearly interpolate the radii of equal enclosed mass fractions of active samples. Evaluate each dump’s angular distribution on that shared radial profile and cross-fade the two density fields. This approximates the distribution without pairing particles or extrapolating velocities. Individual trajectories, clumps and shocks cannot be recovered. The rendering uses a smooth equal-weight kernel. Brightness indicates projected sample overlap, with illustrative widths and inner-disc emission. The Schwarzschild lens samples the scene backdrop. This is a density study without radiative transfer. The year-end accreted fraction for β = 1 comes from the paper, independent of the decimated sample.

**Acceptance.** Launch from Playable or the anchor's Object card, fly to the landmark, optionally skip after departure and wait for both files. Exit or cancellation restores the prior selection, clock, host and pose. Saved frames open paused. The legacy `alternate=1` remains the second option and `alternate=2` selects the wide flyby here. Check both flight distances, camera takeover, backward seeks and a fresh launch after exit.

## Verification

- `eventReplay.test.ts` checks the clock, shared links, comparison bounds and geometric constraints. `eventReplayVisual.test.ts` checks backward seeks, camera presets and lunar occlusion across field-of-view adjustments.

- `scenarioPlayback.test.ts` exercises preparation, pause, manual speed and completion for mission and nebula actor IDs; `replayDirector.test.ts` owns event boundaries.
- `crabNebulaEvolution.test.ts` verifies shape change after removing overall scale, deterministic backward seeks, evolving emission and exact source endpoints.
- `urlState.test.ts` verifies one shared date and migration of legacy links.
- Crab browser flows exercise the common panel, pause, seek, restored links, return context, full automatic playback and orbit inspection. The spacecraft Navigator flow also verifies pause/resume through the same runtime.
