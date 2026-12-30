# Chemistry and physics

These rules add to the root `AGENTS.md`, for work in this folder.

`formula` and `reaction` in `@learning/core` (`packages/core/src/chem`) read, compare, balance and diagnose chemistry,
and `expr` checks dimensions (`dimension`, `hasDimension`) and diagnoses wrong numbers (`diagnose`).
A formula or reaction written in the code is checked by the compiler, element by element:
keep them literal strings, and parse students' answers with `parseFormula` and `parseReaction`.
Their feedback in French comes from the `describe…Issue` functions;
both are documented for teachers in `content/doc/steps/chemistry.mdx` and `content/doc/steps/physics.mdx`.
