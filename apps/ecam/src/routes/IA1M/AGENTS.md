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
such as a single multiple-choice question.
When in doubt, ask the teacher before writing it.

Compute what `prompt`, `grade` and `feedback` share once,
with a `v.transform` in the data schema,
rather than repeating the computation in each of them.
Example: `Multiple` in `matrices/vectors.exercises.tsx`.
