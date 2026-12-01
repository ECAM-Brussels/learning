import { Attempt } from '@learning/components'
import { createDerivedStep, createStep, expr, Sequence, tex, Vector } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { Simple } from '@learning/exercises/math/Simple'
import { randomInt, range, sample, shuffle, sum } from 'es-toolkit'
import { For, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { VectorAnswer } from './questions.steps'
import {
  DependentOrIndependentThreeVectors,
  DependentOrIndependentTwoVectors,
  Determinant,
} from './vectors.exercises'
import { ThreeVectors3D, TwoVectors } from './vectors.figures'

// Preparation: short calculations and concept checks.
// Each question's numbers are drawn by the function before it, given as `data={featureVector}`:
// they are saved with the answer, and restored on the next visit.
// `randomInt(a, b)` draws an integer from a to b - 1.

export const featureVector = () => ({
  areas: [5 * randomInt(12, 41), 5 * randomInt(12, 41), 5 * randomInt(12, 41)],
  rooms: [randomInt(1, 7), randomInt(1, 7), randomInt(1, 7)],
  ages: [randomInt(0, 61), randomInt(0, 61), randomInt(0, 61)],
  house: randomInt(0, 3),
})

export const FeatureVector = createDerivedStep(
  VectorAnswer,
  {
    areas: v.array(v.number()),
    rooms: v.array(v.number()),
    ages: v.array(v.number()),
    house: v.number(),
  },
  ({ areas, rooms, ages, house }) => {
    const answer = [areas[house]!, rooms[house]!, ages[house]!]
    return {
      prompt: (
        <>
          <p>Three houses are described by their area, their number of rooms and their age:</p>
          <table class="mx-auto my-4">
            <thead>
              <tr>
                <th class="px-3">House</th>
                <th class="px-3">Area (m²)</th>
                <th class="px-3">Rooms</th>
                <th class="px-3">Age (years)</th>
              </tr>
            </thead>
            <tbody>
              <For each={[0, 1, 2]}>
                {(i) => (
                  <tr>
                    <td class="px-3 text-center">{i + 1}</td>
                    <td class="px-3 text-center">{areas[i]}</td>
                    <td class="px-3 text-center">{rooms[i]}</td>
                    <td class="px-3 text-center">{ages[i]}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
          <p>
            Write house {house + 1} as a feature vector {tex`\mathbf{x}`}, with its features in the
            order of the table.
          </p>
        </>
      ),
      label: '\\mathbf{x}',
      answer,
      solution: (
        <p>
          House {house + 1} has an area of {answer[0]} m², {answer[1]} rooms and is {answer[2]}{' '}
          years old: {tex`\mathbf{x}=${expr(answer, 'vector')}`}.
        </p>
      ),
    }
  },
  { name: 'IA1M/vectors/feature-vector' },
)

const FEATURES = [
  'Its area (m²)',
  'Its number of rooms',
  'Its age (years)',
  'The number of bathrooms',
  'The area of its garden (m²)',
  'The distance to the nearest station (km)',
]

export const notAFeature = () => ({
  features: shuffle(range(FEATURES.length)).slice(0, 3),
})

export const NotAFeature = createDerivedStep(
  MultipleChoice,
  { features: v.array(v.number()) },
  ({ features }) => ({
    prompt: (
      <p>
        A model predicts the selling price of a house from a vector of features. Which of these is{' '}
        <strong>not</strong> one of its features?
      </p>
    ),
    choices: {
      ...Object.fromEntries(features.map((i) => [`feature${i}`, FEATURES[i]])),
      price: 'Its selling price',
    },
    answer: 'price',
    shuffle: true,
  }),
  {
    name: 'IA1M/vectors/not-a-feature',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        <p>
          The selling price is what the model predicts: its output, not one of its inputs. The
          features are the measurable properties that describe the house.
        </p>
      </>
    ),
  },
)

export const transpose = () => {
  // The first and last components differ, so that the reversed choices differ from the right ones.
  const [a, c] = shuffle([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]).slice(0, 2)
  return { x: [a!, randomInt(-5, 6), c!] }
}

export const Transpose = createDerivedStep(
  MultipleChoice,
  { x: v.array(v.number()) },
  ({ x }) => {
    const row = (cs: number[]) => tex`\begin{pmatrix}${cs.join(' & ')}\end{pmatrix}`
    const column = (cs: number[]) => tex`\begin{pmatrix}${cs.join(' \\\\ ')}\end{pmatrix}`
    const reversed = [...x].reverse()
    return {
      prompt: (
        <p>
          What is {tex`\mathbf{x}^T`} for{' '}
          {tex`\mathbf{x}=\begin{pmatrix}${x.join(' \\\\ ')}\end{pmatrix}`}?
        </p>
      ),
      choices: {
        row: row(x),
        reversedRow: row(reversed),
        column: column(x),
        reversedColumn: column(reversed),
      },
      answer: 'row',
      shuffle: true,
    }
  },
  {
    name: 'IA1M/vectors/transpose',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        <p>
          Transposing turns the column into a row, and keeps the components in the same order:{' '}
          {tex`\mathbf{x}^T=\begin{pmatrix}${ctx.data.x.join(' & ')}\end{pmatrix}`}.
        </p>
      </>
    ),
  },
)

export const vectorSum = () => ({
  x: range(3).map(() => randomInt(-6, 7)),
  y: range(3).map(() => randomInt(-6, 7)),
})

export const VectorSum = createDerivedStep(
  VectorAnswer,
  { x: 'vector', y: 'vector' },
  ({ x, y }) => ({
    prompt: (
      <p>
        Compute the sum of {tex`\mathbf{x}=${x}`} and {tex`\mathbf{y}=${y}`}.
      </p>
    ),
    label: '\\mathbf{x}+\\mathbf{y}',
    answer: x.add(y),
    solution: <p>{tex`\mathbf{x}+\mathbf{y}=${x}+${y}=${x.add(y)}`}</p>,
  }),
  { name: 'IA1M/vectors/sum' },
)

export const vectorDifference = () => ({
  x: range(3).map(() => randomInt(-6, 7)),
  y: range(3).map(() => randomInt(-6, 7)),
})

export const VectorDifference = createDerivedStep(
  VectorAnswer,
  { x: 'vector', y: 'vector' },
  ({ x, y }) => ({
    prompt: (
      <p>
        Compute the difference of {tex`\mathbf{x}=${x}`} and {tex`\mathbf{y}=${y}`}.
      </p>
    ),
    label: '\\mathbf{x}-\\mathbf{y}',
    answer: x.subtract(y),
    solution: <p>{tex`\mathbf{x}-\mathbf{y}=${x}-${y}=${x.subtract(y)}`}</p>,
  }),
  { name: 'IA1M/vectors/difference' },
)

export const scalarMultiple = () => ({
  x: range(3).map(() => randomInt(-5, 6)),
  alpha: sample([-4, -3, -2, -1, 2, 3, 4]),
})

export const ScalarMultiple = createDerivedStep(
  VectorAnswer,
  { x: 'vector', alpha: 'number' },
  ({ x, alpha }) => {
    // 1x is written x, and -1x is written -x.
    const coefficient = (c: number) => (c === 1 ? '' : c === -1 ? '-' : c)
    return {
      prompt: (
        <p>
          Compute {tex`${coefficient(alpha)}\mathbf{x}`} for {tex`\mathbf{x}=${x}`}.
        </p>
      ),
      label: `${coefficient(alpha)}\\mathbf{x}`,
      answer: x.scale(alpha),
      solution: (
        <p>{tex`${coefficient(alpha)}\mathbf{x}=${coefficient(alpha)}${x}=${x.scale(alpha)}`}</p>
      ),
    }
  },
  { name: 'IA1M/vectors/scalar-multiple' },
)

export const linearCombination = () => ({
  x: range(3).map(() => randomInt(-4, 5)),
  y: range(3).map(() => randomInt(-4, 5)),
  alpha: sample([-3, -2, -1, 1, 2, 3]),
  beta: sample([-3, -2, -1, 1, 2, 3]),
})

export const LinearCombination = createDerivedStep(
  VectorAnswer,
  { x: 'vector', y: 'vector', alpha: 'number', beta: 'number' },
  ({ x, y, alpha, beta }) => {
    // 1x is written x, and -1x is written -x.
    const coefficient = (c: number) => (c === 1 ? '' : c === -1 ? '-' : c)
    const combination = `${coefficient(alpha)}\\mathbf{x}${beta > 0 ? '+' : ''}${coefficient(beta)}\\mathbf{y}`
    return {
      prompt: (
        <p>
          Compute {tex`${combination}`} for {tex`\mathbf{x}=${x}`} and {tex`\mathbf{y}=${y}`}.
        </p>
      ),
      label: combination,
      answer: x.scale(alpha).add(y.scale(beta)),
      solution: (
        <p>
          {tex`${combination}=${x.scale(alpha)}+${y.scale(beta)}=${x.scale(alpha).add(y.scale(beta))}`}
        </p>
      ),
    }
  },
  { name: 'IA1M/vectors/linear-combination' },
)

export const dotProduct = () => {
  const n = randomInt(3, 5)
  return { x: range(n).map(() => randomInt(-6, 7)), y: range(n).map(() => randomInt(-6, 7)) }
}

export const DotProduct = createDerivedStep(
  Simple,
  { x: 'vector', y: 'vector' },
  (data) => ({
    prompt: (
      <p>
        Compute the dot product of {tex`\mathbf{x}=${data.x}`} and {tex`\mathbf{y}=${data.y}`}.
      </p>
    ),
    label: '\\mathbf{x}^T\\mathbf{y} =',
    grade: (attempt) => attempt.isEqual(data.x.dot(data.y)),
  }),
  {
    name: 'IA1M/vectors/dot-product',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite:'}</p>
        {tex`
        \mathbf{x}^T\mathbf{y}=${ctx.data.x.dot(ctx.data.y).expanded()}=${ctx.data.x.dot(ctx.data.y)}`}
      </>
    ),
  },
)

