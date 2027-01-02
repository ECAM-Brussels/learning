# Guidelines for the IA1M course

The teacher reads and edits this code:
readability comes first, even at the cost of a few repeated lines.
Follow every section below when writing or changing an exercise.
Notation and formatting of the Matrices pages are in `matrices/AGENTS.md`.

## Before writing

- Prefer what already exists:
  `expr`, `vector` and `matrix` from `@learning/core` (`x + y`, `x @ y`, `x.transpose()`,
  `vector.areDependent(x, y, z)`, `x.isParallel(y)`, `x.scaleFactorTo(y)`, `z.isInSpan(x, y)`,
  `z.coefficientsIn(x, y)`, `matrix.fromColumns(x, y, z).det()`, …),
  the step `MultipleChoice` (`packages/exercises`),
  es-toolkit (`randomInt`, `sample`, `shuffle`, `range`, `sum`).
  Look at how other courses do it (e.g. `MA1M/diagnostic-test`).
- **Ask the teacher first** before creating a step meant for several exercises
  (a helper step such as `VectorAnswer`),
  and before changing shared code (`packages/core`, `packages/components`, `packages/exercises`).
  Say which existing step or function comes closest and what it lacks:
  improving it may serve the whole platform better.
- When in doubt about how to build an exercise, ask.

## Which kind of step

Exercises go in `.step` files beside the page:
a page with exercises is a folder, `exercises-1/index.mdx`,
with one file per topic, `_dot-product.step`,
holding its steps and, below `helpers`, the functions that draw their numbers.
Figures are components of `matrices/vectors.figures.tsx`,
or of `_figures.tsx` beside the page when only its exercises use them.
The page imports the steps by name, from `./_dot-product.step`,
and lists them in its ` ```sequence ` blocks.

| The question                          | Write it as                                                                                                                              |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| a number to compute                   | a `step` with `grade attempt == x @ y`                                                                                                   |
| a vector of ℝ² or ℝ³ to compute       | `step VectorSum from VectorAnswer` (`matrices/_vector-answer.step`)                                                                      |
| a choice between fixed answers        | a `step` with `attempt: choice`, its options below it, graded in one line: `grade attempt is dependent if areDependent else independent` |
| a choice whose options depend on data | `step Transpose from MultipleChoice`, with `shuffle true`                                                                                |
| a follow-up question                  | a step of its own, in the `next` of the first (`SongRatings`, then `ClosestTastes`)                                                      |

- No step in between (such as a generic "concept check"),
  and no helper component for a piece of feedback:
  each question carries its own feedback.
- When a step resembles an existing one, say in its doc comment what it adds.

## Writing a step

### Data and values

- Declare vectors as `vector`, and compute with operators (`x + y`, `alpha * x`, `x @ y` for the dot product)
  and `expr`'s methods; use `.N()` only to pass numbers to a figure or compare them.
- A step's data is numbers, text or vectors, never JSX, which is not saved.
- What `grade` and `feedback` share is a value, on a line of its own after `data`:
  `areDependent = vector.areDependent(x, y)`, never named as an option of the question, `dependent`.
  It may ask SymAPI, as `vector.areDependent`, `isParallel`, `scaleFactorTo`, `isInSpan` and `coefficientsIn` do:
  nothing has to be awaited.
- When no method of `expr` gives a value,
  propose such a method to the teacher (it is shared code) before working around it.
- To write a combination with its numbers, `2𝐱 − 𝐲` rather than `2𝐱 + (−1)𝐲`,
  substitute them: `expr('a\\mathbf{x} + b\\mathbf{y}').subs({ a: alpha, b: beta })`.

### Prompt

Write the question as a sentence, with its formulas inline,
and centre a formula on its own line with `$$…$$`, between blank lines.

### Feedback

The coach says "Right!" (`correct`) or "Not quite." (`say`),
then the worked solution or the explanation shows below its bubble (`show`), written out with the student's numbers.
A solution that every student sees, right or wrong, is written once, in a `text` below the step;
one that only a right answer shows goes directly below its `show`:

```
feedback
  exampleData { x: [5, -1, 3], y: [2, 4, -1] }
  accept { attempt: $3$ }
  example { attempt: $4$ }
  say Not quite.
  show #computeDotProduct
  move on
  correct
    say Right!
    show #computeDotProduct

text computeDotProduct
  $$#(['\\mathbf{x}^T\\mathbf{y}', ...(x @ y).steps()])$$
```

`next` holds only a further question, never an explanation.
A question to try again says how, then `go back`, as `PriceEstimate` does.

The formulas of a solution or a result are always centred;
a sentence that leads to one ends with a colon.
Only a formula that names an object (𝐱, ℝ³) stays inline.

`x @ y` writes a dot product out, negative numbers in parentheses, and `.steps()` works it out;
`x @ x` writes a squared norm as a sum of squares;
`matrix.fromColumns(x1, x2, x3).det()` writes the determinant of vectors as a vmatrix whose columns they are,
and `.simplify()` or `.N()` gives its value.

### Several inputs

When a step has several input boxes, give each its own mark once graded,
so that a student sees which value is wrong:
`grade { attemptAlpha: …, attemptBeta: … }` gives a verdict for each input,
and each has its own `attempt` line in the prompt.
Examples: `SongRatings` in `matrices/exercises-1/_dot-product.step`
and `ReadCoefficients` in `matrices/exercises-1/_span.step`.
A vector is one input, `vector2` or `vector3`, a field with a box for each component
(`VectorAnswer`).

## Random data

For questions with random numbers, use a plain `<Sequence>`,
whose exercises are all visible at once,
and give each step its data as a function:
`generate randomDotProduct`, below the step's name.
The numbers are drawn once, saved with the answer and restored on the next visit.

- Write the function that draws the numbers, `randomDotProduct()`,
  below `helpers`, at the end of its step's file, exported,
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

An exercise's tests are lines of its feedback, never a file of their own:
`accept` gives a right answer, and `example`, below each branch, a wrong one that takes it.
`content/steps.test.tsx` plays them, asking the SymAPI running in the dev container.
