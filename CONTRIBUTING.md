# Contributing to Talk to Stars

You can change any part of the atlas. A new search alias, an astronomical catalogue, an improved camera controller and a translation can all begin as ordinary patches. Use the [architecture map(./project/ARCHITECTURE.md) to find the code and tests for your change.

## Run a fresh checkout

From the repository root, use Node.js and pnpm. The onboarding walkthrough was tested with Node 24.22.1 and pnpm 11.25.0 on macOS.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the atlas on port 4173](http://127.0.0.1:4173/lab/solar). If that port is in use, check which checkout the running server serves and reuse it for that checkout. Vite uses a strict port. The atlas, Navigator search and the Queries tab use bundled data and work without an account or API key. Only the optional AI planner needs a server-side key. Keep it in the ignored local environment file. [AI setup(./ai/AI_QUERY_CHAT.md)

The checkout includes a bright-star Gaia sample and the local query snapshots. For work specifically on the larger Gaia Sky pack, obtain the source catalogue described by the importer and run `pnpm catalog:import:gaia-sky /path/to/extracted/catalogue` with its metadata and particles in place. The importer prepares an ignored local pack. For changes to other datasets, follow the source-specific importer and keep its revision, units, coordinate frame, epoch and attribution with the result. [Gaia sample](./public/catalog/gaia-dr3/PROVENANCE.md) · [Gaia Sky importer](./scripts/import-gaia-sky-lod.mjs) · [Material terms(./project/THIRD_PARTY.md)

## Try a first patch

Make Navigator find the Crab Nebula by its long catalogue name, **Messier 1**. The baseline already recognises “M1”. This example exercises the same search that people use in the atlas.

1. Open [the global search test](./src/catalog/globalNavigatorSearch.test.ts). In the test named “finds objects across levels”, add the row `["Messier 1", "crab-nebula", "milky-way", "Supernova remnant"]` alongside the Earth row.
2. Run `pnpm test src/catalog/globalNavigatorSearch.test.ts`. On the original snapshot the new assertion fails because the result is missing.
3. Find “Crab Nebula” in [the landmark catalogue](./src/features/cosmos/galacticLandmarks.ts) and add `"Messier 1"` to its aliases. Keep its stable ID. Repeat the command and search for “Messier 1” in Navigator. You should see the existing Crab object and its actions.

## Propose and review a change

A small change can go straight to review as a patch or pull request. Describe what the user can now do, give the steps to see it and include the focused test command. For the example above, a reviewer can search for both “M1” and “Messier 1” and confirm they lead to the same object. Include the input source and any model assumptions when the scientific meaning changes. Include credits and redistribution terms when supplying external material. [Third-party notices(./project/THIRD_PARTY.md)

For a change to shared behavior, describe one concrete user case and the impact on existing consumers, links or datasets. Discuss a choice early if several incompatible outcomes are possible. A reviewer can then check the normal entry point, scientific evidence and affected contract. Use a focused test and `git diff --check` for an ordinary patch. The release suite, local worktree allocation, maintainer versioning and author preview setup are documented in [the repository conventions](./AGENTS.md). Contributors can use their own editor and tools.

For contributions made with an AI assistant, review the resulting diff and use the same commands and sources. Application prompts, tool descriptions and canonical evaluation semantics are maintained in English. Preserve original multilingual questions, proper names and localized answers. [Scientific query architecture(./ai/AI_QUERY_ARCHITECTURE.md)
