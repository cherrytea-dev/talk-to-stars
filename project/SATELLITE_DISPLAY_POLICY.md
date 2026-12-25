# Satellite display policy

This document defines the atlas-specific visual classification of natural satellites. It is a
rendering and navigation policy, not an IAU taxonomy or a claim about a body's geological state.

## Major and minor moons

Every catalogued natural satellite receives a deterministic `moonClass`:

- `major` when its known physical radius is at least `100 km`;
- if a parent system has no moon meeting that threshold, up to its two largest known moons with
  radius at least `5 km` are also `major`;
- every other moon, including a moon without a reliable radius, is `minor`.

The fallback keeps physically small but system-defining satellites such as Phobos and Deimos in
the major class without promoting dozens of small moons around a giant planet. Classification is
computed per `(stellar system, parent body)` and uses radius followed by stable catalog ID as the
tie-break order.

Rare future exceptions must be explicit catalog overrides with a documented reason. Name
recognition, discovery date and a hand-maintained list of familiar Solar System moons are not
classification inputs.

## Navigator

Navigator exposes the user-facing labels `Major moons` and `Minor moons`. Both groups remain part
of the same complete scientific catalog and search index. The folders describe display priority;
they do not imply that minor moons are less real or that their orbits are less scientifically
interesting.

## Rendering policy

`moonClass` is the source of truth for satellite trail visibility:

| Context          | Major moons                                     | Minor moons                                               |
| ---------------- | ----------------------------------------------- | --------------------------------------------------------- |
| Parent-system L1 | resolved body and orbit                         | compact marker; orbit and resolved fallback when selected |
| Paused time      | trails may be shown for all visible major moons | trail only for the selected moon                          |
| Running time     | no moon trails                                  | no moon trails                                            |
| Camera transfer  | no moon trails                                  | no moon trails                                            |
| L2 and farther   | no individual moon trails                       | no individual moon trails                                 |

Major moons use the full dynamic ribbon renderer. A selected minor moon uses the lightweight
10%-of-orbit tapered ribbon without an opacity gradient. The current `renderTier` field remains a
separate implementation detail for resolved-mesh versus catalog-point coverage; navigation and
trail decisions use `moonClass`, not `renderTier`.

In Visual size mode, a moon's resolved radius is derived from its physical radius relative to its
parent rather than from an independent global scale. The physical ratio is softened with a `0.65`
exponent for readability; major moons are clamped to `4–60%` of the parent's Visual radius. This
keeps small system-defining moons legible without allowing a moon to rival or exceed its parent.
Scientific size mode continues to use exact physical radii.

Moon trails ease in and out over `240 ms` when playback, camera transfer or atlas level changes.
The geometry remains prepared through the L2–L1 boundary so visibility never depends on a later
orbit rebuild.

Selecting a minor moon adds its individual orbit guide without removing the major-moon orbit
guides of the same parent system. Other unselected minor-moon orbit guides remain hidden.

## Close inspection

A selected minor moon can enter a paused close-inspection view, regardless of whether its normal
renderer is a resolved mesh or a catalogue point. Only the selected record receives the disposable
procedural inspection mesh; the rest of the long tail stays in the shared point layer. The
inspection renderer provides twelve silhouette families plus stable per-object axis, relief,
crater and surface variation. Sharing a family therefore does not reuse an identical mesh.

The inspection view is a provenance state, not a claim that the generated shape is observed. The
object card and persistent viewport badge disclose shape, surface, radius and rotation separately.
Bodies without a reliable radius use a normalized display scale and do not receive a physical size
comparison. Simulation time remains paused because rotation state is generally unavailable; camera
orbit remains interactive and the renderer-time selection cursor continues pulsing.

Zooming outward until the inspected body crosses the standard L0-to-L1 projected-size boundary
ends close inspection automatically and returns to the parent planetary system.

## Scalability

The rule depends only on normalized physical radius and sibling membership, so the same classifier
can be applied to future planetary systems. A moon with unknown radius safely starts as `minor` and
can be reclassified reproducibly when better catalog data becomes available.
