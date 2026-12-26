# Repository guardrails

## Apply the existing contracts before editing

- Before implementing or extending a feature, consult the [project index](./project/README.md) and [architecture](./project/ARCHITECTURE.md). Identify the applicable contracts, read their relevant sections and locate the shared implementation and tests that enforce them. State the governing rules and how you will verify them before changing behavior. An existing screen or a passing feature test alone cannot establish the rules.
- For Atlas objects, check [classification and evidence](./project/ATLAS_OBJECT_TAXONOMY.md), [membership and orbital centres](./project/SYSTEM_TOPOLOGY.md), [levels](./project/ATLAS_LEVEL_CONTRACT.md), [transitions](./project/ATLAS_TRANSITION_ARCHITECTURE.md), [visuals](./VISUAL_CONTRACT.md) and the applicable catalogue or import policy. For other features follow the corresponding domain contracts linked from the index and architecture.
- Extend the shared selectors, policies and components. Trace the affected paths through Navigator, selection, saved links, rendering and Object, including comparisons and provenance where applicable. Do not introduce per-object UI, level labels or renderer exceptions to bypass a contract. If a rule is missing or conflicts with another, identify the gap explicitly. Keep any authorized clarification in the owning contract.
- Before committing, verify each affected rule through its existing checks. Where a new member can bypass a shared path, extend the contract tests to exercise that path across the affected class. Report any gaps or deviations.

## AI authoring and language convention

- Author application AI prompts, system/developer instructions, query skill definitions, tool/capability descriptions, and canonical evaluation intents, rubrics and expected semantics in English. Use English for new repository agent/skill instructions as well.
- Preserve multilingual user questions, conversation fixtures, source quotations, proper names and expected localized responses in their original language. Russian and other language examples are deliberate evaluation inputs, not exceptions to remove by translating the corpus to English.
- Respond in the user's language unless they explicitly request another. Interpret the original input; do not require an intermediate translation call. Keep canonical IDs, AST fields, units, thresholds and source references unchanged across languages.
- Keep user-facing localization separate from scientific query semantics. English authoring is a maintenance convention, not evidence of model accuracy; evaluate language quality and semantic/result correctness separately.
- Maintain project documentation, including the README, planning documents, historical report prose and report-generation templates, in English. Preserve source quotations and original multilingual examples. Keep historical measurements intact and count translated variants as the same scientific case.
- Follow [AI_QUERY_ARCHITECTURE.md](./ai/AI_QUERY_ARCHITECTURE.md) for the shared query core, domain modules and capability/evaluation gates. A skill never grants an unsupported executor capability.

## Documentation organization

- Follow [the documentation policy](./project/DOCUMENTATION_POLICY.md) when creating, moving or updating project, astronomy knowledge, AI documentation or reports.

## Local preview

- Always use port 4173 for the Atlas preview and links shared with the user.
- Reuse the Atlas dev server on 4173 for updates. Verify that it serves the checkout containing the changes. If another process owns 4173, identify it and resolve the conflict on that port. Never launch a second user preview on a different port.

## Parallel Git workflow

