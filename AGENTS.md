# Agent Guide

This is a SolidJS 2.x project.
Solid is not React:
components run once (there is no re-render),
reactivity is fine-grained through signals,
and effects/memos have Solid-specific semantics.
Do not port React patterns.

## Solid diagnostics

- `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md`
  — repair guide mapping every dev-mode diagnostic code (e.g. `REACTIVE_WRITE_IN_OWNED_SCOPE`, `STRICT_READ_UNTRACKED`) to its fix.
  Read it whenever a diagnostic code appears.
- `node_modules/@solidjs/diagnostics/skills/agent-loops/SKILL.md`
  — how to capture which scopes re-ran and why,
  from a page open on the dev server (`diagnostics: true` in `vite.config.ts`).

Tests load Solid's production build, which reports no diagnostics:
to see them, add `--conditions=development`, e.g. `bun test --conditions=development --conditions=browser`.
The browser console shows them on the dev server.
Name your signals/memos/effects (the `{ name: "..." }` option): diagnostics report scopes by name.

## Running

- `bun run dev`, in the dev container where SymAPI runs,
  serves the site on port 3000; it runs no tests.
  `bun run test:watch` runs every suite in watch mode, for whoever wants it in a terminal of their own:
  while you edit, run the suites you need yourself rather than start it.
- `bun run test` runs every suite once;
  in a package, `bun run test` runs its own (`bun test --conditions=browser`).
- `bun run typecheck` type-checks the whole repository; `bun run lint` fixes and formats.

## Previews

Each pull request from a branch of this repository is deployed at `https://pr-<number>.preview.nguyen.me.uk`,
open to anyone with its address, with a database of its own (README, "Previews of pull requests").
There `PREVIEW=1` lets anyone sign in as anyone without Microsoft (`packages/auth/preview.ts`),
which `apps/ecam/e2e/preview.test.ts` checks never happens on the real site.
The server runs `preview/` from `main`, never from the pull request: a change there takes effect once merged.

## Pull requests

`.github/course-teachers.json` lists the maintainers and, on GitHub, each course's teachers.
A teacher merges a pull request that changes only their course's folder (and `pages.json` and `file-routes.d.ts`, which a new page changes);
anything else, packages, apps, `doc`, the home page, another course or that list, waits for a maintainer's review (`.github/CODEOWNERS`).
The Course scope check (`scripts/pr-scope.ts`) fails a teacher's pull request that changes their course and anything else, or two courses:
so, working for a teacher, keep a change to shared code out of the course's branch.
Write what the course needs in its folder first, even if it repeats what a package has;
when a package really must change (a bug, a missing prop), say so, and with the teacher's agreement
put that change on a branch of its own from `main`, for a pull request a maintainer reviews,
and keep the course working without it until it is merged.
Find the teacher's GitHub login with `gh api user --jq .login`.
A teacher missing from their course in that list adds themselves in a pull request of its own,
as a new course does (the `new-course` skill), which a maintainer reviews once.

## Writing tests

Name each test after what a student or teacher should see or get, and check that:
a test that describes what the code happens to do protects its bugs,
as two did when "Recommencer l'exercice" kept the answer it was meant to clear.
When a test you change contradicts what is asked, say so rather than make it agree.

## Pages

The site's pages come from two folders, each file at the address of its path in its folder:
`content`, at the root, holds what teachers write (the courses, the home page, `doc` and the skills' pages),
and `apps/ecam/src/routes` the app's own pages (`profile`, `reports`, `students`, and the skills' index, layout and fallback).
`apps/ecam/pageFolders.js` lists them for the router (`PageFolders` in `vite.config.ts`), the tests and ESLint;
the router fails on an address both give, and a layout in one folder wraps the pages of the other below it.
Put a new course or documentation page in `content`, never in `src/routes`.
A page imports `paths` and `pageEntry` from `@learning/ecam/router`.
`content` is a package of the workspace (`@learning/content`):
a page may import only what its `package.json` lists, and `bun run test` there runs the courses' tests.

