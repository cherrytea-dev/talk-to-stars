# Gaia Sky 3.9 Milky Way medium/high volumes and billboards

These files come from the Gaia Sky `default-data` v67 pack published on
2026-10-27 for Gaia Sky 3.9.2:

- `volume/galaxy_emissive_rgba.raw.gz` — gas and bulge, RGBA8,
  399 × 40 × 400
- `volume/galaxy_occlusive_rgba.raw.gz` — absorbing dust, RGBA8,
  399 × 40 × 400
- `volume/high/galaxy_emissive_rgba.raw.gz` — high-quality gas and bulge,
  RGBA8, 798 × 80 × 800
- `volume/high/galaxy_occlusive_rgba.raw.gz` — high-quality absorbing dust,
  RGBA8, 798 × 80 × 800
- `billboards/galaxy_Stars.dat.gz` — 23,880 STAR billboard records
- `billboards/galaxy_HII.dat.gz` — 516 H II billboard records
- `sprites/*.jpg` — the 11 billboard layers used by the two datasets
- the two original volume metadata sidecars

Creator: Toni Sagristà / Gaia Sky development team. Gaia Sky is developed in
the framework of ESA's Gaia mission by the Gaia group of the Astronomisches
Rechen-Institut at Heidelberg University. The base pack also credits
ESA/Gaia/DPAC and Stefan Payne-Wardenaar.

Sources and licensing:

- https://gaia.ari.uni-heidelberg.de/gaiasky/repository/basedata/v067_20261027/
- https://gaiasky.space/resources/datasets/
- https://gaiasky.space/licenses/
- https://codeberg.org/gaiasky/gaiasky/src/tag/3.9.2

Datasets created by the Gaia Sky project are distributed under CC BY. Gaia
Sky application and shader source is MPL 2.0. This project independently
implements the documented volume integration and a stable face-on dust mask in
Three.js/TSL; it does not redistribute Gaia Sky source or shader files.

Primary SHA-256 checksums:

- emissive volume: `5ae38d0f0c9858e92525a542f841566dd3b1949868f7e25afbd108a5d3bc33d7`
- occlusive volume: `69e86a42cdd02c3680ba4d05b0ea8fc9ab123eab395e46cd8a45c43c4fe65566`
- high emissive volume: `fc686c43f3c1ed31e329e50a4c5b0f14d9212ffdccdc87343fe558cc57b9080d`
- high occlusive volume: `76ce5a82815169f19ad04d8c0b1dbdf8d99ea30b699c89662b0feafb3f4f2914`
- STAR records: `6925aef1ae16b9525a51e2c6c0537d0c567237f3888445e67cb963e97dcb9c03`
- H II records: `a49294eaa18f68d5ce3ae023cf4b0bd5aea2ade23c8a3b17a4b71ebd6fcb77af`
