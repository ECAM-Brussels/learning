# Code style for the IA1M course

## Type annotations

Write as few type annotations as possible,
and let TypeScript infer types wherever it can.
Annotate only where inference can't work,
such as the parameters of a top-level function or component.

Pass values straight to a component as JSX props,
where the component's own props type checks them,
rather than building a typed object first and spreading it:

```tsx
<Draw2D target={ctx.data} locked={ctx.state.correct === true} />
```

instead of

```tsx
const placing = {
  get target(): Pair {
    return ctx.data
  },
}
<Draw2D {...placing} />
```

## Exercise steps

For this course, write an exercise with `createStep`,
even where the `new-step` skill would derive it from an existing step
with `createDerivedStep`.
Readability matters most here:
the prompt with its `<Attempt>` line, the grading and the feedback
should all be visible in the exercise itself,
and the feedback should be able to use the student's answer (`ctx.inputs`).

Derive from an existing step only for a really simple exercise,
such as a single multiple-choice question,
or a single calculation with `NumberAnswer` or `VectorAnswer` (see below).
When in doubt, ask the teacher before writing it.

Compute what `prompt`, `grade` and `feedback` share once,
with a `v.transform` in the data schema,
rather than repeating the computation in each of them.
Example: `Multiple` in `matrices/vectors.exercises.tsx`.

## Few layers, written in place

**Before creating a step meant for several exercises**
(a helper step such as `NumberAnswer` or `VectorAnswer`),
**ask the teacher first.**
Say which existing step comes closest (e.g. `Simple` in `packages/exercises`)
and what it lacks,
since improving that step may serve the whole platform better than a new one.

Prefer the platform's simplest mechanism, even if it means a few repeated lines,
over a new layer the teacher has to look up:

- No small helper component for a piece of feedback (such as a "Right!" line):
  write the feedback in the step itself.
- No generic step in between: derive a multiple-choice question
  directly from `MultipleChoice`, with `shuffle: true` and its own `feedback`,
  or write it in place as `<MultipleChoice … feedback={…} />` when it appears once.
- No new feature in core (`packages/core`, `packages/components`)
  for something the platform can already do:
  look first at how other courses do it (e.g. `MA1M/diagnostic-test`),
  and ask the teacher before changing shared code.
- When a step resembles an existing one (`NumberAnswer` and `Simple`),
  say in its doc comment what it adds.

A multiple-choice question's feedback starts with
"Right!" or "Not quite.", followed by the explanation,
which may use values computed in the data schema (`ctx.data`).

## Calculations

For a calculation, use the steps of `matrices/questions.steps.tsx`:
`NumberAnswer` for a number, `VectorAnswer` for a vector of ℝ³.
They take the right answer itself (not a `grade` function)
and a worked `solution`, shown after the answer, right or wrong.

## Random data

For questions with random numbers, use a plain `<Sequence>`,
whose exercises are all visible at once,
and give each step its data as a function: `data={() => dotProduct(createRandom())}`.
The numbers are drawn once, saved with the answer and restored on the next visit.

- Write the function that draws the numbers, `dotProduct(random: Random)`,
  just before its step, `DotProduct`, and draw only from `random`,
  so that tests can check it over a few hundred seeds.
- A step's data must be numbers (or text), never JSX, which is not saved:
  the step builds its prompt and feedback from those numbers.
- Don't use question banks (`defineSkill`, `createQuestionBank`)
  unless an endless practice of new questions is wanted.

Example: `Preparation` in `matrices/exercises-1.exercises.tsx`.

## Exercise sessions

Each exercise session has two parts, each a `<Sequence>`:

- **Preparation**, done at home before the session:
  short calculations and concept checks, with random numbers.
  Dot products count as easy, since students saw them in Calculus.
- **Exercises**, in session:
  harder questions, or with a real-world context,
  with the same numbers for everyone;
  reuse existing exercises (with their feedback figures) with new numbers.