export const similaritySign = () => {
  const sign = sample([-1, 0, 1])
  const x = [sample([-3, -2, -1, 1, 2, 3]), randomInt(-3, 4)]
  if (sign === 0) {
    const k = sample([-1, 1])
    return { x, y: [-k * x[1]!, k * x[0]!] }
  }
  // Far enough from a right angle to be seen on the figure: |cos θ| ≥ 0.4.
  for (;;) {
    const y = [randomInt(-3, 4), randomInt(-3, 4)]
    const xy = x[0]! * y[0]! + x[1]! * y[1]!
    const cos = xy / Math.hypot(...x) / Math.hypot(...y)
    if (Math.sign(xy) === sign && Math.abs(cos) >= 0.4) return { x, y }
  }
}

export const SimilaritySign = createDerivedStep(
  MultipleChoice,
  { x: 'vector', y: 'vector' },
  ({ x, y }) => {
    const value = x.dot(y).N()
    return {
      prompt: (
        <>
          <div class="flex justify-center">
            <TwoVectors x={x.N()} y={y.N()} />
          </div>
          <p>Without computing it, what is the sign of {tex`\mathbf{x}^T\mathbf{y}`}?</p>
        </>
      ),
      choices: { positive: 'Positive', zero: 'Zero', negative: 'Negative' },
      answer: value > 0 ? 'positive' : value < 0 ? 'negative' : 'zero',
      shuffle: true,
    }
  },
  {
    name: 'IA1M/vectors/similarity-sign',
    feedback: (ctx) => {
      const value = () => ctx.data.x.dot(ctx.data.y).N()
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          <p>
            The angle between {tex`\mathbf{x}`} and {tex`\mathbf{y}`} is{' '}
            {value() > 0 ? 'smaller than 90°' : value() < 0 ? 'larger than 90°' : 'exactly 90°'}.
            Indeed,{' '}
            {tex`\mathbf{x}^T\mathbf{y}=${ctx.data.x.dot(ctx.data.y).expanded()}=${value()}`}.
          </p>
        </>
      )
    },
  },
)

