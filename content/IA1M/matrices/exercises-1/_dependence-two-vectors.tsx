import { Attempt, Board } from '@learning/components'
import { createDerivedStep, createStep, expr, tex, vector, type Vector } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { dynamic } from '@solidjs/web'
import { randomInt, sample } from 'es-toolkit'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { squareRange, TwoVectors, View3D, X1_COLOR, X2_COLOR } from '../vectors.figures'

// Each question's numbers are drawn by the function before it,
// given in the page as `generate={randomDependenceFigure2D}`:
// they are saved with the answer, and restored on the next visit.
// `randomInt(a, b)` draws an integer from a to b - 1.

export const randomDependenceFigure2D = () => {
  const x = [sample([-3, -2, -1, 1, 2, 3]), randomInt(-3, 4)]
  if (randomInt(0, 2) === 1) {
    const k = sample([-2, -1, 2])
    return { x, y: x.map((c) => k * c) }
  }
  for (;;) {
    const y = [randomInt(-3, 4), randomInt(-3, 4)]
    if (x[0]! * y[1]! - x[1]! * y[0]! !== 0) return { x, y }
  }
}

export const DependenceFigure2D = createDerivedStep(
  MultipleChoice,
  { x: 'vector', y: 'vector' },
  ({ x, y }) => ({
    prompt: (
      <>
        <div class="flex justify-center">
          <TwoVectors x={x} y={y} />
        </div>
        <p>
          Are {tex`\mathbf{x}`} and {tex`\mathbf{y}`} linearly dependent or linearly independent?
        </p>
      </>
    ),
    choices: { dependent: 'Linearly dependent', independent: 'Linearly independent' },
    answer: vector
      .areDependent(x, y)
      .then((dependent) => (dependent ? 'dependent' : 'independent')),
    shuffle: true,
  }),
  {
    feedback: (ctx) => {
      // The α such that y = αx, if there is one: x is never zero.
      const ratio = createMemo(() => ctx.data.x.scaleFactorTo(ctx.data.y), {
        name: 'dependence-figure-ratio',
      })
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          <Show
            when={ratio() !== undefined}
            fallback={
              <p>
                The arrows are not on the same line through the origin: no {tex`\alpha`} gives{' '}
                {tex`\mathbf{y}=\alpha\mathbf{x}`}, so they are linearly independent.
              </p>
            }
          >
            <p>The arrows are on the same line through the origin:</p>
            {tex`
            \mathbf{y}=${expr('a\\mathbf{x}').subs({ a: ratio()! })}`}
            <p>So they are linearly dependent.</p>
          </Show>
        </>
      )
    },
  },
)

type Pair = { x: number[]; y: number[] }
type Name = keyof Pair

const COLORS = { x: X1_COLOR, y: X2_COLOR }

/**
 * Asks whether two vectors are linearly dependent. A dependent pair answered rightly asks for
 * the ratio; a wrong answer asks whether the vectors are parallel first, then, if they are, for
 * the ratio. A pair with the zero vector is explained instead, since no ratio may exist.
 * Its children follow a right answer, or the end of that remediation.
 */
