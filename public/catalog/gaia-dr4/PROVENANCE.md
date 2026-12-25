# Gaia DR4 local stellar measurements

This work makes use of data from the European Space Agency (ESA) mission Gaia,
processed by the Gaia Data Processing and Analysis Consortium (DPAC). Funding
for DPAC was provided by national institutions, in particular those participating
in the Gaia Multilateral Agreement.

The derived snapshot is distributed under [CC BY-NC 3.0 IGO](https://creativecommons.org/licenses/by-nc/3.0/igo/)
as specified by the [Gaia archive data licence](https://www.cosmos.esa.int/web/gaia-users/license).

The initial snapshot was generated from [Nearest Stars Dynamics](https://gaia.aip.de/metadata/gaiadr4/nearest_stars_dynamics/)
with the published [ESA Parquet file](https://cdn.gea.esac.esa.int/Gaia/gdr4/Performance_verification/NearestStarsDynamics/data/NearestStarsDynamics.parquet)
and its MD5 `a26f73d3d00f039c56039ea161b000d1`. Atlas selects the published
linear astrometric solution per DR3 cross-identification and stores its listed
parallax and ICRS coordinates at J2017.5. The snapshot retains measurements
for 141 of 19,015 requested Atlas identifiers. The other identifiers lie
outside this pilot. Three of the 141 have different numerical DR3 and DR4
identifiers. The fitted parallaxes are reproduced as published, without
applying the separate tentative bias estimates. The published literature
temperatures in this table are outside the Gaia photometry columns.

The [import guide](../../../project/GAIA_DR4_IMPORT.md) defines the selection,
refresh procedure and use of catalogue identifiers.

## Dormant binaries

The [ESA/Gaia/DPAC DR4 orbital table](https://gaia.aip.de/metadata/gaiadr4/bh_two_body_orbit/)
is distributed under [CC BY-NC 3.0 IGO](https://creativecommons.org/licenses/by-nc/3.0/igo/).
The same credit and noncommercial terms apply to the derived selection in
`src/features/compact-objects/data/gaiaDormant.json`. The selection retains
confidence level 1, omitting BH1–BH3 already covered by individual sources.
Use `python3 scripts/import-gaia-dormant.py BhTwoBodyOrbit.parquet` with
DuckDB and the [original ESA file](https://cdn.gea.esac.esa.int/Gaia/gdr4/Performance_verification/BhTwoBodyOrbit/data/BhTwoBodyOrbit.parquet).
The importer pins the input checksum. The application converts angular
parallax to distance and periastron day offsets to Julian dates at J2017.5.
See the [Gaia analysis](https://arxiv.org/abs/2612.04279) for candidate selection.