export const squaredNorm = () => ({ x: range(3).map(() => randomInt(-6, 7)) })

export const SquaredNorm = createDerivedStep(
  Simple,
  { x: 'vector' },
  (data) => ({
    prompt: <p>Compute the squared norm of {tex`\mathbf{x}=${data.x}`}.</p>,
    label: '||\\mathbf{x}||^2 =',
    grade: (attempt) => attempt.isEqual(data.x.dot(data.x)),
  }),
  {
    name: 'IA1M/vectors/squared-norm',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        {tex`
        ||\mathbf{x}||^2=\mathbf{x}^T\mathbf{x}=${ctx.data.x.dot(ctx.data.x).expanded()}=${ctx.data.x.dot(ctx.data.x)}`}
      </>
    ),
  },
)

export const squaredDistance = () => ({
  x: range(3).map(() => randomInt(-6, 7)),
  y: range(3).map(() => randomInt(-6, 7)),
})

export const SquaredDistance = createDerivedStep(
  Simple,
  { x: 'vector', y: 'vector' },
  (data) => ({
    prompt: (
      <p>
        Compute the squared distance between {tex`\mathbf{x}=${data.x}`} and{' '}
        {tex`\mathbf{y}=${data.y}`}.
      </p>
    ),
    label: '||\\mathbf{x}-\\mathbf{y}||^2 =',
    grade: (attempt) => {
      const difference = data.x.subtract(data.y)
      return attempt.isEqual(difference.dot(difference))
    },
  }),
  {
    name: 'IA1M/vectors/squared-distance',
    feedback: (ctx) => {
      const difference = () => ctx.data.x.subtract(ctx.data.y)
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          {tex`
          ||\mathbf{x}-\mathbf{y}||^2=\left\|${difference()}\right\|^2
          =${difference().dot(difference()).expanded()}=${difference().dot(difference())}`}
        </>
      )
    },
  },
)

