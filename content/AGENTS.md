# Course content

These rules add to the root `AGENTS.md`, for work in this folder.

## MDX pages

A page shows what the teacher chooses, and its `_` files how it is built:

- In the page: its sequences and the exercises they list,
  so that a teacher reads and changes a page's exercises, their order and their data in the page itself.
  A sequence is a ` ```sequence python-as-calculator ` block (`content/doc/step-files/index.mdx`, "Une séquence dans la page"),
  never a directive: its `options`, then each exercise from the first column, the step it is and its props indented below,
  `Calculator`, or `LargePlusSmall from Calculator` when a name says more than its props, or alone, `Square`, for one the page imports.
  A sequence that draws its exercises (`next`) stays JSX, `<Sequence id="…">`, as do the older pages' until they change.
  A block's step comes from the page's imports, as `PythonCode` does, or from the steps every page has, as `MultipleChoice`.
  In an exercise's prop, a formula is its LaTeX as typed, `prompt $\sqrt{67}$`, which a text prop takes and an `'expr'` field reads;
  a prop named as a clause of Python exercises is written `prop check`.
  Outside a sequence:
  - an exercise of a step asked with literal data, in JSX, such as `<Factor expr="x^2 - 9" />` or `generate={randomVectorSum}`;
  - an exercise written once with props of its own, a Python exercise above all, as an `exercise` block where it shows,
    ` ```exercise ZeroToTen from PythonCode `, named for what it asks:
    its prompt in Markdown, its checks and mistakes as clauses, its model answer in plain Python,
    where JSX would need `dedent`, doubled backslashes and functions of `expect`;
  - an exercise of a step of its own that only this page asks, as a ` ```step SineDerivative ` block.
- Short JSX that a block would only lengthen stays JSX, such as `<Factor expr="x^2 - 9" />` outside a sequence.
- In its `_` files: what computes or builds,
  a step with `createStep`, a generator, a figure, a helper that several exercises' checks or mistakes share (`mistake from axesMistakes`),
  and exercises made from a list of data.
- A sequence the page shows twice, as SA4T's in their deck and again below it, stays a component of its `_` file,
  so that both show the same exercises.
- An exercise written out several times with other data is a step with that data, written once, that the page asks with each:
  a new step saves its answers under its own name, so this waits for a page whose answers needn't be kept, such as next year's.

An exercise that another page asks too moves to a `_*.step` file, or to `packages/exercises` for several courses.
A page writes the components that every course uses without importing them
(`providedNames` in `packages/mdx/snippets.ts`: `Sequence`, `MultipleChoice`, `Board`, `Figure`, `Coach`, the embeds),
and imports the others, such as `Factor`; editors fold its imports.
Moving an exercise between a page and its `_` files, or from JSX to a block, keeps its saved answers when its props, its `id` and its place in its sequence stay:
`apps/ecam/src/pages.json` then doesn't change.
Files whose name starts with `_` (besides `_layout`) or has an extra dot, such as `*.content.mdx`, are not turned into routes.
`bun run typecheck` also type-checks MDX files (`scripts/typecheck.mjs`).
Components the layout passes to MDX without an import must be declared in `MDXProvidedComponents` (`apps/ecam/mdx.d.ts`),
otherwise every component in MDX loses its types:
one that every course uses goes in `providedNames` and `providedComponents` (`apps/ecam/src/mdxComponents.tsx`), whose types it reads.
Write LaTeX that contains curly braces with `tex` from `@learning/core` (``{tex`\frac{a}{b}`}``, ``{tex.display`…`}``), not `$…$`:
the MDX language server reads the braces as expressions,
and ESLint reports them (`eslint/tex-braces.js`, which also fixes them).
The pipeline renders `$…$` and a `tex` without `${…}` with KaTeX as it builds the page (`Formula`, `packages/mdx/katex.ts`),
so that the browser neither loads KaTeX nor renders them again: only a `tex` with values waits for the browser.
The pipeline reads code blocks' options (`python run highlight="2"`) with `packages/mdx/fence.ts`,
and directives and decks' brackets with the table of `packages/mdx/directives.ts`.
`packages/mdx/issues.ts` lists what it would ignore or refuse, which ESLint reports as an error (`.remarkrc.js`)
and the compiler as a warning:
a new option, directive or box goes in those files, so that all stay in step.
Lay out Markdown with `:::div[…]` and Tailwind classes in its brackets, `::::div[gap-8 lg:grid lg:grid-cols-2]`, rather than a `<div>`.
Leave a blank line before the `:::` that closes a directive after a list,
otherwise Markdown, and Prettier, take it as part of the last item.
In JSX and TypeScript, write an address of the site with `paths` from `apps/ecam/src/router.ts` (`href={paths.MN1M.exam}`), never as a string:
a local ESLint rule (`eslint/page-links.js`) reports `href`, `navigate` and `redirect` with a literal address.
Markdown links may keep their address, `[the guide](/doc/setup)`,
but `.remarkrc.js` reports one that leads to no page,
or that names the site's own address (`https://learning-next.ecam.be/doc/setup`), which would open in a new tab.
Give every page a `title`, in the YAML frontmatter of an MDX page or with `<Meta>` in TSX (`eslint/page-title.js` reports one without):
only a folder's home page goes without, beside the `_layout.tsx` whose title it takes, as do the pages of skills.
An MDX page's metadata is its frontmatter, never `defineMeta`:
`pageMeta` in `packages/mdx/frontmatter.ts` lists what it takes, `eslint/page-meta.js` and the build check it,
and the build gives it to `defineMeta` as the page's layout (`packages/mdx/vite.ts`).
A new field of `Meta` that a page could give as text goes in `pageMeta`, from which `Meta` takes its type.
Quote a value that holds a colon, `title: "Séance 3: Dérivées"`.

