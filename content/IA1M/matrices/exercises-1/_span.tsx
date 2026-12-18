import { Attempt, Board } from '@learning/components'
import {
  createDerivedStep,
  createStep,
  expr,
  matrix,
  schemas,
  tex,
  type Vector,
} from '@learning/core'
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
        \mathbf{x_1}=${data.x1},\qquad\mathbf{x_2}=${data.x2},\qquad\mathbf{x_3}=${data.x3}`}
        <p>
          Is {tex`\mathbf{x_3}`} in {tex`\mathrm{span}(\mathbf{x_1},\mathbf{x_2})`}?
        </p>
      </>
    ),
    choices: { yes: 'Yes', no: 'No' },
    answer: matrix.fromColumns(data.x1, data.x2, data.x3).det().N() === 0 ? 'yes' : 'no',
  }),
  {
    feedback: (ctx) => {
      const conclusion = () => (
        <>
          <p>
            <Show
              when={matrix.fromColumns(ctx.data.x1, ctx.data.x2, ctx.data.x3).det().N() === 0}
              fallback={
                <>
                  Their triple product is not 0: the three vectors are not coplanar, so{' '}
                  {tex`\mathbf{x_3}`} is not in the plane{' '}
                  {tex`\mathrm{span}(\mathbf{x_1},\mathbf{x_2})`}.
                </>
              }
            >
              Their triple product is 0: the three vectors are coplanar, so {tex`\mathbf{x_3}`} is
              in the plane {tex`\mathrm{span}(\mathbf{x_1},\mathbf{x_2})`}.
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
                {tex`\mathbf{x_3}`} is in {tex`\mathrm{span}(\mathbf{x_1},\mathbf{x_2})`} exactly
                when the three vectors are coplanar, that is when their triple product is 0.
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
  { vectors: v.array(schemas.vector) },
  (data) => {
    const [first] = data.vectors
    const n = first!.dimension
    return {
      prompt: (
        <>
          <div class="flex justify-center gap-8">
            <For each={data.vectors}>{(x, i) => <>{tex`\mathbf{x_${i() + 1}}=${x}`}</>}</For>
          </div>
          <p>Do these vectors form a basis of {tex`\mathbb{R}^${n}`}?</p>
        </>
      ),
      choices: { yes: 'Yes', no: 'No' },
      // Checked in this order: only as many vectors as the dimension have a determinant.
      answer:
        data.vectors.length === n &&
        matrix
          .fromColumns(...data.vectors)
          .det()
          .N() !== 0
          ? 'yes'
          : 'no',
    }
  },
  {
    feedback: (ctx) => {
      const n = () => ctx.data.vectors[0]!.dimension
      const count = () => ctx.data.vectors.length
      const independent = () =>
        matrix
          .fromColumns(...ctx.data.vectors)
          .det()
          .N() !== 0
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
    <Board axis grid boundingBox={[-range(), range(), range(), -range()]} class="size-96">
      <Show when={props.alpha !== undefined && props.beta !== undefined}>
        <Board.Arrow from={[0, 0]} to={alphaX()} color={X1_COLOR} dash={2} fixed />
        <Board.Arrow from={[0, 0]} to={betaY()} color={X2_COLOR} dash={2} fixed />
        <Board.Segment from={alphaX()} to={z()} color={X2_COLOR} dash={2} fixed />
        <Board.Segment from={betaY()} to={z()} color={X1_COLOR} dash={2} fixed />
        {name(alphaX(), '\\alpha\\mathbf{x}', X1_COLOR)}
        {name(betaY(), '\\beta\\mathbf{y}', X2_COLOR)}
      </Show>
      <Board.Arrow from={[0, 0]} to={x()} color={X1_COLOR} strokeWidth={3} fixed />
      <Board.Arrow from={[0, 0]} to={y()} color={X2_COLOR} strokeWidth={3} fixed />
      <Board.Arrow from={[0, 0]} to={z()} color={X3_COLOR} strokeWidth={3} fixed />
      {name(x(), '\\mathbf{x}', X1_COLOR)}
      {name(y(), '\\mathbf{y}', X2_COLOR)}
      {name(z(), '\\mathbf{z}', X3_COLOR)}
    </Board>
  )
}

/**
 * The coefficients α and β of z = αx + βy, read on a grid that shows no coordinates;
 * a wrong answer shows the projections of z that give them,
 * onto the line of x parallel to y, and onto the line of y parallel to x.
 */
export const ReadCoefficients = createStep({
  options: { allowResubmissions: true },
  schema: {
    data: v.pipe(
      v.object({ x: schemas.vector, y: schemas.vector, z: schemas.vector }),
      v.transform((data) => {
        // Cramer's rule: z = αx + βy is a system of two equations.
        const det = matrix.fromColumns(data.x, data.y).det().N()
        return {
          ...data,
          alpha: matrix.fromColumns(data.z, data.y).det().N() / det,
          beta: matrix.fromColumns(data.x, data.z).det().N() / det,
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
        \mathbf{z}=\alpha\mathbf{x}+\beta\mathbf{y}`}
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
              Not quite. Project {tex`\mathbf{z}`} onto the line of {tex`\mathbf{x}`}, parallel to{' '}
              {tex`\mathbf{y}`}, and also project {tex`\mathbf{z}`} onto the line of{' '}
              {tex`\mathbf{y}`}, parallel to {tex`\mathbf{x}`}. You have now formed a parallelogram
              with diagonal {tex`\mathbf{z}`} is, and whose sides are {tex`\alpha\mathbf{x}`} and{' '}
              {tex`\beta\mathbf{y}`}. Try again to read {tex`\alpha`} and {tex`\beta`} from the
              figure!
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
          Right! {tex`\alpha\mathbf{x}`} and {tex`\beta\mathbf{y}`} are the projections of{' '}
          {tex`\mathbf{z}`} onto the lines of {tex`\mathbf{x}`} and {tex`\mathbf{y}`}, each parallel
          to the other vector, and {tex`\mathbf{z}`} is the diagonal of the parallelogram they form:
        </p>
        {tex`
        \mathbf{z}=${coefficient(ctx.data.alpha)}\mathbf{x}${ctx.data.beta < 0 ? '' : '+'}${coefficient(ctx.data.beta)}\mathbf{y}`}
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
          Is {tex`\mathbf{z}`} in {tex`\mathrm{span}(\mathbf{x},\mathbf{y})`}?
        </p>
      </>
    ),
    choices: { yes: 'Yes', no: 'No' },
    answer: 'yes',
  }),
  {
    feedback: (ctx) => (
      <Show
        when={ctx.correct}
        fallback={
          <>
            <p>
              Not quite. First, look at {tex`\mathbf{x}`} and {tex`\mathbf{y}`}:
            </p>
            <DependenceTwoVectors x={ctx.data.x} y={ctx.data.y}>
              <p>
                Two linearly independent vectors of {tex`\mathbb{R}^2`} span the whole plane: so{' '}
                {tex`\mathbf{z}`} is in {tex`\mathrm{span}(\mathbf{x},\mathbf{y})`}, and there is a
                linear combination of {tex`\mathbf{x}`} and {tex`\mathbf{y}`} equal to{' '}
                {tex`\mathbf{z}`}.
              </p>
              <ReadCoefficients x={ctx.data.x} y={ctx.data.y} z={ctx.data.z} />
            </DependenceTwoVectors>
          </>
        }
      >
        <p>
          Right! So there is a linear combination of {tex`\mathbf{x}`} and {tex`\mathbf{y}`} equal
          to {tex`\mathbf{z}`}:
        </p>
        <ReadCoefficients x={ctx.data.x} y={ctx.data.y} z={ctx.data.z} />
      </Show>
    ),
  },
)
