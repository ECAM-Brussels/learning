# Learning

[![codecov](https://codecov.io/gh/ECAM-Brussels/learning/graph/badge.svg?token=V6LLJII67E)](https://codecov.io/gh/ECAM-Brussels/learning)
[![Tests and deployment](https://github.com/ECAM-Brussels/learning/actions/workflows/deploy.yaml/badge.svg)](https://github.com/ECAM-Brussels/learning/actions/workflows/deploy.yaml)
[![Quality gate](https://sonarcloud.io/api/project_badges/measure?project=ECAM-Brussels_learning&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=ECAM-Brussels_learning)

_Learning_ is an open-source platform for interactive mathematics and science courses.
Its exercise engine grades answers symbolically,
so that $(x - 2)(x - 3)$ and $x^2 - 5x + 6$ are recognised as equal,
generates randomised questions, and guides students step by step when they get stuck.
Courses are written in MDX, with interactive figures (JSXGraph) and Python run in the browser (Pyodide).

It is used for courses at [ECAM Brussels](https://www.ecam.be),
so course content is in French.

## Getting started

The simplest way is the dev container, which has everything installed:

1. Install [Docker](https://www.docker.com/products/docker-desktop/) and [Visual Studio Code](https://code.visualstudio.com/).
2. Open the repository in VS Code and choose **Reopen in Container**.
3. Copy `.env.example` to `.env` and fill in the blanks (see [Environment](#environment)).
4. In the container's terminal, run `bun dev`.

The container runs PostgreSQL beside it, as a service of `.devcontainer/compose.yaml`,
with the user, password and database `learning`, whatever `.env` says (the container sets `DATABASE_URL`),
and publishes the site, SymAPI and the database on the host's `localhost`, ports 3000, 8088 and 5432:
a program already using one of them on the host keeps the container from starting.
On macOS and Windows, where files shared with a container are slow,
**Dev Containers: Clone Repository in Container Volume** instead of step 2 keeps the repository inside Docker.
On Windows, a repository cloned inside WSL (in its terminal, under `~` rather than `/mnt/c`)
and opened from there (`code .` in that folder) is as fast,
and its files stay at hand in the Explorer, under `\\wsl$`.
A repository on a Windows drive (`C:\…`) makes installs, the dev server and the tests several times slower,
and the dev server may miss saved files.

To work without the container, install [Bun](https://bun.com/), [uv](https://docs.astral.sh/uv/) and Docker,
then follow steps 3 and 4.

`bun dev` installs the dependencies, starts PostgreSQL in Docker unless it is already running, applies the database's migrations,
then runs the site on <http://localhost:3000> and SymAPI on port 8088.
`bun run test:watch`, in another terminal, runs every test suite in watch mode.
The site's `/doc` pages explain how to write courses and exercises.

## Environment

`.env.example` lists these variables with values for development.

| Variable                                            | Purpose                                                                               |
| --------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `SYMAPI_URL`                                        | SymAPI's address, `http://localhost:8088` in development                              |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Credentials of the PostgreSQL container                                               |
| `DATABASE_URL`                                      | Connection string to that database, e.g. `postgres://user:password@localhost:5432/db` |
| `BETTER_AUTH_URL`                                   | The site's address, `http://localhost:3000` in development                            |
| `BETTER_AUTH_SECRET`                                | A random string, e.g. from `openssl rand -base64 32`                                  |
| `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`    | Sign-in with Microsoft accounts (an app registration in Microsoft Entra ID)           |
| `ADMINS`                                            | Comma-separated emails of the users who get the admin role                            |

## Scripts

| Command                          | What it does                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------------- |
| `bun dev`                        | Development servers                                                                     |
| `bun run test`                   | Every test suite once                                                                   |
| `bun run test:watch`             | Every test suite in watch mode                                                          |
| `bun run typecheck`              | Type-checks the whole repository, MDX included                                          |
| `bun run lint`                   | Fixes and formats the code (`lint:check` only checks)                                   |
| `bun run codegen`                | Regenerates SymAPI's TypeScript types from a running SymAPI                             |
| `bun run db:start`, `db:migrate` | Starts PostgreSQL, applies the migrations, as `bun dev` does                            |
| `bun run db:generate`            | Writes the migration for a change of the database's schema                              |
| `bun run docker`                 | Builds and runs the production stack with Docker Compose (`docker:dev` for development) |

A push to `main` deploys the site once the tests, the linter and the type checker have passed (`.github/workflows/deploy.yaml`):
CI builds the Docker images, pushes them to GHCR tagged with the commit,
and the server pulls them, renders the videos that the new build lists and its `videos` volume hasn't yet,
and replaces its containers once they pass their health checks.
The volume keeps every video rendered, which an earlier version may still show;
`bun run docker` renders none, so its pages show no video.
To go back to an earlier version, run on the server, in the repository:
`IMAGE_TAG=<commit> docker compose --profile prod up -d --no-build --wait`
(after `docker login ghcr.io` if the images are private),
as long as no migration since then has changed what that version reads.
GHCR keeps the images of the last 20 deployments (`.github/workflows/cleanup-images.yaml`).

Git hooks (lefthook) run ESLint, Prettier and Ruff on staged files before each commit,
and the type checker before each push.

## Repository

| Folder                         | Contents                                                                          |
| ------------------------------ | --------------------------------------------------------------------------------- |
| `content`                      | Courses, teachers' documentation and skill pages: each file is a page at its path |
| `apps/ecam`                    | The site (SolidJS, Vite, MDX) and its own pages, in `src/routes`                  |
| `apps/symapi`                  | SymAPI, a FastAPI service that answers what the browser can't decide, with SymPy  |
| `packages/core`                | The exercise engine: steps, sequences, question banks, symbolic expressions       |
| `packages/exercises`           | Reusable exercises, by subject (algebra, calculus, numerical methods, Python)     |
| `packages/components`          | Interface components, including declarative JSXGraph figures                      |
| `packages/mdx`                 | The MDX pipeline, including slide decks                                           |
| `packages/repl`                | Python in the browser, with Pyodide                                               |
| `packages/db`, `packages/auth` | Database schema (Drizzle) and authentication (Better Auth)                        |

Coding agents should read [AGENTS.md](AGENTS.md) first.
