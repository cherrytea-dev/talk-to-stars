# Magellanic H I PPV data pilot

## Source

The dataset is sampled from the official NASA/LAMBDA release of the Westmeier (2018) high-velocity H I maps derived from HI4PI. The paired products provide `log10(N_HI / cm⁻²)` and intensity-weighted `v_GSR` on the same Magellanic plate-carrée grid. HI4PI combines EBHIS and GASS; the source angular resolution is 16.2 arcmin and the published 5σ column-density sensitivity is approximately `2.3 × 10¹⁸ cm⁻²`.

- landing page: `https://lambda.gsfc.nasa.gov/product/foreground/fg_hi4pi_hvhi_info.html`;
- publication: Westmeier (2018), DOI `10.1093/mnras/stx2757`;
- coordinate frame: Nidever et al. (2008) Magellanic Stream frame, pole `(l,b) = (188.5°, −7.5°)`.

## What the data means

The committed snapshot contains 2,298 downsampled position–position–velocity samples above `log10(N_HI)=18.7`, split into deterministic angular regions for the trailing Stream, Bridge corridor, and 7° LMC/SMC envelopes. These labels are regions of interest, not a new cloud-membership catalogue.

The records preserve a two-dimensional Sun-view sky position plus the spectral velocity coordinate. They contain no measured or inferred line-of-sight distance for the gas, and `v_GSR` must never be used as depth.

An early L5 pilot projected these samples onto an arbitrary 63 kpc sphere. That projection produced a misleading curved fragment in the free 3D camera and has been removed. The data is retained for a future dedicated 2D sky/PPV map where colour can encode `v_GSR` and brightness can encode H I column density without implying a physical 3D gas shape.

## Reproducibility

```sh
npm run catalog:build:magellanic-hi -- --refresh
```

Without flags the command verifies the committed snapshot; `--rebuild` uses the two cached FITS products without network access.
