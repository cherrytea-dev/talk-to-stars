# Stellar tidal disruption data

Daniel James Price and David Liptai (Monash University), 2024. [Data from “Eddington envelopes: The fate of stars on parabolic orbits tidally disrupted by supermassive black holes”](https://doi.org/10.5281/zenodo.11438154), Zenodo v1. [Price et al., ApJL 971, L46](https://doi.org/10.3847/2041-8213/ad6862).

The data and these derived samples are licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). Retain credit, source, licence link and modification notice on redistribution. No endorsement is implied. The repository MIT licence covers the application code.

Atlas selected 24,576 stratified particles per Phantom dump from the two adiabatic calculations, centred the initial cloud and quantized positions, velocities and specific internal energy for display. Inactive particles have zero intensity. Each binary contains the initial stellar state and nine later fields. The original simulations, figures and movies are not bundled.

The derived `src/features/replay/tidalAccretion.json` uses the same source, authors and CC BY 4.0 licence. It stores changes in column 20 (cumulative accreted mass) of the Phantom event logs, converted to equal-mass particle counts using 4,188,896 initial particles. Restart overlaps are removed. Times are seconds relative to the first kinetic energy peak, limited to 30 days after that peak. The sink is a numerical boundary at five gravitational radii.

Reproduce with Python 3.9+ from the repository root using the original ZIPs.

```sh
python3 scripts/build-tidal-replay.py 1 /path/to/beta1_hres_snapshots.zip
python3 scripts/build-tidal-replay.py 5 /path/to/beta5_hres.zip
python3 scripts/build-tidal-accretion.py /path/to/beta1_hres_small_files.zip /path/to/beta5_hres.zip
```
