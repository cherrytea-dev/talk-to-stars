# Shared galaxy model

The Milky Way and nearby galaxies share the same rendering mechanisms for emission, dust absorption, light particles and changes in detail on approach. Each galaxy adapter supplies the provenance of its data.

## Data and generation

`src/features/extragalactic/proceduralGalaxyModel.ts` works independently of the catalogue and celestial coordinate system. It takes normalized structural parameters and a seed:

```ts
const parameters = createGalaxyParameters("barred-spiral", 42, {
  armCount: 2,
  pitchDegrees: 18,
  bulgeFraction: 0.18,
  barFraction: 0.12,
  dustStrength: 0.8,
});
const model = generateProceduralGalaxy(parameters);
```

Supported families are `spiral`, `barred-spiral`, `lenticular`, `elliptical` and `irregular`. The output contains normalized 3D light parcels, their components and two RGBA optical grids for emission and absorption. Particles represent a statistical light distribution. They create no Navigator objects, source IDs or stellar systems. The default is 32,768 particles and a 48×48×24 grid. Both the particle count and grid size are bounded.

`galaxyReconstruction.ts` adapts this model to UNGC/RC3 and all Local Group objects. It supplies the type, seed, published size, inclination or sky ellipse, and position angle. Visual uses a labelled size proxy for incomplete records and leaves missing measurements empty. Catalogue fields retain their original values. An unknown PA stays unknown, and any assumed orientation exists only in the reconstruction parameters.

## Shared renderer

- `galaxyVolume.ts` integrates stellar emission and dust absorption. The adapter selects texture axes, physical size, thickness, ray-marching steps and display exposure.
- `galaxyParticleLayer.ts` builds instanced sprites and atlas billboards with a shared interface for buffers, size, brightness and facing direction.
- `galaxyApproachLod.ts` defines the common approach policy. `gaiaSkyApproachLod.ts` preserves the earlier Milky Way API.
- `galaxyReconstructionVisual.ts` combines the procedural optical medium with the stellar/H II channels and the catalogue host frame.

`milkyWayComparison.ts` uses these same volume and billboard factories and LOD with the existing medium/high Gaia Sky assets, axes, exposure, sizes and colour transfer. The approved Milky Way model remains distinct from randomly generated galaxies. Its lightweight density fallback remains an independent data source.

## Use in Atlas

In Visual, all 502 UNGC objects, 101 external Local Group galaxies and 86 Virgo/Fornax members share the same shape parameters. At distant LOD, soft 3D ellipsoids represent the disc or envelope and central bulge. `GalaxyFarLayer` draws them in one instanced pass, with no per-object optical medium, particles, textures or ray marching. The analytic Gaussian profile depends on the viewing direction relative to the ellipsoid axes and preserves catalogue position, PA, inclination, size and perspective. Fine arms and dust emerge at detailed LOD. Small images can be magnified up to 3.2 times for legibility. They reach physical scale before the 18–70 px transition starts.

`galaxyReconstructionWorker.ts` prepares the detailed optical medium and 32,768 light parcels off the main thread, including channel layout. The queue prioritizes the selected target and runs one job at a time. `GalaxyDetailCache` admits at most one completed model per update and holds up to eight detailed models in its LRU cache. It drops stale requests and responses, hides inactive models and releases evicted resources. The distant ellipsoid remains visible until the detailed model is ready, then fades into it. If the worker fails, the simplified model remains available.

Scientific mode or disabling reconstruction restores the observed cutouts and markers. Their textures and galaxy labels are created on first display. L8 data and its background cube start loading in L7. Repeated updates for hidden stars pause at L5+ while preserving the Meowsa discovery region. The Technical panel reports the distant galaxy count, detailed cache size and preparation queue separately. Catalogue position, picking and the pulsing selection cursor are preserved. Closing the scene releases generated resources.

Additional observed stars, clusters and star-forming regions must come from their own catalogue layer, retaining measured coordinates and uncertainties. Assumed depth and orientation belong to the reconstruction. Dust, bars, H II regions and arms in a preset remain model features until object-specific measurements or structural fits are available.

## Coverage and dwarf galaxies

The policy is checked against the entire census: 689 external galaxy profiles plus the separate Gaia Sky renderer for the Milky Way, giving 690 targets after merging the duplicate Sagittarius entry. These include Andromeda I, Sagittarius dSph, the LMC/SMC and records without a complete published sky ellipse. For a dSph, measured PA and axis ratio specify the projected spheroid, with depth explicitly assumed. For half-light profiles, `extentScale=3` sets the outer light envelope. The Gaussian core is calibrated to the published half-light radius. The catalogue data and Scientific ellipse retain their scale.

`localVolumeIdentityLinks.ts` records the explicit link `ungc-sag-dsph → mcconnachie-sagittarius-dsph`. Both raw records remain available. The scene uses the McConnachie centre and distance, and legacy URLs and search aliases resolve to one target. The L4 SMC drill-down retains its observed Cepheid layer.

## Virgo and Fornax

All 70 Virgo and 16 Fornax members share the simplified distant LOD and switch to detailed volume/particle LOD on approach. VCC/FCC classifications determine the family: E is ellipsoidal, S0/SB0 lenticular, Sa–Sd spiral, SBa–SBd barred spiral, and other classes irregular. Ambiguous entries use the first listed classification. E0–E7 give a rough indication of shape without supplying a measured photometric ellipse. Unknown PA, inclination and depth use stable assumptions. The former brightness-based marker size supplies only a labelled illustrative Visual envelope, with no claim to a measured diameter.

Both modes use the same measured directions and selected SBF distance estimates or mean-distance fallbacks. Scientific and Catalogue only preserve symbolic galaxy markers. The renderer no longer draws the cluster regions' common glow, dashed circle or central spot. Names, Navigator, selection, URLs, membership, region framing and the pulsing selection cursor are preserved.
