# Constellation query development verification

The new bright-figure-star capability passed **19/19 live OpenAI cases**, all critical: 16 constellation cases and one retained control each for planetary systems, black holes and pulsars. Model: `gpt-4.1-mini`, temperature 0; prompt `atlas-query-planner:7`, registry `atlas-query-capabilities:5`, skill `constellation-stars@1`. The [JSON measurement](./ai-constellation-live-2026-11-27.json) records planner fingerprint, source SHA-256 values, canonical plans, exact result IDs, counts, ordering, response-language checks and timings. Sources remained unchanged during measurement.

This is a **focused development subset**, not a full 118-case release gate, held-out benchmark or guarantee of deterministic model behavior. The retained historical 102-case report describes its own earlier prompt and source scope.

The new cases cover Orion, Ursa Major under seven language/name variants, explicit constellation Andromeda, switching from planetary queries, distance refinement with strict units and ordering, rejecting full IAU-boundary membership, rejecting smaller Belt/Dipper asterisms and clarifying the ambiguous Compass source alias. Canonical IDs are checked against the existing exact HIP line endpoints, not model-generated expected rows.

Other verification:

- **146/146** affected query, AI, constellation and global-search unit/integration tests in 17 files.
- **2/2** targeted Chromium flows: mocked planner and live OpenAI, both with the real Worker and source pack. Covered multilingual Navigator search, Orion count and coverage evidence, distance column, individual Fly, Earth sky orientation, distance follow-up, switching to planetary systems and historical constellation actions.
- TypeScript and ESLint for changed implementation files passed.
- Name-source semantic reproduction and byte-exact query-pack regeneration passed; `git diff --check` passed.

Source coverage: 691 unique HIP identities in 88 existing Western line figures; Orion 19, Ursa Major 18. The pack is 501,880 bytes, pinned as `atlas-constellation-figure-stars@sha256:7d0124341322bdbf2f45736cac4e86946ed7263ec3089791c52dd85306fffd21`. Each physical star is counted once across shared figures. No official IAU boundary assignment, complete sky-region census, stellar surface change or physical system membership is introduced. Details and reproduction inputs are in [the contract](../project/CONSTELLATION_QUERY_CONTRACT.md).

The existing broader release blockers remain recorded separately in [the previous untagged-candidate report](./pulsar-release-candidate-2026-11-27.md). This development measurement does not clear them or create a release tag.