export const orthogonal = () => {
  const isOrthogonal = randomInt(0, 2) === 1
  const x = range(3).map(() => randomInt(-3, 4))
  if (!x.some((c) => c !== 0)) x[0] = 1
  // Not orthogonal, but only just: the dot product must be computed to tell.
  for (;;) {
    const y = range(3).map(() => randomInt(-3, 4))
    const xy = sum(x.map((c, i) => c * y[i]!))
    if (!y.some((c) => c !== 0)) continue
    if (isOrthogonal ? xy === 0 : xy !== 0 && Math.abs(xy) <= 3) return { x, y }
  }
}

export const Orthogonal = createDerivedStep(
  MultipleChoice,
  { x: 'vector', y: 'vector' },
  ({ x, y }) => ({
    prompt: (
      <p>
        Are {tex`\mathbf{x}=${x}`} and {tex`\mathbf{y}=${y}`} orthogonal?
      </p>
    ),
    choices: { orthogonal: 'Orthogonal', notOrthogonal: 'Not orthogonal' },
    answer: x.dot(y).N() === 0 ? 'orthogonal' : 'notOrthogonal',
    shuffle: true,
  }),
  {
    name: 'IA1M/vectors/orthogonal',
    feedback: (ctx) => {
      const value = () => ctx.data.x.dot(ctx.data.y).N()
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          <p>
            {tex`\mathbf{x}^T\mathbf{y}=${ctx.data.x.dot(ctx.data.y).expanded()}=${value()}`}, so
            the vectors are {value() === 0 ? 'orthogonal' : 'not orthogonal'}.
          </p>
        </>
      )
    },
  },
)

export const missingComponent = () => {
  for (;;) {
    const [a, b, d, e] = range(4).map(() => randomInt(-4, 5)) as [number, number, number, number]
    const c = sample([-2, -1, 1, 2])
    const t = -(a * d + b * e) / c
    if (Number.isInteger(t) && Math.abs(t) <= 10) return { x: [a, b, c], y: [d, e] }
  }
}