## The list of exercises

`apps/ecam/src/pages.json` lists every page's exercises and their skills, title, course and release date:
the router preloads a page's answers from it, and the server counts students' progress and mastery (`getMyMastery`) against it.
A skill that a step finds by asking SymAPI is left out of it.
`apps/ecam/pages.test.tsx` writes it by rendering every page in happy-dom
(Step, Sequence and Exam report themselves to `PageRecorder`, and `Meta` its title and `release`);
outside CI it rewrites a stale list, in CI it fails.
It runs apart from the other suites (`bun run test:pages` in `apps/ecam`, which `bun run test` includes) and not in watch mode:
Bun shares module mocks between the files of a run, and the other tests mock `@learning/components`.
After adding, removing or renaming an exercise, or changing its skill, run `bun run test` in `apps/ecam` and commit the list with the change.
`PAGES_ONLY=<part of a file name>` renders only some pages, and `PAGES_DEBUG=1` shows what they log.

## Database migrations

`bun run dev` and each deployment apply the migrations of `packages/db/drizzle` that a database hasn't had yet (`db:migrate`).
After changing `packages/db/schema.ts` or `auth.ts`,
run `bun run db:generate --name what_changes`, read the SQL it writes, and commit it with the change:
`packages/db/migrations.test.ts` fails without it.
It asks whether a column is new or renamed: a wrong answer loses the column's data.
Without a terminal, it prints the question instead, to answer with `--hints` (`--output json` gives their form).
Never edit or delete a migration that has reached `main`, write another one,
and never run `drizzle-kit push`, which changes a database without recording it.
A migration runs while the previous version of the site still does.

## Database tests

Tests of what reaches the database, saved answers above all, live in `packages/core/db`.
They run against an in-memory Postgres created by the migrations, `createTestDatabase` from `@learning/db/testing`,
so they need no database server and can't reach a real one.
They replace `@learning/db` and the request's user with `mock.module`,
and Bun shares module mocks between the files of a run,
whereas the other tests replace `context.remote.ts` itself:
so `bun run test` in `packages/core` runs `./src`, then `./db` apart, as `bun run test:db`.
`db/saving.test.tsx` shows the setup, from answering an exercise to the rows it saves.

## Teacher documentation

