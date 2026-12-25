# Atlas transition architecture

> **Purpose:** this contract defines coverage and transitions between adjacent Atlas levels.
>
> It applies to the implemented L0–L7 levels and to the addition of L8–L11. It specifies the transition shape, separates visual blending from semantic level changes, and defines minimum checks. [ATLAS_LEVEL_CONTRACT.md](./ATLAS_LEVEL_CONTRACT.md) defines the scientific content of each level, [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) gives the implementation sequence and [PRODUCT_BACKLOG.md](./PRODUCT_BACKLOG.md) tracks outstanding work.

## Principle

Every boundary between adjacent levels follows the same pattern:

```text
LN only ───────── overlap zone ───────── LN+1 only
                  progress: 0 → 1
```

The canonical order runs from the more detailed level to the broader one:

```text
L0 → L1 → L2 → L3 → L4 → L5 → L6 → … → L11
```

The same pair of levels applies in either direction of travel. On outward flight `progress` increases. On the way back in it decreases. Both directions use the same mechanism.

## Shared boundary state

Each transition is represented by an `AtlasTransition`:

```ts
interface AtlasTransition {
  from: AtlasLevel;
  to: AtlasLevel;
  progress: number;
  fromWeight: number;
  toWeight: number;
}
```

Invariants:

- `from` and `to` are adjacent levels in canonical order.
- `progress` stays within `[0, 1]`.
- `fromWeight = 1 - progress`.
- `toWeight = progress`.
- `fromWeight + toWeight = 1`.
- Outside the overlap, one weight equals `1` and the other `0`.
- A single visual transition never includes `LN+2` directly.

The shared helpers are in `src/features/atlas/atlasLevels.ts`:

- `createAtlasTransition` normalizes progress and computes weights.
- `getAtlasLevelWeight` returns the weight of a given level.
- `isAtlasTransitionInOverlap` identifies an active overlap.
- `getLocalAtlasTransition` maps the current L0↔L1 and L1↔L2 metrics to the shared contract.

`dampAtlasTransition` in `src/engine/rendering/atlasTransition.ts` smooths display changes over time. Spatial boundary conditions remain independent of damping.

## Shared and boundary-specific behavior

All transitions share:

- State structure.
- Level numbering direction.
- Weight calculation.
- Reversibility rules.
- Application of visual policies.
- Telemetry and test invariants.

Each boundary defines its own:

- Natural metric of coverage.
- Start and end of the overlap.
- Curve mapping the metric to normalized `progress`.
- Semantic entry and exit thresholds.
- Fallback for objects without a sufficient model.
- Data loading and unloading policy.

“The last 10% of the level” has no universal meaning. Atlas levels do not have a common linear length. Pixels or system radii suit local levels. Viewport fraction, logarithmic distance, redshift or another scientifically meaningful metric can better describe distant levels.

## Spatial transition and semantic level

The runtime tracks two related states.

### Visual transition

`AtlasTransition` controls continuous layer blending. It is calculated from camera position. Optional damping over time avoids a flash when the camera moves abruptly.

### Semantic level

`atlasLevel` determines:

- Current Navigator scope.
- Picking and available actions.
- Labels and units.
- Active host frame.
- Data selection and streaming budgets.

Entry and exit use different thresholds to create hysteresis. Visual `progress` alone must not repeatedly flip `atlasLevel` near the boundary.

Both levels' data can be resident in the overlap. User actions must still have unambiguous targets. When both levels expose selectable elements, define their picking priority explicitly.

### Reading blend and hysteresis in L1↔L2

For a metric that increases with distance from the system, the four thresholds are ordered as follows:

```text
near  ←  6 ───────── 10 ───────── 14 ───────── 16  →  far
         │            │            │            │
       L1 only     enter L1     exit to L2    L2 only
         └────────── visual overlap ────────────┘
```

Thresholds `6` and `16` control visual blending. Thresholds `10` and `14` control the semantic `atlasLevel`.

Approaching from L2, distance passes through `16 → 14 → 10 → 6`:

1. At `16`, L1 starts to appear.
2. Until `10`, L2 stays active even while the visual layers blend.
3. At `10`, the active level becomes L1.
4. At `6`, the visual transition ends with L1 alone.

Flying out reverses the sequence, `6 → 10 → 14 → 16`:

