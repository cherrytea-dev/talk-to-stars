# Crab Nebula image and gas geometry

Open **Navigator → L4 Galaxy → Nebulae & supernova remnants** to select the Crab Nebula. Search accepts `M1`, `NGC 1952` and `Крабовидная`. The object supports `Fly to`, the orbit camera and restoration from Share state.

Scientific context is summarized in the [Crab Nebula knowledge card](../knowledge/crab-nebula.md).

## Sources

The view from Earth preserves the [ESA/Hubble heic0515a image](https://esahubble.org/images/heic0515a/) from observations in 1999–2000. The 1280×1280 JPEG covers 6.41×6.41 arcminutes, with north up and east left. Its ICRS field centre is RA 05h34m32.53s, Dec +22°00′54.87″. The adopted distance is approximately 2.0 kpc and the size is about 11 light-years. [NASA](https://science.nasa.gov/asset/hubble/crab-nebula-3/)

Other viewing angles use the [dataset by Martin, Milisavljevic & Drissen](https://github.com/thomasorb/M1_paper), published with their [2021 SITELLE study](https://doi.org/10.1093/mnras/staa4046). It reconstructs the gas kinematically from spectra taken in 2016. Depth is inferred from Doppler velocities under an assumption of uniform expansion. Individual knot distances have no direct measurements. The observed irregular structure retains its geometry without added sinusoidal bends, mirrored copies or random depth placement.

## Reproducible import

```sh
node scripts/build-crab-sitelle.mjs
```

The source FITS and license are in `scripts/data/crab-sitelle/`. The upstream revision `af491d4a13d408464ffb3ea75e6a424f6ef5d140` and SHA-256 are pinned. Of the 416,573 source rows, the importer keeps the brightest original point in each 0.01 pc cell, yielding 108,025 runtime points. Coordinates are never averaged. Each record retains its source row number. The authors' file version determines the exact count, which may differ from individual samples in the paper.

The [manifest](../public/assets/supernova-remnants/crab-sitelle-manifest.json) records format, source, coordinate conventions, epoch and flux normalization for display. The centre follows the authors' notebook. A small detector rotation comes from the WCS of their reference frame. Registration preserves the published reconstruction scale and does not fit individual knots to Hubble. The sources differ in epoch and registration.

## Rendering and limitations

The Hubble image preserves fine detail near the Earth viewing direction. As the angle changes or the camera approaches, the image fades continuously into the gas model. The size transition begins when the field occupies 10% of the screen height and ends at 20%. Only the 3D model remains at closer range. Using a screen fraction gives the same threshold at different resolutions and pixel ratios. The image never turns to face the camera or appears from the back. The volume uses trilinear deposition of the same gas points on a grid, with separate luminous elements for fine detail. The reference geometry contains no regular shells.

The sprite is registered to the Earth projection of the gas with a uniform scale of `0.8048125` and an offset of `(-0.04025735, +0.04157475)` in fractions of the field width. This display registration is separate from the image's source astrometry. North stays up, and gas coordinates, depth and individual filaments retain their shapes. The inverse transformation maps Hubble colours onto gas points, so the sprite and gas colours use the same registration.

Parameters and both source hashes are pinned in `src/features/cosmos/data/crabImageRegistration.json`. The command `python3 scripts/fit-crab-image-registration.py --check` (NumPy and Pillow) compares the broad red/green emission structure to the SITELLE projection. The fit raises normalized correlation from `0.480` to `0.784`. Use `--apply` to reproduce the fit of scale and offset only. The fit does not refine the distance or physical size. The sources cover different epochs and passbands.

Hubble colours projected onto the gas, with a warm minimum glow, help reveal its shape. They do not measure chemical composition. Flux is normalized and brightness enhanced for display. Visual and Scientific use identical images, coordinates and colours. Replay uses a separate, explicitly illustrative model for early epochs, described below. The renderer does not model the synchrotron continuum independently or solve the MHD equations.

The image and binary pack load on approach. Closing the scene releases its resources. A load failure leaves the navigation marker visible. The scientific contract and tests protect the source coordinates from cosmetic geometry changes. The focused browser test includes a side view at 85°.

Image credit: NASA, ESA and Allison Loll/Jeff Hester (Arizona State University). Acknowledgement: Davide De Martin (ESA/Hubble). [CC BY 4.0](https://esahubble.org/copyright/).

Gas reconstruction: Thomas Martin, Danny Milisavljevic and Laurent Drissen. The source data and derived runtime pack retain [GPL-3.0](../public/assets/supernova-remnants/SITELLE-LICENSE.txt). The corresponding source FITS is included in the repository. Colour projection and rendering by Talk to Stars.

## Evolution scenario

The Crab's ▶ button in the Navigator tree, search and Saved starts the shared scenario runtime and opens the existing Time panel. The date, Play/Pause and speed controls are shared with spacecraft missions. The former Crab clock, year slider and panel have been removed. Preparation waits for gas and camera readiness. After the initial flight, the camera stays at a fixed point inside the eventual remnant. The gas expands around the observer, who is inside the volume at the reference epoch. Manual controls hand the camera to the user while the scenario continues. Exit replay restores the previous time and view. Selecting another object ends the historical session. [Replay architecture](./SCENARIO_REPLAY.md)

The start date is 1054-07-04, based on the [historical record summarized by NASA](https://science.nasa.gov/asset/hubble/peering-into-the-heart-of-the-crab-nebula/). It defines the reconstruction's time origin. The exact collapse time is unknown. The end date is 2016-11-26, within the SITELLE observing dates of November 22/25/26. The geometry is not extrapolated to 2026. Gas is used throughout. The 1999–2000 Hubble image is never presented as a frame from another epoch.

### Evolving the geometry backwards

The starting dataset for the reconstruction is the 2016 SITELLE geometry. The earlier spherical seed shell, fit to that shell and transverse morphing have been removed. Going backwards in time, each point follows a ray towards the published centre. Forward playback reverses this motion. No region contracts on its way to the final shape.

For a point at reference radius `r`, define the smooth coefficient `a = 0.7 · (1 − r/Rmax)^2`, where `Rmax` is the maximum radius in the source dataset. At relative age `u` from 0 to 1, the position is `p(u) = c + (p2016 − c) · f(u)`, where `f(u) = u^m · [1 − a · (1 − u)^2]` and `m = 1.06`. Inner and outer regions follow different nonlinear curves, and neighbouring points have similar coefficients.

The contract requires `f(0)=0`, `f(1)=1` and `f′(u) > 0` for `0 < u ≤ 1`. Every radius increases monotonically in forward playback and decreases monotonically in reverse. Point order along each ray and the ray directions are preserved. In the final frame all profiles have slope `m`, with no flattening to zero, and coordinates match the source Float32 values bit for bit. The optical root's small scale is a numerical normalization cancelled by the coordinates. It introduces no initial gas volume.

[Martin et al. (2025), section 6](https://arxiv.org/html/2502.19632v1) give the velocity reference: a present-day mean `v/(r/t) ≈ 1.06` for optical filaments. At the reference epoch this gives `v(r) = m · r/T`, approximately `0.110%` of the radius per year or `1077 km/s` per pc. The faster expansion of the radio synchrotron region is excluded. Applying `r ∝ t^1.06` over the entire scenario and assuming an isotropic gradient are modelling choices. The measured angular velocity field was not imported. The SITELLE Doppler reconstruction retains its original depth factor.

The coefficient 0.7 and the radial profile are illustrative kinematic assumptions. They do not come from a measured acceleration field or recover a unique physical history. This model does not solve hydrodynamics or pulsar wind evolution. [NASA/Webb](https://science.nasa.gov/asset/webb/tour-the-crab-nebula/) describes the connection between the observed structure and the wind. It does not specify the trajectories in the replay.

The emission volume is recomputed from moving points. The broad glow gradually resolves into filaments. Each point retains its reference Hubble display colour throughout, without late recolouring or a temperature-evolution model. The luminous elements grow only to their reference widths. Removing the earlier growth and subsequent narrowing of halos avoids an appearance of gas contraction. The flash rises rapidly over five days, remains bright through day 23 and fades over a tail lasting up to two years. A bright white centre, soft bluish halo and faint diffraction rays amplify the optical signal without adding a gas shell. Their sizes evolve independently of the nebula's expansion. Historical visibility was about 23 days in daylight and 650 days at night. [Omand et al., section 2.2](https://arxiv.org/html/2404.19017v2) gives these reference values. The rise, brightness interpolation and halo sizes are display assumptions. They do not recover photometry or measure temperature. Pause and seeking use the same shared date. At the end, the dynamic medium gives way to the source field. Both display modes use the same process and assumptions.

The field brightens briefly around the illustrative day-five peak when the source is on screen. Glare tapers near the edge of the view and with distance, clears by day eight, and is suppressed with reduced motion enabled.

The source buffers are immutable, so seeking backwards reproduces the same frame. The optical grid updates at most at 10 Hz. Particles and the camera update every frame. Pausing holds the gas state. The cursor continues pulsing on renderer time.

### Time and links

The scenario uses a single application clock. The observer remains at a distance of `0.06` reference field widths from the expansion centre. Dates do not move the camera or trigger a compensating retreat. The historical year 1100 introduces no deceleration of the gas. Manual control ends camera tracking while the scenario continues.

Automatic pacing is a presentation policy of `min(5 + 0.5 · ageDays, 18262.5)` days per second. It gives the viewer time to inspect the flash, then speeds through the centuries. The coefficient sets the playback rate independently of gas velocity. The shared Time panel controls manual speed and date. The Solar model retains a reference epoch within its coverage and does not evaluate ephemerides for 1054.

Share state stores `scenario=crab-nebula` with the usual `time` and camera state. The link opens paused. Legacy `crabYear` is read only for migration. Leaving a shared view without a previous context restores a modern date within model coverage.

The reconstruction does not recover full MHD, magnetic-field development, chemistry, radiative transfer or a unique physical history of the explosion. Observations supply the reference geometry. The early path to that geometry is a documented illustrative hypothesis.

### Local spatial region

The camera enters L3 in the remnant's neighbourhood and L2 in its interior. The shared host chain records `localStructureId`, preserving the identity of the remnant as a gas structure. The published field radius sets fixed boundaries with hysteresis: L3 enters at `8 R` and exits beyond `10 R`. L2 enters at `1.1 R` and exits beyond `1.5 R`. The reference region stays fixed throughout replay. Navigator and Share state retain the context, the Solar runtime stays dormant, and the distance scale uses the region size. Explicit Fly, Orbit or Replay from L11bonus first restores the scientific scene and preserves the requested target.

## Next remnant pilot

**Cassiopeia A** is the next flyaround candidate. The published reconstruction combines a sky image with spectral velocities to infer depth under an expansion model. The Chandra archive offers the scientific model as ASCII VTK, separately from printable meshes. Earth view and a model-based flyaround are supported. Chandra images from 2000, 2002, 2004 and 2007 also support a time sequence from Earth. Animating each mesh element would require its own motion data or an explicit expansion model. Record the component credits and any third-party exceptions under the CXC usage terms when admitting the files. [Reconstruction](https://chandra.si.edu/press/09_releases/press_010609.html) · [VTK download catalogue](https://chandra.si.edu/resources/illustrations/3d_files.html) · [Observation epochs](https://chandra.si.edu/deadstar/images/How_Hold_Dead_Star.pdf) · [CXC usage terms](https://chandra.si.edu/photo/image_use.html)

**The Veil Nebula** is a candidate for an Earth-view comparison. Hubble imaged the same section of the western filaments in 1997 and 2015. The pair measures motion on the sky. A free flyaround of that section needs an independent depth reconstruction. ESA/Hubble credits NASA, ESA and the Hubble Heritage Team for the comparison and provides CC BY 4.0 reuse terms subject to object-specific notices. [Image and epochs](https://esahubble.org/images/heic1520d/) · [ESA/Hubble terms](https://esahubble.org/copyright/)
