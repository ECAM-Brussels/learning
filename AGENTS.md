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

`bun run test` loads Solid's production build, which reports no diagnostics.
`bun run test:diagnostics` runs the same tests with its development build, at the root or in a package,
and fails a test during which Solid reports a mistake (`packages/components/diagnostics.testing.ts`); CI runs it as "Solid diagnostics".
For one file, run `bun test --conditions=development --conditions=browser <file>`.
The browser console shows them on the dev server, and the hydration test fails on those of any page.
Fix the cause rather than silence it:
`untrack` is only for a value meant to be read once, or that an effect tracks already, and says which in a comment.
Name your signals/memos/effects (the `{ name: "..." }` option): diagnostics report scopes by name.

## Running

- `bun run dev`, in the dev container where SymAPI runs,
  serves the site on port 3000; it runs no tests.
  `bun run test:watch` runs every suite in watch mode, for whoever wants it in a terminal of their own:
  while you edit, run the suites you need yourself rather than start it.
- `bun run test` runs every suite once;
  in a package, `bun run test` runs its own (`bun test --conditions=browser`).
- `bun run typecheck` type-checks the whole repository; `bun run lint` fixes and formats.
- It needs no `.env`: `.env.development` holds the dev container's values, and "Se connecter" signs in as anyone.

Before pushing, run the tests of the files you changed (`bun test <file>`), not every suite,
and leave the rest to CI, which type-checks, lints and runs every suite, the hydration test and the end-to-end tests:
fix what it reports on the pull request.
Run a slow suite yourself only when the change is its subject (hydration for server rendering, e2e for a scenario).

## Previews

Each pull request from a branch of this repository is deployed at `https://pr-<number>.preview.nguyen.me.uk`,
open to anyone with its address, with a database of its own (README, "Previews of pull requests").
There `PREVIEW=1` lets anyone sign in as anyone without Microsoft (`packages/auth/preview.ts`),
which `apps/ecam/e2e/preview.test.ts` checks never happens on the real site.
The server runs `preview/` from `main`, never from the pull request: a change there takes effect once merged.

## Pull requests

A maintainer reviews every pull request before it is merged (`.github/CODEOWNERS`), a teacher's own course included;
only the maintainer's own pull requests need no review.
`.github/course-teachers.json` lists the maintainers and, on GitHub, each course's teachers.
A teacher's work goes on one branch, `CODE`, with one pull request:
the course and the shared code it needs (packages, apps, `doc`) go together, never on a branch each.
What only the course needs still goes in its folder;
when a package really must change (a bug, a missing prop), say so to the teacher,
and make that change a commit of its own, so that the reviewer can read it apart.
Asked to commit, first find who is asking (`gh api user --jq .login`):
for a teacher who isn't a maintainer, commit on their course's branch, never on `main`.
The `sync-course` skill (`.claude/skills/sync-course/SKILL.md`) does all this:
follow it whenever a teacher pulls, commits or publishes their work.
The Course scope check reads the code of a teacher's course for what lessons have no use for (`scripts/content-safety.ts`),
to show the reviewer what runs on the server and in students' browsers beyond a lesson's needs:
globals and packages outside its lists, server functions, `import.meta`, raw HTML, scripts, iframes, or a file of another course or package.
`eslint-disable` doesn't silence it: write the page otherwise, with a component of the platform,
or have a maintainer approve the pull request, which runs the check again.
Never work around it, such as by building a refused name from pieces;
add a package or a global to its lists only when courses in general need it.
`content` can't define server functions (`serverFunctions` in `apps/ecam/vite.config.ts`).
A teacher missing from their course in that list adds themselves in their next pull request,
as a new course does (the `new-course` skill).

## Writing tests

Name each test after what a student or teacher should see or get, and check that:
a test that describes what the code happens to do protects its bugs,
as two did when "Recommencer l'exercice" kept the answer it was meant to clear.
When a test you change contradicts what is asked, say so rather than make it agree.

