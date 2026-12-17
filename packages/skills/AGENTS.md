# The graph of skills

These rules add to the root `AGENTS.md`, for work in this folder.

`packages/skills` (`@learning/skills`) holds the graph of skills that every course shares, one file per domain (`algebra.ts`).
A skill has a `label` in French and English (`{ fr, en }`), the skills it `requires`, the FWB `tracks` whose program includes it (`3M5`, `6M4`),
and `children`: its subgraph, the skills it is made of or its special cases.
Its id is its key, saved with every answer, so never change it,
and it is a key rather than a path built from where the skill sits, so that moving a skill to another parent keeps it.
Each skill has a single parent: a skill several others need is a prerequisite, not a shared child.
A new domain is added to both `trees` and `domains` in `index.ts`: the second gives it its card on `/skills` and its page, `/skills/algebra`.
Its colour is in `packages/components/src/SkillMap.tsx`.
`index.ts` builds the `SkillId` type, so a typo in an id fails `bun run typecheck`;
`graph.test.ts` checks that there is no cycle of prerequisites.

A class's or a year's skills are a view (`defineView`, `union`), declared where the course is, never as a tag on the skills:
only the FWB tracks, the same in every school, are written on the skills.
