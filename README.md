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
3. In the container's terminal, run `bun dev`.

It needs no `.env` (see [Environment](#environment)).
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
then follow step 3.

`bun dev` installs the dependencies, starts PostgreSQL in Docker unless it is already running, applies the database's migrations,
then runs the site on <http://localhost:3000> and SymAPI on port 8088.
`bun run test:watch`, in another terminal, runs every test suite in watch mode.
The site's `/doc` pages explain how to write courses and exercises.

## Environment

`.env.development`, committed, gives these variables their values for development,
which a `.env` of your own overrides (`.env.example`), and the environment overrides both:
`bun dev` and `bun run test` load them in that order.
In development, _Se connecter_ signs in without Microsoft, as on previews (`PREVIEW=1`):
to sign in with Microsoft, set its two keys and `PREVIEW=0` in `.env`.
Production sets every variable itself, and fails to start without Microsoft's keys unless `PREVIEW=1`.

| Variable                                            | Purpose                                                                               |
| --------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `SYMAPI_URL`                                        | SymAPI's address, `http://localhost:8088` in development                              |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Credentials of the PostgreSQL container                                               |
| `DATABASE_URL`                                      | Connection string to that database, e.g. `postgres://user:password@localhost:5432/db` |
| `BETTER_AUTH_URL`                                   | The site's address, `http://localhost:3000` in development                            |
| `BETTER_AUTH_SECRET`                                | A random string, e.g. from `openssl rand -base64 32`                                  |
| `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`    | Sign-in with Microsoft accounts (an app registration in Microsoft Entra ID)           |
| `PREVIEW`                                           | `1` lets anyone sign in as anyone, without Microsoft: previews and development only   |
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
The key it signs in to the server with is the secret `SSH_KEY` of the GitHub environment `production`,
which only `main` can deploy to:
never make it a secret of the repository, which the workflow of any branch can read.
Each container gets from the server's `.env` only the variables that `docker-compose.yaml` lists for it:
add a new one there too.
`DATABASE_URL` is the database's owner, which migrates;
`SITE_DATABASE_URL`, the same address with another user and password, is the site's own role,
which each deployment creates or updates so that it can only read and write rows (`packages/db/siteRole.ts`).
Without it, the site connects as the owner.
The volume keeps every video rendered, which an earlier version may still show;
`bun run docker` renders none, so its pages show no video.
To go back to an earlier version, run on the server, in the repository:
`IMAGE_TAG=<commit> docker compose --profile prod up -d --no-build --wait`
(after `docker login ghcr.io` if the images are private),
as long as no migration since then has changed what that version reads.
GHCR keeps the images of the last 20 deployments (`.github/workflows/cleanup-images.yaml`).

Git hooks (lefthook) run ESLint, Prettier and Ruff on staged files before each commit;
CI type-checks the whole repository, which takes too long and too much memory to run on each push.

## Previews of pull requests

Each pull request from a branch of this repository gets a preview of its site,
at `https://pr-<number>.preview.nguyen.me.uk` (`.github/workflows/preview.yaml`),
open to anyone with its address, and kept out of search engines.
It shows the pull request merged into its base (`main`, or the shared code a course is stacked on), as GitHub merges it on each push,
so a pull request with conflicts gets none until they are resolved.
A comment on the pull request gives its address, and each push updates it;
closing the pull request, or labelling it `no-preview`, removes it with its database.
A fork's pull request gets none, since its code would run on the server.

On a preview, _Se connecter_ signs in without Microsoft, which knows only the site's own address:
as a student, a teacher, the admin, or any address, whose role `findRole` reads from it
(`packages/auth/preview.ts`, enabled by `PREVIEW=1`, which production never has).
Its database starts empty and is its own;
it asks production's SymAPI, over a network that reaches nothing else (`learning-symapi`),
and renders its new videos into a volume that previews share.

The server runs `preview/preview.sh` from its checkout of `main`, with `preview/compose.yaml`,
never the pull request's files, which could take over the server:
a change to these files reaches previews once it is merged.
The workflow's SSH key may run this script only.
Up to ten previews run at a time, each in about 250 MiB.

To set up the server, once:

1. A wildcard record `*.preview.nguyen.me.uk` at Gandi, to the server's address.
2. A certificate for it, renewed by certbot through Gandi's API,
   with a personal access token that may manage the domain's DNS records:
   ```sh
   sudo apt install python3-certbot-dns-gandi
   sudo install -m 600 /dev/null /etc/letsencrypt/gandi.ini
   echo 'dns_gandi_token=<token>' | sudo tee /etc/letsencrypt/gandi.ini >/dev/null
   sudo certbot certonly --authenticator dns-gandi --dns-gandi-credentials /etc/letsencrypt/gandi.ini \
     --cert-name preview.nguyen.me.uk -d '*.preview.nguyen.me.uk'
   ```
3. nginx:
   ```sh
   sudo cp ~/git/learning/preview/nginx.conf /etc/nginx/sites-enabled/preview
   sudo nginx -t && sudo systemctl reload nginx
   ```
4. The workflow's key, which may only run the script, in `~/.ssh/authorized_keys`,
   and its private part as the repository's secret `PREVIEW_SSH_KEY`:
   ```
   command="/home/khoi/git/learning/preview/preview.sh",restrict ssh-ed25519 AAAA… preview
   ```

On the server, `preview/preview.sh list` lists the previews and `remove <number>` removes one.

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

## License

Copyright © 2026 ECAM Brussels.

The platform's code is free software under the [GNU Affero General Public License](LICENSE), version 3 or any later version:
whoever runs a modified version as a website must offer its source to its users,
as this site does with its link to GitHub.
The courses, everything in [`content`](content), are under [Creative Commons Attribution-ShareAlike 4.0](content/LICENSE):
anyone may reuse and adapt them, crediting ECAM Brussels and sharing their adaptations under the same license.
