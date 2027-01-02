---
name: new-step
description: Create or change an exercise (a step), a randomised question bank, or a Python exercise on the learning platform. Use whenever a request asks for an exercise, a question, a quiz, a step, a question for `createQuestionBank`, or a Python exercise, in English or French ("crée un exercice", "ajoute une question"), and before changing what an existing step saves.
---

# Creating an exercise step

The rules in `AGENTS.md` ("Exercise steps", "SymAPI", "French typography") always apply;
this is the procedure that follows them.
Read those sections first if they are not in context.

## 1. Pin down the exercise

Before writing code, know:

- the data that changes from one question to the next (they become the step's props, and are saved);
- what counts as a right answer, including equivalent forms;
- the frequent mistakes, and what the feedback or a follow-up question should say for each;
- the page that will use it.

Ask the teacher for whatever the request leaves out.

## 2. Choose how to build it

1. **An existing step fits** (`Simple`, `MultipleChoice`, `Factor`, `PythonCode`, …):
   derive it with `createDerivedStep(Base, { schema, data: (data) => baseProps, ...overrides })`.
   `data` maps the new step's props to the base step's;
   only the new props are saved, so it must be pure.
   Any other prop given beside them replaces that part of the base, such as `feedback` or `children`.
   Example: `step PythagorasTheorem from MultipleChoice` in `packages/exercises/math/geometry/Pythagoras.step`.
   Derive because it fits, not because it can be done:
   if the derivation needs several patches to bend the base into shape, `createStep` is clearer.
   It's a judgment call: when the teacher prefers `createStep`, use it, without arguing for derivation.
2. **Otherwise**: `createStep({ skill, schema: { data, inputs }, prompt, grade, feedback })`.
   Example: `packages/exercises/math/algebra/Expand.tsx`.
   `skill` is the id of the skill it practises in `packages/skills`,
   or a function of the data that finds it, as `Factor`'s does (see "Skills" in AGENTS.md);
   when no skill fits, add one to the graph.
3. **Randomised questions**: `defineQuestion(id, { skill, step, generate, render })`
   for each kind of question, then `createQuestionBank(...questions)`.
   `skill` is an id of `packages/skills`, or a function of the parameters written after `generate`.
   Example: `content/MN1M/exam/_integration.tsx`.
   `generate` draws only from the `random` it receives; `render` is pure;
   with `MultipleChoice`, return `answer` rather than `grade`.
4. **Python**: a `PythonCode` step, or one derived from it.
   A Python exercise that a page asks once is a ` ```exercise Name from PythonCode ` block of that page, or an exercise of its sequence block,
   its checks written in words (`f(2) returns 4`, `plots np.sin(x) on [0, 2]`, `code calls np.arange`) and its model answer as plain Python
   (`content/doc/steps/files.mdx`, "Dans la page", and `content/doc/code/index.mdx`).
   In TypeScript, it is tested with `tests={(expect) => ({ 'description': expect.toShow(42) })}`.
   Write Python, `initialCode` and models included, as ``dedent /* python */ `…` `` from `es-toolkit/string`,
   so that VS Code highlights it, with `pass` in an empty body: the starting code runs at once.
   A backslash of the Python is written twice (`print("a\\nb")`): `dedent` processes escapes.
   Prefer what students can't trip on: `toShow` and `output()` accept a printed answer,
   `function(name).toBehaveLike(model, calls)` tests a function on several inputs, each call written as Python (`'moyenne([2, 4, 6])'`),
   a list of arguments only for data JavaScript holds (a graph),
   `function(name).toPass(checker, calls)` when several answers are right (any shortest path, any valid order),
   `code.toCall`/`toUse`/`toImport` read the syntax, and `code.toMatch` the code without its comments and strings,
   `matplotlib.axesNamed()` both axes' names,
   and `withInput(…)` feeds `input()`.
   Test only what the prompt asks: no « numpy est importé » or « s'exécute sans erreur » beside a check of the value,
   which the coach already explains and which refuses right answers (`from numpy import sqrt`).
   The full list, for teachers, is `content/doc/code/index.mdx`.
   Never the deprecated `Matplotlib` or `PythonFunction`.
   Give its frequent mistakes, from the most frequent, each what the coach says keyed to the wrong answer that makes it,
   in the settings of the check that reads that answer, written as its right answer is:
   `toEqualThatOf(model, { mistakes: { '…': wrongProgram } })`, `toShow(42, { mistakes: { '…': 24 } })`,
   `toBehaveLike(model, calls, { mistakes: { '…': wrongModel } })`, `matplotlib.plot(fn, a, b, { mistakes: { '…': wrongFn } })`.
   A mistake that gives the right answer with the exercise's data is skipped, so no guard is needed.
   The code a model and its mistakes start with, such as the data, goes once in `given`: `toEqualThatOf('a @ b', { given, mistakes })`.
   `test:solutions` gives each wrong program (`toEqualThatOf`, `toBehaveLike`) as the student's code,
   and fails when the coach names another (a cause read in the code first, a check before it):
   write each as a student would, `range(5)` and all, not as the shortest program that gives the value.
   A cause read in the code goes in the step's `mistakes={(code) => ({ '…': code.toCall('math.log') })}`;
   the coach names it first, then the failing check's, then those of any exercise (`commonMistakes`),
   or explains the error the code, or a call of a check, raises; a check of the output names code that shows nothing.
   An error with a cause of its own (lists used as vectors, `math` on an array) is explained in `packages/repl/python/explain.ts`, for every exercise.
   A cause several exercises share goes into `packages/exercises/python/mistakes.ts` (`printsInsteadOfReturning`, `plotMistakes`…).
   A check several exercises need goes into `packages/repl/python/expect.ts`,
   with its Python side in `checks.py`.
   Give it a model answer, a `solution` clause of its block or `solution={{ code: dedent /* python */ `…` }}`, written in place,
   as a student would and apart from the tests' model:
   `PAGES_ONLY=<page> bun run test:solutions` in `apps/ecam` grades it (see `AGENTS.md`).

Never a function component that takes props and passes them to a step (see `AGENTS.md`):
a model used with different data is a step of its own, made with `createStep` or `createDerivedStep`.
An exercise that appears once is the step itself, with all its props, `id` included:
in its page, short JSX, or an ` ```exercise Name from Base ` block when its props hold code, checks or prose,
and, in a sequence, an exercise of its ` ```sequence ` block, `Calculator` and its props indented below, without a name
(`content/doc/exercises/index.mdx`, "Les séquences").
A step of its own that only one page asks may be a ` ```step Name ` block of that page, where it shows (section 5).

## 3. Choose where it goes

- In `packages/exercises`, filed by subject (`math/algebra`, `numerical`, `python`, …)
  and added to the package's `exports`,
  when it could teach more than this page: a skill also taught elsewhere.
  It then takes everything as props and never names a course.
- In the page's `_` file for its topic, beside that topic's figures and data, when it belongs to that page's content or story:
  a page `limits.mdx` with nothing beside it first becomes `limits/index.mdx`, at the same address
  ("Where code goes" in `content/AGENTS.md`); an older page with a sibling `limits.exercises.tsx` keeps using it.
- When unsure, ask.

Declare it at module level with `export const`, then use it from the MDX page as a one-line component:
`import { Tangent } from './_tangent'`, `<Tangent id="tangente-1" f="x^2" a="1" />`.

## 4. Changing an existing step

If students may already have answered it,
what it saved must still parse with its schema and mean the same.
A transform that only fills in what follows from the saved data is safe, as `Factor`'s `variable`.
Renaming, removing or reinterpreting a field or input, or making one required,
adds a migration to the step's `migrations`: a pure function from what the previous version saved, as JSON,
to what the new one saves. Each answer records its version and is migrated whenever it is read.
Mark one `{ migrate, changesGrade: true }` when it changes what is right,
and tell the teacher to regrade the step's answers (« Recorriger »).
A step derived with `createDerivedStep` has its own `name` and `migrations`:
when its base step's inputs change, it needs a migration too.
A new step of `packages/exercises` gets a `name`, its path and export (`math/algebra/Factor`), which never changes:
`names.test.ts` checks every step has its own.

## 5. Write it

- A step with a `prompt`, a `grade` and a `feedback()` of cases may be written as a `.step` file
  (`packages/step`, `content/doc/steps`), as `AxisLength.step` is:
  its expressions read the flat scope by name, and its prose is a page's, but for values, `#` as in Typst: `$#names =$`, `#(a + b)`;
  the answer's line places an input's box as its name in brackets, `attempt $AB =$ [attempt]`.
  Name values for a teacher who reads the file, not a programmer:
  a helper that needs the whole scope takes the name the step gives it, `data PythagorasData as triangle`, then `computeSquare(triangle)`,
  or, better, the fields it reads, `listParts(part, variable)`, never `scope`.
  A feedback is code read in order: `say`, `show`, `ask Step {…} as x`, `use fragment { … }`, `each x in …`,
  and branches, `if [name] condition`, `else if [name] …`, `else [name]`, the first that holds played, an optional step being an `if` alone;
  `if arrow = arrowToDraw(components, figure)` holds only when the value exists, which its steps then read.
  Every path ends with one closing command, which nothing follows:
  `go back` (to the question, asked again), `move on` (what follows the step),
  or `mistake` (the question again, for a frequent mistake, recognised in the final question once right).
  A step asked `as rule` also says whether a wrong answer came first, `if rule needed help` (`rule.neededHelp` in TypeScript), never how many.
  `ask` is the only way down: a step may ask itself about other data, `ask Factor { expr: factor }`, then `go back`.
  A frequent mistake is a named branch, `if [reversed] attempt == a - b`: its steps, then `mistake`, with its `description` and `tip` below it.
  A branch reads the one the previous answer took, `previous is name`,
  and the mistake this answer comes from, `mistake`, with its values (`mistake.part`), tested by `mistake is name`:
  write what the student meets first, first: the hint under `if previous is not name`, then, below `else`, the help for a slip that comes back
  (`previous is not mistake` when any other mistake before calls for that help too); a second near miss gets the construction, in a first branch,
  `if [stuck] mistake again`, any frequent mistake after another.
  A step only its page asks may be written in the page, as a ` ```step SineDerivative ` block where it shows,
  its clauses from the first column, saved under its name in kebab case or the block's `id="…"`, or, in a `<Sequence>`, under the sequence's;
  it reads the page's imports, declares below its clauses the steps, fragments and texts its step uses (`step Inner` from the first column),
  and leaves out `data` when it has none,
  and `inputs` when it asks for one expression, `attempt: expr`, whose box then follows the prompt.
  In its code, as in a `.step` file's, a formula is a value: `attempt == $\cos(3x)$`, `example { attempt: $\cos(3x)$ }`;
  `#` puts a value in it, except in an example: `f = $\sin(#a x)$`.
  Its operators compute on expressions, vectors and quantities as on numbers: `attempt == a - b`, `attempt != 0`, `a < b`, `(B - A).norm()`, `a ** 2`, `u @ v` for the dot product;
  a quantity is written `30 km`, `3 000 m` or `9.81 m/s^2`, without importing `quantity`, in an example too;
  a tolerance ends a comparison, `attempt == expected ± 0.01`, or `± 1%` of the expected value;
  write them rather than `isEqual`, `add` or `multiply`, kept for TypeScript, such as below `helpers`,
  and compare a choice or a code with `is`, its name without quotes, `technique is parts`, `issue?.code is not sign`;
  a choice whose right option depends on the data is graded in one line, `attempt is dependent if areDependent else independent`, never with `grade`'s `if` block.
  A condition is written in words, `and`, `or`, `not`, `is missing`, `is not missing`, never `&&`, `||`, `!`, `===` or `undefined`,
  which stay TypeScript's, below `helpers` and in TypeScript steps.
  The mistakes a calculation recognises go below `with { part } from diagnoseDerivative(f, attempt, variable)`, each `case trig-sign` and its lines, which read `$#part$`,
  and which end with `mistake`, or `go back` for one the final question shouldn't offer
  (`with diagnose(…)` when nothing is read). A diagnosis returns one list, of the mistakes the question allows, `{ name, made, data }`,
  `made` saying whether this answer comes from it, and `data` what the coach's words read, an object whose fields the braces take (`{ part: place }` renames one),
  or, in an exercise's own helper, a single value named whole, `with total from diagnose(attempt)`; a mistake may have fields the others lack (`Diagnosis` in `@learning/core`; `diagnoseDerivative` and `diagnoseAntiderivative` give one):
  the others are only offered by the final question. Never write a function of a mistake's name, nor a cache: the feedback computes the list once per answer.
  A mistake that several steps share whole, its test and its words, is an object of the helpers, `if [lengths] from distanceMistakes.lengthsAdded`, closed by `mistake`;
  the lines of a calculation show in a displayed formula, `$$#(attempt.expand().steps())$$`, what follows the list after its last line.
  Pages and other steps import the `.step` file itself (`./AxisLength.step`), which Vite and the tests compile as they load it
  (`packages/step/vite.ts`, `bun.ts`), and `@learning/exercises` exports it with the `.step.tsx` as its `types`.
  That `.step.tsx` beside it is for the editor's TypeScript and ESLint only, and git ignores it:
  `bun run steps` writes it (VS Code's extension, whenever a `.step` file changes, and `bun run lint`, first); never commit or edit it.
  `bun run typecheck` checks `.step` files themselves, through Volar (`packages/step/src/volar.ts`), as VS Code does while they are edited;
  hover a keyword in VS Code for what it does (`packages/step/src/keywords.ts`, which documents every keyword: add a new one there).
  A keyword's documentation is in English, short, for a teacher who neither knows the platform nor programs:
  it describes the keyword in general, and a name of a particular exercise appears only after "for example";
  it says who reads whatever the keyword names (a page, the tests, another step),
  and gives what one example compiles to, which `keywords.test.ts` checks against a file of `keywordExamples.ts`.
  Its data is a `data` block, one field a line, `A: point`, `unit: 'degrees' | 'radians' = 'degrees'`, `figure?: boolean`,
  `variable: variable of f`, `unsaved calculate: jsx`, then `require …` with the teacher's message below it and `complete helper`;
  data several steps share is a top-level `data Points`, which a step extends with `...Points` on its first line, and `default figure = …` there.
  Its inputs are an `inputs` block of the same fields, each kind bringing its field (`expr` a math field, `choice` buttons, its options below it, `key: label`),
  with `require …` below an input for a form the student must give, its message below it, and `code: string = initialCode` for a starting value;
  a field of the prompt's own takes its input with `bind="attempt"` (`ctx.bind('attempt')` in TypeScript), never through `draft`.
  Each block exports its schema and type (`AxisLengthData`); in TypeScript, the same data is `data({ … })` with `field`, `variableOf`, `unsaved`,
  `.default`, `.require`, `.complete` and `.extend` from `@learning/core`, which the block compiles to: write TypeScript steps with them too.
  What the language has no clause for stays TypeScript, in the same file:
  imports at the top, and the step's functions, the schemas a block can't write (a union of shapes) and components below a `helpers` line, after the steps,
  never in a file of their own (no `X.helpers.tsx`); another step imports them from `./X.step`.
  A teacher reads a helper through its doc comment, which VS Code shows on hover where the step calls it:
  say what it computes in the lesson's words, with an example (`7` and `-1` for `(3 ; -4)`), never how (no `null`, promise or schema).
  ESLint reads a compiled file's helpers only (`eslint/step-helpers.js`) and fixes nothing there: fix the `.step` by hand.
  `correct` under `feedback` gives what follows a right answer, `say` for the coach's words and `show` for a worked solution or a figure below its bubble, or `if condition` and these lines; another exercise goes in `next`.
  A `prompt` writes lists, `- item`, and repeats its lines with `each m in orders`.
  A feedback writes `answer`, `accept`, `exampleData`, `example`, its values and the final question `question` above what the coach does, which the compiler checks.
  A branch says first what it is, `possible if` and `example`, then its values (`part = f`), then what the coach does, in the order the student meets it: the compiler refuses the first ones written lower.
  A `fragment` goes last in the feedback whose branches share it: it reads the exercise's values,
  and lists between braces only what changes from one use to another, `fragment compareSides { side }`, given by `use compareSides { side: 'AB' }`;
  a value of a branch (`part = f`) is given so too.
  One that several exercises share goes outside them and lists all it reads, which each `use` gives as `ask` gives its data: `use eachTerm { terms, variable }`.
  Only one that another file uses has a type after its braces, `fragment techniqueScaffold { expr, variable }: Integrand`,
  the name of a `data` block, which is also a type, or of a type of the helpers with a doc comment, never a TypeScript expression.
  Steps may ask each other, and themselves, in one file or several, with no type to write:
  in TypeScript, write what `steps` returns, `steps: (f): FeedbackEnd => …`, or a step that asks one which asks it loses its type.
  A `grade` joins its checks with `and`, and chooses its verdict with `if`, `else if` and `else` below it, never nested `? :`.
  What several branches say goes in a `text` after the steps, `text squareHint(side)`, said by `say #squareHint(missingSide)` alone on its line: prose, never a string or a component of the helpers, unless another file says it too.
- Prompts and feedback are French prose: no-break spaces before `:` (U+00A0) and `? ! ;` (U+202F),
  written `{'\u00a0'}` and `{'\u202f'}` in JSX text, as Solid's compiler drops literal ones,
  and as the characters themselves in strings; not inside `tex` or code.
- Formulas with braces go through `` tex`…` ``.
- An integral in a sentence is written in display style, `` tex`\displaystyle \int …` ``, as is one beside a field;
  `` tex.display`…` `` for a formula on its own line.
- In `feedback`, `<ctx.Self />` asks the same question again;
  other steps inside it build the remediation (`content/doc/feedback`).
  Its props replace the step's, `data` included: `<ctx.Self data={{ expr: factor }}>` asks it about other data
  (`Factor`'s nested factoring), and its children follow once that is answered.
- What a step computes, above all what it asks SymAPI, is `compute`, a chain of named values:
  `compute: (v) => v.asked('found', ({ expr }) => …).answered('equal', ({ expr, attempt }) => …)`.
  Each function receives one flat scope: the data's fields, the inputs for `answered`, and the values declared before it.
  `asked` values read the data, as soon as the question shows, and `prompt`, `help` and `skill` read them as `ctx.computed`;
  `answered` values also read the answer, which they always have, and `grade` and `feedback` read them all, but a mistake's `when` reads only `asked` values.
  The types refuse a value that reads one declared after it, the answer in an `asked` value,
  and a name already in the scope (a data field, an input, an earlier value): rename the value, never a saved field.
  Values that read nothing of each other are computed at once; one that fails, fails the others that read it:
  a value that may fail says so itself, `.then((d) => d, () => null)`, and its type shows `null`.
  What `grade` and `feedback` both need is computed once as a value, never in `grade` and again in a memo of the feedback.
  The types are exact: never `!` or `?.` on `ctx.computed`, which would hide a mistake.
  Place `compute` right after `schema`, and write `prompt`, `grade` and `feedback` in place, as arrows or calls:
  a function declared elsewhere goes through an arrow, `feedback: (ctx) => PartsFeedback(ctx)`,
  or TypeScript checks it before it knows the values, and finds none.
  `createStep` caches each moment (`query`), so the grade and the feedback compute them once.
  The flat scope hides what the module names alike, as a data field `expr` hides `expr()` from `@learning/core`:
  what a function of the scope parses from fixed LaTeX, such as an identity, is a constant of the module,
  `const differenceOfSquares = expr('a^2 - b^2')`, parsed once, never `expr()` inside it;
  where it must parse what it computes, import it under another name (`import { expr as parse }`).
  What only a wrong answer's remediation needs stays a memo in the feedback: `answered` runs for right answers too.
  A multiple choice whose choices come from the data computes them in `asked` and saves the chosen value
  (an expression), not its place among them (`ChooseU`).
- `help` is what the student may ask for before answering, with a button « Aide »,
  such as `u` as a multiple choice in `Substitution`: asking for it counts against mastery, as a mistake.
  In a `.step` file, it is a `help` block between `prompt` and `grade`, its steps written as a feedback's
  (`ask ChooseU { expr, variable, technique: 'parts' }`), `help: help((h) => h.ask(…))` in TypeScript:
  it reads the data, never the answer, and nothing closes it, as the question still waits.
  Its steps' answers aren't saved, and it never asks its own step.
  The tests open it with the data of each of the feedback's examples; a whole conversation starts with `asksHelp(Step)`.
- A feedback remembers the earlier answers to the same question in the conversation, `ctx.attempts`,
  the first first, each with its `inputs`, `correct`, and the `note` the feedback gave it when asking again,
  `<ctx.Self note="near" />`: write « the second time… » from it, never with a context of your own.
- Read `ctx.data`, `ctx.inputs` and `ctx.correct` where they are used, in the JSX:
  they are reactive getters, and destructuring them freezes them.
- Let the schema do the work before writing a function:
  what the page leaves out of the data, such as a variable, is filled in once by its field's default or `variable of` (`Root`'s data),
  and what the step computes from the data for its question, such as its expected answer, is an `asked` value
  (`expected = …` in a `.step` file, `VectorNorm.step`, which the compiler computes once the answer is given if it reads it), rather than recomputed in `prompt`, `grade` and `feedback`,
  and never through a row of one-line helpers that each hand a piece of the data to `expr`;
  a type or check several steps need becomes a word of `schemas` (`'polynomial'`, `'point'`),
  even when those steps share a file, as the objects of a domain (points, vectors) will serve its other steps,
  and an answer of the wrong form is refused by its input's schema ("Exercise steps" in `AGENTS.md`).
- Mathematics goes through the CAS (`expr`, and SymAPI for what Compute Engine can't decide):
  never hand-written arithmetic on coefficients, and never assume the variable is `x`,
  nor that the expression has no other symbol (parameters).
  Look in `expr` before writing a helper: converting angles (`toDegrees`, `toRadians`),
  checking a rounding (`isRoundingOf`), and telling a wrong number's mistake (`diagnose`),
  whose `suspects` are the values the exercise's own frequent mistakes give,
  with the `tolerance` of the answer's rounding.
  A computation another step could need goes there, tested, rather than in the step.
- Write numbers as the page does: `tex` writes the decimals of its values with the page's notation
  (a comma in French, from `Meta`'s `lang`), so pass a number or an expression, never a hand-formatted string;
  a statement's rounding reads `describeRounding(decimals)`.
- Feedback starts from the student's answer, rather than restating the definition or the method, and is short:
  show what the answer gives (`Quotient` expands the product, `CommonFactor` writes the factoring)
  and point at the part to look at, preferably with a short question the student can answer by looking.
  The method itself belongs on the skill's page (`/skills/<id>`), not in a feedback.
- Highlight that part of a formula with `\underbrace{…}`, without a label under it, never with a colour:
  it reads the same in black and white and for colour-blind students.
- A remediation, as the teachers agreed in reviewing geometry.
  A step writes its feedback with `feedback({ answer, steps: (f) => … })`
  (`feedback` from `@learning/core`, `content/doc/feedback`), as the steps of `packages/exercises` that remediate do,
  or, better, in a `.step` file, whose `feedback` compiles to it.
  A data field and an input never share a name, which `feedback` refuses: the input would hide the field in the scope.
  Every function of a branch reads one flat scope, the data, the inputs and the step's values by name,
  with `previous` (the branch the previous answer took) and `mistake` (the frequent mistake this answer comes from).
  - The chain says (`.say`), shows (`.show`), asks (`.ask(Step, data, 'name')`, `'name'` binding its inputs and values for what follows; `.askSelf(data)` for the step itself),
    uses a fragment (`.use(fragment, data)`, which reads only what `data` returns), repeats (`.each('item', list, body)`) and chooses (`.choose([…])`, then what follows);
    `.cases([…])` is a last choice whose branches all close, the last without `when`.
  - Every path closes, which TypeScript checks: `.goBack()`, `.moveOn()` for a correction only read,
    or `.mistake()` in a named branch with `when`, `description` and `tip`: a frequent mistake.
    Those need the right answer in `answer`, as the step's inputs: each `when` reads only the data, the `asked` values and the inputs,
    since it also runs on the right answer, which a mistake offered must not give.
    The first mistake the answer comes from is `mistake`, so a mistake of form that other mistakes also give comes first.
  - `question` writes the final question about the first answer, once per exercise; it has a default.
  - A branch starts with what it waits for, `b.when('value')` or `b.when('found', ({ chosen }) => chosen.found)`,
    and what it computes, `b.withValues((scope) => ({ part }))`.
  - Rarer, when a branch needs it:
    `compute`, the values only the feedback needs, computed after a wrong answer only
    (a mistake's `when` reads them too: on the right answer, which it is also tried on, they are computed for it);
    a mistake's `possible`, whether it can happen with these data.
  - Every named branch gives `examples`, the data and the answer as typed, which must lead to it, and `previous` when it reads it:
    `listFeedbackTests(Step)` checks each without rendering, then plays it and checks the page shows that branch.
    `accept` are right answers written otherwise than the expected one, which the step must accept.
    They stay out of the browser's build.
    Everything the coach says is a string, shown as it is, or a function of the scope returning JSX.
    A step that needs none of it writes its `feedback` itself.
  - Scaffold the right solution first, then have the student name the mistake.
    Naming a mistake is worth little to a student who can't yet solve the problem: they would guess.
    So the remediation sorts the answer three ways:
    - Only its form is wrong (a rounding, too far or too early, an approximation where the exact value is asked,
      the calculator in the other unit): the coach names it in a few words, then asks again.
      Students see nothing wrong in rounding and would not guess it; no scaffold fixes a calculator's mode.
    - A near miss (the square root forgotten or negative, a subtraction the wrong way, the ratio for the angle):
      a hint that points at the slip without naming it
      (« Ta réponse est-elle AB, ou AB² ? », « Une longueur peut-elle être négative ? »),
      then one more try, and once right the final question.
      A second near miss in a row goes to the scaffold rather than to the same hint (`if [stuck] mistake again`).
    - Anything else: the student builds the right solution step by step, each step with its own remediation,
      then answers the question again. One path, the whole solution, whatever the diagnosis:
      `CoordinatePythagoras` has the right angle's vertex placed, the two sides computed, then `Pythagoras`.
      Skip only what the data already show (a triangle drawn, its sides labelled).
      Once the question is answered right, the final question asks which frequent mistake the first answer came from,
      « Tu avais d'abord trouvé AB = 7. D'où venait cette réponse ? » (`question`), when one gives it.
      A wrong pick is corrected in one line, which quotes the right label;
      after either pick, the coach gives the `tip` of the mistake the answer came from, and the exercise ends.
      Only the exercise asks it: a step of another one's scaffold, such as `AxisLength` in `CoordinatePythagoras`'s,
      is corrected there without it, so that an exercise asks it once, about what it asked.
      Those the answer comes from are all right,
      and one whose `when` holds for the right answer is never offered: with these data, it is no mistake.
      A mistake that gives several answers, some of which may be right, uses `gives(answer, values, { except, error })`,
      which also compares a rounded answer within the rounding.
  - Name a mistake as the student made it, then advise to see it in the exercise's domain.
    The scaffold has taught the geometry; the student who got it wrong worked on a formula,
    so the mistakes offered are what they computed: `CoordinatePythagoras` offers « J'ai calculé (−3)² = −9 »
    and « J'ai additionné des coordonnées au lieu de les soustraire »,
    `RightTriangleAngle` « J'ai confondu le côté opposé et le côté adjacent ».
    Only four are offered: order them from the most frequent.
    Then the tip: a habit or a check that would have caught the mistake next time, in one sentence,
    never the label said again (« Une longueur est toujours positive » after « J'ai gardé la racine négative » teaches nothing):
    `tip: "Dessiner le triangle t'aidera à éviter les erreurs de signe."`,
    or a check of the result, `sizeCheck` after a square or a negative length.
    Mistakes caught by the same habit share their tip; a mistake without a useful one has none.
    A string is shown as written, dollars included: math goes in a function,
    `label: () => <>J'ai calculé {tex`(-3)^2 = -9`}</>`.
  - The scaffold asks for what the answer should come from (the theorem, the formula, the equation)
    and diagnoses that, rather than tell what is wrong with the answer:
    `Pythagoras` asks for the theorem (`PythagorasEquation`), then the square of the side (`PythagorasSquare`).
  - Accept whatever shows the understanding asked:
    the theorem in the names of the sides or with the known lengths put in (`3^2 + 4^2 = c^2`), rearranged or not.
  - Every step a remediation shows is self-contained: its prompt shows the figure, the points or the equation it needs,
    even when the original question showed them, which a long remediation leaves far above:
    the student must never scroll up to answer.
    `PythagorasEquation` and `PythagorasSquare` draw the triangle, and `PythagorasSquare` states the theorem in its sides' names;
    a `MultipleChoice` puts the figure in its `prompt`. A `Coach` line before a step doesn't count: the step must stand alone.
  - A question is answered by the very step that follows it.
    A choice is a `MultipleChoice` whose `prompt` is the question (« Quel côté est opposé à l'angle droit ? »),
    never a `Coach` that asks something before another step; a `MultipleChoice` refuses an empty prompt.
  - A `<Coach>` comes before every step a remediation shows, the question asked again included, even for one word.
    It says in a few plain words what comes next (« Construisons le triangle. », « Puis l'autre côté. »),
    without an opener such as « Presque ! » or « Pas tout à fait. », which adds nothing,
    never the step's question, which its prompt says, nor the answer, which the student would only copy,
    nor the method: how to find a side belongs in the remediation of the step that asks for it, after a wrong side
    (« Sur l'axe des ordonnées, A est en 2 et C en 6. »), not before every student tries it.
    What `next` shows follows a wrong answer as well as a right one: its message must read right after both
    (« Puis l'autre côté. », not « Exactement : … »).
  - A `MultipleChoice` in a remediation corrects a wrong pick in one line, then goes on with `next`
    (`feedback={(choice) => <Show when={!choice.correct}><Coach>…</Coach>{choice.next}</Show>}`): never a dead end.
    Not `allowResubmissions`: options are inherited, so every step after it would take new answers too.
  - `<ctx.Self />` is not a reflex: go on with the step that follows from what was found
    (the theorem, then the square, then the side), and ask the question again only when it is that step.
  - When a figure carries the idea, the student builds it rather than sees it:
    `CoordinatePythagoras` has them place the right angle's vertex (`RightAngleVertex`, a `PointInput`),
    accepts both vertices, and goes on with theirs, through a function as `children`.
  - To show what a result means without a proof, give a figure the student sets going
    (`PythagorasWater`: the water of the squares on the legs fills the hypotenuse's).
    Its coach invites the student to use it (« Clique sur « Verser » et regarde où va l'eau. ») rather than explain it.
- A feedback or a scaffolding uses no notation or word the prompt hasn't introduced:
  name a side `AC`, as the prompt does, not `[AC]`;
  name a difference by what it is (« la différence des abscisses ») rather than with symbols like `x_B - x_A`;
  name a point the student never saw (`C`) by its coordinates before using it;
  and write `c - a`, not `|c - a|`, where only its square counts (`absWhereKnown` in `expr`),
  keeping the absolute value for a length that stands alone and whose sign is unknown.
- A figure that doesn't move is a `Figure` from `@learning/components`, composed of its parts, never SVG written in the step, nor JSXGraph ("Visualizations" in `AGENTS.md`).
- Data that a figure can't show, such as letters as coordinates, is still a valid exercise:
  leave the figure out, and skip the remediation's steps that need it,
  rather than refusing the data in the schema;
  a scaffolding prop that draws, such as `figure`, defaults to whether the data can be drawn.

## 6. Test it

- A package step: a test next to it, like `packages/core/src/exercise/MultipleChoice.test.tsx`,
  that answers right and wrong and checks what is stored.
  When only the grade matters, `grade(Step, data, inputs)` from `@learning/core/testing` gives it without rendering,
  `null` for an answer the page refuses: `expect(await grade(Root, { expr: 'x^2 - 4' }, { attempt: '2' })).toBe(true)`.
  Give it the right answer, then the mistakes students make, each a test named after the mistake
  (`a student who prints nothing is wrong`).
  A `.step` file needs no test file: a step without a `feedback` block, such as one `from PythonCode`, gives its answers itself,
  `exampleData`, `accept` and `refuse` after its clauses, each a program below it or fields between braces,
  and `example` below a `mistake` read in the code, a program that makes it (`packages/exercises/numerical/NewtonRaphson.step`);
  the wrong answers below a `check` are tried with the data of these examples.
  Comment an answer with what the student did wrong when the program doesn't show it.
  Python steps run there with Pyodide in the test's own process (`repl.setup.ts`): write their code as students would,
  `import numpy as np` included where the page asks for it.
- A feedback made by `feedback`: `for (const [title, run] of listFeedbackTests(Step)) test(title, run)`, which tests every case on its examples;
  a `.step` file's are its `example` lines, which `packages/exercises/steps.test.tsx` runs for every `.step` file of the package.
- A remediation: write the conversation as a script, `test(title, conversation(exercise, turns))`
  with `conversation` from `@learning/core/testing`,
  one line per turn, like `packages/core/src/exercise/conversation.test.tsx`,
  rather than checking it in a browser.
  Write the exercise as on a page (`() => <Factor expr="x^2 - 9" />`),
  then only the script's words (`answers`, `shows`, `asks`, `refuses`, `ends`).
  Each answer names the exercise it answers, which is checked, and its fields, by name when there are several:
  `answers(Root, '2')`, `answers(RemarkableIdentity, { a: 'x', b: '3' })`, type-checked against the step's inputs.
  Use `asks` only for a question's text (`asks(Root, '…')`) or a question the script leaves unanswered.
  A multiple choice is answered by a choice's key or its text, `answers(MultipleChoice, "J'ai oublié la racine carrée")`,
  the text when its keys mean nothing, as in a remediation's final question.
  A package whose tests use it preloads `packages/core/src/exercise/test.mocks.tsx` in its `bunfig.toml`, as `packages/exercises` does.
- A question bank: check every question over a few hundred seeds,
  like `content/MN1M/exam/_bank.test.tsx`
  (the answer is among the choices, no `NaN`, `undefined` or `Infinity`).
- Run tests with `--conditions=development` once, to see Solid's diagnostics.
- Tests ask the SymAPI that is running (`SYMAPI_URL`): run them where it runs, the dev container, or on the host while it does.
- A package step's tests add the answers they save to `packages/exercises/saved-answers.json`:
  commit it, so that `saved.test.ts` checks those answers, through the step's migrations, keep their meaning.
- Name each test after what the student or teacher should see, and check that, from the lesson's point of view:
  a test written from what the code does now protects its bugs.

## 7. Finish

- `bun run typecheck` (it covers MDX) and `bun run lint`, which rewrites what the language writes more simply (`packages/step/src/lint.ts`)
  and lists the rest as warnings: settle each, or leave it when the other way reads worse.
- If the change affects what teachers write or see (a new package step, new props),
  update `content/doc` and its live examples (`_demo.tsx`) in the same change.
- Keep the gallery (`content/doc/exercises/catalog`) in step with
  the maths steps of `packages/exercises`:
  it has a page for each folder of `packages/exercises/math` (`geometry.mdx`, examples in `_geometry.tsx`),
  listed on its home page (`index.mdx`) with their steps, and linked to the previous and next one at their foot;
  a step of a new folder gets a new page, added to that list and to those links;
  a new step gets a section, with its import and tag, and examples after a wrong answer and, when it says something then, a right one;
  a changed remediation or feedback updates its examples and the prose that describes them;
  a removed step loses its section.
  Each example is the step inside a `Preview` from `@learning/core`,
  whose `turns` are those of the step's `conversation` script (`answers`, `asksHelp`, from `@learning/core`):
  copy the script's turns, so the gallery shows what the tests check, help included.
  Also update the table of ready-made exercises in `exercises.mdx`, its name linked to its page of the gallery.
- Ask the teacher to try it on the dev server, answering right, then wrong:
  a new step is not done until someone has seen its feedback.
