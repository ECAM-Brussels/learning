import { Attempt } from '@learning/components'
import { createDerivedStep, createStep, expr, tex, Vector } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { For, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { ThreeVectors3D } from '../vectors.figures'
import { Determinant } from './_dependence-three-vectors'

/** Coefficients α and β such that z = αx + βy in ℝ², or the coordinates of z in the basis x, y. */
export const Coefficients = createStep({
  name: 'IA1M/vectors/coefficients',
  options: { allowResubmissions: true },
  schema: {
    data: v.pipe(
      v.object({ x: Vector, y: Vector, z: Vector, basis: v.optional(v.boolean(), false) }),
      v.transform((data) => {
        // Cramer's rule: z = αx + βy is a system of two equations.
        const det = data.x.det(data.y).N()
        return {
          ...data,
          alpha: data.z.det(data.y).N() / det,
          beta: data.x.det(data.z).N() / det,
        }
      }),
    ),
    inputs: { alpha: 'expr', beta: 'expr' },
  },
  prompt: (ctx) => {
    // Once graded, α and β each get their own mark, rather than the grade of both.
    // Compared as numbers, at once, without SymAPI; the tolerance absorbs rounding, as for 1/3.
    const isRight = (name: 'alpha' | 'beta') => {
      if (ctx.state.correct === undefined) return undefined
      const attempt = ctx.state.saved?.[name]
      return attempt !== undefined && Math.abs(expr(attempt).N() - ctx.data[name]) < 1e-9
    }
    return (
      <>
        <p>
          <Show
            when={ctx.data.basis}
            fallback={
              <>
                Write {tex`\vec{z}`} as a linear combination of {tex`\vec{x}`} and {tex`\vec{y}`}:
                find {tex`\alpha`} and {tex`\beta`} such that
              </>
            }
          >
            The vectors {tex`\vec{x}`} and {tex`\vec{y}`} form a basis of {tex`\mathbb{R}^2`}. Find
            the coordinates {tex`\alpha`} and {tex`\beta`} of {tex`\vec{z}`} in this basis, such
            that
          </Show>
        </p>
        {tex`
      \vec{z}=\alpha\vec{x}+\beta\vec{y}`}
        <p>with</p>
        {tex`
      \vec{x}=${ctx.data.x},\qquad\vec{y}=${ctx.data.y},\qquad\vec{z}=${ctx.data.z}`}
        <Attempt correct={isRight('alpha')}>
          {tex`\alpha=`}
          {ctx.inputs.alpha}
        </Attempt>
        <Attempt correct={isRight('beta')}>
          {tex`\beta=`}
          {ctx.inputs.beta}
        </Attempt>
      </>
    )
  },
  grade: (ctx) => [
    ctx.inputs.alpha.isEqual(ctx.data.alpha),
    ctx.inputs.beta.isEqual(ctx.data.beta),
  ],
  feedback: (ctx) => (
    <Show
      when={ctx.correct}
      fallback={
        <>
          <p>Not quite: with your values,</p>
          {tex`
          ${ctx.inputs.alpha}${ctx.data.x}+${ctx.inputs.beta}${ctx.data.y}
          =${ctx.data.x.scale(ctx.inputs.alpha).add(ctx.data.y.scale(ctx.inputs.beta))}`}
          <p>
            which is not {tex`\vec{z}`}. Write one equation per component, solve this system of two
            equations, and try again!
          </p>
        </>
      }
    >
      <p>Indeed:</p>
      {tex`
      \vec{z}=${ctx.data.alpha}${ctx.data.x}+${ctx.data.beta < 0 ? `(${ctx.data.beta})` : ctx.data.beta}${ctx.data.y}`}
    </Show>
  ),
})

/**
 * Whether x3 is in span(x1, x2). A wrong answer asks for the triple product,
 * which tells whether the three vectors are coplanar.
 */
export const InSpan = createDerivedStep(
  MultipleChoice,
  { x1: 'vector', x2: 'vector', x3: 'vector' },
  (data) => ({
    prompt: (
      <>
        {tex`
        \vec{x_1}=${data.x1},\qquad\vec{x_2}=${data.x2},\qquad\vec{x_3}=${data.x3}`}
        <p>
          Is {tex`\vec{x_3}`} in {tex`\mathrm{span}(\vec{x_1},\vec{x_2})`}?
        </p>
      </>
    ),
    choices: { yes: 'Yes', no: 'No' },
    answer: data.x1.isDependent(data.x2, data.x3) ? 'yes' : 'no',
  }),
  {
    name: 'IA1M/vectors/in-span',
    feedback: (ctx) => {
      const conclusion = () => (
        <>
          <p>
            <Show
              when={ctx.data.x1.isDependent(ctx.data.x2, ctx.data.x3)}
              fallback={
                <>
                  Their triple product is not 0: the three vectors are not coplanar, so{' '}
                  {tex`\vec{x_3}`} is not in the plane {tex`\mathrm{span}(\vec{x_1},\vec{x_2})`}.
                </>
              }
            >
              Their triple product is 0: the three vectors are coplanar, so {tex`\vec{x_3}`} is in
              the plane {tex`\mathrm{span}(\vec{x_1},\vec{x_2})`}.
            </Show>
          </p>
          <div class="flex justify-center">
            <ThreeVectors3D x1={ctx.data.x1} x2={ctx.data.x2} x3={ctx.data.x3} plane={[0, 1]} />
          </div>
        </>
      )
      return (
        <Show
          when={ctx.correct}
          fallback={
            <>
              <p>
                {tex`\vec{x_3}`} is in {tex`\mathrm{span}(\vec{x_1},\vec{x_2})`} exactly when the
                three vectors are coplanar, that is when their triple product is 0.
              </p>
              <Determinant x1={ctx.data.x1} x2={ctx.data.x2} x3={ctx.data.x3}>
                {conclusion()}
              </Determinant>
            </>
          }
        >
          <p>Indeed!</p>
          {conclusion()}
        </Show>
      )
    },
  },
)

/** Whether vectors form a basis of ℝ² or ℝ³: as many as the dimension, and independent. */
export const Basis = createDerivedStep(
  MultipleChoice,
  { vectors: v.array(Vector) },
  (data) => {
    const [first, ...others] = data.vectors
    const n = first!.dimension
    return {
      prompt: (
        <>
          <div class="flex justify-center gap-8">
            <For each={data.vectors}>{(x, i) => tex`\vec{x_${i() + 1}}=${x}`}</For>
          </div>
          <p>Do these vectors form a basis of {tex`\mathbb{R}^${n}`}?</p>
        </>
      ),
      choices: { yes: 'Yes', no: 'No' },
      // Checked in this order: isDependent can't judge a single vector on its own.
      answer: data.vectors.length === n && !first!.isDependent(...others) ? 'yes' : 'no',
    }
  },
  {
    name: 'IA1M/vectors/basis',
    feedback: (ctx) => {
      const n = () => ctx.data.vectors[0]!.dimension
      const count = () => ctx.data.vectors.length
      const independent = () => {
        const [first, ...others] = ctx.data.vectors
        return !first!.isDependent(...others)
      }
      return (
        <>
          <p>{ctx.correct ? 'Indeed!' : 'Not quite.'}</p>
          <p>
            <Switch>
              <Match when={count() !== n()}>
                A basis of {tex`\mathbb{R}^${n()}`} has exactly {n()} vectors, the dimension of the
                space: {count()} vectors can't be one.
              </Match>
              <Match when={!independent()}>
                These vectors are linearly dependent: they don't span {tex`\mathbb{R}^${n()}`}, so
                they don't form a basis.
              </Match>
              <Match when={count() === n() && independent()}>
                These are {n()} linearly independent vectors of {tex`\mathbb{R}^${n()}`}: they span{' '}
                {tex`\mathbb{R}^${n()}`}, so they form a basis.
              </Match>
            </Switch>
          </p>
        </>
      )
    },
  },
)
