import { Attempt, Board } from '@learning/components'
import { createDerivedStep, createStep, expr, tex, Vector } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { For, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { LABEL_FONT_SIZE, ThreeVectors3D, X1_COLOR, X2_COLOR, X3_COLOR } from '../vectors.figures'
import { DependenceThreeVectors, Determinant } from './_dependence-three-vectors'
import { DependenceTwoVectors } from './_dependence-two-vectors'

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

/**
 * Whether vectors form a basis of ℝ² or ℝ³: as many as the dimension, and independent.
 * A wrong answer about as many vectors as the dimension asks whether they are dependent,
 * then concludes.
 */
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
      const conclusion = () => (
        <p>
          So these vectors {independent() ? 'form' : "don't form"} a basis of{' '}
          {tex`\mathbb{R}^${n()}`}.
        </p>
      )
      return (
        <Switch
          fallback={
            <>
              <p>{ctx.correct ? 'Indeed!' : 'Not quite.'}</p>
              <p>
                <Switch>
                  <Match when={count() !== n()}>
                    A basis of {tex`\mathbb{R}^${n()}`} has exactly {n()} vectors, the dimension of
                    the space, so {count()} vectors can't form a basis.
                  </Match>
                  <Match when={!independent()}>
                    These vectors are linearly dependent: they don't span {tex`\mathbb{R}^${n()}`},
                    so they don't form a basis.
                  </Match>
                  <Match when={count() === n() && independent()}>
                    These are {n()} linearly independent vectors of {tex`\mathbb{R}^${n()}`}: they
                    span {tex`\mathbb{R}^${n()}`}, so they form a basis.
                  </Match>
                </Switch>
              </p>
            </>
          }
        >
          <Match when={!ctx.correct && count() === n()}>
            <p>
              Not quite. {count() === 2 ? 'Two' : 'Three'} vectors of {tex`\mathbb{R}^${n()}`} form
              a basis exactly when they are linearly independent:
            </p>
            <Show
              when={n() === 3}
              fallback={
                <DependenceTwoVectors x={ctx.data.vectors[0]!} y={ctx.data.vectors[1]!}>
                  {conclusion()}
                </DependenceTwoVectors>
              }
            >
              <DependenceThreeVectors
                x1={ctx.data.vectors[0]!}
                x2={ctx.data.vectors[1]!}
                x3={ctx.data.vectors[2]!}
              >
                {conclusion()}
              </DependenceThreeVectors>
            </Show>
          </Match>
        </Switch>
      )
    },
  },
)

/**
 * x, y and z on a grid. Given α and β, also the parallelogram that gives them:
 * αx and βy, and the sides through the tip of z parallel to y and to x.
 */
function ThreeVectors2D(props: { x: Vector; y: Vector; z: Vector; alpha?: number; beta?: number }) {
  const x = () => props.x.N() as [number, number]
  const y = () => props.y.N() as [number, number]
  const z = () => props.z.N() as [number, number]
  const alphaX = () => x().map((c) => (props.alpha ?? 0) * c) as [number, number]
  const betaY = () => y().map((c) => (props.beta ?? 0) * c) as [number, number]
  // The same on every axis, so that parallel arrows also look parallel.
  const range = () =>
    Math.max(3, ...[...x(), ...y(), ...z(), ...alphaX(), ...betaY()].map(Math.abs)) + 1
  const name = (position: [number, number], tex: string, color: string) => (
    <Board.Point
      position={position}
      name={tex}
      size={0}
      fixed
      label={{ strokeColor: color, fontSize: LABEL_FONT_SIZE }}
    />
  )
  return (
    <Board axis grid boundingBox={[-range(), range(), range(), -range()]} class="h-96 w-96">
      <Show when={props.alpha !== undefined && props.beta !== undefined}>
        <Board.Arrow from={[0, 0]} to={alphaX()} color={X1_COLOR} dash={2} fixed />
        <Board.Arrow from={[0, 0]} to={betaY()} color={X2_COLOR} dash={2} fixed />
        <Board.Segment from={alphaX()} to={z()} color={X2_COLOR} dash={2} fixed />
        <Board.Segment from={betaY()} to={z()} color={X1_COLOR} dash={2} fixed />
        {name(alphaX(), '\\alpha\\vec{x}', X1_COLOR)}
        {name(betaY(), '\\beta\\vec{y}', X2_COLOR)}
      </Show>
      <Board.Arrow from={[0, 0]} to={x()} color={X1_COLOR} strokeWidth={3} fixed />
      <Board.Arrow from={[0, 0]} to={y()} color={X2_COLOR} strokeWidth={3} fixed />
      <Board.Arrow from={[0, 0]} to={z()} color={X3_COLOR} strokeWidth={3} fixed />
      {name(x(), '\\vec{x}', X1_COLOR)}
      {name(y(), '\\vec{y}', X2_COLOR)}
      {name(z(), '\\vec{z}', X3_COLOR)}
    </Board>
  )
}