## Pages

The site's pages come from two folders, each file at the address of its path in its folder:
`content`, at the root, holds what teachers write (the courses, `doc` and the skills' pages),
and `apps/ecam/src/routes` the app's own pages (the home page, `profile`, `reports`, `students`, and the skills' index, layout and fallback).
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
It also lists each course's home page, from which the site's home page (`apps/ecam/src/routes/index.tsx`) lists the courses (`apps/ecam/src/courses.ts`).
It runs apart from the other suites (`bun run test:pages` in `apps/ecam`, which `bun run test` includes) and not in watch mode:
Bun shares module mocks between the files of a run, and the other tests mock `@learning/components`.
After adding, removing or renaming an exercise, or changing its skill, run `bun run test` in `apps/ecam` and commit the list with the change.
`PAGES_ONLY=<part of a file name>` renders only some pages, and `PAGES_DEBUG=1` shows what they log.

## Database

`packages/db/AGENTS.md` (migrations) and `packages/core/db/AGENTS.md` (tests of what reaches the database) hold their rules.
After changing `packages/db/schema.ts` or `auth.ts`, commit the migration `bun run db:generate` writes,
and never edit one that has reached `main`.

## Teacher documentation

`content/doc` documents the platform for teachers, in French, with English page names.
Whenever a change affects what teachers write, see or run
(exercises and their props, components, MDX syntax, scripts, setup),
update these pages and their live examples (each page's `_demo.tsx`) in the same change.

## Code

How code shows and is edited (Shiki, Monaco, CodeMirror) is in `packages/components/src/Code/AGENTS.md`.

`packages/vscode` is the repository's VS Code extension, which the dev container installs:
it highlights MDX's formulas and directives and `` tex`…` `` with the site's grammars,
shows a formula on hover (MathJax draws it, KaTeX says whether the site can), and previews a page beside its source from the dev server.
It takes from `@learning/mdx` the directives, the macros of formulas and how to find a formula in a file,
and what both it and the playground's editor know of a page (`@learning/mdx/language`:
completions, skills on hover, unknown skills and ids used twice, outline, folding)
and of its components (`@learning/mdx/snippets`, which the playground's `components.ts` reads too):
put what an editor should know of a page there, never in one editor alone.
It needs rebuilding when they change, and `bun run test:vscode` in `packages/vscode` runs it in VS Code itself.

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

## The playground

`/playground` and the documentation's `mdx playground` blocks show a page that a visitor writes,
whose code runs in a sandboxed frame of an opaque origin, never on the site's:
its rules are in `packages/playground/AGENTS.md`.

## Narrated videos

A narrated video is a `.video.ts` script beside its page: follow the `narrated-video` skill (`.claude/skills/narrated-video/SKILL.md`).

## Markdown and MDX pages

In every Markdown and MDX file, start a new line at the end of each clause, not only of each sentence,
so that a diff shows the clause that changed; Markdown still joins the lines into one paragraph.
Never start the new line with what would open a block (`- `, `1. `, `#`, `>`, `<`, `{`).
Text inside a JSX element is the exception: Prettier fills it up to 100 characters.

MDX pages follow `content/AGENTS.md` ("MDX pages"): prose, sequences and the exercises they list in MDX, what computes in `_` files, `tex` for LaTeX with braces, frontmatter, decks.

## Course content

`content/AGENTS.md` holds the rules of course folders: MDX pages, where code goes, new courses and course preferences.
To create a course, follow the `new-course` skill (`.claude/skills/new-course/SKILL.md`).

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
  `export const Knapsack = () => <PythonCode id="knapsack" … />`, to use as `<Knapsack />`,
  or, in its page, as a ` ```exercise Knapsack from PythonCode ` block where it shows, its props as the clauses of a `.step` file's `exercise`
  (Python ones above all, whose code, checks and model answer read there as written),
  and, for a step of its own that only its page asks, as a ` ```step ` block of the page.
- Declare steps at module level, never inside a component.
- A step written as a `.step` file (`packages/step`) is imported as itself (`./X.step`): Vite and the tests compile it as they load it.
  The `.step.tsx` beside it, which git ignores, is for the editor's TypeScript and ESLint only,
  written by `bun run steps`, VS Code's extension and `bun run lint`: never edit or commit it.
  A page's ` ```step SineDerivative ` block is the step its fence names, its clauses from the first column, shown where it is
  and saved under the block's `id="…"` or the name in kebab case,
  which the page imports from itself, `./page.mdx?step` (`listStepFences` in `packages/mdx/fence.ts`, `readPageSteps` in `packages/step`);
  it reads the page's imports (`listPageImports`), and `helpers` shared between steps go in a `.step` file; ` ```step example ` only shows the code.
  A ` ```exercise Name from Base ` block is an exercise written once, as a `.step` file's `exercise`, saved as a `step` block is.
  A ` ```sequence python-as-calculator ` block is a sequence of the page, the component `PythonAsCalculatorSequence` (`nameSequence`):
  its `options`, then its exercises from the first column, each the step it is, `Calculator`, without a name,
  its props indented below as an `exercise`'s clauses, or an imported exercise alone on its line; it saves them under its `id` by position.
  A block from the first column may also be an exercise of a JSX `<Sequence>`, beside imported ones.
  In an exercise's prop, a formula is its LaTeX as typed (`raw`), `prompt $\sqrt{67}$`, and `prop check` writes a prop named as a clause.
  The blocks have the provided steps that have a snippet (`MultipleChoice`) without the page importing them.
  What the language writes more simply, `a == b` for `a.isEqual(b)`, is a rule of `packages/step/src/lint.ts`:
  give a new shortcut its rule there, an `error` with its `fix` when the two are equivalent, a `warning` otherwise.
  The values a step computes, `expected = …`, are a paragraph of their own, which `bun run lint` sets apart by empty lines;
  those of a feedback stay beside the branch that reads them.
  Below its step's clauses, a block declares what that step uses, as a `.step` file does: `step`, `fragment` and `text` from the first column,
  their clauses indented below; the page shows only the step the fence names.
  A step without `data` has none, and one without `inputs` asks for `attempt: expr`, a default saved with its answers that never changes,
  which editors show after the step's name (`listDefaultClauses`).
  In a step's code, a formula is a value, `$3\cos(3x)$` an `Expr`, and in an example the LaTeX as typed (`writeFormulas`);
  `#` puts values in it, `$\sin(#a x)$`, as expressions and never as text:
  each is a symbol that `fill` replaces in the formula's tree, before anything is computed, where `subs` waits for an integral's result;
  `==`, `!=`, `<`, `<=`, `>`, `>=`, `+`, `-`, `*`, `/`, `%`, `**` and `@` (the dot product) compute on expressions, vectors and quantities (`writeOperators`, `operators` in `@learning/core`):
  a quantity is written with its unit, `30 km` or `9.81 m/s^2`, no space in the unit (`writeQuantities`);
  a tolerance ends a comparison, `attempt == expected ± 0.01` or `± 1%` (`findMargins`), and editors write `±` for `+-` typed there (`typesPlusMinus`);
  write `attempt == a - b`, not `attempt.isEqual(a.subtract(b))`, but the methods in TypeScript, `helpers` included;
  a condition is written in words, `and`, `or`, `not`, `technique is parts` (a name, not a value), `slope is missing` (`writeWords`),
  rather than `&&`, `||`, `!`, `===` and `undefined`, kept for TypeScript;
  a frequent mistake is a branch, `if [reversed] attempt == a - b`, that ends with `mistake`, its `description` and `tip` below that last line,
  and `mistake again` holds when one follows another;
  a feedback with mistakes gives the right `answer`, which rules out a mistake that gives it.
  The mistakes a diagnosis lists go below `with { part } from diagnoseDerivative(f, attempt, variable)`, each `case trig-sign`, a branch like any other (`readCases`):
  a diagnosis is one list, computed once per answer, of `{ name, made, data }` for each mistake the question allows (`Diagnosis` in `@learning/core`),
  whose `data` the braces take by field, or a name whole, `with total from diagnose(attempt)`,
  and a calculation shows as a list of lines in a displayed formula, `$$#(f.subs({ x: 2 }).steps()) \neq 0$$`, not `tex.steps`.
- A component that waits for something of its own, as a page's `Step` for the saved answer and `Exam` for who is signed in,
  has its own `Boundary`, so that the page around it shows meanwhile; one that waits for nothing leaves it to its caller.
  A `Boundary` says what loads with `loading="Chargement du test"`, beside a spinner, never with bare text,
  and a large block, such as a list or a profile, stands as a `Skeleton` of its layout (`fallback`);
  its errors show `ErrorFallback`, which says what failed and tries again.
  A raw `Loading` is only for what keeps showing while it waits, inline, such as a formula or a mark.
- Reading an async memo waits for it under the nearest `Loading`, never giving an empty value while it loads:
  wrap it in `Show` only when its value itself can be missing (`null`, `undefined`, `false`), never to wait for it.
- A step reads as what it asks and how it guides, for a human:
  a CAS task another step could use (a polynomial's terms, the factors of a product, matching an identity)
  belongs to `expr` in `@learning/core` (`packages/core/src/expr/AGENTS.md`), tested there, not as a helper in the step's file,
  and a feedback is written as its branches with `feedback({ … })` from `@learning/core`,
  each path ending with where the student goes next (`go back`, `move on` or `mistake`; `goBack`, `moveOn` in TypeScript),
  each named branch with the answers that lead to it (`examples`), which `listFeedbackTests` checks;
  a feedback it can't express is one flat `Switch` of cases rather than nested branches.
  Write a feedback's JSX in place, never through functions that return JSX;
  a chain several branches share becomes a `fragment`, last in the feedback, which reads the exercise's values and, between braces, what each `use` gives it
  (`use compareSides { side: 'AB' }`), or, when several exercises share it, outside them, listing all it reads, other JSX they share a component at module level.
- A remediation helps where the mistake is, and asks what the student got wrong, not what comes before it:
  a student who forgets the inside of `\sin(3x)` can likely differentiate `3x`,
  so the help asks the chain rule on `\sin(3x)` in one step, a box for each factor (`ChainRule`),
  rather than the derivative of `3x` first.
  It goes down to a part only after the student gets that part wrong.
- Students' answers are saved with each step's data as its schema reads it (its props, except those wrapped in `omitFromJSON`), skill and inputs,
  and every saved row is read through the step's current schema again,
  with the step's `name` and version (`packages/core/src/exercise/migrate.ts`).
  A transform that only fills in what follows from the saved data is safe, as `Factor`'s and `Root`'s `variable`:
  an old row reads as a new one.
  Renaming, removing or reinterpreting a field or an input, or making one required,
  adds a migration to the step's `migrations`, a pure function from what the previous version saved to what this one saves:
  each row records its version, and is migrated whenever it is read.
  A migration that changes what is right is marked `changesGrade`, and the course's teachers regrade the answers (« Recorriger »).
  A derived step has its own `name` and `migrations`: one whose base step's inputs change needs a migration too.
  Every step of `packages/exercises` has a `name`, its path and export (`math/algebra/Factor`), saved with its answers:
  never change it. An answer saved under another name is to another exercise, which a page put in its place:
  the student finds the new question, and the old answer is kept apart, deleted.
  A course's own step may have one too, `<course>/<file>/<export>`.
  `packages/exercises/saved.test.ts` checks the migrations: outside CI, each run of the package's tests adds the answers they save
  to `saved-answers.json` (commit it with the change), with their version, and every answer there must still parse
  and get the same grade, unless a migration since changes what is right. Its rows are never removed.
  An answer whose question its page completes (props in `omitFromJSON`, such as a multiple choice's choices) is left out.
  The database is still purged at the start of each academic year.
- A skill's id in `packages/skills` and a question's id in a bank (`defineQuestion`) are saved with answers: never change them, and namespace new ones.
- What is saved must reproduce the question:
  `createDerivedStep`'s data function and a bank question's `render` are pure,
  and `generate` draws only from the `random` it receives.
- Python exercises are `PythonCode` steps tested with `expect`;
  `Matplotlib` and `PythonFunction` are deprecated, kept for the answers saved under their names.
  A wrong answer's feedback names its mistake: give the exercise's frequent ones, the most frequent first,
  each what the coach says, keyed to the wrong answer that makes it, written as the right one is,
  in the `mistakes` of the check of that value (`toEqualThatOf(model, { mistakes })`, `toShow`, `toBehaveLike`, `matplotlib.plot`);
  a mistake read in the code itself, a cause, goes in the step's `mistakes`, a check of `code`
  (helpers in `packages/exercises/python/mistakes.ts`): `code.toMatch` leaves out comments and strings.
  The code a model and its mistakes start with goes once in `given`, and a call to `toBehaveLike` is written as Python.
  `bun run test:solutions` gives each wrong program as the student's code, and fails unless the coach names its mistake.
  Write their Python, models and starting code included, as ``dedent /* python */ `…` `` (`dedent` from `es-toolkit/string`),
  not as a string with `\n`: VS Code then highlights it as Python.
  Code of a single line goes without `dedent`, which needs lines of its own: ``/* python */ `print(42)` ``.
  ESLint (`eslint/code-language.js`) reports starting codes, solutions, models and highlighted code written otherwise,
  and `bun run lint` rewrites most; an expression of one line given to `expect` may stay a string (`expect.with('f(2)')`).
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
- Name an input as what the student gave, which may be wrong, never as the right value:
  `attempt` for a step's only input, `attemptX`, `attemptFactor`… for several, never `norm` or `length`.
- An answer that can't be graded because it hasn't the form the question asks for,
  such as a fraction where a polynomial is asked, is refused in the input's schema, not in `grade`:
  `require attempt.isEquation()` and its message below it in an `inputs` block,
  `field('expr').require((attempt) => attempt.isEquation(), 'message')` in TypeScript (`requireAsync` for a check that asks the CAS),
  whose message the student sees until it holds; the check may ask the CAS.
  A form that is what the exercise evaluates, such as `Factor`'s `isFactored`, stays in `grade`,
  so that a wrong answer is saved and remediated.
  Such checks see the answer only, and validate new answers, not saved ones.
  A check several steps need becomes a word of `schemas`, as `'polynomial'` is.
- What a page leaves out of a step's data, such as a variable or whether to draw a figure, is filled in once by its schema
  (a field's default, `figure: boolean = [A, B].every(drawable)` in a `data` block, `.default` of `data()` in TypeScript,
  or `variable of f`, `variableOf('f')`), as `Factor`'s and `Root`'s data do.
  The `data` block of a `.step` file and `data()` from `@learning/core` say the same things in the same order:
  keep them so, and give a new concept of one a form in the other, unless TypeScript's types can't express it.
  What the step computes from its data for its question, such as the expected answer or the points an arrow joins,
  is a value (`expected = …` in a `.step` file, an `asked` value of `compute` in TypeScript), declared beside what reads it, not a transform hidden in the schema,
  and never recomputed wherever it is used.

## Grading reports

Teachers regrade saved answers with a step's current `grade`, and students report a wrong grade
(`packages/core/src/exercise/AGENTS.md`): so a bank's questions must stay told apart by their saved data (`kind`).

## Skills

`packages/skills` holds the graph of skills that every course shares (`packages/skills/AGENTS.md`);
a skill's id is saved with every answer, so never change it.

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

## SymAPI

`expr` in `@learning/core` asks SymAPI (`apps/symapi`, FastAPI and sympy) whatever Compute Engine can't decide
(`packages/core/src/expr/local.ts` tries it first for an equality, an expansion and a polynomial's derivative).
Tests ask the SymAPI that is running, at `SYMAPI_URL` (the root `.env`):
the dev container runs it, and on the host it answers on port 8088.
CI starts the same commit's SymAPI for the tests,
so that a change to SymAPI that breaks an exercise fails that exercise's tests in the same pull request:
SymAPI and the site are deployed together, from one commit.
A package whose tests ask SymAPI preloads `packages/core/test.setup.ts`, which sends them there.
A remediation is tested as a script of the conversation, `test(title, conversation(exercise, turns))`
with `conversation` from `@learning/core/testing`, one line per turn (`answers`, `shows`, `asks`, `refuses`, `ends`);
it waits for SymAPI between turns, so that each turn sees the answers to the requests of the one before.

## Chemistry and physics

`formula` and `reaction` in `@learning/core` read, compare, balance and diagnose chemistry,
and `expr` checks dimensions and diagnoses wrong numbers (`packages/core/src/chem/AGENTS.md`).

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

French text also uses inclusive writing, with a middle dot (U+00B7), for anyone it names or addresses,
in the interface as in the courses: `les enseignant·es`, `un·e étudiant·e`, `connecté·e`, never the masculine alone.
ESLint (`eslint/inclusive-writing.js`) reports the most frequent nouns only:
make the articles, adjectives and participles that agree with them inclusive yourself.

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
A flex or grid item doesn't shrink below its content, so one wide figure or line of code widens the whole page on a phone:
name the single column of a grid that stacks there (`grid-cols-1 md:grid-cols-2`), and give a flex item that holds such content `min-w-0`;
`apps/ecam/e2e/mobile.test.ts` checks every page on a phone.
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
`bun run test:hydration` in `apps/ecam` hydrates every page in Chrome and fails on such a report (`apps/ecam/e2e/AGENTS.md`).

- Steps and sequences render in the browser only (`ClientOnly`, which the server renders as a placeholder),
  and, in a `Page`, only once their placeholder comes within a screen of the viewport (`whenNear`),
  as do the outputs of runnable code: a long page would otherwise build all of them before it shows anything.
  The placeholder carries the exercise's anchor id; an address with a hash, printing and `PageRecorder` render them all at once.
- Whatever needs a browser (Pyodide, Monaco, CodeMirror, MathLive) renders there only: wrap a module of its own in `clientOnly` from `@solidjs/web`,
  `clientOnly(() => import('./Monaco'))`, and start that module with `import 'client-only'`.
  The server's build leaves out what `clientOnly` loads (`clientOnlyLoaders` in `apps/ecam/vite.config.ts`),
  and fails on a module marked `client-only` that it still reaches.
- The server's build registers a module's server functions (`'use server'`) by importing it for its side effects:
  a package that lists its `sideEffects` lists `*.remote.ts` there,
  or a module that only the browser imports, such as the playground's, answers as unknown in production only.
  What the server's bundle leaves out, such as a native module (satteri), is a dependency of `apps/ecam`,
  the only one whose dependencies the server's image installs.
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

## Content-Security-Policy

`apps/ecam/csp.ts` lists the sites that pages may load from or send data to, on the production and development servers.
A component that needs another one, such as an embedded tool, adds it to the directive it needs, never `https:` or `*`:
the list keeps a script that reached a page from sending elsewhere what it reads there.
An image, a font or a script of another site goes in the repository instead.

## End-to-end tests

`apps/ecam/e2e` drives the site in Chrome, and in Safari's engine, with Playwright, as students and teachers do (`bun run test:e2e` in `apps/ecam`):
its rules, and those of the hydration test, are in `apps/ecam/e2e/AGENTS.md`.
