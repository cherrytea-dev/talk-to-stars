# Cosmic background Visual Lab assets

This directory contains Visual Lab comparison references and the Atlas deep-space
cubemap. The model-completed 2MASS XSC cube faces are the runtime L4-L6 background;
the other survey images remain comparison references rather than one continuous
observed all-sky panorama.

## Euclid Deep Field South

- Local file: `euclid-deep-field-south.jpg`
- Source: https://www.esa.int/ESA_Multimedia/Images/2025/03/Euclid_Deep_Field_South_preview
- Credit: ESA/Euclid/Euclid Consortium/NASA; image processing by J.-C. Cuillandre,
  E. Bertin and G. Anselmi
- Licence: CC BY 4.0 INT or ESA Standard Licence
- Local transformation: resized to 2400 × 1350 JPEG for the browser comparison.

## Hubble Ultra Deep Field

- Local file: `hubble-ultra-deep-field.jpg`
- Source: https://science.nasa.gov/asset/hubble/hubble-ultra-deep-field/
- Credit: NASA, ESA, S. Beckwith and the HUDF Team (STScI), and B. Mobasher (STScI)
- Usage: NASA media guidelines; retain the listed credit.
- Local transformation: resized/converted to 2000 × 2000 JPEG for the browser comparison.

## 2MASS Infrared Universe

- Local file: `2mass-infrared-universe.jpg`
- Data/source: https://irsa.ipac.caltech.edu/data/2MASS/docs/releases/allsky/doc/sec2_3c2a.html
- Full-resolution media source used for this local copy:
  https://commons.wikimedia.org/wiki/File:The_Infrared_Universe.jpg
- Credit: 2MASS/T. H. Jarrett, J. Carpenter and R. Hurt; IPAC/Caltech and the
  University of Massachusetts
- Usage: NASA public-domain media with attribution. The published composition
  combines the 2MASS Extended and Point Source Catalogues and therefore retains a
  Milky Way foreground overlay.
- Local transformation: resized to 3072 × 1536 JPEG for the browser comparison.

## Derived deep-galaxy bake

- Local preview: `derived-deep-galaxy-bake.png`
- Atlas cube faces: `derived-deep-galaxy-cube-{px,nx,py,ny,pz,nz}.png`
- Generator: `scripts/bake-deep-galaxy-background.mjs`
- Status: legacy deterministic synthetic reconstruction retained as a Visual Lab
  comparison. It is inspired by the density, colour range and extended-source
  appearance of the comparison observations, but contains no catalogued objects.
  Its distribution is nearly isotropic with only weak, continuous large-scale
  density modulation; it deliberately contains no discrete synthetic cluster
  centres. The retained cube faces avoid the singular stretching at
  equirectangular poles.

## 2MASS XSC observed and model-completed sky

- Local preview: `2mass-xsc-observed.png`
- Pole-safe cube faces: `2mass-xsc-observed-cube-{px,nx,py,ny,pz,nz}.png`
- Model-completed preview: `2mass-xsc-modelled.png`
- Model-completed cube faces: `2mass-xsc-modelled-cube-{px,nx,py,ny,pz,nz}.png`
- Data/source: https://irsa.ipac.caltech.edu/data/2MASS/ExtSrc/overview.html
- Catalogue DOI: https://doi.org/10.26131/IRSA122
- Credit: 2MASS/UMass/IPAC-Caltech/NASA/NSF
- Generator: `scripts/bake-2mass-xsc-background.mjs`
- Bake command: `node scripts/bake-2mass-xsc-background.mjs <catalog.csv>`; this
  writes both the observed and model-completed sets.
- Status: catalogue rendering of 151,051 measured XSC sources selected with
  `use_src = 1`, `Ks < 12.5` and `|b| > 10°`. Coordinates, J/H/K photometry,
  isophotal size, axis ratio and position angle come from the catalogue. Source
  glyphs are magnified 24× at whole-sky scale so they remain visible; this is not
  a literal angular-resolution photograph. The unfilled Galactic band is an
  explicit reliability mask: 2MASS documents strong stellar confusion and
  Milky Way contamination near the plane.
- Model completion: retains all 151,051 observed marks unchanged and adds 29,707
  deterministic statistical marks inside `|b| < 10°`. The generator estimates
  source density in 72 Galactic-longitude bins from the adjacent
  `10° < |b| < 20°` control bands, smooths that density over neighbouring bins,
  and scales counts by spherical area. Modelled marks sample measured J/H/K
  photometry, isophotal size and axis ratio from real control-band sources at
  the same longitude. Their exact positions and orientations are generated and
  do not claim to recover galaxies hidden by the Milky Way.
- Runtime use: the six `2mass-xsc-modelled-cube-*` files are the camera-centred
  L4-L6 Atlas background. Their cube projection avoids equirectangular pole
  stretching. The background keeps a fixed J2000 orientation and is a directional
  sky layer, not a distance-resolved 3D galaxy catalogue.
- TAP query:

  ```sql
  SELECT ra, dec, glat, j_m_ext, h_m_ext, k_m_ext,
         sup_r_3sig, sup_ba, sup_phi
  FROM fp_xsc
  WHERE use_src = 1
    AND (glat > 10 OR glat < -10)
    AND k_m_ext < 12.5
  ```
