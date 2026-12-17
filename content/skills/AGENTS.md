# Pages of skills

These rules add to the root `AGENTS.md`, for work in this folder.

Each skill has a public page at `/skills/<id>`, where `apps/ecam/src/routes/skills/_layout.tsx` shows what the graph says of it.
To give it content, write an ordinary page at the path of its id, `content/skills/algebra/factoring/index.mdx`,
with its exercises in `_` files beside it, without a frontmatter: the skill's label is its title.
A skill without a page falls back on `apps/ecam/src/routes/skills/[...id].tsx`;
`apps/ecam/src/routes/skills/_pages.test.ts` fails on a page whose path is no skill's id.
