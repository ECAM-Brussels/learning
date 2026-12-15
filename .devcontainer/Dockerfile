# syntax=docker/dockerfile:1
FROM mcr.microsoft.com/devcontainers/base:resolute

# Keep with packageManager in package.json.
COPY --from=oven/bun:1.4.5 /usr/local/bin/bun /usr/local/bin/bun
COPY --from=ghcr.io/astral-sh/uv:0.13.15 /uv /uvx /usr/local/bin/
RUN ln -s bun /usr/local/bin/bunx

# Outside the home folder, which the dev container's volumes and its user's UID change may replace.
ENV UV_PYTHON_INSTALL_DIR=/opt/uv-python \
    # `python`, `python3` and `python3.13` on everyone's PATH, where VS Code looks before SymAPI's venv exists.
    UV_PYTHON_BIN_DIR=/usr/local/bin \
    PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright \
    # uv's cache is a volume, another filesystem than the venv's: it copies rather than tries to link and warns.
    UV_LINK_MODE=copy

# The `symapi` context is apps/symapi (compose.yaml, devcontainer-image.yaml).
COPY --from=symapi .python-version /tmp/.python-version
RUN uv python install --default "$(cat /tmp/.python-version)" && chmod -R a+rX /opt/uv-python

# Narrated videos (packages/video): Manim writes formulas with LaTeX (its documents are `standalone`, in latex-extra)
# and dvisvgm, builds pycairo and ManimPango against cairo and pango, and mixes the voice in with ffmpeg.
RUN apt-get update && apt-get install -y --no-install-recommends \
        texlive-latex-base texlive-latex-recommended texlive-latex-extra texlive-fonts-recommended lmodern dvisvgm \
        libcairo2-dev libpango1.0-dev ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Chromium for `bun run test:hydration`: Ubuntu's package is a snap, which doesn't run in a container.
RUN bun x playwright@1.66.0 install --with-deps chromium \
    && rm -rf /var/lib/apt/lists/* ~/.bun \
    && chmod -R a+rX /opt/ms-playwright \
    && ln -s "$(ls -d /opt/ms-playwright/chromium-*/chrome-linux*/chrome | sort -V | tail -1)" /usr/local/bin/chromium

# Mount points of the named volumes, made here so that Docker gives them to the user rather than root.
RUN mkdir -p /home/vscode/.bun/install/cache /home/vscode/.cache/uv /home/vscode/.claude /home/vscode/.config/gh /commandhistory \
    && chown -R vscode:vscode /home/vscode/.bun /home/vscode/.cache /home/vscode/.claude /home/vscode/.config /commandhistory
