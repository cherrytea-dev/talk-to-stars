# SMC resolved-population pilot

## Source selection

The first spatial drill-down into an external galaxy uses classical Cepheids in the Small Magellanic Cloud from VMC XXV. Gaia parallaxes and procedural ellipsoids do not determine their depth. Ripepi et al. (2017) published near-IR `Y/J/Ks` photometry for 4,793 SMC Cepheids, period–Wesenheit relations, the sample centre and a reproducible formula for individual distances. Coordinates and `V` photometry come from the official OGLE-IV catalogue, joined by OGLE ID.

- VMC: `J/MNRAS/472/808/table2`, publication DOI `10.1093/mnras/stx2096`.
- OGLE-IV: `J/AcA/65/297/smcident` and `J/AcA/65/297/smccep`, catalogue DOI `10.26093/cds/vizier.120650297`.
- Join key: the complete `OGLE-SMC-CEP-NNNN` identifier. The join uses neither names nor angular proximity.

## Observed and derived quantities

`RA`, `Dec`, period and `V/Ks` magnitudes are observed catalogue fields. The radial coordinate is a standard-candle distance derived from equations 1–2 of Ripepi et al.:

`W(V,Ks) = Ks - 0.13 × (V - Ks)`

`D = 63 kpc × 10^(ΔW/5)`

The fundamental-mode relation uses the published break at `log P = 0.47`. First-overtone stars follow a separate relation. The pilot includes only pure `F` and `1O` pulsators within the authors' `3.5σ` clipping limit for the relevant relation. The typical uncertainty in an individual distance from `W(V,Ks)` is `1.6 kpc`.

The 3D map traces a young population (approximately 10–900 Myr). Its coverage does not extend to all SMC stars or the gas volume. The point cloud leaves the shapes of unresolved regions between Cepheids undetermined.

## Derived density LOD

The distant L4 display uses two deterministic kernel-density samples per catalogue Cepheid, with a kernel of `180 pc` in the sky plane and `600 pc` along the line of sight. Smoothing represents only the geometry of the published young population. It adds no catalogue stars and makes no claim to model the structure of the entire SMC. The Technical panel therefore counts the 8,316 KDE samples as `model samples` and the 4,158 source records as `catalog records`. On approach the density layer fades continuously into the individual objects. Orientation stays fixed in ICRS/ECLIPJ2000.

## Reproducibility

Refresh the source data over the network with:

```sh
npm run catalog:build:smc-resolved -- --refresh
```

Running without flags verifies the committed snapshot offline. Use `--rebuild` to recreate it from the local `.data-cache`.
