#!/usr/bin/env bash
set -euo pipefail

printf '### Verification\n\n| Stage | Seconds | Result |\n|---|---:|---|\n' >> "$GITHUB_STEP_SUMMARY"
timed() {
  local label="$1" start=$SECONDS result=passed code=0
  shift
  echo "::group::$label"
  "$@" || code=$?
  echo "::endgroup::"
  if (( code != 0 )); then result=failed; fi
  printf '| %s | %d | %s |\n' "$label" "$((SECONDS - start))" "$result" >> "$GITHUB_STEP_SUMMARY"
  return "$code"
}

# Git worktrees and the local zsh preview supervisor are covered by pnpm check:push.
tests=()
for file in scripts/*.test.mjs; do
  case "$file" in
    scripts/atlas.test.mjs|scripts/supervise-dev-server.test.mjs) continue ;;
  esac
  tests+=("$file")
done

timed "Locked dependencies" pnpm install --frozen-lockfile
timed "Node tests" node --test "${tests[@]}"
timed "Vitest" pnpm test
timed "AI build" pnpm build:ai-function
timed "Gaia build" pnpm build:gaia-function
timed "TypeScript and website build" pnpm build
timed "Chromium installation" pnpm exec playwright install --with-deps chromium
timed "Compiled smoke tests" node scripts/check-production-build.mjs
