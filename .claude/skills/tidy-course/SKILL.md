---
name: tidy-course
description: Review a course folder under `apps/ecam/src/routes` for code that belongs elsewhere (shared exercises, figures, helpers, long files, deprecated APIs), report it, then move only what the teacher approves.
argument-hint: <course code or folder, e.g. MN1M>
disable-model-invocation: true
---

# Tidying a course folder

The folder is `apps/ecam/src/routes/$ARGUMENTS`; ask which one if none is given.
The rules are "Where code goes" and "Exercise steps" in `AGENTS.md`: read them first if they are not in context.

## 1. Read, change nothing

Read every file of the folder, and search the rest of the repository for what uses its exports
(`grep -rn "from '.*<file>'" apps packages`) and for code like it elsewhere.
Look for:

- **Shared code in a course**: a step, figure or helper used by several pages, imported from another course,
  or a near copy of one in another course or in `packages/` (then the package's version should serve both).
- **Misplaced code**: files grouped by kind rather than by topic (all the figures in one file, all the exercises in another),
  so that one topic is spread over several files; non-trivial JSX or a step written in an MDX page; a plain `.ts`/`.tsx` helper, without a leading `_` or an extra dot, which becomes a page.
- **Pages to turn into folders**: a page with files beside it in the older style (`limits.mdx`, `limits.exercises.tsx`, `limits.figures.tsx`),
  to move to `limits/index.mdx` and `_` files by topic with `git mv`;
  the address doesn't change, so saved answers and slide drawings stay, and it is safe on `main`.
- **Long files**: past about 500 lines, with the sections of the page they could be split along.
- **Imports from another course's folder**.
- **Dead code**: exports nothing imports, pages nothing links to.
- **Deprecated or forbidden patterns**: `Matplotlib`, `PythonFunction`, `{ desc, test, check }` tests,
  a function component that takes props and passes them to a step, a step declared inside a component,
  Python written as a string with `\n` rather than in `dedent`.

## 2. Report

Write the report in the teacher's language, grouped by action (move to a package, move within the course, split, delete, rewrite).
For each finding give:

- the file and lines, and what is there;
- where it should go and why, in a sentence;
- **safe on `main`** or **for `next`**:
  moving a step to another file or package, or a figure or helper anywhere, keeps saved answers and is safe;
  so is changing a prop wrapped in `omitFromJSON`, which is not saved, such as `PythonCode`'s `tests`;
  anything that changes what a step saves (its props, `name`, inputs,
  turning a component into a derived step, replacing `Matplotlib` with `PythonCode`) is for `next`;
- for a move to a package, whether another course would use it: say so when unsure, it is the teacher's call.

End with the findings you would do first, then stop and ask which to apply.
Never move, split or delete anything before the teacher answers.

## 3. Apply what was approved

- On the branch the teacher names; `next` for whatever was marked so.
- Move code without changing it, and update every import; a step moved to `packages/exercises` is filed by subject,
  added to the package's `exports`, takes everything as props and never names a course.
- When a page's MDX changes, keep its one-clause-per-line layout.
- `bun run typecheck`, `bun run lint`, then the tests of the packages touched;
  open the pages changed on the dev server.
- If a move changes what teachers write (a new package step, a renamed file they import),
  update `apps/ecam/src/routes/doc` in the same change.
