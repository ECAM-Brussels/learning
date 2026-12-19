# Guidelines for the IA1M course

The teacher reads and edits this code:
readability comes first, even at the cost of a few repeated lines.
Follow every section below when writing or changing an exercise.
Notation and formatting of the Matrices pages are in `matrices/AGENTS.md`.

## Before writing

- Prefer what already exists:
  `expr`, `vector` and `matrix` from `@learning/core` (`x.add(y)`, `x.dot(y)`, `matrix.fromColumns(x, y, z).det()`, …),
  and the helpers of `matrices/exercises-1/_vectors.ts` for what must be decided at once
  (`scaleFactorTo(x, y)`, `areParallel(x, y)`) and for squared norms (`writtenDot(x, x)`),
  the steps `Simple` and `MultipleChoice` (`packages/exercises`),
  es-toolkit (`randomInt`, `sample`, `shuffle`, `range`, `sum`).
  Look at how other courses do it (e.g. `MA1M/diagnostic-test`).
- **Ask the teacher first** before creating a step meant for several exercises
  (a helper step such as `VectorAnswer`),
  and before changing shared code (`packages/core`, `packages/components`, `packages/exercises`).
  Say which existing step or function comes closest and what it lacks:
  improving it may serve the whole platform better.
- When in doubt about how to build an exercise, ask.

## Which kind of step

Exercises go in `.tsx` files beside the page, never in MDX,
where the editor can't check them:
a page with exercises is a folder, `exercises-1/index.mdx`,
with one file per topic, `_dot-product.tsx`,
holding its steps, the functions that draw their numbers, and their figures.
Its tests are beside it, in `_dot-product.test.tsx`.
The page imports the steps by name
and writes each `<Sequence>` with one step per line,
`<DotProduct data={randomDotProduct} />`.
A step written inline over several lines
(a `<Similarity>` followed by a `<MultipleChoice>`)
becomes a component without props in its topic file,
that the page uses as one line, `<SongRatings />`.

| The question                                               | Write it as                                                                                      |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| a number to compute                                        | `createDerivedStep(Simple, …)`, with `grade` and a worked `feedback`                             |
| a vector of ℝ² or ℝ³ to compute                            | `createDerivedStep(VectorAnswer, …)`, with a worked `feedback` (`matrices/questions.shared.tsx`) |
| a multiple choice                                          | `createDerivedStep(MultipleChoice, …)`, with `shuffle: true` and `feedback`                      |
| a multiple choice asked once, with fixed data              | `<MultipleChoice … shuffle feedback={…} />` in place                                             |
| several inputs, feedback using the answer, follow-up steps | `createStep`, with the prompt and its `<Attempt>`, `grade` and `feedback`                        |

- No step in between (such as a generic "concept check"),
  and no helper component for a piece of feedback:
  each question carries its own feedback.
- When a step resembles an existing one, say in its doc comment what it adds.

## Writing a step

### Data

- Declare vectors as `'vector'`, and compute with `expr`'s methods;
  use `.N()` only to pass numbers to a figure.
- A step's data is numbers, text or vectors, never JSX, which is not saved:
  the step builds its prompt and feedback from its data.

### Local computation

Compute a value where it is used, in `prompt`, `grade` or `feedback`,
with the methods of `vector` and `matrix` (`matrix.fromColumns(x1, x2, x3).det().N() === 0` for dependent vectors),
never in a helper at the top of the file
nor in a `v.transform` added to the data only for the feedback:
a reader then sees the whole calculation in one place.
Computing the same value in two places, `answer` and `feedback`, is fine.

- Inside `feedback`, define small functions such as `const value = () => …`
  and call them in the JSX, so that they read `ctx.data` when it is displayed.
- When a value takes more than a line and no method of `expr` gives it,
  propose such a method to the teacher (it is shared code) before working around it.
- Use a `v.transform` in the data schema only for values
  that depend on each other and that several of `prompt`, `grade` and `feedback` need
  (example: `ReadCoefficients` in `matrices/exercises-1/_span.tsx`).
- To write 1𝐱 as 𝐱 and −1𝐱 as −𝐱, define in the step
  `const coefficient = (c: number) => (c === 1 ? '' : c === -1 ? '-' : c)`.

### Prompt

Write the question as a sentence, with its formulas inline:

