# L11 observable-universe source and runtime foundation

## Planck PR3 SMICA full-mission CMB map

- Authority: Planck Collaboration via NASA/IPAC Infrared Science Archive (IRSA)
- Product: `COM_CMB_IQU-smica_2048_R3.00_full.fits`
- Release: Planck Public Data Release 3 (2018)
- Source: https://irsa.ipac.caltech.edu/data/Planck/release_3/all-sky-maps/maps/component-maps/cmb/COM_CMB_IQU-smica_2048_R3.00_full.fits
- Product page: https://irsa.ipac.caltech.edu/data/Planck/release_3/all-sky-maps/previews/COM_CMB_IQU-smica_2048_R3.00_full/index.html
- Data terms: https://irsa.ipac.caltech.edu/data_use_terms.html
- Source MD5: `ee2fc49a2eb70c2eca0d582e4aae5d05` (matches the published Zenodo mirror metadata)
- Source SHA-256: `60952c645eb33d151905ddf5837477e15ca02a3261feca4ceca3c3feece4f9ac`
- Map method: Planck Collaboration, “Planck 2018 results. IV. Diffuse component separation,” DOI `10.1051/0004-6361/201833881`
- Cosmological parameters: Planck Collaboration, “Planck 2018 results. VI. Cosmological parameters,” DOI `10.1051/0004-6361/201833910`

IRSA describes its public data as having no usage restrictions. The project nevertheless requires
Planck Collaboration and NASA/IPAC IRSA attribution for every derived runtime asset and user-visible
provenance view.

The 1.9 GiB raw FITS file is not bundled. `cmb-temperature.bin` is the separately checksummed
runtime derivative: it aggregates exact NESTED HEALPix parents from NSIDE 2048 to NSIDE 256 and
quantizes temperature to integer microkelvin. `cmb-runtime-manifest.json` records the transform,
source checksum, output checksum and channel statistics. The runtime pack preserves the distinction
between:

- `I_STOKES`: component-separated temperature anisotropy in `K_CMB`;
- `TMASK`: temperature confidence mask;
- `I_STOKES_INP`: derived inpainted temperature field, never labelled as directly observed sky;
- `INT_BEAM`: embedded effective intensity beam transfer function for multipoles 0–4096.

The compact pack does not replace or reinterpret the embedded beam. A future renderer legend must
disclose the native Planck/SMICA beam provenance separately from the NSIDE 256 display sampling.
