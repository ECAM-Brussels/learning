#!/usr/bin/env bash
set -euo pipefail

(cd apps/symapi && uv sync --frozen --dev --no-build)
(cd packages/video/renderer && UV_PROJECT_ENVIRONMENT="$VIDEO_VENV" uv sync --frozen)
# Scripts run only where needed: the root's installs the git hooks.
bun install --ignore-scripts
bun run prepare