- Git is the task record. Run `node scripts/atlas.mjs work status` before writing. Read only the relevant project skill below if automatic discovery is unavailable.
- Use [$atlas-work](.agents/skills/atlas-work/SKILL.md) for each independent change. Threads may switch tasks or resume them. Split concurrent parts across separate worktrees. Hold one writer lease per checkout. Read-only work needs no lease.
- Reserve the primary checkout on `main` for integration and preview on 4173. Leave legacy branches, detached checkouts and other writers' changes intact. Never reset, stash, clean, force or recycle another writer's work.
- Run local workflow commands as standalone `node scripts/atlas.mjs …` or `pnpm atlas:…` invocations from the intended checkout root. Use the command's working directory and literal arguments, including full SHAs. Avoid shell substitutions and wrappers so Codex can match the project rules. Always require a fresh user approval for each push or deployment, even with `--authorized`.
- Use local dependencies per checkout with pnpm's shared store and frozen lockfile. Never share dependency directories. Keep dependency directories, local build outputs and secrets out of Git.
- Unless asked to leave work uncommitted, verify and commit completed changes locally with explicit filenames and a concise Conventional Commit message. Only a clean, tested SHA may move from `wip/*` to `ready/*`. Never develop on ready branches.
- Use [$atlas-integrate](.agents/skills/atlas-integrate/SKILL.md) to integrate completed work by default. Any thread may do this. Serialize reviews, preserve history and check the combined result before updating preview. Leave blocked work ready and identify the blocker. Keep unrelated tasks moving.
- Use [$atlas-release](.agents/skills/atlas-release/SKILL.md) at a release boundary. Reserve SemVer tags for releases. Adding a remote, pushing, publishing or deploying each requires explicit user authorization. Never publish a development build.
- A push to `origin/main` triggers [production CI/CD](./project/PRODUCTION.md). Before pushing, run `pnpm check:push` on the exact candidate (ESLint and the local Git and preview supervisor tests). Reuse equivalent passing checks on the same SHA. Obtain one fresh approval covering the exact SHA, destination and automatic deployment of changed components. After pushing, run `pnpm atlas:actions FULL_PUSHED_SHA --wait` from the trusted primary checkout. Report the run link and result. Distinguish skipped deployment, unchanged components and failed or unverified checks. Never infer publication from push success.

## Completion summary

- End the final reply with the two lines from `pnpm atlas:summary` verbatim, once per response, after completing one or more development tasks, integrating, stopping on a conflict or blocker, releasing or deploying. Run it after the last operation and cleanup from the primary checkout. Use `node scripts/atlas.mjs summary` if pnpm is unavailable. Preserve both lines with a Markdown hard break.
- Always run `pnpm atlas:summary` or its Node fallback with network access. If a sandboxed run reports `Prod ? · Unverified`, retry the same command with escalated permissions before reporting the result.
- Skip progress updates, intermediate commits, consultations and ordinary discussion. Keep `Prod ? · Unverified` when live evidence is unavailable. Never infer production from a local tag or request deployment just to obtain a summary.

## Proportional testing policy

- Use the smallest verification that can catch a likely regression in the changed behavior. Group related edits before testing; do not rerun a check after every edit.
- For an ordinary code task, the default pre-commit budget is one focused unit or integration test command covering the affected modules, plus `git diff --check`. Add a second focused command only when the change crosses a genuine subsystem boundary or a separate contract is affected.
- If no focused test exists, run the nearest relevant suite or add a focused test for new behavior. Do not fall back to the full suite merely because selecting a focused target takes a little more care.
- Documentation-only changes require only relevant formatting or link checks when available, plus `git diff --check`. Test-only changes require only the changed tests and the production code they directly exercise.
- A successful check remains valid until relevant source, test, configuration, dependency, or generated input changes. Unrelated edits and documentation changes do not invalidate it, and reaching the commit step is not a reason to rerun it.
- After a failure, fix the cause and rerun the failed or directly dependent check first. Expand to broader checks only when the failure indicates wider impact.
- Run the full unit/integration suite, lint, typecheck, production build, and affected end-to-end checks at a release boundary. Before an ordinary commit, run any of these broader checks only when the change is cross-cutting, alters shared types or build configuration, touches dependencies or generated artifacts, or otherwise has a concrete risk that focused tests cannot cover.
- Codex may use its built-in browser for project work without asking each time. If additional authentication by the user is required, stop at that step and ask the user to complete it. This permission covers Playwright controls inside the built-in browser. It does not extend to separate browser processes launched by the Playwright test runner or to the user's personal browser profile.
- Keep browser checks proportional to the task. Avoid repeating a verified flow solely for a commit or an unrelated documentation change. Browser access does not grant permission to push, publish or deploy.

