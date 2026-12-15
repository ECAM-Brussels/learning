# The deployment renders, with this image, the videos that the site's build lists and its volume hasn't yet
# (docker-compose.yaml's `videos`, .github/workflows/deploy.yaml).

# pycairo and manimpango have no wheels for Linux: they compile here.
FROM python:3.13-slim-trixie AS environment
RUN apt-get update \
  && apt-get install -y --no-install-recommends build-essential pkg-config libcairo2-dev libpango1.0-dev \
  && rm -rf /var/lib/apt/lists/*
COPY --from=ghcr.io/astral-sh/uv:0.11.28 /uv /usr/local/bin/uv
ENV UV_PROJECT_ENVIRONMENT=/venv UV_PYTHON_DOWNLOADS=never UV_LINK_MODE=copy UV_COMPILE_BYTECODE=1
WORKDIR /renderer
COPY pyproject.toml uv.lock .python-version ./
RUN uv sync --frozen --no-dev


# The same Python, so that the environment's interpreter is where it was built.
FROM python:3.13-slim-trixie
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    texlive-latex-base texlive-latex-recommended texlive-latex-extra texlive-fonts-recommended lmodern dvisvgm \
    libcairo2 libpango-1.0-0 libpangocairo-1.0-0 ffmpeg \
  && rm -rf /var/lib/apt/lists/*
COPY --from=environment /venv /venv
COPY narrated/ /renderer/narrated/
ENV PATH=/venv/bin:$PATH
# A new volume takes this folder's owner, so that the renderer writes there without root.
RUN useradd --create-home renderer && mkdir /videos && chown renderer /videos
USER renderer
WORKDIR /renderer
ENV VIDEO_FOLDER=/videos
CMD ["python", "-m", "narrated"]
