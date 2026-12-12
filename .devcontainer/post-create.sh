#!/usr/bin/env bash
set -euo pipefail

uv python install "$(cat apps/symapi/.python-version)"
(cd apps/symapi && uv sync --frozen --dev)

# Chromium for `bun run test:hydration`: Ubuntu's package is a snap, which doesn't run in a container.
bun x playwright install --with-deps chromium
sudo ln -sf "$(ls -d ~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome | sort -V | tail -1)" /usr/local/bin/chromium