## Versioning and release autonomy

- Treat `package.json` as the single source of the application version. Runtime UI must read that value instead of hard-coding a version string.
- After committing each completed task, run `node scripts/version-policy.mjs` to inspect the conventional commits since the latest `vX.Y.Z` tag.
- Choose the Conventional Commit type by user-visible outcome, not implementation size. Use `fix` when restoring intended or documented behavior, even if the patch is large. Use `feat` only when delivering a genuinely new user-visible capability. Refactors, enabling work, tests, documentation, chores, and build changes are not features by themselves.
- Before `1.0.0`, a genuine `feat` or breaking change recommends the next minor version and a `fix`, `perf`, or `revert` recommends the next patch version. Documentation, tests, refactors, chores, and build-only changes do not require a release by themselves.
- A completed task is a commit boundary, not automatically a release boundary. The version-policy recommendation may remain pending across multiple task commits; do not create a release solely because the script recommends a bump.
- At an actual release boundary, apply routine patch and minor recommendations without asking the user to choose a version. Ask only before declaring `1.0.0` or making a post-1.0 major release.
- Create a release when a planned milestone is complete, when a coherent user-visible capability is ready, or before more than 12 release-worthy commits accumulate after the latest release. Do not postpone a coherent release solely because a larger roadmap milestone remains open.
- Cut from the reviewed integration SHA in an isolated release worktree. The release skill owns metadata, checks, fast-forward and tagging. Keep other writers working. Later ready tasks belong to the next release. Leave a failed candidate untagged and report the failure.
- Keep version discussion terse in normal task handoffs: report the chosen bump and reason in one line rather than asking for routine SemVer decisions.

## Third-party asset licensing

- Before adding, replacing, or updating any external asset, verify the terms for that specific asset from the original provider or rights holder. This applies to models, textures, images, fonts, audio, datasets, and derived or repackaged copies, whether bundled or loaded remotely.
- Confirm that the terms permit the intended use in this open-source project, including redistribution, modification, and remote embedding where applicable. Check compatibility with distribution alongside the project's [MIT license](./LICENSE) and preserve any separate asset license. Public availability alone does not establish permission. If the applicable terms or permissions cannot be verified, leave the asset out until they are confirmed.
- Record the original source, creator or required credit, license name and link, and applicable notices or restrictions in the asset manifest or the relevant `ATTRIBUTION.md`. Include any license text and attribution required for redistribution.

## Planet and star visual contract

- Do not change planet/star surface assets, material-selection rules, spectral tints, or resolved-object LOD appearance unless the user explicitly requests that visual change.
- Treat the canonical object-to-surface table in `VISUAL_CONTRACT.md` as authoritative; do not substitute one object's texture for another or remove a mapped texture implicitly.
- A new or changed mapping must update the asset manifest, object catalog/policy, canonical table, and focused tests together.
- Keep `VISUAL_CONTRACT.md` and `src/features/stellar/stellarVisualPolicy.test.ts` consistent with every authorized change.
- Run the focused visual-contract and affected material/catalog tests after an authorized change.
- Do not replace an approved visual baseline as a side effect of navigation, catalog, performance, or UI work.
- Switching Visual/Scientific must preserve canonical surface textures. Apply mode-specific illustrative layers only where explicitly authorized by the [visual contract](./VISUAL_CONTRACT.md) and asset manifest. Disclose provenance separately.

## Selection cursor visual contract

- The pale ring around the selected target is UI chrome, not a physical orbit or planetary ring.
- Keep it continuously and visibly pulsing in diameter, with a subtle synchronized opacity pulse, in both Visual and Scientific display modes.
- Drive the pulse from renderer time so pausing or changing simulation time never freezes or accelerates it.
- Navigation, LOD, catalog, orbit and ring changes must not make the selection cursor static or visually merge it with physical geometry.
