# Database tests

These rules add to the root `AGENTS.md`, for work in this folder.

Tests of what reaches the database, saved answers above all, live in `packages/core/db`.
They run against an in-memory Postgres created by the migrations, `createTestDatabase` from `@learning/db/testing`,
so they need no database server and can't reach a real one.
They replace `@learning/db` and the request's user with `mock.module`,
and Bun shares module mocks between the files of a run,
whereas the other tests replace `context.remote.ts` itself:
so `bun run test` in `packages/core` runs `./src`, then `./db` apart, as `bun run test:db`.
`db/saving.test.tsx` shows the setup, from answering an exercise to the rows it saves.