```tsx
prompt: (
  <p>
    Compute the dot product of {tex`\mathbf{x}=${data.x}`} and {tex`\mathbf{y}=${data.y}`}.
  </p>
),
```

To centre a formula on its own line, write the `tex` template over several lines,
rather than a `<div>` or `tex.display`:

```mdx
{tex`
\mathbf{x}=${ctx.data.x}`}
```

A centred formula, an `<Attempt>` or a figure is a block:
never put one inside a `<p>`, which is invalid HTML that the browser rearranges.

### Feedback

Start with "Right!" or "Not quite.", then give the worked solution or the explanation,
written out with the student's numbers:

```tsx
feedback: (ctx) => (
  <>
    <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
    {tex.steps(['\\mathbf{x}^T\\mathbf{y}', ...ctx.data.x.dot(ctx.data.y).steps()])}
  </>
),
```

The formulas of a solution or a result are always centred,
with the `tex` template starting on its own line;
a sentence that leads to one ends with a colon, and goes on in a new `<p>` after it.
Only a formula that names an object (𝐱, ℝ³) stays inline.

`x.dot(y)` writes a dot product out, negative numbers in parentheses, and `.steps()` works it out;
`writtenDot(x, x)` writes a squared norm as a sum of squares, where `x.dot(x)` would write products;
`matrix.fromColumns(x1, x2, x3).det()` writes the determinant of vectors as a vmatrix whose columns they are,
and `.simplify()` or `.N()` gives its value.

### Several inputs

When a step has several input boxes, give each `<Attempt>` its own mark once graded,
with `correct={isRight(…)}`, so that a student sees which value is wrong:
compare the saved answer (`ctx.state.saved`) with its own expected value,
as numbers with `.N()` (a small tolerance for fractions).
Examples: `Similarity` in `matrices/exercises-1/_dot-product.tsx`
and `ReadCoefficients` in `matrices/exercises-1/_span.tsx`.

### Type annotations

Write as few as possible, and let TypeScript infer types.
Annotate only where inference can't work,
such as the parameters of a top-level function or component.
Pass values straight to a component as JSX props,
rather than building a typed object first and spreading it:

```tsx
<Draw2D target={ctx.data} locked={ctx.state.correct === true} />
```

## Random data

For questions with random numbers, use a plain `<Sequence>`,
whose exercises are all visible at once,
and give each step its data as a function:
`<Exercise.DotProduct data={Exercise.randomDotProduct} />`.
The numbers are drawn once, saved with the answer and restored on the next visit.

- Write the function that draws the numbers, `randomDotProduct()`,
  just before its step, `DotProduct`,
  with es-toolkit's `randomInt` (`randomInt(-6, 7)` draws from −6 to 6),
  `sample` (`sample([-3, -2, -1, 1, 2, 3])` for a non-zero integer) and `shuffle`.
- Don't use question banks (`defineSkill`, `createQuestionBank`)
  unless an endless practice of new questions is wanted.

Example: the Preparation of `matrices/exercises-1/index.mdx`,
with its steps and functions in the topic files beside it.

## Exercise sessions

Each session is a folder `matrices/exercises-N/`,
with the page `index.mdx` and its exercises in topic files beside it,
and three parts, each a `<Sequence>`:

- **Prerequisites**, done at home before the session:
  calculations students already met in Calculus and should master
  (sums, linear combinations, dot products, orthogonality, norms),
  with random numbers.
- **Preparation**, done at home before the session:
  short calculations and concept checks on the chapter's new notions,
  with random numbers,
  or fixed ones when each question shows a chosen case
  (dependent or independent vectors).
- **Exercises**, in session:
  harder questions, or with a real-world context,
  with the same numbers for everyone;
  reuse existing exercises (with their feedback figures) with new numbers.

## Tests

Next to each topic file, in `_topic.test.tsx`, importing `./test.helpers` first, which loads the mocks:

- call each function that draws numbers a few hundred times (`drawsWholeNumbers`),
  and check that every question is well formed;
- test each remediation as a conversation (`testConversation` from `@learning/core/testing`),
  one line per turn, right and wrong answers included,
  as the root `AGENTS.md` asks ("SymAPI"):
  the tests ask the SymAPI running in the dev container, so answers graded with `isEqual` are tested too.
