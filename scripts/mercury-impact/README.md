# Mercury impact numerical replay

This is an independent low-resolution comparison run. Its nominal parameters
are taken from the on-screen caption in the [Asphaug and Reufer
movie](https://vimeo.com/77504026) ([paper](https://doi.org/10.1038/ngeo2189)).
The target and projectile have 0.85 and 0.25 Earth masses, the nominal impact
angle is 34° from head-on, and the nominal contact speed is 3.25 times the
mutual escape speed. The model assumes two nonspinning bodies with 30% iron by
mass and basalt as the silicate proxy. Their initial orbit is integrated
backward from nominal spherical contact and then replaced by the resolved
particle system. Time zero refers to that nominal contact, which need not
coincide with the first interaction of the resolved particles.

The C++ solver builds hydrostatic, differentiated bodies, samples them on a
face-centered cubic lattice with variable particle masses and damps residual
motion before launch. The run uses direct, softened self-gravity for all pairs,
a fixed-length cubic spline SPH kernel, symmetric number-density pressure
forces, and artificial viscosity with shock heating. It evolves positions,
velocities and internal energies with an adaptive explicit midpoint method.
The iron and basalt pressure laws use the Tillotson parameters in [Marinova,
table 3-1](https://thesis.caltech.edu/5869/1/Marinova-M-M-Thesis-full.pdf#page=47).
The treatment omits material strength, radiative cooling, the Sun and
composition beyond iron and basalt.

The end-state estimates start from spatial friends-of-friends groups on the
last saved frame. They iteratively eject particles with positive kinetic plus
gravitational specific energy in the group's center-of-mass frame and rank the
remaining spatial components by mass. This instantaneous binding criterion
omits thermal energy and later pressure work. The three output bins are the
largest group, second group and everything outside both. The third bin can
contain small self-bound groups as well as dispersed ejecta. Compare end-state
numbers at different resolutions before using them quantitatively. The movie
frames supply visual context only and never enter the dynamics.

## Regenerate

Run from the repository root with a C++20 compiler.

```sh
clang++ -std=c++20 -O3 -fno-math-errno -Wall -Wextra -Wpedantic scripts/mercury-impact/solver.cpp -o /tmp/atlas-mercury-sph
/tmp/atlas-mercury-sph public/assets/mercury-impact/physical-run 0.151 /tmp/atlas-mercury-impact.checkpoint
/tmp/atlas-mercury-sph /tmp/atlas-mercury-medium 0.195
/tmp/atlas-mercury-sph /tmp/atlas-mercury-coarser 0.225
```

The optional argument sets lattice spacing in Earth radii. The solver outputs
a JSON manifest and a little-endian binary with one material byte and one
end-state bin byte per particle, followed by signed 16-bit XYZ positions for
each particle in each frame. Positions decode to Earth radii using the
manifest scale. Format version 2 adds one logarithmic byte per particle per
frame for excess specific internal energy above the material's cold curve at
the local density. The manifest provides the reference and ceiling of the
logarithmic encoding. Format version 3 appends one little-endian float32 mass
per particle in Earth masses. Format version 4 keeps the same byte layout and
extends the material tags to include two crust origins. Its manifest also
stores the nonuniform snapshot times. The replay interpolates over the actual
time interval between adjacent snapshots.

## Three-layer hit-and-run

The main replay keeps the published movie's initial masses and
nominal encounter geometry. It assigns each protoplanet an iron core (30%
by mass), olivine mantle (60%) and basalt crust (10%). These are model
choices for unknown initial bodies. The crust fraction is increased so the
outer reservoir can be sampled at the simulation lattice spacing. Neither the
particle spacing nor the pressure kernel resolves a thin geological crust.
The materials use separate Tillotson pressure laws and reference densities
from [Reinhardt and Stadel, table A1](https://academic.oup.com/view-large/63736136).

The same piecewise hydrostatic initialization and pressure solver evolves
all three layers. The SPH calculation runs through +8 hours and keeps debris
and both remnants hydrodynamic for the whole replay. This run omits radiative
cooling, solidification and material strength, so it only addresses early
return and deformation. For a measure of local return, the output reports
the mass and number of particles assigned to each main bound group at +8 h
that were outside both largest bound groups at +3.68 h. That statistic uses
the same instantaneous group definition at the two times.

There are 333 snapshots. Consecutive snapshots are separated by 18 seconds
from −0.32 to +0.48 h, 115.2 seconds to +3.68 h and 216 seconds to +8 h. The
frame arrows seek to saved snapshots; the range input interpolates between
them. The density shader follows initial crust coordinates carried by the
crust particles. The existing Solar System Scope Mercury map and Venus
cloud-deck map are illustrative colors, with the cloud texture used as
a stand-in for the unknown primordial Venus surface.

```sh
/tmp/atlas-mercury-sph --layered public/assets/mercury-impact/layered 0.155
/tmp/atlas-mercury-sph --layered /tmp/atlas-layered-coarser 0.195
```

| Lattice spacing (Earth radii) | Particles | Venus remnant at +8 h (Earth masses) | Proto-Mercury remnant at +8 h (Earth masses) | Iron in proto-Mercury remnant by mass | Newly bound to Venus / proto-Mercury since +3.68 h (Earth masses) |
| ----------------------------: | --------: | -----------------------------------: | -------------------------------------------: | ------------------------------------: | ----------------------------------------------------------------: |
|                         0.195 |     2,768 |                               0.7463 |                                       0.0515 |                                 64.4% |                                                   0.0180 / 0.0125 |
|        0.155 (comparison run) |     5,502 |                               0.7461 |                                       0.0204 |                                 85.5% |                                                   0.0183 / 0.0144 |

Both runs give two remnants and loss of most of proto-Mercury's initial
crust from the smaller remnant. The mass and composition of that remnant
vary substantially with resolution. The maximum energy drift sampled in
the comparison result is 0.00127%.

The film also includes a size trial with the original masses and 34° impact
angle. Three runs at 0.178 Earth radii lattice spacing sample speeds around the
nominal encounter. The view selects the closest of those three trials by the
small remnant's rendered radius. The Reference parameters option retains the
denser 3.25-times-escape run.

```sh
/tmp/atlas-mercury-sph --layered /tmp/atlas-size-trial-slow 0.178 2.85
/tmp/atlas-mercury-sph --layered public/assets/mercury-impact/layered-size-trial 0.178 2.95
/tmp/atlas-mercury-sph --layered /tmp/atlas-size-trial-fast 0.178 3.05
```

|        Speed / escape speed | Particles | Venus radius (km) | Mercury radius (km) | Mercury remnant mass (Earth masses) |
| --------------------------: | --------: | ----------------: | ------------------: | ----------------------------------: |
|                        2.85 |     3,594 |             5,950 |               2,676 |                              0.0719 |
|           2.95 (size trial) |     3,594 |             5,929 |               2,526 |                              0.0675 |
|                        3.05 |     3,594 |             5,895 |               2,044 |                              0.0404 |
| 3.25 (reference parameters) |     5,502 |             5,811 |               1,371 |                              0.0204 |

These are equivalent radii of the main connected +8 h density isosurfaces. The
selected trial's small remnant is about 4% larger by radius and 22% heavier
than today's Mercury. This is a match to a viewing size at one numerical
resolution. Its mass, composition and longer-term evolution still differ
from an established model of modern Mercury.

## Higher-resolution SPH run

The High-resolution SPH option recomputes the 2.95-times-escape
size trial from its initial conditions, rather than inserting more visual
frames into the older run. This keeps the original
34° grazing geometry and initial masses, not the original movie's exact
contact speed of 3.25 times escape. The replay still offers the original
nominal parameters and the previous size trial. Compare side by side opens
the previous run on the left and the higher-resolution run on the right, with
a shared timeline, focus selection and fitted camera scale. The standard
Atlas replay remains on the previous size trial.

```sh
/tmp/atlas-mercury-sph --layered-deep public/assets/mercury-impact/layered-deep
```

Default lattice spacing is 0.141 Earth radii. The run has 7,290 SPH particles
and 665 snapshots through +8 h. The three stored intervals are 9, 57.6 and 108
seconds of model time. Version 5 uses signed 24-bit XYZ positions at 10,000
units per Earth radius (about 0.64 km per stored unit). Without the finer
coordinate scale, twice as many snapshots alone would preserve much of
the previous roughly 40 km position rounding. The raw payload is about
48.5 MB. No particle states are downloaded from the original movie.

The density surface uses a grid spacing of 0.38 smoothing lengths rather
than 0.47. The natural render uses the computed iron and basalt fractions
with olivine filling the remainder. The crust still carries the original
Atlas map from its body of origin, while exposed material uses its own
color and excess internal energy contributes thermal emission. Origin and
material inspection modes retain their distinct diagnostic colors.

The opening contour measures about 27,700 triangles versus 11,100 in the
previous trial. Between worker reconstructions, the rendered mesh follows
the current sampled motion of its supporting particles on the GPU. New
contours briefly overlap the departing ones instead of stopping the film.

For the higher-resolution run, the gravity continuation after +8 h exchanges
forces between ejecta and the two remnants and deposits the mass and momentum
of each absorbed particle in its accretor. The moving remnants are sampled
on the same time grid as the debris. Their collision radii stay fixed during
this short continuation; debris self-gravity, pressure, the Sun and radiative
cooling are still omitted.

At +8 h the computed radii are 5,963 km and 2,809 km, with masses of 0.7727 and
0.0812 Earth masses respectively. The second remnant contains 55.2% iron by
mass and retains 59.7% of the proto-Mercury core, 21.1% of its mantle and 10.8%
of its crust. This better-resolved trial is **farther** from Mercury's observed
size than the previous trial (2,526 km). Higher resolution is not evidence
that these particular impact parameters match the actual Solar System.

## From remnants to the present

The Venus and Mercury object cards, Navigator rows and Camera panel launch the
standard Atlas replay, with pause, seeking and milestones in Time. The Atlas
camera flies to Venus before a distant lead-in extrapolates the first calculated
relative motion. Transient collision bodies are added to the existing solar
scene. Venus anchors the encounter at its Atlas ephemeris position, and the
original impact plane is aligned with the ecliptic. Leaving the replay restores
the preceding Atlas camera and clock.

Atlas presents a thirteen-second replay after arrival, with the final three
seconds easing into the present-day orbits. The camera pulls back to
2.5 times the close framing as the remnants separate. Mercury follow keeps the
secondary remnant centered while it cools. Both follow modes end with a
view framed around the Sun, Venus and Mercury. The film uses the
original three-layer shader for the collision and early cooling,
with the Atlas Sun direction and shadow setting. The approach spheres overlap
the first computed surface. The rendered molten surfaces follow their cores
between density reconstructions. The final SPH surface and each drifting
remnant share one moving center during the transition from broad glow to local
crust and cracks.
Once round, the remnants fade into the standard Atlas planets,
which carry the same solar lighting through the orbital handoff. Venus spin
is accelerated for visibility.

Escaping droplets keep their material appearance and continue along one
ballistic track from the final SPH sample. Debris continues through early
cooling for six model hours. Fragments orbit the
remnants, escape, or are removed on contact with a remnant surface. The orbital
epilogue interpolates Mercury to its current Atlas ephemeris position. The
orbital interpolation is illustrative.

The reference projection puts the incoming projectile above and to the right
of Venus and the outgoing remnant below and to the left, as in the
[authors' movie](https://vimeo.com/77504026). The Reconstruction mode traces
selected contours from that movie. The three-layer SPH mode independently
calculates the trajectory and material outlines from the nominal encounter
parameters. For example, the finer three-layer run leaves a 0.0204 Earth-mass
secondary at +8 h, compared with about 0.055 Earth masses for present-day Mercury.

One film timeline plays the calculated impact at a slower pace than the debris
flight. Beyond +8 h, particles outside the two largest bound groups continue
for two model hours. Their launch velocities are estimated from the last three
SPH frames. A restricted ballistic integration applies the gravity of both
uniformly moving remnants. It stops tracks at the spheres of material-equivalent
radius, with no pressure, debris self-gravity or mass transfer in this stage.
The tracking view follows the smaller remnant by default.
Detached connected components of a remnant mesh also move in this phase.
Each visible clump starts with a local mass-weighted SPH velocity and follows
the ballistic model as a rigid shape.

During the illustrative cooling, both surfaces are shown at a shared scale
and round at constant mesh volume. The closing comparison keeps those same
volumes and adds dashed guides for the observed radii. The displayed simulated
radii are volume equivalents of the SPH isosurface and depend on kernel scale
and contour threshold. The textures include the visible cloud deck of Venus.
The cooling and surface evolution are illustrative.
See [NASA Mercury facts](https://science.nasa.gov/mercury/facts/) and
[NASA Venus facts](https://science.nasa.gov/venus/venus-facts/).

## Density mesh

During the SPH replay, the renderer can extract a surface from the interpolated
particle positions. It weights the cubic spline kernel by each particle's mass
divided by its material's reference density. Marching Cubes extracts the 0.5
contour of that volume field on a grid with spacing of 0.47 smoothing lengths.
During approach the existing Mercury and Venus maps directly color the intact
surfaces from their tracked iron-core centers. The Venus map represents its
modern cloud deck and illustrates the early atmosphere's appearance. As the
surfaces make contact, the skins follow the original crust material and
exposed interior shading follows the computed composition.
Grid bricks share a layer of samples outside each face for consistent normals.
Iron fraction and excess internal energy color the mesh. Dispersed material
remains visible as particles. Detached pieces can appear when the contour
separates, and can join when the volume field reconnects. Features near the
smoothing length are sensitive to the kernel and contour threshold.

During playback, particle velocities are the finite differences of successive
saved positions. A local volume-weighted velocity moves mesh vertices between
worker results. Replay can advance by at most one stored sample interval past
the latest mesh. A paused or scrubbed frame gets its own reconstruction. This
keeps surface motion aligned with the particles while the contour topology is
recomputed in the background.

A controlled particle fixture checks that the reconstructed mesh goes from
one closed body to two closed components and back to one, with a volume check
against the initial sphere. The density view uses the same SPH trajectory and
the same spherical accretors in the gravity continuation.

## Head-on merger test

The separate Merger test uses two 0.20 Earth-mass bodies with
30% iron by mass and a nominal contact speed of 0.88 times their mutual escape
speed. The same SPH solver evolves every particle through the full eight hours
after contact, including both iron cores. The run treats rock and iron as
compressible fluids without material strength or radiative cooling. The
head-on setup has zero orbital angular momentum, so its reported angular
momentum drift uses impact momentum times one Earth radius as the scale.

```sh
/tmp/atlas-mercury-sph --merger public/assets/mercury-impact/merger 0.145
/tmp/atlas-mercury-sph --merger /tmp/atlas-merger-coarser 0.178
```

The 2,962-particle run retains 0.3966 of the initial 0.40 Earth masses in one
bound remnant at +8 h, including both original iron inventories. Its maximum
sampled energy drift is 0.00029%. The 1,534-particle comparison retains 0.4000
Earth masses in one remnant. The merger is reproduced at both tested
resolutions, while the small ejecta fraction varies. The test for the displayed
trajectory checks that two closed surfaces at launch become one closed surface
at +8 h. Iron cores identifies the original body of each iron particle.

## Reassembly to day seven

The two bound groups at +3.68 h seed a separate gravity continuation. Each
group becomes a spherical accretor with an equivalent radius obtained from its
mass and the reference densities of iron and basalt. The two accretors and the
remaining debris exert reciprocal gravity. Debris self-interactions are
omitted. A swept intersection with a body's surface deposits the particle's
mass and momentum. Captures are inelastic, and spin and dissipated energy are
not tracked in this phase. The system is isolated from the Sun and other
planets. The day-seven results describe immediate post-impact survivors and
local fallback.

The 5,874-particle continuation captures 347 of the numerical particles. By
day seven, the largest remnant has grown from 0.730 to 0.766 Earth masses and
the smaller remnant from 0.041 to 0.059, at 77.1% iron by mass. The previous
3,738-particle continuation captured 257 particles and had final masses of
0.765 and 0.051 Earth masses, at about 72% iron in the smaller remnant. The
states are displayed on a timeline that reserves
most of the scrubber for the first four hours. The side-by-side view uses a
shared radius scale and separate origins.

The viewing camera follows the original iron core, then the part of its iron
retained at the SPH handoff, then the corresponding accretor. The initial
surface contours follow the measured particle envelope and its compression
along the contact axis. Illustrative contact-side fractures reveal the SPH
particles. Natural debris colors depict iron and basalt, and emission responds
to excess internal energy as a proxy for heating. The color map does not
give temperatures in kelvin. After handoff, the mesh closes around the
equivalent accretor radius. The continuation records each capture's time,
surface direction and incoming speed. The renderer places the landing flash at
that site. Crust appearance and the subsequent fading glow illustrate
settling and cooling.

To reproduce the continuation, use the checkpoint written by the SPH
command above:

```sh
clang++ -std=c++20 -O3 -fno-math-errno -Wall -Wextra -Wpedantic scripts/mercury-impact/reassembly.cpp -o /tmp/atlas-mercury-reassembly
/tmp/atlas-mercury-reassembly /tmp/atlas-mercury-impact.checkpoint public/assets/mercury-impact/reassembly
```

The checkpoint carries full-precision final positions, velocities, masses and
the bound-group assignment. The JSON stores sample times, body positions,
radii, mass budgets and the capture events. Each binary sample contains one membership byte
per particle, followed by little-endian float32 XYZ positions in Earth radii.

## Resolution check

The four runs use identical assumptions with different lattice spacing and
kernel length. At +3.68 hours they all retain the entire target iron core in
the largest group and leave a separate, iron-rich second group. Its mass and
the fraction of projectile iron that it retains vary with resolution.

| Lattice spacing (Earth radii) | Particles | Largest group (Earth masses) | Second group (Earth masses) | Projectile iron in second group | Iron fraction of second group |
| ----------------------------: | --------: | ---------------------------: | --------------------------: | ------------------------------: | ----------------------------: |
|                         0.225 |     1,748 |                        0.721 |                       0.037 |                           36.6% |                         73.4% |
|                         0.195 |     2,668 |                        0.721 |                       0.048 |                           54.8% |                         86.3% |
|                         0.176 |     3,738 |                        0.720 |                       0.033 |                           35.6% |                         81.1% |
|        0.151 (comparison run) |     5,874 |                        0.730 |                       0.041 |                           48.0% |                         87.5% |

The masses have not converged. The maximum energy drift sampled at stored
frames is 0.0012% in the comparison run.
