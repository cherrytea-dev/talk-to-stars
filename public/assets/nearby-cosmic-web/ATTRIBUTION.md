# 2MASS Redshift Survey (2MRS) nearby cosmic web

- Runtime asset: `nearby-cosmic-web.bin`
- Catalogue: NASA HEASARC `twomassrsc`
- Catalogue documentation: https://heasarc.gsfc.nasa.gov/W3Browse/all/twomassrsc.html
- NASA Open Data record: https://catalog.data.gov/dataset/2mass-redshift-survey-2mrs-catalog
- Access and use: public dataset; NASA Open Data metadata links to US Government Works
- Rights URI: https://www.usa.gov/government-works
- Retrieved: 2026-11-13T16:37:15Z
- Raw query snapshot SHA-256: `8292ad44849444c26787936a97cd42d4a0ee18894cf312ec171a4e682aab3e29`
- Runtime pack SHA-256: `e619ccb90dbb140752fb9a144cd3c3eab0d4f4b7f1b9888602d0f03a05e31882`

## Required scientific citation

Huchra, J. P. et al. (2012), “The 2MASS Redshift Survey—Description and Data
Release”, _The Astrophysical Journal Supplement Series_, 199(2), 26.
DOI: https://doi.org/10.1088/0067-0049/199/2/26

The HEASARC catalogue notes that its radial-velocity values come from many
original publications and strongly encourages citation of those publications
for object-level scientific use. The compact Atlas asset retains the catalogue
reference codes in the source snapshot pipeline but exposes only the fields
required for the L9 display.

## Transformation

Talk to Stars converts the public table into a deterministic little-endian render
pack. It preserves catalogue directions and observed solar-system-barycentric
`cz`, does not derive comoving distance, and adds HEALPix RING × `cz` aggregate
tiles plus an analytic representation of the published sky-selection mask.
