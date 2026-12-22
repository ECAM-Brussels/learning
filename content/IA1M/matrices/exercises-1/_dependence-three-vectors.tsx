import { Attempt } from '@learning/components'
import { createDerivedStep, createStep, matrix, tex, vector } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { randomInt, range, sample } from 'es-toolkit'
import { createMemo, Show } from 'solid-js'
import * as v from 'valibot'
import { ThreeVectors3D } from '../vectors.figures'

// Each question's numbers are drawn by the function before it,
// given in the page as `generate={randomDependenceFigure3D}`:
// they are saved with the answer, and restored on the next visit.
// `randomInt(a, b)` draws an integer from a to b - 1.

export const randomDependenceFigure3D = () => {
  const dependent = randomInt(0, 2) === 1
  for (;;) {
    const x1 = range(3).map(() => randomInt(-2, 3))
    const x2 = range(3).map(() => randomInt(-2, 3))
    if (vector(x1).cross(x2).norm().N() === 0) continue
    const [a, b] = [sample([-1, 1]), sample([-1, 1])]
    const x3 = dependent
      ? x1.map((c, i) => a * c + b * x2[i]!)
      : range(3).map(() => randomInt(-2, 3))
    const det = matrix.fromColumns(x1, x2, x3).det().N()
    if (dependent === (det === 0)) return { x1, x2, x3 }
  }
}

export const DependenceFigure3D = createDerivedStep(
  MultipleChoice,
  { x1: 'vector', x2: 'vector', x3: 'vector' },
  ({ x1, x2, x3 }) => ({
    prompt: (
      <>
        <div class="flex justify-center">
          <ThreeVectors3D x1={x1} x2={x2} x3={x3} />
        </div>
        <p>
          Turn the figure to see whether the three vectors{' '}
          {tex`\mathbf{x_1}, \mathbf{x_2}, \mathbf{x_3}`} are linearly dependent or linearly
          independent.
        </p>
      </>
    ),
    choices: { dependent: 'Linearly dependent', independent: 'Linearly independent' },
    answer: vector
      .areDependent(x1, x2, x3)
      .then((dependent) => (dependent ? 'dependent' : 'independent')),
    shuffle: true,
  }),
  {
    feedback: (ctx) => {
      const dependent = createMemo(
        () => vector.areDependent(ctx.data.x1, ctx.data.x2, ctx.data.x3),
        { name: 'dependence-figure-3d' },
      )
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          <p>
            <Show
              when={dependent()}
              fallback={
                <>
                  The three vectors {tex`\mathbf{x_1}, \mathbf{x_2}, \mathbf{x_3}`} are not
                  coplanar, so they are linearly independent.
                </>
              }
            >
              The three vectors {tex`\mathbf{x_1}, \mathbf{x_2}, \mathbf{x_3}`} are coplanar, so
              they are linearly dependent.
            </Show>{' '}
          </p>
        </>
      )
    },
  },
)

/**
 * Asks whether three vectors of ℝ³ are linearly dependent. A wrong answer asks whether they are
 * coplanar, then if needed for their determinant, before asking again; asked again, a wrong
 * answer is explained, so the exercise always ends. Its children follow a right answer,
 * or that explanation.
 */