export const DependenceTwoVectors = createDerivedStep(
  MultipleChoice,
  { x: 'vector', y: 'vector' },
  (data) => ({
    prompt: (
      <>
        <p>Are the vectors</p>
        {tex`
        \mathbf{x}=${data.x},\qquad\mathbf{y}=${data.y}`}
        <p>linearly dependent or linearly independent?</p>
      </>
    ),
    choices: { dependent: 'Linearly dependent', independent: 'Linearly independent' },
    answer: vector
      .areDependent(data.x, data.y)
      .then((dependent) => (dependent ? 'dependent' : 'independent')),
  }),
  {
    feedback: (ctx) => {
      // Two vectors are dependent exactly when they are parallel.
      const dependent = createMemo(() => vector.areDependent(ctx.data.x, ctx.data.y), {
        name: 'dependence-two-vectors',
      })
      return (
        <Switch>
          <Match when={ctx.data.x.norm().N() === 0 || ctx.data.y.norm().N() === 0}>
            <p>
              {ctx.correct ? 'Indeed! ' : 'Not quite. '}
              One of the vectors is the zero vector, which is a multiple of any vector: a set that
              contains the zero vector is always linearly dependent.
            </p>
            <Show when={!ctx.correct}>{ctx.next}</Show>
          </Match>
          <Match when={dependent() && ctx.correct}>
            <FindRatio x={ctx.data.x} y={ctx.data.y} />
          </Match>
          <Match when={!ctx.correct}>
            <ParallelVectors x={ctx.data.x} y={ctx.data.y}>
              <Show
                when={dependent()}
                fallback={
                  <>
                    <p>
                      Remember that two vectors that are not parallel are linearly independent:
                      neither is a multiple of the other.
                    </p>
                    <ctx.Self />
                  </>
                }
              >
                <p>
                  Remember that two parallel vectors are always linearly dependent: one of them is a
                  multiple of the other.
                </p>
                <FindRatio x={ctx.data.x} y={ctx.data.y}>
                  {ctx.next}
                </FindRatio>
              </Show>
            </ParallelVectors>
          </Match>
          <Match when={ctx.correct}>
            <p>
              Indeed! There is no {tex`\alpha`} such that {tex`\mathbf{y}=\alpha\mathbf{x}`}: the
              vectors are linearly independent.
            </p>
            <TwoVectors x={ctx.data.x} y={ctx.data.y} />
          </Match>
        </Switch>
      )
    },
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
        {tex`
        \mathbf{x}=${data.x},\qquad\mathbf{y}=${data.y}`}
        <p>parallel?</p>
      </>
    ),
    choices: { parallel: 'Parallel', notParallel: 'Not parallel' },
    answer: data.x.isParallel(data.y).then((parallel) => (parallel ? 'parallel' : 'notParallel')),
  }),
  {
    // Drawing allows resubmissions, which this question would otherwise inherit.
    options: { allowResubmissions: false },
    feedback: (ctx) => {
      const parallel = createMemo(() => ctx.data.x.isParallel(ctx.data.y), {
        name: 'parallel-vectors',
      })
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
  options: { allowResubmissions: true },
  schema: {
    data: { x: 'vector', y: 'vector' },
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>For the vectors</p>
      {tex`
      \mathbf{x}=${ctx.data.x},\qquad\mathbf{y}=${ctx.data.y}`}
      <p>
        find {tex`\alpha`} such that {tex`\mathbf{y}=\alpha\mathbf{x}`}:
      </p>
      <Attempt>
        {tex`\alpha =`}
        {ctx.inputs.attempt}
      </Attempt>
    </>
  ),
  grade: async (ctx) => ctx.inputs.attempt.isEqual((await ctx.data.x.scaleFactorTo(ctx.data.y))!),
  feedback: (ctx) => {
    const ratio = createMemo(() => ctx.data.x.scaleFactorTo(ctx.data.y), { name: 'find-ratio' })
    return (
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
      \mathbf{y}=${expr('a\\mathbf{x}').subs({ a: ratio()! })}`}
      </Show>
    )
  },
})

const unit = (dimension: number, i: number) =>
  Array.from({ length: dimension }, (_, j) => (i === j ? 1 : 0))

/** The student places x and y, and may retry until both are right. Its children follow. */
const DrawTwoVectors = createStep({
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
  const size = () => squareRange(props.target.x, props.target.y) + 0.5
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
    <Board axis grid boundingBox={[-size(), size(), size(), -size()]} class="size-96">
      {arrow('x')}
      {arrow('y')}
    </Board>
  )
}

function Draw3D(props: Placing) {
  const size = () => squareRange(props.target.x, props.target.y)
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
      <Board boundingBox={[-8, 8, 8, -8]} class="size-96">
        <View3D range={size()}>
          {arrow('x')}
          {arrow('y')}
        </View3D>
      </Board>
      <div class="flex gap-6">
        {sliders('x')}
        {sliders('y')}
      </div>
    </div>
  )
}