`content/doc` documents the platform for teachers, in French, with English page names.
Whenever a change affects what teachers write, see or run
(exercises and their props, components, MDX syntax, scripts, setup),
update these pages and their live examples (each page's `_demo.tsx`) in the same change.

## Code

Code shows as Shiki highlights it (`Highlight.tsx`), and an editor (Monaco, or CodeMirror on phones)
starts only when a student clicks in it or reaches it with the keyboard (`Code/index.tsx`), in its place.
The server renders the highlighted code and serializes its tokens, so that the browser hydrates it without loading Shiki;
the editors and what the code prints render in the browser only.
All three look alike, as one theme, GitHub Light:
Monaco takes Shiki's grammars and colours (`Code/highlighter.ts`), CodeMirror the same colours (`Code/githubLight.ts`),
and all take their box, font, padding and line numbers from `Code/frame.ts`.
Change how code looks there, for all three, and compare them in Chrome.
Both editors help with Python the same way, Jedi's completions (`Code/python.ts`) and Ruff's underlines (`Code/pythonLint.ts`):
these do the work, and each editor only adapts them (`codeMirrorPython.ts` for CodeMirror).

## Visualizations with JSXGraph

First ask whether a fixed figure is enough:
a figure the student doesn't move and that plots no function,
such as a right triangle or the squares of a remarkable identity,
is a `Figure` (`packages/components/src/Figure.tsx`), plain SVG built from its parts
(`Grid`, `Axes`, `Polygon`, `Arrow`, `RightAngle`, `Length`…), its labels LaTeX or JSX.
An exercise composes these parts and keeps only what is its own, such as drawing a triangle to scale
(`RightTriangleFigure`); it never draws SVG itself:
a piece several figures could use (an arrow, a mark, a way to place labels) becomes a part of `Figure`, or a prop of one,
named for what it means in a lesson rather than after JSXGraph.
JSXGraph is for what moves, is dragged, or plots curves and constructions.
Build those with the declarative components in `packages/components/src/Board.tsx`,
or `Board.Custom` for a one-off construction,
following the `jsxgraph-figure` skill (`.claude/skills/jsxgraph-figure/SKILL.md`).
Draw a graph or a tree, as in algorithms, with `GraphDiagram` and `TreeDiagram` (`packages/components/src/Diagrams.tsx`),
whose vertices and nodes keep their place from one step of an algorithm to the next.

## Narrated videos

A narrated video is a TypeScript script beside its page, `_difference-of-squares.video.ts`,
whose default export is `video(title, (v) => …)` from `@learning/video` (`content/doc/videos` documents it):
`v.say` is a sentence, and an action placed in it, `${v.highlight('x^2')}`, happens at the word that follows.
Compute a figure's points from its data, `const [a, b] = [2, 3]`, rather than write them out,
and keep elements in constants named for what they are.
The page imports it without `.ts` and shows it with `<Video video={squares} />`.
`build.ts` builds the script into a plan, checked as it is built, and the renderer (`packages/video/renderer`, Python and Manim) only plays it:
a new action is built, checked and tested in `build.ts`, and drawn in `scene.py`;
a figure several videos could use (`v.measure`) is a method there rather than a helper in a script.
A video is named after a hash of its plan, voice, quality and renderer,
so that changing any of them renders it again under another name.
The Vite plugin runs a script in Node, so that the browser gets only the video's addresses;
in development it renders the video as soon as a page imports it, with the local Piper voice, into `.cache/videos`,
and serves it under `/videos/`.
This needs the dev container's LaTeX, cairo and pango, and the renderer's own environment, `VIDEO_VENV`, never SymAPI's.
A build lists its videos in `dist/server/videos.json`;
the deployment renders those its `videos` volume hasn't yet, with the renderer's image (`packages/video/renderer/Dockerfile`),
before it replaces the site, and `server.ts` serves them.
The narration is written as it is said (« x carré », not `x^2`), and shows as captions,
where `build.ts` puts French typography's no-break spaces before `:`, `?`, `!` and `;`: write plain spaces.
A word a voice misreads is respelled in what it says only, never in the captions:
in `pronunciation.ts` when the mistake is general (« a plus b » said « plusse »),
or in the script, `${v.said("f'(x)", 'f prime de x')}`, for one sentence.

## Markdown and MDX pages

In every Markdown and MDX file, start a new line at the end of each clause, not only of each sentence,
so that a diff shows the clause that changed; Markdown still joins the lines into one paragraph.
Never start the new line with what would open a block (`- `, `1. `, `#`, `>`, `<`, `{`).
Text inside a JSX element is the exception: Prettier fills it up to 100 characters.

Keep MDX files mostly prose:
TypeScript tooling (type errors, autocompletion, refactoring) works poorly inside MDX.
Put exercises, sequences and any non-trivial JSX in the page's `_` files ("Where code goes")
and use them as one-line components, e.g. `import { Practice } from './_derivatives'` then `<Practice id="..." />`.
Files whose name starts with `_` (besides `_layout`) or has an extra dot, such as `*.content.mdx`, are not turned into routes.
`bun run typecheck` also type-checks MDX files (`scripts/typecheck.mjs`).
Components the layout passes to MDX without an import must be declared in `MDXProvidedComponents` (`apps/ecam/mdx.d.ts`),
otherwise every component in MDX loses its types.
Write LaTeX that contains curly braces with `tex` from `@learning/core` (``{tex`\frac{a}{b}`}``, ``{tex.display`…`}``), not `$…$`:
the MDX language server reads the braces as expressions,
and ESLint reports them (`eslint/tex-braces.js`, which also fixes them).
The pipeline renders `$…$` and a `tex` without `${…}` with KaTeX as it builds the page (`Formula`, `packages/mdx/katex.ts`),
so that the browser neither loads KaTeX nor renders them again: only a `tex` with values waits for the browser.
The pipeline reads code blocks' options (`python run highlight="2"`), directives and decks' brackets
with `packages/mdx/syntax.js`, and `.remarkrc.js` reports through ESLint what it would ignore or refuse:
a new option, directive or box goes there, so that both stay in step.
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
`pageMeta` in `packages/mdx/frontmatter.js` lists what it takes, `eslint/page-meta.js` and the build check it,
and the build gives it to `defineMeta` as the page's layout (`packages/mdx/vite.ts`).
A new field of `Meta` that a page could give as text goes in `pageMeta`, from which `Meta` takes its type.
Quote a value that holds a colon, `title: "Séance 3: Dérivées"`.

A `:::::deck` block is a reveal.js presentation, made into slides by `packages/mdx/deck.ts`;
its syntax is documented in `content/doc/slides.mdx`.
Its title slide is given in brackets, `:::::deck[title="…"]`, never in `{…}` attributes, which trip the MDX language server,
and its fence needs more colons than any directive inside it.
`teachers="…"` in the brackets lets those people draw on the deck (`packages/components/src/Annotations.tsx`);
a deck without it takes the `teachers` of the page's frontmatter, or else of the nearest `_layout.tsx`'s `<Meta>`,
the course's teachers, who also regrade its exercises ("Grading reports").
The server reads these lists from the sources (`packages/mdx/brackets.ts`, `packages/core/src/pageSources.ts`),
so they must stay literal strings,
and each drawable deck on a page needs its own `id="…"`.

## New courses

To create a course, follow the `new-course` skill (`.claude/skills/new-course/SKILL.md`):
ask the teacher its code, language, name, teachers, banner, chapters and a few preferences before creating anything.

## Course preferences

A course folder may hold its own `AGENTS.md` with its teachers' preferences,
such as tu or vous, notation, the students' level, or how much remediation follows a wrong answer;
Claude Code reads it when working in that folder, and a subfolder may refine it with its own.
This file's rules always prevail over a course's preferences.
When a teacher states a preference that could hold beyond the current page,
ask whether it is for the page or the whole course (or chapter),
and write course-wide ones in that folder's `AGENTS.md`, creating it then, never in advance.
File them under short headings (tone, students, notation, exercises, slides), in whatever language the teacher writes them in,
and apply a new preference to what is written next, not to existing pages unless asked.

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
  anything that saved answers would no longer parse or would read differently waits for `next` ("Exercise steps" below).
- To review a folder against these rules, the teacher runs `/tidy-course CODE` (`.claude/skills/tidy-course/SKILL.md`).

## Exercise steps

To create or change an exercise, a question bank or a Python exercise,
follow the `new-step` skill (`.claude/skills/new-step/SKILL.md`).
These rules hold whatever the task:

- Every exercise component is a step made with `createStep` or `createDerivedStep` from `@learning/core`,
  so that it exposes `options`, `feedback`, `children` and its data as props, and can be the `step` of a skill.
  Never write a function component that takes props and passes them to a step, to preset the others:
  it hides `options` and `feedback`, and its data is neither saved nor checkable.
  For an exercise model used with different data, write a step with `createStep`,
  or derive one with `createDerivedStep` when an existing step already fits it.
  Deriving is a judgment call, not a rule:
  it suits an exercise that is the base one asked about particular data, whose statement, grading and feedback carry over.
  When it takes many patches (replacing `feedback` or `children`, reinterpreting the answer),
  `createStep` is usually clearer.
  When the teacher prefers the other way, do it their way rather than arguing for derivation.
  An exercise that appears once is a step with fixed props, `id` included:
  write it in place, or in a component **without props** that returns it,
  `export const Knapsack = () => <PythonCode id="knapsack" … />`, to use as `<Knapsack />`.
- Declare steps at module level, never inside a component.
- Reading an async memo waits for it under the nearest `Loading`, never giving an empty value while it loads:
  wrap it in `Show` only when its value itself can be missing (`null`, `undefined`, `false`), never to wait for it.
- A step reads as what it asks and how it guides, for a human:
  a CAS task another step could use (a polynomial's terms, the factors of a product, matching an identity)
  belongs to `expr` in `@learning/core`, tested there, not as a helper in the step's file,
  and a feedback is one flat `Switch` of cases rather than nested branches.
  Write a feedback's JSX in place, never through functions that return JSX;
  a fragment several steps share becomes a component at module level.
- A remediation helps where the mistake is, and asks what the student got wrong, not what comes before it:
  a student who forgets the inside of `\sin(3x)` can likely differentiate `3x`,
  so the help asks the chain rule on `\sin(3x)` in one step, a box for each factor (`ChainRule`),
  rather than the derivative of `3x` first.
  It goes down to a part only after the student gets that part wrong.
- Students' answers are saved with each step's data as its schema reads it (its props, except those wrapped in `omitFromJSON`), skill and inputs,
  and every saved row is read through the step's current schema again.
  The database is purged at the start of each academic year, when the `next` branch is merged into `main`.
  Until then, on `main` and branches merged into it, what an existing step saved must still parse with its schema and mean the same.
  A transform that only fills in what follows from the saved data is safe, as `Factor`'s and `Root`'s `variable`:
  an old row reads as a new one.
  Renaming, removing or reinterpreting a field, making one required, or reshaping a step's props,
  even to follow these rules
  (turning a function component into a derived step, or replacing `Matplotlib` with `PythonCode`),
  waits for `next`.
  `packages/exercises/saved.test.ts` checks it: outside CI, each run of the package's tests adds the answers they save
  to `saved-answers.json` (commit it with the change), and every answer there must still parse and get the same grade.
  Its rows are never removed on `main`; on `next`, remove those of a step whose answers change meaning.
  An answer whose question its page completes (props in `omitFromJSON`, such as a multiple choice's choices) is left out.
- A skill's id in `packages/skills` and a question's id in a bank (`defineQuestion`) are saved with answers: never change them, and namespace new ones.
- What is saved must reproduce the question:
  `createDerivedStep`'s data function and a bank question's `render` are pure,
  and `generate` draws only from the `random` it receives.
- Python exercises are `PythonCode` steps tested with `expect`;
  the `{ desc, test, check }` tests, `Matplotlib` and `PythonFunction` are deprecated.
  Write their Python, models and starting code included, as ``dedent /* python */ `…` `` (`dedent` from `es-toolkit/string`),
  not as a string with `\n`: VS Code then highlights it as Python.
  `dedent` reads the template as JavaScript does, escapes processed:
  write a backslash of the Python twice (`print("a\\nb")`, `re.match(r"\\d+", s)`), or it is lost.
  A starting code (`initialCode`) runs as soon as it appears: put `pass` in an empty body.
- Steps that could teach more than one page go in `packages/exercises`; when unsure, ask.
- A step made with `createStep` takes `solution`, a right answer in the form of its inputs (`{ code }` for Python),
  which is neither saved nor sent to the browser (`stripSolutions` in `apps/ecam/vite.config.ts` blanks the attribute):
  write it in the attribute itself, never in a constant, which would stay in the bundle.
  `bun run test:solutions` in `apps/ecam` renders each page that gives some (`solutions.test.tsx`),
  answers its sequences in order and fails on a solution its step refuses; CI runs it as "Model answers".
  Write it as a student would, never from the expected answer or the tests' model,
  and give one to every Python exercise written in MN1M and SA4T.
  Since `createStep` passes its data as props, a data field can't take the name of one of its own props
  (`id`, `class`, `feedback`, `data`, `children`, `options`, `onChange`, `skill`, `solution`):
  the type and `createStep` both refuse it.
- An answer that can't be graded because it hasn't the form the question asks for,
  such as a fraction where a polynomial is asked, is refused in the input's schema, not in `grade`:
  `v.pipeAsync(schemas.expr, v.checkAsync((q) => q.isPolynomial(), 'message'))`,
  whose message the student sees until it holds; the check may ask the CAS.
  A form that is what the exercise evaluates, such as `Factor`'s `isFactored`, stays in `grade`,
  so that a wrong answer is saved and remediated.
  Such checks see the answer only, and validate new answers, not saved ones.
  A check several steps need becomes a word of `schemas`, as `'polynomial'` is.
- What follows from a step's data, such as a variable left out, is filled in once by its schema (`v.transform`, or `v.rawTransform` to refuse data without it),
  as `Factor`'s and `Root`'s data do, not recomputed wherever it is used.

## Grading reports

Under every submitted step, `Step` shows a signed-in student "Signaler une erreur de correction"
and the course's teachers (`findTeachers` the page, or admins) a "Recorriger" panel (`packages/core/src/exercise/grading.tsx`).
A report keeps a copy of the answer, since resets and resubmissions delete rows.
A regrade runs the step's current `grade` in the teacher's browser on every saved answer (`gradeSaved` in `base.tsx`)
and saves only `correct`, recording each change in `regrades`:
an exercise written in the page is graded against its data in the source, so that a fix to its data applies,
any other step against the saved data, skipping answers that don't parse with its schema.
In a generated sequence it covers every position, so a bank's questions must stay told apart by their saved data (`kind`).
Nothing a step saves changes, so this works on `main`.

## Skills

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

Each step names the skill it practises with `skill`: an id, or a function of its data that finds it,
such as `Factor`'s, which asks SymAPI which technique the polynomial calls for.
A `skill` given to an exercise on a page wins, then a `SkillContext` around it, then the step's function,
unless the function finds a skill within the context's.
Steps in a feedback don't inherit the context.
Changing a step's skill is safe: answers already saved keep theirs.

A question of a bank (`defineQuestion`) names the skill it practises, or finds it from its parameters;
a more precise one found by its step wins.
Skills are concepts, not questions: several questions may share one,
and a skill gets children only where students can master one without the other.

Each skill has a public page at `/skills/<id>`, where `apps/ecam/src/routes/skills/_layout.tsx` shows what the graph says of it.
To give it content, write an ordinary page at the path of its id, `content/skills/algebra/factoring/index.mdx`,
with its exercises in `_` files beside it, without a frontmatter: the skill's label is its title.
A skill without a page falls back on `apps/ecam/src/routes/skills/[...id].tsx`;
`apps/ecam/src/routes/skills/_pages.test.ts` fails on a page whose path is no skill's id.

A class's or a year's skills are a view (`defineView`, `union`), declared where the course is, never as a tag on the skills:
only the FWB tracks, the same in every school, are written on the skills.

## SymAPI

`expr` in `@learning/core` asks SymAPI (`apps/symapi`, FastAPI and sympy) whatever Compute Engine can't decide.
Tests ask the SymAPI that is running, at `SYMAPI_URL` (the root `.env`):
the dev container runs it, and on the host it answers on port 8088.
CI starts the same commit's SymAPI for the tests,
so that a change to SymAPI that breaks an exercise fails that exercise's tests in the same pull request:
SymAPI and the site are deployed together, from one commit.
A package whose tests ask SymAPI preloads `packages/core/test.setup.ts`, which sends them there.
A remediation is tested as a script of the conversation, with `testConversation` from `@learning/core/testing`,
one line per turn (`answers`, `shows`, `asks`, `refuses`, `ends`), so that teachers who don't code can read it;
it waits for SymAPI between turns, so that each turn sees the answers to the requests of the one before.

## Chemistry and physics

`formula` and `reaction` in `@learning/core` (`packages/core/src/chem`) read, compare, balance and diagnose chemistry,
and `expr` checks dimensions (`dimension`, `hasDimension`) and diagnoses wrong numbers (`diagnose`).
A formula or reaction written in the code is checked by the compiler, element by element:
keep them literal strings, and parse students' answers with `parseFormula` and `parseReaction`.
Their feedback in French comes from the `describe…Issue` functions;
both are documented for teachers in `content/doc/chemistry` and `content/doc/physics`.

## French typography

Course content is written in French.
In French prose, put a no-break space before two-part punctuation, never a normal space or no space:

- narrow no-break space (U+202F) before `?`, `!` and `;`: `Que vaut x ?`
- no-break space (U+00A0) before `:`: `Le programme suivant :`

Type the actual characters in Markdown and MDX.
In the JSX text of a `.tsx` file, write them as `{'\u202f'}` and `{'\u00a0'}` (`Que vaut x{'\u202f'}?`):
Solid's compiler turns a literal one into a normal space,
and `bun run lint` rewrites them so (`eslint/jsx-no-break-space.js`).
This applies to prose only:
never inside code, `tex` templates, `$…$` math or JavaScript (e.g. object keys like `A:`).

## Tailwind classes

The site uses Tailwind 4, whose theme is `apps/ecam/src/style.css`:
write its class names (`rounded-sm`, `shadow-sm`, `size-8`, `bg-sky-100/50`), not those of Tailwind 3 (`rounded`, `shadow`, `h-8 w-8`, `bg-opacity-50`).
ESLint (`eslint-plugin-better-tailwindcss`), Prettier and the editor check and sort classes only where they know to look:
a `class` attribute (its strings, arrays and objects), a prop whose name ends in `Class`, `cn(…)`,
and ``tw`…` ``, which marks a list of classes kept anywhere else, in a variable or in data
(`tw` and `cn` from `@learning/components`, `packages/components/src/classes.ts`).
So never leave a class list in a plain string, and never build a class name from pieces (`` `bg-${color}-100` ``),
which Tailwind can't find: map each case to the whole class, `{ ok: tw`bg-green-100`, ko: tw`bg-red-100` }`.
In MDX, a `:::div[…]` takes classes in its brackets, which ESLint checks but nothing sorts:
`.remarkrc.js` hands them to ESLint as a `<div class>` at their place in the source,
and the pipeline reads them from the source too, since Markdown reads `lg:grid` there as a directive.
Write `*:` and `**:` there as `[&>*]:` and `[&_*]:`: Prettier escapes a star that starts a class, and Tailwind then misses it.
A component that adds a `class` prop to classes of its own joins them with `cn`,
so that the caller's class replaces the one it conflicts with:
in a plain list, the order of the stylesheet decides, not the order of the list.
A class of your own, such as an animation, is declared in the theme (`@theme`, `@utility`), not as plain CSS.
`bun run lint` fixes what it can; an unknown or conflicting class is an error to fix by hand.

## Naming

Name a function after what it does, with a verb: `findTeachers(url)`, `computeLength(triangle)`, `listMistakes(data)`,
never with an `Of` suffix (`teachersOf`), which reads poorly.
Keep `of` where it is part of a phrase, as in `isRoundingOf` or `isTeacherOf`.

## Comments

Don't write comments that restate what the code already says,
such as comments on self-explanatory lines or doc comments that repeat a name or signature.
Only comment what the code can't say itself: a non-obvious reason, constraint or pitfall.

## Server rendering

The server renders every page, and the browser then hydrates it:
it claims the server's elements by keys that both sides number in the order they create components.
Whatever the browser creates differently from the server is left detached, with dead handlers,
and Solid reports it in the browser console (`Hydration key miss`, `INVALID_HTML_NESTING`).
`bun run test:hydration` in `apps/ecam` renders every page, as a guest and as an admin, and hydrates it in Chrome,
failing on such a report or any error;
CI runs it as a job of its own, apart from `bun run test`, after building the site, which checks the markers below.
It needs Chrome or Chromium, takes a few minutes and about 6 GB,
and `HYDRATION_ONLY=<part of an address>` checks only some pages.

- Steps and sequences render in the browser only (`ClientOnly`, which the server renders as a placeholder),
  and, in a `Page`, only once their placeholder comes within a screen of the viewport (`whenNear`),
  as do the outputs of runnable code: a long page would otherwise build all of them before it shows anything.
  The placeholder carries the exercise's anchor id; an address with a hash, printing and `PageRecorder` render them all at once.
- Whatever needs a browser (Pyodide, Monaco, CodeMirror, MathLive) renders there only: wrap a module of its own in `clientOnly` from `@solidjs/web`,
  `clientOnly(() => import('./Monaco'))`, and start that module with `import 'client-only'`.
  The server's build leaves out what `clientOnly` loads (`clientOnlyLoaders` in `apps/ecam/vite.config.ts`),
  and fails on a module marked `client-only` that it still reaches.
- A module that holds the database, the secrets or the server's requests
  (`@learning/db`, `@learning/auth`'s `auth.ts`, `roles.ts`, the middleware) starts with `import 'server-only'`:
  the browser's build fails on it, naming the module that imported it.
  Use it only inside `'use server'` functions: the browser's build then leaves out its import.
  Outside Vite, in the tests and scripts, both markers are an empty module (`paths` in `tsconfig.json`).
- A prop that may hold JSX, such as a title with a formula, is read once:
  each read creates its JSX anew, in whichever component reads it.
  Read it with `Show`'s callback (`<Show when={props.title}>{(title) => <h2>{title()}</h2>}</Show>`),
  or `children(() => props.title)` when several places need it.
- Never create JSX at module level, in a constant: make it a function that the component calls.
- Render the same elements on both sides: hide what isn't shown (`hidden`) rather than leave it out on one side,
  and never put a block (a `div`, a `p`) inside a `p`, which the browser's parser moves out.
- An element that `onSettled` hands to a library (reveal.js, JSXGraph) is kept in a plain variable as well as a signal:
  while the page hydrates, the ref's write to a signal isn't visible yet there.
- While the page hydrates, an async memo that the server resolved still runs up to its first `await`, to see what it reads,
  then takes the server's value: put a costly import after an `await`, as `CodeLines` does (`Highlight.tsx`).
- Test a promise with its `then` method, not `instanceof Promise`:
  while the page hydrates, Solid replaces the global `Promise` to trace async memos.

## End-to-end tests

`apps/ecam/e2e` drives the site in Chrome with Playwright (`playwright-core`, over the machine's Chrome),
as students and teachers do, from answering an exercise to its regrade:
`bun run test:e2e` in `apps/ecam` runs these scenarios, and CI runs them as a job of their own.
`site.ts` starts the site over an in-memory database, as the hydration test does,
signs users in by writing their session to the database, and gives the test that database to check what was saved.
Locally it serves Vite's dev server; with `E2E_BUILD=1`, as in CI, the site's build (`bun run build` first), faster and steadier.
The hydration test stays on the dev server: only Solid's development build reports mismatches.

The scenarios ask the SymAPI that is running (`SYMAPI_URL`), as the packages' tests do;
the hydration test answers every request to SymAPI with an error instead, as it visits every page.
A scenario finds elements by their role and French name, as a student reads them,
and fails on an error the page throws or logs, or a server error.
Write it with `scenario` (`e2e/browser.ts`) rather than `test`:
when it fails, it leaves in `e2e/artifacts` a Playwright trace of each page it opened (`bunx playwright-core show-trace <file>`),
and a screenshot and the HTML of those still open, which CI uploads.
Bun's `expect` doesn't wait for the page as Playwright's does: wait with `waitFor` and `eventually`.
An exercise far down a page renders only once the reader nears it: reach it with `scrollToExercise`, again after a reload.
`E2E_LOG=file` keeps the test site's output.
