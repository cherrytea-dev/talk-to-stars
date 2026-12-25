# L10 evolving field and DESI EDR light cone

## Full-volume hybrid model

- Runtime assets: `evolving-web.bin`, `evolving-web-manifest.json`
- Provenance: hybrid model; continuous statistical field plus a separate 2MRS transition bridge
- Algorithm: Planck-2018-shaped Gaussian modes evolved with the Zel'dovich approximation
- Seed: `17565095`
- Extent: observer-centred sphere, comoving radius 6.953 Gpc (`z = 3.5`)
- Radial epoch mapping: inverse comoving distance in the pinned Planck-2018 flat-ΛCDM model
- Boundary bridge: bundled 2MRS HEALPix/redshift-bin density kernels through 850 Mpc
- Display sampling: 205,506 points, including 190,000 continuous statistical samples and 15,506 L9 transition samples
- Explicit graph edges: none

The full-volume layer exists to make free flight and changing cosmic epochs
legible. It is sampled continuously through the nearby volume without a hollow
radial overlap. The 2MRS kernels preserve the L9 coordinate frame only during
the L9-to-L10 transition; they do not uniquely reconstruct filaments beyond the survey.
The statistical field is not a precision N-body simulation or an observation of
uncovered space. It remains visually and semantically separate from the
observed DESI layer below.

## Observed DESI layer

- Runtime asset: `cosmological-survey.bin`
- Catalogue: DESI Early Data Release Visualization and Outreach VAC
- Catalogue version: `v1.0`
- Catalogue documentation: https://data.desi.lbl.gov/doc/releases/edr/vac/epoviz/
- Source directory: https://data.desi.lbl.gov/public/edr/vac/edr/epoviz/v1.0/
- Licence: Creative Commons Attribution 4.0 International (CC BY 4.0)
- Source file: `EDR-Viz-Outreach-VAC.csv.gz`
- Source SHA-256: `83a4c4c4c4e8eb309e6a71459b3e6087113b82ef03edeeb09752ce368443b6d6`

## Required acknowledgement

This product makes use of observations made with DESI. DESI is supported by the
U.S. Department of Energy Office of Science and participating institutions. The
full current acknowledgement and publication list are maintained by the DESI
Collaboration at https://data.desi.lbl.gov/doc/acknowledgments/.

The source catalogue was prepared by David Kirkby for DESI education and public
outreach. It derives from the DESI EDR large-scale-structure catalogues and
contains 669,377 unique QSO, ELG, LRG and BGS targets in 20 One-Percent Survey
rosettes.

## Transformation and limitations

Talk to Stars retains catalogue `TARGETID`, ICRS/J2000 direction, observed
spectroscopic redshift, tracer class, rosette membership and the source VAC's
present-day comoving Cartesian coordinates. The bundled binary is a
deterministic one-in-four display LOD selected by an FNV-1a hash of `TARGETID`;
the manifest retains complete source and per-rosette counts.

The distant Atlas overlay uses `observed-cells.json`. The builder bins all
669,377 source rows by ICRS HEALPix RING pixel (NSIDE 16), observed redshift
(`floor(20 × z)`) and tracer class before sampling the individual points.
Each of the 6,728 occupied cells stores its count and arithmetic centroid in
comoving Cartesian space, expressed as ICRS angles and a radius in Glyr.
Brightness increases logarithmically with count. Empty cells carry no inference
about survey completeness. Visual Lab retains its individual-point comparison.

To reproduce both assets from the pinned input, run:

```sh
node scripts/build-desi-edr-l10.mjs --input EDR-Viz-Outreach-VAC.csv.gz --output /tmp/desi-l10
```

The runtime manifest records the SHA-256 digests of both products.

The Cartesian coordinates are model-derived under the DESI fiducial cosmology,
not directly measured distances. Lookback times are separately model-derived
with the Atlas Planck 2018 reference cosmology. The 20 rosettes describe survey
coverage, not physical cosmic boundaries. This visualization VAC does not
include the clustering random catalogue and must not be presented as a complete
selection-function product.
