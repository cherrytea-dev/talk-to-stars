# Playable scene contract

This contract defines the five [Talk to Stars architecture principles for Playable](./ARCHITECTURE.md#playable-across-talk-to-stars). It applies to every launch of an event, mission, reconstruction or interactive study, wherever the action appears. The Playable tab is one entry point. The same event has one decision across Navigator, search, Saved, Object, Camera and Recent discoveries.

## 1. Fly to every event

Every launch follows the same sequence.

1. Resolve the event's spatial anchor and arrival view. A spatial anchor is the Atlas destination that locates the event for the user. When switching events, leave the previous model through its return path first. Save the Atlas return context before departure.
2. Start a visible camera flight from the current viewpoint through the Main scene. Traverse the intervening [Atlas levels](./ATLAS_LEVEL_CONTRACT.md) using the [shared transitions](./ATLAS_TRANSITION_ARCHITECTURE.md) and [host frames](./SYSTEM_TOPOLOGY.md). Adapt the duration to the route. From nearby, use the final approach to frame the subject.
3. Allow the user to skip the remainder only after flight starts. Skip completes arrival at the same anchor. Preloading may overlap flight. A loading screen, fade or direct camera assignment cannot replace the flight.
4. At arrival, establish the opening shot. Wait for the camera and required assets before advancing event time. Respect a pause requested during preparation. Cancellation or load failure must leave Atlas usable and release pending work.

Use the actual object or a source-backed location. If only a host or region is known, fly there and disclose the precision. For a hypothetical event, declare and label an illustrative setting. Never invent measured coordinates, membership or a catalogue body. Keep event identity separate from the [subject, host and remnant](./ATLAS_OBJECT_TAXONOMY.md#regions-boundaries-observation-layers-and-events). An unresolved destination blocks launch for **all three types**.

Resume, seek and restart within an active session retain its arrival. Restoring a saved frame follows the [link compatibility rules](./SCENARIO_REPLAY.md#persistence-and-compatibility). A link that requests a fresh launch follows the full flight sequence.

## 2. Canonical scene types

Use these exact names in architecture, event specifications, tests and reviews. The keys are reserved for scene classification in code. Keep existing event IDs, replay kinds and public URLs stable.

| Canonical name   | Key      | Spatial behavior after arrival                                                                      | How the user returns to Atlas space                                                   |
| ---------------- | -------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **Main scene**   | `main`   | Atlas owns the spatial frame throughout. The event uses Atlas positions, camera and level policies. | The user can continue flying in Atlas.                                                |
| **Local scene**  | `local`  | A self-contained model takes over the view with its own frame, scale and framing limits.            | An explicit action leaves the model. Free flight across the boundary is unavailable.  |
| **Hybrid scene** | `hybrid` | A local model and Atlas share a spatially registered boundary.                                      | The user can fly out and back in continuously without exiting or restarting playback. |

Classify by spatial behavior, independent of the number of Three.js scene graphs, cameras or render passes. Dimming unrelated stars can preserve a Main scene. A cinematic transition into an isolated model is still a Local scene. The mandatory arrival flight alone never qualifies an event as a Hybrid scene.

## 3. Shared implementation

For a new event using existing capabilities, add an event definition, its visual model, assets as needed and focused tests. Keep event-specific branches out of the flight controller, level policies, URL parser and shared panels. Extend a shared capability once when multiple events need it.

| Owner       | Responsibilities                                                                                                                                                                                                                                                                                                   |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Application | One canvas, renderer, animation loop, active clock and [playback lifecycle](./SCENARIO_REPLAY.md). Own navigation, loading, cancellation, input, Time, Camera, Object, sharing and return context.                                                                                                                 |
| Scene type  | Reuse a common implementation per type for frame ownership, camera constraints, picking, visibility, transitions and disposal. Keep local coordinates out of Atlas selection, levels, host chains and saved Atlas poses.                                                                                           |
| Event       | Supply stable ID, anchor and evidence, scene choice, initial view, time basis, coverage, pacing, milestones, camera presets, comparison options, model assumptions and sources. Evaluate the same frame at the same time and settings, including backward seeks. Release owned resources and retain shared assets. |

Use the [shared timeline](../src/labs/ReplayTimeline.tsx) for bounded playback. Declare calendar dates, elapsed physical time or presentation time and label the units. Keep presentation offsets out of ephemeris calculations. Never introduce a private clock, player or timeline. Preserve [visual and selection rules](../VISUAL_CONTRACT.md) in both display modes.

## 4. Scene selection

Before implementation, list the required views, observable user actions, scale and time assumptions. For each shot, specify which subjects must be visible together, what motion or feature must be distinguishable and which viewpoints the user controls. Apply these tests in order. Record the first failed condition with a concrete reason. Missing evidence leaves a decision pending.

**A. Can the Main scene satisfy every required view and action?** All three checks must pass.

- Each subject and view can use the Atlas frame, supported scale policies and covered epochs or the existing historical replay policy.
- Each shot meets those visibility and camera requirements using standard camera controls, event layers and optional dimming or hiding of distractions. It requires no independent world geometry that contradicts Atlas positions or scale.
- The implementation preserves selection, picking, levels, host ownership, visual rules and saved poses without an event-specific exception in the shared engine.

If all pass, choose **Main scene**. Otherwise proceed to B.

**B. Does the experience require continuous travel across the model boundary?** Name a specific journey the user must be able to perform during one session. It must include leaving the local model by camera movement, exploring its Atlas surroundings and returning without resetting the event or interrupting its clock. Free exploration itself can be the goal. The event need not remain visible at any prescribed distance. A directed arrival, a preset view or an exit button alone does not meet this test.

If no such journey is required, choose **Local scene**. Otherwise proceed to C.

**C. Can the journey be implemented reversibly?** All three checks must pass.

- Define a reversible mapping for origin, orientation, scale, camera pose and time at the boundary. The mapping must respect the location's known precision.
- Specify the overlap metric, blend range, distinct entry and exit thresholds, picking owner and resource lifetime. A crossing must preserve the subject, clock and manual camera control without a jump, duplicate subject or new Atlas level.
- Identify the reusable transition implementation and the route's frame-time and memory limits before development. Verify both directions against those limits with a representative existing route or a focused prototype. Record the measurements. A one-off navigation path fails this check.

If all pass, choose **Hybrid scene**. If a check fails, **Local scene** is the fallback only if the event can explicitly drop the continuous journey. If that journey is essential, resolve the failed check or revise the scope before shipping. Never drop the arrival flight.

### Decision record

Keep one short record per event with its definition or design document. Related events may reference common evidence if each ID and any differences are explicit. Revisit the record when required views, travel or frame assumptions change.

| Field                | Required content                                                                                     |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| Identity and arrival | Event ID, anchor, source or illustrative basis, precision, arrival shot                              |
| Required experience  | Views, actions, time basis, scale assumptions and any continuous journey                             |
| Decision             | A, B and C results with evidence. Mark unreached checks as skipped. Give the canonical name and key. |
| Acceptance           | Route, expected return and link behavior, focused checks and any required measurements               |

### Worked decisions

| Required experience                                                                                                      | Decision                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Follow Voyager relative to the planets along its covered trajectory using the Atlas camera.                              | A passes → **Main scene**.                                                                                                                          |
| Fly to Earth, then explain an eclipse with compressed Sun–Moon–Earth distances and a magnified sky. Exit explicitly.     | A fails on scale. B has no continuous journey → **Local scene**.                                                                                    |
| Fly to a remnant, enter a separately rendered interior, fly out to inspect its host and return at the same paused epoch. | If the interior requires an independent frame, A fails. B passes. Choose **Hybrid scene** only after C verifies the mapping, crossings and budgets. |

## 5. One interaction model

Keep the same launch, Play/Pause, speed, seek, camera takeover, sharing and exit semantics wherever applicable. Expose relevant controls through capabilities. Explain limits such as a fixed observer, compressed distances or restricted travel in user language. Show the sources and distinguish observations from model assumptions in Object and Time. Scene names and keys are internal.

An explicit return to the previous view restores the saved selection, pose, clock, rate and pause state. A deliberate flight to another target follows that selection instead. Preserve the [runtime's completion and link rules](./SCENARIO_REPLAY.md) for missions and historical sessions. A shared event frame opens paused at the saved view and time without silently launching another session.

## Verification

- Cover each event definition and launch path with shared checks for anchor resolution, flight before playback, skip, cancellation and readiness. Exercise a distant start and arrival from nearby.
- Verify pause, backward seek where supported, manual camera takeover, sources, comparisons where offered, link restoration and exit. Check that repeated entry releases event resources.
- For a Main scene, verify ordinary Atlas navigation and selection. For a Local scene, verify isolation of coordinates and input and restoration of the Atlas view. For a Hybrid scene, cross both ways while playing and paused, reverse within the overlap and check continuity, hysteresis and measured budgets.

## Current coverage

This contract sets the target behavior. The [shared playback tests](../src/features/replay/scenarioPlayback.test.ts) cover preparation and time control. The [formation flight tests](../tests/e2e/mercury-impact-film.spec.ts) exercise arrival from multiple levels. Neither establishes universal flight coverage.

The [discovery player](../src/features/discoveries/EventPlayer.tsx) currently has its own controls and animation loop. A standalone demonstration that opens before an Atlas flight also misses the arrival requirement, even when it shares the Atlas renderer. These are migration gaps. The worked decisions do not certify existing events or imply a shipped Hybrid scene.
