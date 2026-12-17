# Database migrations

These rules add to the root `AGENTS.md`, for work in this folder.

`bun run dev` and each deployment apply the migrations of `packages/db/drizzle` that a database hasn't had yet (`db:migrate`).
After changing `packages/db/schema.ts` or `auth.ts`,
run `bun run db:generate --name what_changes`, read the SQL it writes, and commit it with the change:
`packages/db/migrations.test.ts` fails without it.
It asks whether a column is new or renamed: a wrong answer loses the column's data.
Without a terminal, it prints the question instead, to answer with `--hints` (`--output json` gives their form).
Never edit or delete a migration that has reached `main`, write another one,
and never run `drizzle-kit push`, which changes a database without recording it.
A migration runs while the previous version of the site still does.