1. Beyond `6`, L2 starts to appear.
2. Through `14`, L1 remains active.
3. Beyond `14`, the active level becomes L2.
4. At `16`, only L2 remains visible.

Within the hysteresis interval `10–14`, the camera retains the level it had on entry. A camera arriving from L2 stays at L2 and one arriving from L1 stays at L1. Small movements around one position therefore do not cause L1↔L2 flicker.

For L1↔L2 the thresholds follow:

```text
blendInner < enterInner < exitInner < blendOuter
```

Use this nesting as a default for future boundaries if the metric accommodates it naturally. If the metric runs in the other direction or the semantic thresholds have a reason to fall outside the blend interval, the adapter must document the direction and relative positions of all four thresholds. The shared requirement is to handle visual blending and semantic hysteresis separately.

## Standard effect policies

Each effect consumes the transition state instead of deriving its own level from raw distance. Select one of these policies:

| Policy      | Behavior within the overlap                                                            |
| ----------- | -------------------------------------------------------------------------------------- |
| `crossfade` | The `from` layer uses `fromWeight` and the `to` layer uses `toWeight`.                 |
| `fade-in`   | An incoming effect uses its level weight.                                              |
| `fade-out`  | An outgoing effect uses its level weight.                                              |
| `persist`   | The effect remains on both sides of the boundary.                                      |
| `dim`       | The effect remains visible and interpolates towards a specified background brightness. |
| `switch`    | A discrete semantic change follows the hysteresis thresholds independently of opacity. |

For example, at L1↔L2 the selected centre's orbit can use `persist`, other orbits `dim`, unrelated trails `fade-out` and local satellite orbits `fade-in`. All read the same boundary progress.

Additional LOD within a level is supported, such as a star changing from point to disc or a catalogue from aggregate to resolved objects. Such changes retain the current Atlas level and its `atlasLevel` value. The canonical transition applies whenever moving between adjacent levels.

## Current L0–L11 adapters

These values document existing behavior. Future levels choose their own thresholds.

| Boundary | Overlap metric                                                                                                                                                                | Semantic hysteresis or note                                                                                                   |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| L0↔L1    | Apparent diameter of the selected body: `240 → 120 px` on outward travel                                                                                                      | Enter L0 at `≥210 px`, exit at `<140 px`.                                                                                     |
| L1↔L2    | Distance to the selected system in units of its extent: `6 → 16`                                                                                                              | Enter L1 at `≤10`, exit at `>14`.                                                                                             |
| L2↔L3    | Logarithmic host distance of `180 thousand → 3 million` display units for the shared background. Also use a modelled system's apparent size over `20% → 10%` of the viewport. | Screen-space hysteresis `10.5% / 9.5%`. The Solar System distance fallback enters L3 at `1.2 million` display units.          |
| L3↔L4    | Logarithmic host distance of `0.9 → 3.2 billion` display units                                                                                                                | Enter L4 at `2.5 billion`, return at `1.8 billion`.                                                                           |
| L4↔L5    | Host-relative distance. Milky Way: `0.7 → 1.235 trillion`. Other hosts: `0.75D → 1.3D`. SMC: `24 → 32 kpc`.                                                                   | Milky Way enters L5 at `0.95 trillion`, L4 at `0.7 trillion`. Other hosts enter L5 at `D`, L4 at `0.75D`. SMC: `32 / 24 kpc`. |
| L5↔L6    | Distance from the Galactic Centre: `0.9 → 1.44 Mpc`                                                                                                                           | Enter L6 at `1.2 Mpc`, return at `0.9 Mpc`.                                                                                   |
| L6↔L7    | Observer-centred heliocentric coverage of `7 → 12 Mpc`                                                                                                                        | Enter L7 at `10 Mpc`, return at `8 Mpc`. The Local Volume remains the nearby context.                                         |
| L7↔L8    | Physical vertical view coverage of `45 → 95 Mpc`                                                                                                                              | Enter L8 at `75 Mpc`, return at `60 Mpc`.                                                                                     |
| L8↔L9    | Logarithmic observer-centred comoving coverage of `120 → 320 Mpc`                                                                                                             | Enter L9 at `240 Mpc`, return at `180 Mpc`.                                                                                   |
| L9↔L10   | Logarithmic observer-centred comoving coverage of `350 → 1200 Mpc`                                                                                                            | Preload from `260 Mpc`, enter L10 at `850 Mpc`, return at `600 Mpc`.                                                          |
| L10↔L11  | Smootherstep applied to camera-probe distance from the DESI pilot at `z=3.5` to the model-derived reionization midpoint at `z=7.67`                                           | Implemented at runtime. Enter at progress `0.72`, return at `0.58`. The L10 matter context retains a weight of `≥0.55`.       |

