#!/usr/bin/env bash
set -euo pipefail

(cd apps/symapi && uv sync --frozen --dev --no-build)
# Scripts run only where needed: the root's installs the git hooks.
bun install --ignore-scripts
bun run prepare
