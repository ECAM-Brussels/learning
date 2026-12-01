import { Attempt, Board } from '@learning/components'
import { createDerivedStep, createStep, Sequence, tex, Vector } from '@learning/core'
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

/** Asks, for each pair of vectors, whether they are linearly dependent. */
export function Dependence(props: { id: string; pairs: Pair[] }) {
  return (
    <Sequence id={props.id}>
      {props.pairs.map((pair) => (
        <DependentOrIndependentTwoVectors x={pair.x} y={pair.y} />
      ))}
    </Sequence>
  )
}

const pair = { x: 'vector', y: 'vector' } as const

export const DependentOrIndependentTwoVectors = createDerivedStep(
  MultipleChoice,
  v.pipe(
    v.object({ x: Vector, y: Vector }),
    v.transform((data) => ({
      ...data,
      // Not isParallel, which asks SymAPI: answer must be known at once.
      dependent: data.x.isZero() || data.y.isZero() || data.x.ratio(data.y) !== undefined,
    })),
  ),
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
    answer: data.dependent ? 'dependent' : 'independent',
  }),
  {
    name: 'IA1M/vectors/dependence',
    feedback: (ctx) => (
      <Switch>
        <Match when={ctx.data.dependent && ctx.correct}>
          <Multiple x={ctx.data.x} y={ctx.data.y} />
        </Match>
        <Match when={ctx.data.dependent}>
          <Parallel x={ctx.data.x} y={ctx.data.y} />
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
            <TwoVectors x={ctx.data.x.N()} y={ctx.data.y.N()} />
          </div>
          <ctx.Self />
        </Match>
      </Switch>
    ),
  },
)

/**
 * For dependent vectors. The first time the student answers "not parallel", they draw the vectors
 * and are asked again; answering it a second time shows why they are parallel, so the
 * exercise always ends.
 */
export const Parallel = createDerivedStep(
  MultipleChoice,
  { ...pair, afterDrawing: v.optional(v.boolean(), false) },
  (data) => ({
    prompt: (
      <p>
        {data.afterDrawing ? 'Look at your drawing: are ' : 'Are '}
        {tex`\mathbf{x}`} and {tex`\mathbf{y}`} parallel?
      </p>
    ),
    choices: { parallel: 'Parallel', notParallel: 'Not parallel' },
    answer: 'parallel',
  }),
  {
    name: 'IA1M/vectors/parallel',
    // Drawing allows resubmissions, which this question would otherwise inherit.
    options: { allowResubmissions: false },
    feedback: (ctx) => (
      <Show
        when={ctx.correct || ctx.data.afterDrawing}
        fallback={<Draw x={ctx.data.x} y={ctx.data.y} />}
      >
        <Show when={!ctx.correct}>
          <p>
            Both arrows lie on the same line through the origin, so {tex`\mathbf{x}`} and{' '}
            {tex`\mathbf{y}`} are parallel.
          </p>
        </Show>
        <p>
          Remember that two parallel vectors are always linearly dependent: one of them is a
          multiple of the other.
        </p>
        <Multiple x={ctx.data.x} y={ctx.data.y} />
      </Show>
    ),
  },
)