/** x and the first two components of y; the third, t, makes them orthogonal. */
export const MissingComponent = createDerivedStep(
  Simple,
  { x: 'vector', y: v.array(v.number()) },
  (data) => ({
    prompt: (
      <p>
        For which {tex`t`} are {tex`\mathbf{x}=${data.x}`} and{' '}
        {tex`\mathbf{y}=\begin{pmatrix}${data.y[0]}\\${data.y[1]}\\t\end{pmatrix}`} orthogonal?
      </p>
    ),
    label: 't =',
    grade: (attempt) => {
      const [a, b, c] = data.x.N()
      const [d, e] = data.y
      return attempt.isEqual(-(a! * d! + b! * e!) / c!)
    },
  }),
  {
    name: 'IA1M/vectors/missing-component',
    feedback: (ctx) => {
      const t = () => {
        const [a, b, c] = ctx.data.x.N()
        const [d, e] = ctx.data.y
        return -(a! * d! + b! * e!) / c! || 0
      }
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          <p>
            They are orthogonal when{' '}
            {tex`\mathbf{x}^T\mathbf{y}=${ctx.data.x.dot([...ctx.data.y, 't']).expanded()}=0`}, that
            is when {tex`t=${t()}`}.
          </p>
        </>
      )
    },
  },
)

export const dependenceFigure2D = () => {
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
          <TwoVectors x={x.N()} y={y.N()} />
        </div>
        <p>
          Are {tex`\mathbf{x}`} and {tex`\mathbf{y}`} linearly dependent or linearly independent?
        </p>
      </>
    ),
    choices: { dependent: 'Linearly dependent', independent: 'Linearly independent' },
    // ratio is the α such that y = αx, if there is one.
    answer: x.ratio(y) === undefined ? 'independent' : 'dependent',
    shuffle: true,
  }),
  {
    name: 'IA1M/vectors/dependence-figure-2d',
    feedback: (ctx) => {
      const ratio = () => ctx.data.x.ratio(ctx.data.y)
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
            <p>
              The arrows are on the same line through the origin:{' '}
              {tex`\mathbf{y}=${ratio()}\mathbf{x}`}, so they are linearly dependent.
            </p>
          </Show>
        </>
      )
    },
  },
)

export const dependenceFigure3D = () => {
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
          <ThreeVectors3D x1={x1.N()} x2={x2.N()} x3={x3.N()} />
        </div>
        <p>
          Turn the figure to see whether {tex`\mathbf{x_3}`} lies in the plane{' '}
          {tex`\mathrm{span}(\mathbf{x_1},\mathbf{x_2})`}. Are the three vectors linearly dependent
          or linearly independent?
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
            {det() === 0
              ? 'x₃ lies in the plane spanned by x₁ and x₂: the three vectors are coplanar, so they are linearly dependent.'
              : 'x₃ points out of the plane spanned by x₁ and x₂: the three vectors are not coplanar, so they are linearly independent.'}{' '}
            Their triple product is{' '}
            {tex`${ctx.data.x1.detMatrix(ctx.data.x2, ctx.data.x3)}=${det()}`}.
          </p>
        </>
      )
    },
  },
)

export const Preparation = () => (
  <Sequence id="IA1M-session-1-preparation">
    <FeatureVector data={featureVector} />
    <NotAFeature data={notAFeature} />
    <Transpose data={transpose} />
    <VectorSum data={vectorSum} />
    <VectorDifference data={vectorDifference} />
    <ScalarMultiple data={scalarMultiple} />
    <LinearCombination data={linearCombination} />
    <DotProduct data={dotProduct} />
    <SimilaritySign data={similaritySign} />
    <SquaredNorm data={squaredNorm} />
    <SquaredDistance data={squaredDistance} />
    <Orthogonal data={orthogonal} />
    <MissingComponent data={missingComponent} />
    <DependenceFigure2D data={dependenceFigure2D} />
    <DependenceFigure3D data={dependenceFigure3D} />
  </Sequence>
)

// In session: exercises with a context, or that take longer, with the same data for everyone.

