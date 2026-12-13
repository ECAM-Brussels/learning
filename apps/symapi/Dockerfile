FROM ghcr.io/astral-sh/uv:alpine3.22 AS dev
EXPOSE 8000
WORKDIR /app
COPY pyproject.toml uv.lock .python-version ./
RUN uv sync --locked --no-build
COPY . .
CMD ["uv", "run", "--locked", "--no-build", "fastapi", "dev", "main.py", "--host", "0.0.0.0"]

# The virtualenv, built on the Python of the image that runs it (3.13, as in .python-version),
# so that neither uv nor its cache reaches that image.
FROM ghcr.io/astral-sh/uv:python3.13-alpine AS build
ENV UV_PYTHON_DOWNLOADS=never UV_NO_CACHE=1 UV_LINK_MODE=copy
WORKDIR /app
COPY pyproject.toml uv.lock .python-version ./
RUN uv sync --locked --no-dev --no-build

FROM python:3.13-alpine AS prod
EXPOSE 8000
WORKDIR /app
COPY --from=build /app/.venv .venv
COPY *.py ./
USER nobody
ENV PATH=/app/.venv/bin:$PATH WORKERS=4
# exec: FastAPI, rather than the shell, receives the signal that stops the container.
CMD ["sh", "-c", "exec fastapi run main.py --workers ${WORKERS}"]
