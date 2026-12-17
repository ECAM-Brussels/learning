# Guidelines for the MA1M course

The course is taught in French:
prompts, feedback and labels are French prose,
with the no-break spaces of the repository's `AGENTS.md` ("French typography").
Students are addressed with « tu ».

The teacher reads and edits this code:
readability comes first, even at the cost of a few repeated lines.
Follow every section below when writing or changing an exercise.

## Before writing

- Prefer what already exists:
  methods of `expr` (`x.add(y)`, `x.subs({ … })`, `x.expand()`, `await x.coefficients('x')` in `compute`, `x.isEqual(y)`, …),
  the steps `Simple` and `MultipleChoice` (`packages/exercises`),
  es-toolkit (`randomInt`, `sample`, `shuffle`, `range`, `sum`).
  Look at how other pages do it (e.g. `diagnostic-test`, `exo-simple`).
- **Ask the teacher first** before creating a step meant for several exercises,
  and before changing shared code (`packages/core`, `packages/components`, `packages/exercises`).
  Say which existing step or function comes closest and what it lacks:
  improving it may serve the whole platform better.
- When in doubt about how to build an exercise, ask.

## Which kind of step

Exercises go in the page's `_topic.tsx` files, never in MDX,
where the editor can't check them:
a page with exercises is a folder, `page/index.mdx`,
with one `_` file per topic beside it (`exo-simple/_exercises.tsx`),
and the MDX page uses each exercise as one line, `<Efficiency id="…" />`.

| The question                                               | Write it as                                                                 |
| ---------------------------------------------------------- | --------------------------------------------------------------------------- |
| a number or an expression to compute                       | `createDerivedStep(Simple, …)`, with `grade` and a worked `feedback`        |
| a multiple choice                                          | `createDerivedStep(MultipleChoice, …)`, with `shuffle: true` and `feedback` |
| a multiple choice asked once, with fixed data              | `<MultipleChoice … shuffle feedback={…} />` in place                        |
| several inputs, feedback using the answer, follow-up steps | `createStep`, with the prompt and its `<Attempt>`, `grade` and `feedback`   |

- A step has no name: its answers are saved with its data and the skill it practises.
  Give it a `skill` from the shared graph (`packages/skills`) when the graph has one for it;
  adding a skill is a change to a package, for a maintainer to review.
- What a step computes from its data (coefficients, a vertex), it computes once,
  in `compute.asked`, and reads as `ctx.computed` in `prompt`, `grade` and `feedback`;
  what it computes from the answer goes in `compute.answered`.
- No step in between (such as a generic "concept check"),
  and no helper component for a piece of feedback:
  each question carries its own feedback.
- When a step resembles an existing one, say in its doc comment what it adds.

## Writing a step

### Data

- Declare numbers and formulas as `'expr'`, and compute with `expr`'s methods;
  use `.N()` only to pass numbers to a figure.
- A step's data is numbers, text or expressions, never JSX, which is not saved:
  the step builds its prompt and feedback from its data.

### Local computation

Compute a value where it is used, in `prompt`, `grade` or `feedback`,
never in a helper at the top of the file:
a reader then sees the whole calculation in one place.

- Inside `feedback`, define small functions such as `const value = () => …`
  and call them in the JSX, so that they read `ctx.data` when it is displayed.
- Use a `v.transform` in the data schema only for a value
  that several of `prompt`, `grade` and `feedback` need,
  and that takes more than a line.
- To write 1x as x and −1x as −x, define in the step
  `const coefficient = (c: number) => (c === 1 ? '' : c === -1 ? '-' : c)`.

### Prompt

Write the question as a sentence, with its formulas inline:

```tsx
prompt: (ctx) => (
  <>
    <p>
      Calcule la dérivée de {tex`f(x) = ${ctx.data.f}`}.
    </p>
    <Attempt>{tex`f'(x) =`} {ctx.inputs.attempt}</Attempt>
  </>
),
```

To centre a formula on its own line, write the `tex` template over several lines,
rather than a `<div>` or `tex.display`:

```mdx
{tex`
f(x) = ${ctx.data.f}`}
```

A centred formula, an `<Attempt>` or a figure is a block:
never put one inside a `<p>`, which is invalid HTML that the browser rearranges.

### Feedback

Start with « Correct ! » or « Pas tout à fait. », then give the worked solution or the explanation,
written out with the student's numbers:

```tsx
feedback: (ctx) => (
  <>
    <p>{ctx.correct ? 'Correct !' : 'Pas tout à fait.'} En dérivant terme à terme :</p>
    {tex`
    f'(x) = ${ctx.data.f.diff()}`}
  </>
),
```

The formulas of a solution or a result are always centred,
with the `tex` template starting on its own line;
a sentence that leads to one ends with a colon, and goes on in a new `<p>` after it.
Only a formula that names an object (f, ℝ) stays inline.

After a wrong answer, a follow-up step (another exercise inside `feedback`) may lead the student towards the answer,
then `<ctx.Self />` asks the question again
(`content/doc/remediation/index.mdx`).

### Several inputs

When a step has several input boxes, give each `<Attempt>` its own mark once graded,
with `correct={isRight(…)}`, so that a student sees which value is wrong:
compare the saved answer (`ctx.state.saved`) with its own expected value,
as numbers with `.N()` (a small tolerance for fractions).

### Type annotations

Write as few as possible, and let TypeScript infer types.
Annotate only where inference can't work,
such as the parameters of a top-level function or component.
Pass values straight to a component as JSX props,
rather than building a typed object first and spreading it:

```tsx
<FallFigure height={ctx.data.height.N()} ratio={ctx.data.ratio.N()} />
```

## Random data

For questions with random numbers, use a plain `<Sequence>`,
whose exercises are all visible at once,
and give each step its data as a function.
The numbers are drawn once, saved with the answer and restored on the next visit.

- Write the function that draws the numbers where the step is used, in the MDX page,
  never in a function imported from elsewhere (`randomParabola`),
  so that the teacher sees the data beside the exercise:

  ```mdx
  <Derivative
    id="derivee-1"
    data={() => {
      const a = sample([-3, -2, -1, 1, 2, 3])
      return { f: expr('a x^2').subs({ a }) }
    }}
  />
  ```

  It is the teacher's choice, against the repository's advice to keep MDX free of code.

- Draw with es-toolkit's `randomInt` (`randomInt(-6, 7)` draws from −6 to 6),
  `sample` (`sample([-3, -2, -1, 1, 2, 3])` for a non-zero integer) and `shuffle`.
- Don't use question banks (`defineQuestion`, `createQuestionBank`)
  unless an endless practice of new questions is wanted:
  each question of a bank needs a skill of the shared graph.

## Tests

Next to the exercises file, in `_topic.test.tsx`:

- for a question bank, draw a few hundred questions and check that every one is well formed;
- test a remediation as a script of the conversation (`testConversation` from `@learning/core/testing`),
  answering right and wrong and checking what the coach shows.

Tests ask the SymAPI that is running, so answers graded with `isEqual` can be tested too.
Ask the teacher to try the feedback on the dev server as well.
