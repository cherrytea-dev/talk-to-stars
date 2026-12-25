# Production releases

[Atlas production](../.github/workflows/production.yml) runs on pushes to `main` in [cherrytea-dev/talk-to-stars](https://github.com/cherrytea-dev/talk-to-stars). A push to that branch authorizes automatic publication by the workflow. Codex must obtain fresh user approval covering the exact push and its production effect. Never push in order to test the pipeline. Local integration on `main`, tags, other branches and pull requests do not start a deployment.

## One-time setup

1. Confirm the GitHub repository and protect `main` against force pushes, deletion and unreviewed changes. Require trusted review for changes to workflows, deployment scripts and dependencies. Keep local release and SemVer policy in [AGENTS.md](../AGENTS.md). CI uses the pushed commit and the version already in `package.json`. It never commits, changes versions or creates tags.
2. Create the GitHub environment `production` and restrict deployment branches to `main`. Enable Actions. The deployment job needs read access to repository contents and an OIDC token. The build job has no production credentials.
3. In Google Cloud project `talk-to-stars`, verify the existing Firebase Hosting site `talk-to-stars` serves `https://stars.cherrytea.dev`. Both [AI](../ai/AI_QUERY_CHAT.md) and [Gaia](./GAIA_DR4_IMPORT.md) must already be active Gen 2 HTTP functions in `europe-west1`. Verify their runtime service accounts, invocation permissions, AI Secret Manager binding and `AI_PUBLIC_ORIGIN` before enabling CI. The workflow updates existing functions and preserves those settings. Keep the OpenAI key out of GitHub.
4. Configure a dedicated [Google Cloud Workload Identity Federation provider](https://cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines) for GitHub Actions. Map `google.subject=assertion.sub` and `attribute.repository_id=assertion.repository_id`. Restrict trust to the numeric repository and owner IDs, protected branch, event, environment and workflow. Replace all placeholders in this example condition.

   ```text
   assertion.repository_owner_id == 'OWNER_ID' &&
   assertion.repository_id == 'REPO_ID' &&
   assertion.ref == 'refs/heads/main' &&
   assertion.event_name == 'push' &&
   assertion.environment == 'production' &&
   assertion.workflow_ref == 'cherrytea-dev/talk-to-stars/.github/workflows/production.yml@refs/heads/main'
   ```

5. Grant the matching pool principal set for `attribute.repository_id/REPO_ID` the Workload Identity User role on a dedicated deployment service account. Scope permissions to this project and the involved accounts. Review [Hosting deployment roles](https://firebase.google.com/docs/projects/iam/roles-predefined-product) and [Gen 2 deployment permissions](https://cloud.google.com/functions/docs/reference/iam/roles). Typical grants are Firebase Hosting Admin, API Keys Viewer, Cloud Functions Developer and Service Account User on the specific runtime and build identities. Keep service-account keys out of the workflow.
   - Grant the deployer Service Account User on `ai-chat-runtime`, `gaia-source-runtime` and `atlas-functions-build` only. Do not grant it on the default Compute Engine account or across the project.
   - Both functions explicitly select `atlas-functions-build@talk-to-stars.iam.gserviceaccount.com` on their next deployment. Follow the [custom build account guidance](https://cloud.google.com/functions/docs/building). Give this account Logs Writer on the project, Artifact Registry Writer on the `gcf-artifacts` repository in `europe-west1` and Storage Object Viewer on the regional `gcf-v2-sources` and `gcf-v2-uploads` buckets. Runtime identities stay unchanged.

6. Set two **environment variables** under GitHub Settings → Environments → production → Environment variables.

   | Variable                         | Value                                                                            |
   | -------------------------------- | -------------------------------------------------------------------------------- |
   | `GCP_WORKLOAD_IDENTITY_PROVIDER` | `projects/NUMBER/locations/global/workloadIdentityPools/POOL/providers/PROVIDER` |
   | `GCP_DEPLOY_SERVICE_ACCOUNT`     | Deployment account email in `talk-to-stars`                                      |

## Check a production push

After an approved push, run `pnpm atlas:actions FULL_PUSHED_SHA --wait` from the trusted primary checkout. The [status command](../scripts/production-status.mjs) follows the exact push to `main` for `production.yml`. It reports the run link, job results, failed steps and available component outcomes. A skipped deploy did not probe production. A successful deploy can leave every component unchanged. If logs have expired, use the job status and report component details as unknown.

For a single check use `pnpm atlas:actions`. It uses the last known `origin/main` without fetching. Exit codes are 0 for successful checks including an intentional skip, 2 for pending or missing runs, and 1 for failure, timeout or unverifiable results. Waiting allows two minutes for the run to appear and 105 minutes overall. The command never pushes, deploys or retries a workflow.

On macOS, grant a fine-grained GitHub token **Actions read** on `cherrytea-dev/talk-to-stars` only. In your own terminal run `security add-generic-password -a cherrytea-dev -s codex-talk-to-stars-actions -U -w` and enter the token at the prompt. Repeat to rotate it. Keep tokens out of chat, Git, command arguments and logs. SSH remains the Git transport. The local credential is independent of CI and is never needed for `pnpm atlas:summary`.

## What runs

Run `pnpm check:push` on the candidate before each push. It runs ESLint and the local worktree and preview supervisor tests. These checks require the local environment, including zsh. They are outside the production workflow.

On each push to `main`, [the planner](../scripts/production-plan.mjs) compares the full push range, including deletions. It skips heavy verification and deployment only for recognized documentation and local tooling changes following a successful run of this workflow on the exact previous `main` SHA. Verification has read-only Actions access to check that run. Missing history, an unavailable API, an unsuccessful or missing run, and first or forced pushes all trigger full verification.

[Full verification](../scripts/verify-production.sh) restores the pnpm store, installs locked dependencies, runs the remaining Node tests and all Vitest tests, and builds all three targets. The website build runs TypeScript once. [The smoke test](../scripts/check-production-build.mjs) starts the built website on a private test port with the compiled HTTP functions. Chromium checks startup, release number, selection, search and chat. API probes require neither an OpenAI call nor an external Gaia query.

The Actions run summary shows verification timings in seconds, including the first failed command if a stage fails. The deploy job reports individual publish command durations and unchanged targets. Use the job steps for checkout, cache, artifact transfer and authentication times. The compressed build artifact expires after one day. If it has expired, re-run all jobs on the current main SHA to rebuild it.

The deployment job checks out the exact source SHA and checks the downloaded archive against the SHA-256 from the verification job before extraction. [The deployment script](../scripts/production.mjs) checks the current GitHub branch before each write. It compares each built payload with the corresponding production digest. This includes shared source changes that affect multiple bundles and changes missed by a failed or superseded run.

| Target           | Compared files                                                         | Live record                                                 |
| ---------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------- |
| `ai-chat`        | AI bundle, function manifest, lockfile and upload rules                | Function labels `atlas_digest` and `atlas_sha`              |
| `gaia-source`    | Gaia bundle, function manifest, lockfile and upload rules              | The function's own labels                                   |
| Firebase Hosting | `dist` before stamping, Firebase configuration and application version | `/atlas-version.json` with version, SHA, digest and channel |

For SHA-256 repositories concatenate the function labels `atlas_sha` and `atlas_sha_tail` to obtain the full 64-character commit ID. Hosting always stores the complete ID. The local summary verifies full IDs in its own Git history. A repository with a different object format cannot directly push to this remote or verify its commits.

The default branch on GitHub and the local integration branch are both `main`. Only `main` may deploy. A Hosting build published before the rename can still report `channel: "master"` until the next website change. The summary validates either CI channel against the committed version and full SHA.

The first run publishes each component missing a digest. Later runs skip byte-identical targets. A version bump changes the visible site version. Backend-only changes that leave the website unchanged do not update its SHA. `pnpm atlas:summary` reports the site. Consult the Actions summary for each service. Avoid out-of-band deployments that would leave labels stale.

In `pnpm atlas:summary`, `+N` counts non-merge commits on the integration branch that are absent from the local tracking ref `origin/main`. The command does not fetch. A zero count is hidden and `+?` means the comparison is unavailable. Release tags and the live Hosting marker do not affect this count.

## Release baseline after the clean snapshot

Until the first reachable SemVer tag, [version policy](../scripts/version-policy.mjs) reads the version from the first-parent root's package file and counts non-merge commits after that snapshot. Use a full checkout. A shallow checkout with no reachable tag cannot establish the baseline. A reachable release tag takes precedence. The first 1.0.0 candidate requires explicit approval and both flags in `pnpm atlas:release prepare FULL_SHA --stable --allow-major`. Routine pre-1.0 fixes and features still select patch and minor increments.

The [hosting baseline](../scripts/hosting-baseline.json) binds the exact pre-migration `master` marker to the [audited clean snapshot](../reports/stability-audit-2026-12-25.md). Only a live match of the full published SHA, digest and snapshot version can use this mapping. The snapshot must be an ancestor of the integration tip. The summary compares website inputs from that snapshot. An offline or unknown marker stays unverified. Retire this one-time binding once a new Hosting build from the current history is live.

## Recovery

- Each GitHub branch check uses a fresh connection. A transient network failure allows two more reads after one and two seconds. A changed SHA, invalid response or HTTP error stops the run immediately. A branch check never retries a deployment.
- Verification failure prevents all deployment. An unavailable production API, inactive function or stale SHA stops publication. Inspect the failed job and re-run the current `main` commit after correcting the cause.
- Successful function updates remain live if a later component fails. Releases across these services are not atomic. Keep backend updates compatible with the previous frontend. The next run checks each live digest again and publishes the remaining changes.
- The final probes check the Hosting marker, configured AI status and Gaia input validation even on a no-op retry. A failed probe marks the run failed. Inspect the service before retrying.
- To roll back, review a revert on `main` through the same workflow. Never re-run an obsolete commit to override a newer release. Manual Hosting-only releases are an explicitly authorized recovery path and do not update functions.