/** The price of a house estimated as a dot product: prices per unit times features. */
export const PriceEstimate = createStep({
  name: 'IA1M/vectors/price-estimate',
  options: { allowResubmissions: true },
  schema: {
    data: { prices: 'vector', house: 'vector' },
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>
        A real estate agent estimates the price of a house from its area (m²), its number of rooms
        and its age (years), with these prices in euros, per m², per room and per year of age:
      </p>
      {tex`
      \mathbf{p}=${ctx.data.prices}`}
      <p>Estimate the price of the house</p>
      {tex`
      \mathbf{x}=${ctx.data.house}`}
      <Attempt>
        {tex`\mathbf{p}^T\mathbf{x}=`}
        {ctx.inputs.attempt}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.prices.dot(ctx.data.house)),
  feedback: (ctx) => {
    const price = () => ctx.data.prices.dot(ctx.data.house).N()
    return (
      <Show
        when={ctx.correct}
        fallback={
          <p>
            Not quite: the estimate is not {tex`${ctx.inputs.attempt}`}. Go along the row{' '}
            {tex`\mathbf{p}^T`} and down the column {tex`\mathbf{x}`} at the same time, multiply the
            components two by two, and add up the results. Try again!
          </p>
        }
      >
        <p>
          Indeed:{' '}
          {tex`\mathbf{p}^T\mathbf{x}=${ctx.data.prices.dot(ctx.data.house).expanded()}=${price()}`}
          , so the estimated price is {price()} €.
        </p>
      </Show>
    )
  },
})

/** The dot products of the first person's ratings with those of the three others. */
export const Similarity = createStep({
  name: 'IA1M/vectors/similarity',
  options: { allowResubmissions: true },
  schema: {
    data: { people: v.array(v.object({ name: v.string(), ratings: Vector })) },
    inputs: { b: 'expr', c: 'expr', d: 'expr' },
  },
  prompt: (ctx) => {
    // Bold lowercase initials name the vectors: e for Elise.
    const letter = (i: number) => `\\mathbf{${ctx.data.people[i]!.name[0]!.toLowerCase()}}`
    return (
      <>
        <p>
          Four people rate movies: {tex`1`} means they liked it, {tex`-1`} that they disliked it,
          and {tex`0`} that they have not seen it.
        </p>
        <table class="mx-auto my-4">
          <thead>
            <tr>
              <th class="px-3">Person</th>
              <For each={ctx.data.people[0]!.ratings.N()}>
                {(_, i) => <th class="px-3">Movie {i() + 1}</th>}
              </For>
            </tr>
          </thead>
          <tbody>
            <For each={ctx.data.people}>
              {(person) => (
                <tr>
                  <td class="px-3">{person.name}</td>
                  <For each={person.ratings.N()}>
                    {(rating) => <td class="px-3 text-center">{rating}</td>}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>
        <p>
          Each person is described by the vector of their ratings. Compare{' '}
          {ctx.data.people[0]!.name} ({tex`${letter(0)}`}) to the others:
        </p>
        <For each={[ctx.inputs.b, ctx.inputs.c, ctx.inputs.d]}>
          {(field, i) => (
            <Attempt>
              {tex`${letter(0)}^T${letter(i() + 1)}=`}
              {field}
            </Attempt>
          )}
        </For>
      </>
    )
  },
  grade: (ctx) => {
    const [first, ...others] = ctx.data.people
    return [ctx.inputs.b, ctx.inputs.c, ctx.inputs.d].map((attempt, i) =>
      attempt.isEqual(first!.ratings.dot(others[i]!.ratings)),
    )
  },
  feedback: (ctx) => (
    <Show
      when={ctx.correct}
      fallback={
        <p>
          Not quite: multiply the ratings two by two, movie by movie, and add up the results. Try
          again!
        </p>
      }
    >
      <p>Indeed!</p>
    </Show>
  ),
})

const MOVIES = [
  { name: 'Elise', ratings: [1, -1, 1, 0] },
  { name: 'Farid', ratings: [1, -1, 0, 1] },
  { name: 'Gaia', ratings: [-1, 1, -1, 1] },
  { name: 'Hugo', ratings: [0, 1, 1, -1] },
]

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
  prompt: (ctx) => (
    <>
      <p>
        {ctx.data.basis
          ? 'The vectors x and y form a basis of ℝ². Find the coordinates α and β of z in this basis, such that'
          : 'Write z as a linear combination of x and y: find α and β such that'}
      </p>
      {tex`
      \mathbf{z}=\alpha\mathbf{x}+\beta\mathbf{y}`}
      <p>with</p>
      {tex`
      \mathbf{x}=${ctx.data.x},\qquad\mathbf{y}=${ctx.data.y},\qquad\mathbf{z}=${ctx.data.z}`}
      <Attempt>
        {tex`\alpha=`}
        {ctx.inputs.alpha}
      </Attempt>
      <Attempt>
        {tex`\beta=`}
        {ctx.inputs.beta}
      </Attempt>
    </>
  ),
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
            which is not {tex`\mathbf{z}`}. Write one equation per component, solve this system of
            two equations, and try again!
          </p>
        </>
      }
    >
      <p>
        Indeed:{' '}
        {tex`\mathbf{z}=${ctx.data.alpha}${ctx.data.x}+${ctx.data.beta < 0 ? `(${ctx.data.beta})` : ctx.data.beta}${ctx.data.y}`}
        .
      </p>
    </Show>
  ),
})

