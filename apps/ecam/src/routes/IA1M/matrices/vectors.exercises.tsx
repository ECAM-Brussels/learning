import { Attempt, Board } from '@learning/components'
import { createDerivedStep, createStep, tex, Vector } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { dynamic } from '@solidjs/web'
import { Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { ThreeVectors3D, TwoVectors } from './vectors.figures'

type Pair = { x: number[]; y: number[] }
type Name = keyof Pair

const COLORS = { x: '#0369a1', y: '#b45309' }

// The same on every axis, so that parallel vectors also look parallel.
const extent = ({ x, y }: { x: Vector; y: Vector }) =>
  Math.max(3, ...[...x.N(), ...y.N()].map(Math.abs)) + 1

/**
 * Asks whether two vectors are linearly dependent. A dependent pair answered rightly asks for
 * the ratio; answered wrongly, whether the vectors are parallel first. A pair with the zero
 * vector is explained instead, since no ratio may exist.
 */
export const DependenceTwoVectors = createDerivedStep(
  MultipleChoice,
  { x: 'vector', y: 'vector' },
  (data) => ({
    prompt: (
      <>
        <p>Are the vectors</p>
        <div class="flex justify-center">
          {tex`\mathbf{x}=${data.x},\qquad\mathbf{y}=${data.y}`}
        </div>
        <p>linearly dependent or linearly independent?</p>
      </>
    ),
    choices: { dependent: 'Linearly dependent', independent: 'Linearly independent' },
    answer: data.x.isDependent(data.y) ? 'dependent' : 'independent',
  }),
  {
    name: 'IA1M/vectors/dependence-two-vectors',
    feedback: (ctx) => (
      <Switch>
        <Match when={ctx.data.x.isZero() || ctx.data.y.isZero()}>
          <p>
            {ctx.correct ? 'Indeed! ' : 'Not quite. '}
            One of the vectors is the zero vector, which is a multiple of any vector: a set that
            contains the zero vector is always linearly dependent.
          </p>
        </Match>
        <Match when={ctx.data.x.isDependent(ctx.data.y) && ctx.correct}>
          <FindRatio x={ctx.data.x} y={ctx.data.y} />
        </Match>
        <Match when={ctx.data.x.isDependent(ctx.data.y)}>
          <ParallelVectors x={ctx.data.x} y={ctx.data.y}>
            <p>
              Remember that two parallel vectors are always linearly dependent: one of them is a
              multiple of the other.
            </p>
            <FindRatio x={ctx.data.x} y={ctx.data.y} />
          </ParallelVectors>
        </Match>
        <Match when={ctx.correct}>
          <p>
            Indeed! There is no {tex`\alpha`} such that {tex`\mathbf{y}=\alpha\mathbf{x}`}: the
            vectors are linearly independent.
          </p>
        </Match>
        <Match when={!ctx.correct}>
          <p>
            Check carefully: there is no {tex`\alpha`} such that {tex`\mathbf{y}=\alpha\mathbf{x}`},
            because these vectors are not parallel:
          </p>
          <div class="flex justify-center">
            <TwoVectors x={ctx.data.x} y={ctx.data.y} />
          </div>
          <ctx.Self />
        </Match>
      </Switch>
    ),
  },
)

/**
 * Asks whether two vectors are parallel. The first wrong answer makes the student draw them,
 * then asks again; a second wrong answer is explained, so the exercise always ends.
 * Its children follow a right answer, or the explanation.
 */
export const ParallelVectors = createDerivedStep(
  MultipleChoice,
  { x: 'vector', y: 'vector', afterDrawing: v.optional(v.boolean(), false) },
  (data) => ({
    prompt: (
      <>
        <p>{data.afterDrawing ? 'Look at your drawing: are the vectors' : 'Are the vectors'}</p>
        <div class="flex justify-center">
          {tex`\mathbf{x}=${data.x},\qquad\mathbf{y}=${data.y}`}
        </div>
        <p>parallel?</p>
      </>
    ),
    choices: { parallel: 'Parallel', notParallel: 'Not parallel' },
    answer: data.x.isDependent(data.y) ? 'parallel' : 'notParallel',
  }),
  {
    name: 'IA1M/vectors/parallel-vectors',
    // Drawing allows resubmissions, which this question would otherwise inherit.
    options: { allowResubmissions: false },
    feedback: (ctx) => {
      const parallel = () => ctx.data.x.isDependent(ctx.data.y)
      return (
        <Switch>
          <Match when={!ctx.correct && !ctx.data.afterDrawing}>
            <DrawTwoVectors x={ctx.data.x} y={ctx.data.y}>
              <ParallelVectors x={ctx.data.x} y={ctx.data.y} afterDrawing>
                {ctx.next}
              </ParallelVectors>
            </DrawTwoVectors>
          </Match>
          <Match when={parallel()}>
            <p>
              {ctx.correct ? 'Right! ' : 'Not quite. '}
              Both arrows lie on the same line through the origin, so {tex`\mathbf{x}`} and{' '}
              {tex`\mathbf{y}`} are parallel: one of them is a multiple of the other.
            </p>
            <Show when={!ctx.correct}>{ctx.next}</Show>
          </Match>
          <Match when={!parallel()}>
            <p>
              {ctx.correct ? 'Right! ' : 'Not quite. '}
              The arrows don't lie on the same line through the origin, so {tex`\mathbf{x}`} and{' '}
              {tex`\mathbf{y}`} are not parallel: neither is a multiple of the other.
            </p>
            <Show when={!ctx.correct}>{ctx.next}</Show>
          </Match>
        </Switch>
      )
    },
  },
)

/** For parallel vectors, x not zero: the α such that y = αx, which the student may retry. */
export const FindRatio = createStep({
  name: 'IA1M/vectors/find-ratio',
  options: { allowResubmissions: true },
  schema: {
    data: { x: 'vector', y: 'vector' },
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>For the vectors</p>
      <div class="flex justify-center">
        {tex`\mathbf{x}=${ctx.data.x},\qquad\mathbf{y}=${ctx.data.y}`}
      </div>
      <p>
        find {tex`\alpha`} such that {tex`\mathbf{y}=\alpha\mathbf{x}`}:
      </p>
      <Attempt>
        {tex`\alpha =`}
        {ctx.inputs.attempt}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.x.ratio(ctx.data.y)!),
  feedback: (ctx) => (
    <Show
      when={ctx.correct}
      fallback={
        <p>
          Not quite! Check this: is {tex`\mathbf{y}`} equal to {tex`${ctx.inputs.attempt}`} times{' '}
          {tex`\mathbf{x}`}? Try again!
        </p>
      }
    >
      <p>Indeed:</p>
      {tex`
      \mathbf{y}=${ctx.data.x.ratio(ctx.data.y)}\mathbf{x}`}
    </Show>
  ),
})

const unit = (dimension: number, i: number) =>
  Array.from({ length: dimension }, (_, j) => (i === j ? 1 : 0))

/** The student places x and y, and may retry until both are right. Its children follow. */
export const DrawTwoVectors = createStep({
  name: 'IA1M/vectors/draw-two-vectors',
  schema: {
    data: { x: 'vector', y: 'vector' },
    inputs: { x: v.array(v.number()), y: v.array(v.number()) },
  },
  options: { allowResubmissions: true },
  initialState: (data) => {
    const n = data.x.dimension
    return { x: unit(n, 0), y: unit(n, 1) }
  },
  prompt: (ctx) => {
    const Drawing = dynamic(() => (ctx.data.x.dimension === 2 ? Draw2D : Draw3D))
    return (
      <>
        <p>
          Draw {tex`\mathbf{x}`} and {tex`\mathbf{y}`}:{' '}
          {ctx.data.x.dimension === 2
            ? 'drag the heads of the arrows to the right points.'
            : 'move the sliders until the arrows are at the right places.'}
        </p>
        <Drawing
          target={ctx.data}
          drawn={{
            x: ctx.state.current.x ?? unit(ctx.data.x.dimension, 0),
            y: ctx.state.current.y ?? unit(ctx.data.x.dimension, 1),
          }}
          locked={ctx.state.correct === true}
          onChange={(name, value) => ctx.state.set(name, value)}
        />
      </>
    )
  },
  grade: (ctx) => [ctx.data.x.isEqual(ctx.inputs.x), ctx.data.y.isEqual(ctx.inputs.y)],
  feedback: (ctx) => (
    <Show
      when={ctx.correct}
      fallback={<p>Not quite: compare the coordinates of your arrows with the vectors.</p>}
    >
      <p>Well done!</p>
    </Show>
  ),
})

type Placing = {
  target: { x: Vector; y: Vector }
  drawn: Pair
  locked: boolean
  onChange: (name: Name, value: number[]) => void
}

function Draw2D(props: Placing) {
  const size = () => extent(props.target) + 0.5
  const arrow = (name: Name) => {
    const head = () => props.drawn[name] as [number, number]
    return (
      <>
        <Board.Arrow from={[0, 0]} to={head()} color={COLORS[name]} strokeWidth={3} fixed />
        <Board.Point
          position={head()}
          name={`\\mathbf{${name}}`}
          color={COLORS[name]}
          snapToGrid
          fixed={props.locked}
          onDrag={(point) => props.onChange(name, [point.X(), point.Y()])}
        />
      </>
    )
  }
  return (
    <Board axis grid boundingBox={[-size(), size(), size(), -size()]} class="h-96 w-96">
      {arrow('x')}
      {arrow('y')}
    </Board>
  )
}

function Draw3D(props: Placing) {
  const size = () => extent(props.target)
  const arrow = (name: Name) => {
    const head = () => props.drawn[name] as [number, number, number]
    return (
      <>
        <Board.Vector3D from={[0, 0, 0]} to={head()} strokeColor={COLORS[name]} strokeWidth={3} />
        <Board.Point3D
          position={head()}
          name={`\\mathbf{${name}}`}
          size={0}
          fixed
          label={{ strokeColor: COLORS[name] }}
        />
      </>
    )
  }
  const sliders = (name: Name) => (
    <fieldset class="flex flex-col gap-1">
      <legend style={{ color: COLORS[name] }}>{tex`\mathbf{${name}}`}</legend>
      {[1, 2, 3].map((component, i) => (
        <label class="flex items-center gap-2">
          <span class="w-6">{tex`${name}_${component}`}</span>
          <input
            type="range"
            min={-size()}
            max={size()}
            step={1}
            value={props.drawn[name][i]}
            disabled={props.locked}
            onInput={(event) =>
              props.onChange(
                name,
                props.drawn[name].map((c, j) => (i === j ? event.currentTarget.valueAsNumber : c)),
              )
            }
          />
          <output class="w-6 text-right" textContent={String(props.drawn[name][i])} />
        </label>
      ))}
    </fieldset>
  )
  return (
    <div class="flex flex-wrap items-center justify-center gap-8">
      <Board boundingBox={[-8, 8, 8, -8]} class="h-96 w-96">
        <Board.View3D
          position={[-6, -3]}
          size={[12, 10]}
          bounds={[
            [-size(), size()],
            [-size(), size()],
            [-size(), size()],
          ]}
          depthOrder={{ enabled: true }}
          az={{ slider: { start: 1 } }}
          el={{ slider: { start: 0.3 } }}
          xAxis={{ name: '1' }}
          yAxis={{ name: '2' }}
          zAxis={{ name: '3' }}
          xPlaneRear={{ fillOpacity: 0.1 }}
          yPlaneRear={{ fillOpacity: 0.1 }}
          zPlaneRear={{ fillOpacity: 0.1 }}
        >
          {arrow('x')}
          {arrow('y')}
        </Board.View3D>
      </Board>
      <div class="flex gap-6">
        {sliders('x')}
        {sliders('y')}
      </div>
    </div>
  )
}

/**
 * Asks whether three vectors of ℝ³ are linearly dependent. A wrong answer asks whether they are
 * coplanar, then if needed for their determinant, before asking again; asked again, a wrong
 * answer is explained, so the exercise always ends.
 */
export const DependenceThreeVectors = createDerivedStep(
  MultipleChoice,
  { x1: 'vector', x2: 'vector', x3: 'vector', again: v.optional(v.boolean(), false) },
  (data) => ({
    prompt: (
      <>
        <p>{data.again ? 'Now, are the vectors' : 'Are the vectors'}</p>
        <div class="flex justify-center">
          {tex`\mathbf{x_1}=${data.x1},\qquad\mathbf{x_2}=${data.x2},\qquad\mathbf{x_3}=${data.x3}`}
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
              <DependenceThreeVectors x1={ctx.data.x1} x2={ctx.data.x2} x3={ctx.data.x3} again />
            </CoplanarVectors>
          }
        >
          <p>{ctx.correct ? 'Indeed! Their triple product is' : 'Their triple product is'}</p>
          <div class="flex justify-center">
            {tex`
            \mathbf{x_1}\cdot(\mathbf{x_2}\times\mathbf{x_3})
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
          {tex`\mathbf{x_1}=${data.x1},\qquad\mathbf{x_2}=${data.x2},\qquad\mathbf{x_3}=${data.x3}`}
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
