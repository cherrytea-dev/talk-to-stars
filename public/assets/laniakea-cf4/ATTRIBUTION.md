# Laniakea CF4 derived display snapshot

This directory contains a compact display snapshot derived from the public
Cosmicflows reconstruction grids. It contains no catalogue of individual
galaxies and must not be interpreted as one.

- Basin: label 1 of `CF4_new_128-z008_BoA.fits` (ungrouped CF4).
- Density: `CF4_new_64-z008_delta.fits` sampled only inside basin label 1.
- Velocity: `CF4_new_64-z008_velocity.fits`, with the published ×52 scale,
  integrated forward with RK4 inside the basin.
- Frame: heliocentric supergalactic coordinates, source order `(SGZ, SGY, SGX)`.
- Source: https://projets.ip2i.in2p3.fr/cosmicflows/

Please cite:

- Dupuy & Courtois (2023), DOI `10.1051/0004-6361/202346802`.
- Courtois et al. (2023), DOI `10.1051/0004-6361/202245331`.

The boundary is an inferred watershed in a reconstructed peculiar-velocity
field. The velocity lines are field integral lines, not predicted galaxy
trajectories. The source site requests citation when these public data are used.
