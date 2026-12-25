# Local publication review, 2026-11-30

The maintainer selected MIT for original code and a new root commit for the public repository. Export the approved tree from a verified local commit. Historical commits, branches, tags and author metadata stay in the private repository. Preserve attribution and copyright notices in the exported files. The [material review](../project/THIRD_PARTY.md) records the source-specific findings and the L11 retention exception. Google Cloud is the selected infrastructure provider. Public candidate verification and deployment are later steps.

## Fresh-copy check

The input was a `git archive` of `17c33b81aee07cea2c8ea5a0c9bb3de48881648c`, with the startup fixes from this change applied. The export had no developer environment file, external Gaia pack, dependency links or download cache. Node 24.22.1 and pnpm 11.25.0 installed 196 locked packages using the local pnpm store in offline mode.

The [contributor walkthrough](../CONTRIBUTING.md) was exercised in this disposable copy. The new “Messier 1” search case first failed, then all six search tests passed after adding the alias. Chromium opened the flight route, reached READY, fetched the bundled Gaia overview and found the existing Crab action under the new alias. The AI status endpoint reported unconfigured. The local query pack and the Vite entry point returned successfully. The example edits belong to the walkthrough. The Gaia loader regression and supervisor tests also passed. The same clean-copy exercise passed the TypeScript and Vite production build, with bundler warnings for chunk sizes and modules imported both statically and dynamically.

## Git and privacy

The initial enumeration of all local refs found 620 reachable commits, 4,374 distinct blobs and 32 annotated tag objects. This includes local-only refs beyond the current branch. Scanned path history included deleted and renamed files. The only environment-file path found was the example. There was a historical dependency **symlink** named `node_modules`. The current tracked tree excludes the symlink, actual dependencies, local keys, download caches and the large optional star pack.

A local Gitleaks 8.30.1 scan with stock rules, redacted output and `--log-opts=--all` reported zero findings (580 commits counted by its patch scan). A second Gitleaks scan of the exported tree at `2ebdd559dfe731778c13fb15f9801d7beed2de76` with the preparation files overlaid scanned 571 MB with archive depth two and reported zero findings. A separate read of reachable blob, commit and tag contents checked common provider-token formats, private-key headers, common credential assignments and workstation paths. Six flagged versions of two AI tests used fixture values. Personal machine identity appears in commit/tag metadata. A historical dependency link and supervisor default carried a home-directory path. Two verbatim upstream Fortin VOTables contain producer path metadata. The current supervisor now resolves Node from its override, PATH or the user's local runtime. Raw upstream files retain their checksums.

These checks cover recognizable patterns. They do not authenticate permissions for private information or inspect everything visible in images. Gitleaks patch counts differ from the complete Git object inventory. No credential values belong in this report.

## Preparing the exact public candidate

1. Pin the verified private commit by SHA. Inventory its tracked files with `git ls-tree -rl <sha>` and extract `git archive <sha>` into an empty directory. Apply the source-specific inclusion decisions and retain authorship and third-party notices. Record the private source SHA and any export changes in the internal release record.
2. Run `gitleaks dir --max-archive-depth=2 --redact=100 <export>` on the deliverable. Check binary assets, screenshots and embedded archives selected for publication. Keep any sensitive findings outside the export.
3. Check the frozen install, contributor walkthrough, local launch and release checks on the exact export, including features affected by any omitted inputs. Verify that every startup asset and required build input can be resolved.
4. Initialize a separate repository from the approved files and create its first commit. Verify that the commit has no parents and its tracked files match the tested export. Record its public SHA alongside the private source SHA. Publication and Google Cloud deployment follow separately.