/** For dependent vectors: the α such that y = αx, or x = αy when x is zero. */
export const Multiple = createStep({
  name: 'IA1M/vectors/multiple',
  options: { allowResubmissions: true },
  schema: {
    data: v.pipe(
      v.object({ x: Vector, y: Vector }),
      v.transform((data) => {
        // y = αx, unless x is zero: then no α may exist, and x = αy is asked instead.
        const [left, right] = data.x.isZero() ? (['x', 'y'] as const) : (['y', 'x'] as const)
        // alpha is undefined when both vectors are zero: every α is then right.
        return { ...data, left, right, alpha: data[right].ratio(data[left]) }
      }),
    ),
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>For the vectors</p>
      <div class="flex justify-center">
        {tex`\mathbf{x}=${ctx.data.x},\qquad\mathbf{y}=${ctx.data.y}`}
      </div>
      <p>write one vector as a multiple of the other:</p>
      <p>
        find {tex`\alpha`} such that{' '}
        {tex`\mathbf{${ctx.data.left}}=\alpha\mathbf{${ctx.data.right}}`}:
      </p>
      <Attempt>
        {tex`\alpha =`}
        {ctx.inputs.attempt}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.data.alpha === undefined || ctx.inputs.attempt.isEqual(ctx.data.alpha),
  feedback: (ctx) => (
    <Show
      when={!ctx.correct}
      fallback={
        <p>
          Indeed:{' '}
          {tex`
            \mathbf{${ctx.data.left}} = ${ctx.data.alpha}\mathbf{${ctx.data.right}}
            `}
          .
        </p>
      }
    >
      <p>
        Not quite! Check this: is {tex`\mathbf{${ctx.data.left}}`} equal to{' '}
        {tex`${ctx.inputs.attempt}`} times {tex`\mathbf{${ctx.data.right}}`}? Try again!
      </p>
    </Show>
  ),
})

const unit = (dimension: number, i: number) =>
  Array.from({ length: dimension }, (_, j) => (i === j ? 1 : 0))

/** The student places x and y, and may retry until both are right. */
export const Draw = createStep({
  name: 'IA1M/vectors/draw',
  schema: { data: pair, inputs: { x: v.array(v.number()), y: v.array(v.number()) } },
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
      <Parallel x={ctx.data.x} y={ctx.data.y} afterDrawing />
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

/** Asks, for each triple of vectors of ℝ³, whether they are linearly dependent. */
export function DependenceThreeVectors(props: {
  id: string
  triples: { x1: number[]; x2: number[]; x3: number[] }[]
}) {
  return (
    <Sequence id={props.id}>
      {props.triples.map((triple) => (
        <DependentOrIndependentThreeVectors x1={triple.x1} x2={triple.x2} x3={triple.x3} />
      ))}
    </Sequence>
  )
}

const triple = { x1: Vector, x2: Vector, x3: Vector }

// The triple product is the determinant with the vectors as columns:
// it is 0 exactly when they are coplanar, that is linearly dependent.
const withDeterminant = <T extends { x1: Vector; x2: Vector; x3: Vector }>(data: T) => {
  const det = data.x1.det(data.x2, data.x3)
  return { ...data, det, matrix: data.x1.detMatrix(data.x2, data.x3), dependent: det.N() === 0 }
}

/**
 * Asks whether three vectors of ℝ³ are linearly dependent. A wrong answer asks whether they are
 * coplanar, then if needed for their determinant, before asking again; asked again, a wrong
 * answer is explained, so the exercise always ends.
 */
export const DependentOrIndependentThreeVectors = createDerivedStep(
  MultipleChoice,
  v.pipe(
    v.object({ ...triple, again: v.optional(v.boolean(), false) }),
    v.transform(withDeterminant),
  ),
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
    answer: data.dependent ? 'dependent' : 'independent',
  }),
  {
    name: 'IA1M/vectors/dependence-3d',
    feedback: (ctx) => (
      <Show
        when={ctx.correct || ctx.data.again}
        fallback={
          <Coplanar x1={ctx.data.x1} x2={ctx.data.x2} x3={ctx.data.x3}>
            <DependentOrIndependentThreeVectors
              x1={ctx.data.x1}
              x2={ctx.data.x2}
              x3={ctx.data.x3}
              again
            />
          </Coplanar>
        }
      >
        <p>{ctx.correct ? 'Indeed! Their triple product is' : 'Their triple product is'}</p>
        <div class="flex justify-center">
          {tex`\mathbf{x_1}\cdot(\mathbf{x_2}\times\mathbf{x_3})=${ctx.data.matrix}=${ctx.data.det}`}
        </div>
        <p>
          so the vectors are {ctx.data.dependent ? 'coplanar' : 'not coplanar'}: they are linearly{' '}
          {ctx.data.dependent ? 'dependent' : 'independent'}.
        </p>
        <Show when={ctx.correct}>
          <div class="flex justify-center">
            <ThreeVectors3D x1={ctx.data.x1.N()} x2={ctx.data.x2.N()} x3={ctx.data.x3.N()} />
          </div>
        </Show>
      </Show>
    ),
  },
)

/**
 * Asks whether three vectors of ℝ³ are coplanar; a wrong answer asks for their determinant.
 * Its children follow a right answer, or the determinant.
 */
export const Coplanar = createDerivedStep(
  MultipleChoice,
  v.pipe(v.object(triple), v.transform(withDeterminant)),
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
    answer: data.dependent ? 'coplanar' : 'notCoplanar',
  }),
  {
    name: 'IA1M/vectors/coplanar',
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
    data: v.pipe(v.object(triple), v.transform(withDeterminant)),
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>Compute the determinant</p>
      <Attempt>
        {tex`${ctx.data.matrix}=`}
        {ctx.inputs.attempt}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.det),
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
      <p>Indeed: the determinant is {tex`${ctx.data.det}`}.</p>
    </Show>
  ),
})
