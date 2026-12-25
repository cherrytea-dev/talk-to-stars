# Local development and tests

Start with [the setup and first patch](../CONTRIBUTING.md#run-a-fresh-checkout). This page covers additional data and checks.

## Find the right check

Run a focused test while working. The examples below use Vitest. The [architecture map](./ARCHITECTURE.md) links to the code behind each route.

| Change           | Command                                                |
| ---------------- | ------------------------------------------------------ |
| Navigator search | `pnpm test src/catalog/globalNavigatorSearch.test.ts`  |
| Saved views      | `pnpm test src/engine/state/urlState.test.ts`          |
| Flight controls  | `pnpm test src/engine/camera/FlightController.test.ts` |
| Query execution  | `pnpm test src/features/query/queryEngine.test.ts`     |

For documentation, check local links and changed Markdown with `pnpm exec prettier --check path/to/file.md`. Run `git diff --check` before submitting.

## Additional checks

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

Playwright runs full Chromium. When the main dev server is already on 4173, use `PLAYWRIGHT_PORT=4175 pnpm test:e2e` to isolate the temporary test server. Keep the interactive preview on 4173.

## Optional data

For the larger Gaia Sky pack, obtain the source catalogue described by the [importer](../scripts/import-gaia-sky-lod.mjs). Run `pnpm catalog:import:gaia-sky /path/to/extracted/catalogue` with its metadata and particles in place. The generated pack stays local.

For other datasets, follow the [source-specific guides](./README.md#catalogues-and-imports). Record the input revision, units, coordinate frame, epoch and attribution with the result.

## Maintainer tools

The optional macOS [preview supervisor](../scripts/supervise-dev-server.sh) restarts an unresponsive Vite process after three failed probes. See [repository conventions](../AGENTS.md) for worktrees and release checks, and [production](./PRODUCTION.md) for deployment.