A `:::::deck` block is a reveal.js presentation, made into slides by `packages/mdx/deck.ts`;
its syntax is documented in `content/doc/slides.mdx`.
Its title slide is given in brackets, `:::::deck[title="…"]`, never in `{…}` attributes, which trip the MDX language server,
and its fence needs more colons than any directive inside it.
`teachers="…"` in the brackets lets those people draw on the deck (`packages/components/src/Annotations.tsx`);
a deck without it takes the `teachers` of the page's frontmatter, or else of the nearest `_layout.tsx`'s `<Meta>`,
the course's teachers, who also regrade its exercises (`packages/core/src/exercise/AGENTS.md`).
The server reads these lists from the sources (`packages/mdx/teachers.ts`, `packages/core/src/pageSources.ts`),
so they must stay literal strings,
and each drawable deck on a page needs its own `id="…"`.

## Where code goes

Keep a course folder to pages and what only they use; whatever several pages share goes up a level.

A page with nothing beside it is one file, `limits.mdx`.
As soon as it has exercises, figures or data of its own, it is a folder, at the same address:
`limits/index.mdx` and, beside it, files whose name starts with `_`, which the router doesn't turn into pages.
Group them by topic, not by kind: a section of the page has one file, named after it,
with its figures, exercises and data together (`_snakes-and-ladders.tsx` holds the board and its exercise),
so that changing a topic means opening one file.
Data several topics use lives with the topic that introduces it, and the others import it from there
(`_graphs.tsx` in `SA4T/04-graph-exploration`).
The page imports what it shows by name, `import { Sudoku, SudokuFigure } from './_sudoku'`, then `<Sudoku />`.
A course folder holds its banner, layout, home page and chapters:
the image of a chapter's card on the home page is in the chapter's folder (`MN1M/01-python/card.jpg`).

`@learning/core` and `@learning/components` declare that only their CSS has side effects (`sideEffects` in their `package.json`),
so that a page's bundle leaves out what it doesn't use, such as JSXGraph and Compute Engine:
a module of theirs that matters for what its import does, rather than for what it exports, is listed there.

What several pages or courses use goes up a level:
an exercise to `packages/exercises`, a figure to a component in `packages/components` (`Board.tsx`, `Figure.tsx`, `Diagrams.tsx`),
a helper to a `_topic.ts` file in the course folder, or to a package if several courses use it.

- Every file in `content` or `apps/ecam/src/routes` is a page unless its name starts with `_` (besides `_layout`) or has an extra dot:
  never add a plain `.ts` or `.tsx` helper there.
  Older pages still use the extra dot (`limits.exercises.tsx` beside `limits.mdx`); new ones use the folder.
- A course never imports from another course's folder: what both need belongs in a package.
- A topic file past about 500 lines is split into smaller topics.
  `content/SA4T` is laid out this way.
- Moving a step to another file or package keeps its saved answers (its props don't change);
  a change that saved answers would no longer parse or would read differently needs a migration ("Exercise steps" in the root `AGENTS.md`).
- To review a folder against these rules, the teacher runs `/tidy-course CODE` (`.claude/skills/tidy-course/SKILL.md`).

## New courses

To create a course, follow the `new-course` skill (`.claude/skills/new-course/SKILL.md`):
ask the teacher its code, language, name, teachers, banner, chapters and a few preferences before creating anything.

## Course preferences

A course folder may hold its own `AGENTS.md` with its teachers' preferences,
such as tu or vous, notation, the students' level, or how much remediation follows a wrong answer;
Claude Code reads it when working in that folder, and a subfolder may refine it with its own.
The rules of the root `AGENTS.md` and of this file always prevail over a course's preferences.
When a teacher states a preference that could hold beyond the current page,
ask whether it is for the page or the whole course (or chapter),
and write course-wide ones in that folder's `AGENTS.md`, creating it then, never in advance.
File them under short headings (tone, students, notation, exercises, slides), in whatever language the teacher writes them in,
and apply a new preference to what is written next, not to existing pages unless asked.
