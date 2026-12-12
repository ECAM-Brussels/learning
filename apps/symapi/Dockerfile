FROM ghcr.io/astral-sh/uv:alpine3.22 AS dev
EXPOSE 8000
WORKDIR /app
COPY pyproject.toml uv.lock .python-version ./
RUN uv sync --locked
COPY . .
CMD ["uv", "run", "fastapi", "dev", "main.py", "--host", "0.0.0.0"]

FROM ghcr.io/astral-sh/uv:alpine3.22 AS prod
EXPOSE 8000
WORKDIR /app
ENV WORKERS=4
COPY pyproject.toml uv.lock .python-version ./
RUN uv sync --locked --no-dev
COPY . .
# --no-sync: `uv run` would otherwise install the dev dependencies when the container starts.
CMD ["sh", "-c", "uv run --no-sync fastapi run main.py --workers ${WORKERS}"]
