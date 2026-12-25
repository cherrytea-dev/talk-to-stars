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

[Event definitions](../src/features/replay/eventReplay.ts) supply the Playable and Explore search entries, sources, camera options and timeline cues. A demonstration is an event, independent of the selected catalogue ID and host chain. No spatial anchor, surviving object, physical level or comparison radius is inferred from it. The [event layer](../src/engine/rendering/eventReplayVisual.ts) uses the Atlas scene, renderer, camera controller and shared lifecycle. During the draw it suppresses unrelated Atlas layers. The underlying selection and clock resume on exit.

As in formation playback, the timeline measures presentation seconds from zero. The common time field encodes that offset. A shared link restores the event paused, keeping the return pose in the ordinary position and quaternion. The optional event pose stores the manually adjusted local eye, quaternion and orbit focus. Choosing a camera preset resumes directed framing. Object and the Time information button identify the observational evidence and the illustrative parts.

- [AT2019qiz](https://www.eso.org/public/news/eso2018/) motivates an illustrative stellar encounter. The close and wide passes share the same cue times. The wide pass doubles the model minimum separation. The shared Schwarzschild lens evaluates the disc and background. Stream motion and the accretion history are schematic.
- [V838 Monocerotis](https://science.nasa.gov/mission/hubble/science/science-highlights/seeing-light-echoes/) uses stationary procedural dust with excess travel distance `length(position) - z` for the distant observer along +Z. Turning the camera exposes surfaces of equal delay while retaining that observer.
- [GW170817](https://www.eso.org/public/news/eso1733/) uses a fourth-root inspiral truncated at contact, illustrative wave guides and expanding ejecta. The timeline compresses days of colour evolution. It supplies neither a detector waveform nor a numerical relativity solution.
- The [8 April 2024 eclipse](https://eclipse.gsfc.nasa.gov/SEbeselm/SEbeselm2001/SE2024Apr08Tbeselm.html) uses a first-order approximation around 18 TDT from Fred Espenak, NASA GSFC. Only the Earth view uses that projected shadow track. Alignment compresses distances and the local sky demonstrates the angular size ratio near greatest eclipse. This does not change ordinary lunar ephemerides or provide local contact predictions.

## Verification

- `eventReplay.test.ts` checks the clock, shared links, comparison bounds and geometric constraints. `eventReplayVisual.test.ts` checks backward seeks, camera presets and lunar occlusion across field-of-view adjustments.

- `scenarioPlayback.test.ts` exercises preparation, pause, manual speed and completion for mission and nebula actor IDs; `replayDirector.test.ts` owns event boundaries.
- `crabNebulaEvolution.test.ts` verifies shape change after removing overall scale, deterministic backward seeks, evolving emission and exact source endpoints.
- `urlState.test.ts` verifies one shared date and migration of legacy links.
- Crab browser flows exercise the common panel, pause, seek, restored links, return context, full automatic playback and orbit inspection. The spacecraft Navigator flow also verifies pause/resume through the same runtime.
