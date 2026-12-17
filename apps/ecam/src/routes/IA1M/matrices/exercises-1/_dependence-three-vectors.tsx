import { Attempt } from '@learning/components'
import { createDerivedStep, createStep, expr, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { randomInt, range, sample } from 'es-toolkit'
import { Show } from 'solid-js'
import * as v from 'valibot'
import { ThreeVectors3D } from '../vectors.figures'

// Each question's numbers are drawn by the function before it,
// given in the page as `data={randomDependenceFigure3D}`:
// they are saved with the answer, and restored on the next visit.
// `randomInt(a, b)` draws an integer from a to b - 1.

export const randomDependenceFigure3D = () => {
  const dependent = randomInt(0, 2) === 1
  for (;;) {
    const x1 = range(3).map(() => randomInt(-2, 3))
    const x2 = range(3).map(() => randomInt(-2, 3))
    if (expr(x1, 'vector').cross(x2).isZero()) continue
    const [a, b] = [sample([-1, 1]), sample([-1, 1])]
    const x3 = dependent
      ? x1.map((c, i) => a * c + b * x2[i]!)
      : range(3).map(() => randomInt(-2, 3))
    const det = expr(x1, 'vector').det(x2, x3).N()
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
          Turn the figure to see whether the three vectors {tex`\vec{x_1}, \vec{x_2}, \vec{x_3}`}{' '}
          are linearly dependent or linearly independent.
        </p>
      </>
    ),
    choices: { dependent: 'Linearly dependent', independent: 'Linearly independent' },
    answer: x1.det(x2, x3).N() === 0 ? 'dependent' : 'independent',
    shuffle: true,
  }),
  {
    name: 'IA1M/vectors/dependence-figure-3d',
    feedback: (ctx) => {
      const det = () => ctx.data.x1.det(ctx.data.x2, ctx.data.x3).N()
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          <p>
            <Show
              when={det() === 0}
              fallback={
                <>
                  The three vectors {tex`\vec{x_1}, \vec{x_2}, \vec{x_3}`} are not coplanar, so they
                  are linearly independent.
                </>
              }
            >
              The three vectors {tex`\vec{x_1}, \vec{x_2}, \vec{x_3}`} are coplanar, so they are
              linearly dependent.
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
        <div class="flex justify-center">
          {tex`\vec{x_1}=${data.x1},\qquad\vec{x_2}=${data.x2},\qquad\vec{x_3}=${data.x3}`}
        </div>
        <p>linearly dependent or linearly independent?</p>
      </>
    ),
    choices: { dependent: 'Linearly dependent', independent: 'Linearly independent' },
    answer: data.x1.isDependent(data.x2, data.x3) ? 'dependent' : 'independent',
  }),
  {
    name: 'IA1M/vectors/dependence-three-vectors',
    // Determinant allows resubmissions, which this question, asked again, would otherwise inherit.
    options: { allowResubmissions: false },
    feedback: (ctx) => {
      const dependent = () => ctx.data.x1.isDependent(ctx.data.x2, ctx.data.x3)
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
          <div class="flex justify-center">
            {tex`
            \vec{x_1}\cdot(\vec{x_2}\times\vec{x_3})
            =${ctx.data.x1.detMatrix(ctx.data.x2, ctx.data.x3)}
            =${ctx.data.x1.det(ctx.data.x2, ctx.data.x3)}`}
          </div>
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
        <div class="flex justify-center">
          {tex`\vec{x_1}=${data.x1},\qquad\vec{x_2}=${data.x2},\qquad\vec{x_3}=${data.x3}`}
        </div>
        <p>coplanar?</p>
      </>
    ),
    choices: { coplanar: 'Coplanar', notCoplanar: 'Not coplanar' },
    answer: data.x1.isDependent(data.x2, data.x3) ? 'coplanar' : 'notCoplanar',
  }),
  {
    name: 'IA1M/vectors/coplanar-vectors',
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
  name: 'IA1M/vectors/determinant',
  options: { allowResubmissions: true },
  schema: {
    data: { x1: 'vector', x2: 'vector', x3: 'vector' },
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>Compute the determinant</p>
      <Attempt>
        {tex`${ctx.data.x1.detMatrix(ctx.data.x2, ctx.data.x3)}=`}
        {ctx.inputs.attempt}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.x1.det(ctx.data.x2, ctx.data.x3)),
  feedback: (ctx) => (
    <Show
      when={ctx.correct}
      fallback={
        <>
          <p>
            Not quite: the determinant is not {tex`${ctx.inputs.attempt}`}. Expand it along its
            first row,
          </p>
          <div class="flex justify-center">
            {tex`\begin{vmatrix}a & b & c\\d & e & f\\g & h & i\end{vmatrix}=a(ei-fh)-b(di-fg)+c(dh-eg)`}
          </div>
          <p>and try again!</p>
        </>
      }
    >
      <p>Indeed: the determinant is {tex`${ctx.data.x1.det(ctx.data.x2, ctx.data.x3)}`}.</p>
    </Show>
  ),
})
