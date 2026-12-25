# Gaia Sky 2.2.0 particle-based Milky Way

The five compact position layers in this directory were converted from the official Gaia Sky 2.2.0 base-data pack. They reproduce the older billboard-based Milky Way shown in Gaia Sky's 2019 release material.

- Source: https://gaia.ari.uni-heidelberg.de/gaiasky/repository/basedata/004_20190614_v020200/gaiasky_data.tar.gz
- Components: stars, bulge, gas, H II regions and arm dust
- Upstream creator/project: Toni Sagristà and the Gaia Sky development team, Astronomisches Rechen-Institut (ZAH), Heidelberg University
- Additional project credit: Stefan Payne-Wardenaar
- Dataset license: CC BY, according to https://gaiasky.space/licenses/
- Source archive SHA-256: bc8ce42a31076c4962ae7cb5e5fa1e43d837367ddd9c4dd60383b52b4c734eb2

The importer retains positions, quantises each axis to signed 16-bit integers, and does not copy Gaia Sky application or shader source. Rendering parameters are an independent Three.js approximation of the historical particle treatment.
