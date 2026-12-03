import { createDerivedStep, expr, Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { Simple } from '@learning/exercises/math/Simple'
import { randomInt, range, sample, shuffle, sum } from 'es-toolkit'
import { For, Show } from 'solid-js'
import * as v from 'valibot'
import { VectorAnswer } from './questions.shared'
import { ThreeVectors3D, TwoVectors } from './vectors.figures'

// Preparation: short calculations and concept checks.
// Each question's numbers are drawn by the function before it, given as `data={randomFeatureVector}`:
// they are saved with the answer, and restored on the next visit.
// `randomInt(a, b)` draws an integer from a to b - 1.

export const randomFeatureVector = () => ({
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
    }
  },
  {
    name: 'IA1M/vectors/feature-vector',
    feedback: (ctx) => {
      const house = () => ctx.data.house
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          <p>
            House {house() + 1} has an area of {ctx.data.areas[house()]} m²,{' '}
            {ctx.data.rooms[house()]} rooms and is {ctx.data.ages[house()]} years old:
          </p>
          {tex`
          \mathbf{x}=${expr([ctx.data.areas[house()]!, ctx.data.rooms[house()]!, ctx.data.ages[house()]!], 'vector')}`}
        </>
      )
    },
  },
)

const FEATURES = [
  'Its area (m²)',
  'Its number of rooms',
  'Its age (years)',
  'The number of bathrooms',
  'The area of its garden (m²)',
  'The distance to the nearest station (km)',
]

export const randomNotAFeature = () => ({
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

export const randomTranspose = () => {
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
        <p>Transposing turns the column into a row, and keeps the components in the same order:</p>
        {tex`
        \mathbf{x}^T=\begin{pmatrix}${ctx.data.x.join(' & ')}\end{pmatrix}`}
      </>
    ),
  },
)

export const randomVectorSum = () => ({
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
  }),
  {
    name: 'IA1M/vectors/sum',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        {tex`
        \mathbf{x}+\mathbf{y}=${ctx.data.x}+${ctx.data.y}=${ctx.data.x.add(ctx.data.y)}`}
      </>
    ),
  },
)

export const randomVectorDifference = () => ({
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
  }),
  {
    name: 'IA1M/vectors/difference',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        {tex`
        \mathbf{x}-\mathbf{y}=${ctx.data.x}-${ctx.data.y}=${ctx.data.x.subtract(ctx.data.y)}`}
      </>
    ),
  },
)

export const randomScalarMultiple = () => ({
  x: range(3).map(() => randomInt(-5, 6)),
  alpha: sample([-4, -3, -2, 2, 3, 4]),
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
    }
  },
  {
    name: 'IA1M/vectors/scalar-multiple',
    feedback: (ctx) => {
      // 1x is written x, and -1x is written -x.
      const coefficient = (c: number) => (c === 1 ? '' : c === -1 ? '-' : c)
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          {tex`
          ${coefficient(ctx.data.alpha)}\mathbf{x}=${coefficient(ctx.data.alpha)}${ctx.data.x}=${ctx.data.x.scale(ctx.data.alpha)}`}
        </>
      )
    },
  },
)

export const randomLinearCombination2D = () => ({
  x: range(2).map(() => randomInt(-4, 5)),
  y: range(2).map(() => randomInt(-4, 5)),
  alpha: sample([-3, -2, -1, 1, 2, 3]),
  beta: sample([-3, -2, -1, 1, 2, 3]),
})

export const randomLinearCombination3D = () => ({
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
    }
  },
  {
    name: 'IA1M/vectors/linear-combination',
    feedback: (ctx) => {
      // 1x is written x, and -1x is written -x.
      const coefficient = (c: number) => (c === 1 ? '' : c === -1 ? '-' : c)
      const ax = () => ctx.data.x.scale(ctx.data.alpha)
      const by = () => ctx.data.y.scale(ctx.data.beta)
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          {tex`
          ${coefficient(ctx.data.alpha)}\mathbf{x}${ctx.data.beta > 0 ? '+' : ''}${coefficient(ctx.data.beta)}\mathbf{y}
          =${ax()}+${by()}=${ax().add(by())}`}
        </>
      )
    },
  },
)

export const randomDotProduct2D = () => {
  return { x: range(2).map(() => randomInt(-6, 7)), y: range(2).map(() => randomInt(-6, 7)) }
}

export const randomDotProduct = () => {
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

export const randomSimilaritySign = () => {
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
            {value() > 0
              ? 'smaller than 90°, so the dot product is positive'
              : value() < 0
                ? 'larger than 90°, so the dot product is negative'
                : 'exactly 90°, so the dot product is zero'}
            .
          </p>
        </>
      )
    },
  },
)

export const randomSquaredNorm = () => ({ x: range(3).map(() => randomInt(-6, 7)) })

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

export const randomSquaredDistance = () => ({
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

export const randomOrthogonal = () => {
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
          {tex`
          \mathbf{x}^T\mathbf{y}=${ctx.data.x.dot(ctx.data.y).expanded()}=${value()}`}
          <p>So the vectors are {value() === 0 ? 'orthogonal' : 'not orthogonal'}.</p>
        </>
      )
    },
  },
)

export const randomMissingComponent = () => {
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
          <p>They are orthogonal when</p>
          {tex`
          \mathbf{x}^T\mathbf{y}=${ctx.data.x.dot([...ctx.data.y, 't']).expanded()}=0`}
          <p>that is when</p>
          {tex`
          t=${t()}`}
        </>
      )
    },
  },
)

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
            <p>The arrows are on the same line through the origin:</p>
            {tex`
            \mathbf{y}=${ratio()}\mathbf{x}`}
            <p>So they are linearly dependent.</p>
          </Show>
        </>
      )
    },
  },
)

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
          <ThreeVectors3D x1={x1.N()} x2={x2.N()} x3={x3.N()} />
        </div>
        <p>
          Turn the figure to see whether the three vectors{' '}
          {tex`\mathbf{x_1}, \mathbf{x_2}, \mathbf{x_3}`} are linearly dependent or linearly
          independent.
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
                  The three vectors {tex`\mathbf{x_1}, \mathbf{x_2}, \mathbf{x_3}`} are not
                  coplanar, so they are linearly independent.
                </>
              }
            >
              The three vectors {tex`\mathbf{x_1}, \mathbf{x_2}, \mathbf{x_3}`}
              are coplanar, so they are linearly dependent.
            </Show>{' '}
          </p>
        </>
      )
    },
  },
)

export const Preparation = () => (
  <Sequence id="IA1M-session-1-preparation-draft-2">
    <FeatureVector data={randomFeatureVector} />
    <NotAFeature data={randomNotAFeature} />
    <Transpose data={randomTranspose} />
    {/* <VectorSum data={randomVectorSum} />
    <VectorDifference data={randomVectorDifference} />
    <ScalarMultiple data={randomScalarMultiple} /> */}
    <LinearCombination data={randomLinearCombination2D} />
    <LinearCombination data={randomLinearCombination3D} />
    <DotProduct data={randomDotProduct2D} />
    <DotProduct data={randomDotProduct} />
    <SimilaritySign data={randomSimilaritySign} />
    <Orthogonal data={randomOrthogonal} />
    <MissingComponent data={randomMissingComponent} />
    <SquaredNorm data={randomSquaredNorm} />
    <SquaredDistance data={randomSquaredDistance} />
    <DependenceFigure2D data={randomDependenceFigure2D} />
    <DependenceFigure3D data={randomDependenceFigure3D} />
  </Sequence>
)