/**
 * Whether x3 is in span(x1, x2). A wrong answer asks for the triple product,
 * which tells whether the three vectors are coplanar.
 */
export const InSpan = createDerivedStep(
  MultipleChoice,
  v.pipe(
    v.object({ x1: Vector, x2: Vector, x3: Vector }),
    v.transform((data) => ({ ...data, det: data.x1.det(data.x2, data.x3).N() })),
  ),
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
    answer: data.det === 0 ? 'yes' : 'no',
  }),
  {
    name: 'IA1M/vectors/in-span',
    feedback: (ctx) => {
      const conclusion = () => (
        <>
          <p>
            {ctx.data.det === 0
              ? 'Their triple product is 0: the three vectors are coplanar, so x₃ is in the plane span(x₁, x₂).'
              : 'Their triple product is not 0: the three vectors are not coplanar, so x₃ is not in the plane span(x₁, x₂).'}
          </p>
          <div class="flex justify-center">
            <ThreeVectors3D x1={ctx.data.x1.N()} x2={ctx.data.x2.N()} x3={ctx.data.x3.N()} />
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

/** Whether vectors form a basis of ℝ² or ℝ³: as many as the dimension, and independent. */
export const Basis = createDerivedStep(
  MultipleChoice,
  v.pipe(
    v.object({ vectors: v.array(Vector) }),
    v.transform((data) => {
      const [a, b, c] = data.vectors
      const n = a!.dimension
      const count = data.vectors.length
      const independent =
        count === 2
          ? !a!.isZero() && !b!.isZero() && a!.ratio(b!) === undefined
          : a!.det(b!, c!).N() !== 0
      return { ...data, n, count, independent, basis: count === n && independent }
    }),
  ),
  (data) => ({
    prompt: (
      <>
        <div class="flex justify-center gap-8">
          <For each={data.vectors}>{(x, i) => tex`\mathbf{x_${i() + 1}}=${x}`}</For>
        </div>
        <p>Do these vectors form a basis of {tex`\mathbb{R}^${data.n}`}?</p>
      </>
    ),
    choices: { yes: 'Yes', no: 'No' },
    answer: data.basis ? 'yes' : 'no',
  }),
  {
    name: 'IA1M/vectors/basis',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Indeed!' : 'Not quite.'}</p>
        <p>
          <Switch>
            <Match when={ctx.data.count !== ctx.data.n}>
              A basis of {tex`\mathbb{R}^${ctx.data.n}`} has exactly {ctx.data.n} vectors, the
              dimension of the space: {ctx.data.count} vectors can't be one.
            </Match>
            <Match when={!ctx.data.independent}>
              These vectors are linearly dependent: they don't span {tex`\mathbb{R}^${ctx.data.n}`},
              so they don't form a basis.
            </Match>
            <Match when={ctx.data.basis}>
              These are {ctx.data.n} linearly independent vectors of {tex`\mathbb{R}^${ctx.data.n}`}
              : they span {tex`\mathbb{R}^${ctx.data.n}`}, so they form a basis.
            </Match>
          </Switch>
        </p>
      </>
    ),
  },
)

export const InSession = () => (
  <Sequence id="IA1M-session-1">
    <PriceEstimate prices={[2800, 12000, -900]} house={[110, 4, 25]} />
    <Similarity people={MOVIES}>
      <MultipleChoice
        prompt={<p>Whose tastes are the most similar to Elise's?</p>}
        choices={{ Farid: 'Farid', Gaia: 'Gaia', Hugo: 'Hugo' }}
        answer="Farid"
        shuffle
        feedback={(ctx) => (
          <>
            <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
            <p>
              The largest dot product, {tex`\mathbf{e}^T\mathbf{f}=2`}, means the most similar
              tastes. Gaia's ratings, with {tex`\mathbf{e}^T\mathbf{g}=-3`}, are almost the opposite
              of Elise's, while Hugo's, with {tex`\mathbf{e}^T\mathbf{h}=0`}, tell us nothing about
              hers.
            </p>
          </>
        )}
      />
    </Similarity>
    <Simple
      options={{ allowResubmissions: true }}
      prompt={
        <>
          <p>Two houses are described by their area (m²), their number of rooms and their age:</p>
          <p>
            {tex`\mathbf{x}=${expr([150, 5, 30], 'vector')}`} and{' '}
            {tex`\mathbf{y}=${expr([95, 2, 8], 'vector')}`}. Compute their dot product.
          </p>
        </>
      }
      label="\mathbf{x}^T\mathbf{y} ="
      grade={(attempt) => attempt.isEqual(14500)}
      feedback={(ctx) => (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          <p>
            {tex`\mathbf{x}^T\mathbf{y}=\underbrace{150\cdot 95}_{\text{area}}+\underbrace{5\cdot 2}_{\text{rooms}}+\underbrace{30\cdot 8}_{\text{age}}=14250+10+240=14500`}
          </p>
        </>
      )}
    >
      <MultipleChoice
        prompt={<p>Which feature contributes the most to this dot product, and why?</p>}
        choices={{
          important: 'The area, because it is the most important feature of a house',
          units: 'The area, because it is measured in m², which gives much larger numbers',
          rooms: 'The number of rooms, because one extra room changes a house the most',
          age: 'The age, because it is the only feature that makes a house cheaper',
        }}
        answer="units"
        shuffle
        feedback={(ctx) => (
          <>
            <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
            <p>
              The area gives 14250 out of 14500, the rooms only 10. This doesn't say that the rooms
              matter less: the result depends on the units of the features. To give each feature a
              fair weight, the features are first rescaled to comparable ranges: this is called
              normalization.
            </p>
          </>
        )}
      />
    </Simple>
    <Coefficients x={[1, 2]} y={[3, -1]} z={[-1, 5]} />
    <InSpan x1={[1, 0, 2]} x2={[0, 1, -1]} x3={[2, 3, 1]} />
    <InSpan x1={[1, 1, 0]} x2={[0, 1, 2]} x3={[1, 0, 1]} />
    <DependentOrIndependentTwoVectors x={[2, -1, 3]} y={[-4, 2, -6]} />
    <DependentOrIndependentTwoVectors x={[2, 4]} y={[3, 5]} />
    <DependentOrIndependentThreeVectors x1={[1, 2, -1]} x2={[0, 1, 3]} x3={[2, 5, 1]} />
    <DependentOrIndependentThreeVectors x1={[2, 0, 1]} x2={[1, 1, 0]} x3={[0, 3, 1]} />
    <Basis
      vectors={[
        [1, 0, 1],
        [0, 2, 1],
        [1, 1, 0],
      ]}
    />
    <Basis
      vectors={[
        [1, 2, 0],
        [0, 1, 1],
      ]}
    />
    <Basis
      vectors={[
        [2, -1],
        [-6, 3],
      ]}
    />
    <Coefficients x={[2, 1]} y={[1, 3]} z={[7, 11]} basis />
  </Sequence>
)