export const DependenceThreeVectors = createDerivedStep(
  MultipleChoice,
  { x1: 'vector', x2: 'vector', x3: 'vector', again: v.optional(v.boolean(), false) },
  (data) => ({
    prompt: (
      <>
        <p>{data.again ? 'Now, are the vectors' : 'Are the vectors'}</p>
        {tex`
        \mathbf{x_1}=${data.x1},\qquad\mathbf{x_2}=${data.x2},\qquad\mathbf{x_3}=${data.x3}`}
        <p>linearly dependent or linearly independent?</p>
      </>
    ),
    choices: { dependent: 'Linearly dependent', independent: 'Linearly independent' },
    answer: vector
      .areDependent(data.x1, data.x2, data.x3)
      .then((dependent) => (dependent ? 'dependent' : 'independent')),
  }),
  {
    // Determinant allows resubmissions, which this question, asked again, would otherwise inherit.
    options: { allowResubmissions: false },
    feedback: (ctx) => {
      const dependent = createMemo(
        () => vector.areDependent(ctx.data.x1, ctx.data.x2, ctx.data.x3),
        { name: 'dependence-three-vectors' },
      )
      return (
        <Show
          when={ctx.correct || ctx.data.again}
          fallback={
            <CoplanarVectors x1={ctx.data.x1} x2={ctx.data.x2} x3={ctx.data.x3}>
              <DependenceThreeVectors x1={ctx.data.x1} x2={ctx.data.x2} x3={ctx.data.x3} again>
                {ctx.next}
              </DependenceThreeVectors>
            </CoplanarVectors>
          }
        >
          <p>{ctx.correct ? 'Indeed! Their triple product is' : 'Their triple product is'}</p>
          {tex`
          \mathbf{x_1}\cdot(\mathbf{x_2}\times\mathbf{x_3})
          =${matrix.fromColumns(ctx.data.x1, ctx.data.x2, ctx.data.x3).det()}
          =${matrix.fromColumns(ctx.data.x1, ctx.data.x2, ctx.data.x3).det().simplify()}`}
          <p>
            so the vectors are {dependent() ? 'coplanar' : 'not coplanar'}: they are linearly{' '}
            {dependent() ? 'dependent' : 'independent'}.
          </p>
          <Show when={ctx.correct}>
            <div class="flex justify-center">
              <ThreeVectors3D x1={ctx.data.x1} x2={ctx.data.x2} x3={ctx.data.x3} />
            </div>
          </Show>
          <Show when={!ctx.correct}>{ctx.next}</Show>
        </Show>
      )
    },
  },
)

/**
 * Asks whether three vectors of ℝ³ are coplanar; a wrong answer asks for their determinant.
 * Its children follow a right answer, or the determinant.
 */
export const CoplanarVectors = createDerivedStep(
  MultipleChoice,
  { x1: 'vector', x2: 'vector', x3: 'vector' },
  (data) => ({
    prompt: (
      <>
        <p>Are the vectors</p>
        {tex`
        \mathbf{x_1}=${data.x1},\qquad\mathbf{x_2}=${data.x2},\qquad\mathbf{x_3}=${data.x3}`}
        <p>coplanar?</p>
      </>
    ),
    choices: { coplanar: 'Coplanar', notCoplanar: 'Not coplanar' },
    // Three vectors of ℝ³ are coplanar exactly when they are dependent.
    answer: vector
      .areDependent(data.x1, data.x2, data.x3)
      .then((coplanar) => (coplanar ? 'coplanar' : 'notCoplanar')),
  }),
  {
    feedback: (ctx) => (
      <Show
        when={ctx.correct}
        fallback={
          <>
            <p>
              Check it with their triple product, the determinant with the three vectors as columns:
              they are coplanar exactly when it is 0.
            </p>
            <Determinant x1={ctx.data.x1} x2={ctx.data.x2} x3={ctx.data.x3}>
              {ctx.next}
            </Determinant>
          </>
        }
      >
        <p>
          Right! Remember that three vectors of {tex`\mathbb{R}^3`} are linearly dependent exactly
          when they are coplanar.
        </p>
      </Show>
    ),
  },
)

/** The determinant with three vectors of ℝ³ as columns, which the student may retry until right. */
export const Determinant = createStep({
  options: { allowResubmissions: true },
  schema: {
    data: { x1: 'vector', x2: 'vector', x3: 'vector' },
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>Compute the determinant</p>
      <Attempt>
        {tex`${matrix.fromColumns(ctx.data.x1, ctx.data.x2, ctx.data.x3).det()}=`}
        {ctx.inputs.attempt}
      </Attempt>
    </>
  ),
  grade: (ctx) =>
    ctx.inputs.attempt.isEqual(matrix.fromColumns(ctx.data.x1, ctx.data.x2, ctx.data.x3).det()),
  feedback: (ctx) => (
    <Show
      when={ctx.correct}
      fallback={
        <>
          <p>
            Not quite: the determinant is not {tex`${ctx.inputs.attempt}`}. Expand it along its
            first row,
          </p>
          {tex`
          \begin{vmatrix}a & b & c\\d & e & f\\g & h & i\end{vmatrix}=a(ei-fh)-b(di-fg)+c(dh-eg)`}
          <p>and try again!</p>
        </>
      }
    >
      <p>
        Indeed: the determinant is{' '}
        {tex`${matrix.fromColumns(ctx.data.x1, ctx.data.x2, ctx.data.x3).det().simplify()}`}.
      </p>
    </Show>
  ),
})
