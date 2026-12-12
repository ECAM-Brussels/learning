#!/usr/bin/env bash
set -euo pipefail

(cd apps/symapi && uv sync --frozen --dev)
bun install