/**
 * The coefficients α and β of z = αx + βy, read on a grid that shows no coordinates;
 * a wrong answer shows the projections of z that give them,
 * onto the line of x parallel to y, and onto the line of y parallel to x.
 */
export const ReadCoefficients = createStep({
  name: 'IA1M/vectors/read-coefficients',
  options: { allowResubmissions: true },
  schema: {
    data: v.pipe(
      v.object({ x: Vector, y: Vector, z: Vector }),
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
    const isRight = (name: 'alpha' | 'beta') => {
      if (ctx.state.correct === undefined) return undefined
      const attempt = ctx.state.saved?.[name]
      return attempt !== undefined && Math.abs(expr(attempt).N() - ctx.data[name]) < 1e-9
    }
    return (
      <>
        <p>
          Read on the figure the numbers {tex`\alpha`} and {tex`\beta`} such that
        </p>
        {tex`
        \vec{z}=\alpha\vec{x}+\beta\vec{y}`}
        <div class="flex justify-center">
          <ThreeVectors2D x={ctx.data.x} y={ctx.data.y} z={ctx.data.z} />
        </div>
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
  feedback: (ctx) => {
    const coefficient = (c: number) => (c === 1 ? '' : c === -1 ? '-' : c)
    return (
      <Show
        when={ctx.correct}
        fallback={
          <>
            <p>
              Not quite. Project {tex`\vec{z}`} onto the line of {tex`\vec{x}`}, parallel to{' '}
              {tex`\vec{y}`}, and also project {tex`\vec{z}`} onto the line of {tex`\vec{y}`},
              parallel to {tex`\vec{x}`}. You have now formed a parallelogram with diagonal{' '}
              {tex`\vec{z}`} is, and whose sides are {tex`\alpha\vec{x}`} and {tex`\beta\vec{y}`}.
              Try again to read {tex`\alpha`} and {tex`\beta`} from the figure!
            </p>
            <div class="flex justify-center">
              <ThreeVectors2D
                x={ctx.data.x}
                y={ctx.data.y}
                z={ctx.data.z}
                alpha={ctx.data.alpha}
                beta={ctx.data.beta}
              />
            </div>
          </>
        }
      >
        <p>
          Right! {tex`\alpha\vec{x}`} and {tex`\beta\vec{y}`} are the projections of {tex`\vec{z}`}{' '}
          onto the lines of {tex`\vec{x}`} and {tex`\vec{y}`}, each parallel to the other vector,
          and {tex`\vec{z}`} is the diagonal of the parallelogram they form:
        </p>
        {tex`
        \vec{z}=${coefficient(ctx.data.alpha)}\vec{x}${ctx.data.beta < 0 ? '' : '+'}${coefficient(ctx.data.beta)}\vec{y}`}
        <div class="flex justify-center">
          <ThreeVectors2D
            x={ctx.data.x}
            y={ctx.data.y}
            z={ctx.data.z}
            alpha={ctx.data.alpha}
            beta={ctx.data.beta}
          />
        </div>
      </Show>
    )
  },
})

/**
 * Whether z is in span(x, y), on a figure of ℝ², with x and y independent.
 * A right answer goes on to read α and β such that z = αx + βy;
 * a wrong one first asks whether x and y are dependent, then recalls that they span the plane.
 */
export const InSpanFigure = createDerivedStep(
  MultipleChoice,
  { x: 'vector', y: 'vector', z: 'vector' },
  (data) => ({
    prompt: (
      <>
        <div class="flex justify-center">
          <ThreeVectors2D x={data.x} y={data.y} z={data.z} />
        </div>
        <p>
          Is {tex`\vec{z}`} in {tex`\mathrm{span}(\vec{x},\vec{y})`}?
        </p>
      </>
    ),
    choices: { yes: 'Yes', no: 'No' },
    answer: 'yes',
  }),
  {
    name: 'IA1M/vectors/in-span-figure',
    feedback: (ctx) => (
      <Show
        when={ctx.correct}
        fallback={
          <>
            <p>
              Not quite. First, look at {tex`\vec{x}`} and {tex`\vec{y}`}:
            </p>
            <DependenceTwoVectors x={ctx.data.x} y={ctx.data.y}>
              <p>
                Two linearly independent vectors of {tex`\mathbb{R}^2`} span the whole plane: so{' '}
                {tex`\vec{z}`} is in {tex`\mathrm{span}(\vec{x},\vec{y})`}, and there is a linear
                combination of {tex`\vec{x}`} and {tex`\vec{y}`} equal to {tex`\vec{z}`}.
              </p>
              <ReadCoefficients x={ctx.data.x} y={ctx.data.y} z={ctx.data.z} />
            </DependenceTwoVectors>
          </>
        }
      >
        <p>
          Right! So there is a linear combination of {tex`\vec{x}`} and {tex`\vec{y}`} equal to{' '}
          {tex`\vec{z}`}:
        </p>
        <ReadCoefficients x={ctx.data.x} y={ctx.data.y} z={ctx.data.z} />
      </Show>
    ),
  },
)
