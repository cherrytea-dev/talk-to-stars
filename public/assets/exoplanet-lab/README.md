# Exoplanet surface review candidates

Original, unmodified 1024×512 equirectangular PNGs by **Screaming Brain Studios**,
from [Planet Surface Textures](https://screamingbrainstudios.itch.io/planet-texture-pack-1).
The author's [download page](https://screamingbrainstudios.com/dl-planet-texture-pack-1/)
publishes these seven maps individually. Files were retrieved through its linked
`i0.wp.com` CDN; exact original URLs are recorded in `EXOPLANET_LAB_ASSETS` in
`src/features/solar/assetManifest.ts`. SHA-256 hashes are pinned in `checksums.json`.

License: [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).
The author explicitly permits modification and redistribution and identifies the
pack as made without generative AI. These are third-party artistic maps, not
observations or reconstructions of the named exoplanets.

Atlas Visual mode and Visual Lab's **Exoplanet skins** group share these approved
artistic maps. Atlas always converts the loaded image to luminance at runtime and
multiplies it by the planet's catalogue display colour. Lab can also show original
artwork. Scientific uses the plain colour fallback. The dedicated fictional
Kotika surface and all approved Solar System and stellar surfaces are unchanged.
The stable `sbs-lab-*` IDs remain registered in `EXOPLANET_SURFACE_ASSETS` and the
canonical asset manifest; `EXOPLANET_LAB_ASSETS` is its compatibility alias.

Auto matching uses `src/features/stellar/exoplanetAppearancePolicy.ts` and the
separate `exoplanetAppearanceEvidence.snapshot.json`. The policy selects an
artistic family from usable evidence, preserves the catalogue display colour,
and hashes the planet ID for repeatable variation. Temperature only affects
pattern choice. Missing or ambiguous data use a neutral Barren pattern. Family
names and asset filenames do not assert measured chemistry or surface features.

The supplementary snapshot was retrieved from NASA PSCompPars on 2026-11-27 and
only contains identities already present in the pinned scientific catalogue.
One identity has no matching supplementary row and remains an explicit fallback.
References, errors, limit flags and calculated-value markers are retained. The
mass and radius are only combined into a density if both have usable errors and
share a publication reference. See the [NASA field definitions](https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html)
and [composite-table calculation policy](https://exoplanetarchive.ipac.caltech.edu/docs/pscp_calc.html).

To rebuild the evidence snapshot from an archived TAP JSON response, run:

```sh
node scripts/build-exoplanet-appearance-evidence.mjs --input /path/to/response.json --retrieved-at YYYY-MM-DD
```

The exact query and source SHA-256 are recorded in the generated snapshot. The
builder never fetches network data or changes the scientific catalogue.
