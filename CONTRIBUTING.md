# Contributing to Talk to Stars

A useful contribution can start with one object. If a search misses a name, a label is confusing or a measurement looks wrong, we would like to hear about it.

## Choose a contribution

| If you enjoy…        | Try this                                                                                                                                | Where to start                                                                                                                         |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Exploring the sky    | Check whether the Sagittarius figure stays connected as you approach its stars. Record the starting view and where the lines change.    | [CONST-001](./project/PRODUCT_BACKLOG.md#const-001--multiple-hip-systems-and-constellation-navigation)                                 |
| Explaining science   | Pick an object card and check whether a reader can tell what was measured and what was modelled. Suggest clearer wording with a source. | [Evidence and classification](./project/ATLAS_OBJECT_TAXONOMY.md)                                                                      |
| TypeScript and tests | Investigate size comparisons for comet nuclei. Cover both a measured radius and an unknown radius.                                      | [CARD-001](./project/PRODUCT_BACKLOG.md#card-001--body-size-comparisons) and [comparison tests](./src/labs/diameterComparison.test.ts) |
| Languages            | Report an unrecognised constellation name with the original spelling, language, source and expected match.                              | [Constellation search](./project/CONSTELLATION_QUERY_CONTRACT.md)                                                                      |

Check the repository’s Issues tab and the [backlog](./project/PRODUCT_BACKLOG.md) for work in progress. For a larger change, open an issue first with a concrete example so we can agree on the scope. Small fixes can go straight to a pull request.

## Report a problem

Open an issue on GitHub. Give it a searchable title such as “Navigator misses a constellation name in Ukrainian”. Include the steps, expected and actual results, browser and a shared view if possible. Remove private details from screenshots and links. For a data issue, include the object ID, source, units and epoch when relevant.

## Run a fresh checkout

Fork the repository and clone your fork. Use Node.js 24 and pnpm 11. We tested the walkthrough on macOS with Node 24.24.0 and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the atlas on port 4173](http://127.0.0.1:4173/lab/solar). If the port is occupied, check which checkout the running server serves. Vite uses a strict port. Add `?forceWebgl=1` to exercise the WebGL 2 fallback.

The checkout includes a [bright-star sample](./public/catalog/gaia-dr3/PROVENANCE.md) and local query data. You can skip the [optional AI setup](./ai/AI_QUERY_CHAT.md) and large catalogue imports. See [development and tests](./project/DEVELOPMENT.md) for additional commands.

## Try a first patch

This exercise teaches the search path in a local branch. You can discard the exercise afterwards. Pick a separate change to submit.

Make Navigator find the Crab Nebula by its long catalogue name, **Messier 1**. The baseline already recognises “M1”. This example exercises the same search that people use in the atlas.

1. Open [the global search test](./src/catalog/globalNavigatorSearch.test.ts). In the test named “finds objects across levels”, add the row `["Messier 1", "crab-nebula", "milky-way", "Supernova remnant"]` alongside the Earth row.
2. Run `pnpm test src/catalog/globalNavigatorSearch.test.ts`. On the original snapshot the new assertion fails because the result is missing.
3. Find “Crab Nebula” in [the landmark catalogue](./src/features/cosmos/galacticLandmarks.ts) and add `"Messier 1"` to its aliases. Keep its stable ID. Repeat the command and search for “Messier 1” in Navigator. You should see the existing Crab object and its actions.

## Send a pull request

1. Create a topic branch in your fork. Follow the [architecture map](./project/ARCHITECTURE.md) to find the shared code and tests.
2. Keep the diff focused. Run the relevant test and `git diff --check`. Documentation changes need a link or formatting check and `git diff --check`.
3. Open a pull request against the `master` branch of `cherrytea-dev/talk-to-stars`. Explain what a visitor can do or understand now, how to reproduce it and which checks you ran. Link the issue or backlog ID if available.
4. For shared behaviour, explain any effect on saved links, existing objects and datasets. Reviewers should be able to reproduce the change from the normal entry point.

Use your preferred editor and Git workflow. Maintainers handle integration, versioning and deployment. The local automation in [AGENTS.md](./AGENTS.md) describes the maintainer environment.

## Scientific and language conventions

Give a source for new measurements. Distinguish observed, derived, illustrative and simulated values. Include credits and [source terms](./project/THIRD_PARTY.md) with external material. Keep stable object IDs and preserve uncertainty when data are missing.

Write documentation, prompts, tool descriptions and evaluation criteria in English. Keep original multilingual questions, proper names and localized answers. For AI-assisted changes, review the diff and verify sources and tests as you would for any contribution. [Scientific query architecture](./ai/AI_QUERY_ARCHITECTURE.md)