Changing these values is a separate transition-tuning task. Architectural refactoring must preserve them unless the change is explicit.

L10↔L11 reveals the early-epoch volume starting at the DESI boundary, well before the final few percent on approach to the CMB. The original L10 structure remains the nearby context. A cellular point field without radial edges represents model-derived outer walls, filaments and nodes. Contrast fades towards reionization and gives way to a faint diffuse field. This illustrative morphology does not extend DESI observations or constitute a cosmological simulation. The CMB is drawn first as a subdued background so its transparent map leaves matter visible. The fictional bonus boundary still coincides with last scattering, leaving a separate stretch of L11 before the crossing. The renderer and UI no longer show epoch and horizon guide rings, but numerical epoch/horizon metadata remain available. Over the final 3% of the journey the wheel step slows smoothly from the previous 0.05 to a nonzero 0.005 at the boundary. Exit requires repeated input and remains reachable. Boundary redshifts use the pinned radiation-aware Planck-2018 cosmology.

## Adding L8–L11

For each new `LN↔LN+1` boundary:

1. Use the scientific semantics and host frames of both levels from `ATLAS_LEVEL_CONTRACT.md`. Changing that meaning requires a separate architectural decision.
2. Choose one canonical boundary metric and explain its units.
3. Define `blendStart`, `blendEnd`, an entry threshold and an exit threshold. Entry and exit establish hysteresis. The blend range defines the visual overlap.
4. Map the metric to monotonic `progress` and create the state with `createAtlasTransition`.
5. Document the policy for each major effect: `crossfade`, `fade-in`, `fade-out`, `persist`, `dim` or `switch`.
6. Determine which data to preload in the overlap and when to release them. Loading must remain independent of visual progress.
7. Connect to the shared `from/to/progress` telemetry. An extra field such as `l7Blend` would duplicate the shared state.
8. Integrate with Navigator, breadcrumbs, the host chain in the URL and restoration on the return zoom.
9. Update `IMPLEMENTATION_PLAN.md`, `PRODUCT_BACKLOG.md` and actual coverage in `PROJECT_STATUS.md`.

## Required tests for a new boundary

The focused tests check:

- `progress = 0` and `progress = 1` at the ends of the blend range.
- Monotonic progress against the chosen metric.
- `fromWeight + toWeight = 1` throughout the range.
- Identical weights when crossing the same position in either direction.
- No overshoot after temporal damping.
- Hysteresis without jitter in the semantic level.
- Continuous opacity, size and density at entry/exit thresholds.
- Retention of the selected object and correct host frame.
- Correct URL snapshot restoration in both directions of travel.
- No simultaneous full-weight rendering of nonadjacent levels.

Document exceptions alongside the boundary metric and add a focused test. An exception must preserve the shared weight contract for other boundaries.

Camera position determines the L4 host independently of the selected target. The current galaxy remains active to its outer hysteresis threshold. Objects without extents cannot determine the inner frame. Entering a distant galaxy proceeds through adjacent L7→L6→L5→L4 boundaries. At L4 the active galaxy keeps its own rendering when the L5 layer weight reaches zero. Generated integrated light, including the analytic loading fallback, fades from `0.6D` to zero at `0.45D`. Local statistical particles remain a separate near layer. The imported Milky Way model retains its approach LOD.

## Resolved local structures

Non-stellar spatial regions can own the existing L3 vicinity / L2 interior scales through `AtlasHostChain.localStructureId`. The stellar-system identity is retained separately; it does not become a gas object or an invented stellar system. `resolveLocalStructureFrame` supplies radius-based hysteresis and the shared solar↔stellar / stellar↔galactic transition edges. The first provider is Crab/SITELLE, with fixed reference-coverage bounds independent of replay time. Its local Navigator tree and scale anchor belong to the remnant, and the Solar runtime stays dormant. Leaving a region clears the optional host; old host-chain links remain compatible.
