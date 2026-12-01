import { Attempt } from '@learning/components'
import {
  createDerivedStep,
  createRandom,
  createStep,
  expr,
  Sequence,
  tex,
  Vector,
  type Random,
} from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import type { JSX } from '@solidjs/web'
import { range, sum, without } from 'es-toolkit'
import { For, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { NumberAnswer, VectorAnswer } from './questions.steps'
import {
  DependentOrIndependentThreeVectors,
  DependentOrIndependentTwoVectors,
  Determinant,
} from './vectors.exercises'
import { ThreeVectors3D, TwoVectors } from './vectors.figures'

const vec = (components: number[]) => expr(components, 'vector')

const nonZero = (random: Random, min: number, max: number) =>
  random.sample(without(range(min, max + 1), 0))
const draw = (random: Random, n: number, min: number, max: number) =>
  range(n).map(() => random.int(min, max + 1))

const dot = (x: number[], y: number[]) => sum(x.map((c, i) => c * y[i]!))
const paren = (n: number) => (n < 0 ? `(${n})` : `${n}`)
// The products of a dot product written out, as 2\cdot 3+(-1)\cdot 4.
const products = (x: number[], y: number[]) =>
  x.map((c, i) => `${paren(c)}\\cdot ${paren(y[i]!)}`).join('+')
const squares = (x: number[]) => x.map((c) => `${paren(c)}^2`).join('+')

const Display = (props: { children: JSX.Element }) => (
  <div class="flex justify-center">{props.children}</div>
)

const xAndY = (x: number[], y: number[]) => tex`\mathbf{x}=${vec(x)},\qquad\mathbf{y}=${vec(y)}`

const numbers = v.array(v.number())
const pair = { x: numbers, y: numbers }
const drawPair = (random: Random) => ({ x: draw(random, 3, -6, 6), y: draw(random, 3, -6, 6) })

// Preparation: short calculations and concept checks.
// Each question is drawn at random by a function of `random`, given as `data={() => …}`:
// its numbers are saved with the answer, and restored on the next visit.

export const featureVector = (random: Random) => ({
  areas: draw(random, 3, 12, 40).map((a) => 5 * a),
  rooms: draw(random, 3, 1, 6),
  ages: draw(random, 3, 0, 60),
  house: random.int(0, 3),
})

export const FeatureVector = createDerivedStep(
  VectorAnswer,
  { areas: numbers, rooms: numbers, ages: numbers, house: v.number() },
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
          years old: {tex`\mathbf{x}=${vec(answer)}`}.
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

export const notAFeature = (random: Random) => ({
  features: random.shuffle(range(FEATURES.length)).slice(0, 3),
})

export const NotAFeature = createDerivedStep(
  MultipleChoice,
  { features: numbers },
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

export const transpose = (random: Random) => {
  // The first and last components differ, so that the reversed choices differ from the right ones.
  const [a, c] = random.shuffle(without(range(-5, 6), 0)).slice(0, 2)
  return { x: [a!, random.int(-5, 6), c!] }
}

export const Transpose = createDerivedStep(
  MultipleChoice,
  { x: numbers },
  ({ x }) => {
    const row = (cs: number[]) => tex`\begin{pmatrix}${cs.join(' & ')}\end{pmatrix}`
    const column = (cs: number[]) => tex`\begin{pmatrix}${cs.join(' \\\\ ')}\end{pmatrix}`
    const reversed = [...x].reverse()
    return {
      prompt: (
        <>
          <Display>{tex`\mathbf{x}=${vec(x)}`}</Display>
          <p>What is {tex`\mathbf{x}^T`}?</p>
        </>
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

export const vectorSum = drawPair

export const VectorSum = createDerivedStep(
  VectorAnswer,
  pair,
  ({ x, y }) => ({
    prompt: <Display>{xAndY(x, y)}</Display>,
    label: '\\mathbf{x}+\\mathbf{y}',
    answer: vec(x).add(y),
    solution: <Display>{tex`\mathbf{x}+\mathbf{y}=${vec(x)}+${vec(y)}=${vec(x).add(y)}`}</Display>,
  }),
  { name: 'IA1M/vectors/sum' },
)

export const vectorDifference = drawPair

export const VectorDifference = createDerivedStep(
  VectorAnswer,
  pair,
  ({ x, y }) => ({
    prompt: <Display>{xAndY(x, y)}</Display>,
    label: '\\mathbf{x}-\\mathbf{y}',
    answer: vec(x).subtract(y),
    solution: (
      <Display>{tex`\mathbf{x}-\mathbf{y}=${vec(x)}-${vec(y)}=${vec(x).subtract(y)}`}</Display>
    ),
  }),
  { name: 'IA1M/vectors/difference' },
)

export const scalarMultiple = (random: Random) => ({
  x: draw(random, 3, -5, 5),
  alpha: random.sample([-4, -3, -2, -1, 2, 3, 4]),
})

export const ScalarMultiple = createDerivedStep(
  VectorAnswer,
  { x: numbers, alpha: v.number() },
  ({ x, alpha }) => ({
    prompt: <Display>{tex`\mathbf{x}=${vec(x)}`}</Display>,
    label: `${alpha}\\mathbf{x}`,
    answer: vec(x).scale(alpha),
    solution: <Display>{tex`${alpha}\mathbf{x}=${alpha}${vec(x)}=${vec(x).scale(alpha)}`}</Display>,
  }),
  { name: 'IA1M/vectors/scalar-multiple' },
)

export const linearCombination = (random: Random) => ({
  x: draw(random, 3, -4, 4),
  y: draw(random, 3, -4, 4),
  alpha: nonZero(random, -3, 3),
  beta: nonZero(random, -3, 3),
})

export const LinearCombination = createDerivedStep(
  VectorAnswer,
  { ...pair, alpha: v.number(), beta: v.number() },
  ({ x, y, alpha, beta }) => {
    const term = (coefficient: number, name: string) =>
      `${coefficient === 1 ? '' : coefficient === -1 ? '-' : coefficient}\\mathbf{${name}}`
    const combination = `${term(alpha, 'x')}${beta > 0 ? '+' : ''}${term(beta, 'y')}`
    const result = vec(x).scale(alpha).add(vec(y).scale(beta))
    return {
      prompt: <Display>{xAndY(x, y)}</Display>,
      label: combination,
      answer: result,
      solution: (
        <Display>
          {tex`${combination}=${vec(x).scale(alpha)}+${vec(y).scale(beta)}=${result}`}
        </Display>
      ),
    }
  },
  { name: 'IA1M/vectors/linear-combination' },
)

export const dotProduct = (random: Random) => {
  const n = random.int(3, 5)
  return { x: draw(random, n, -6, 6), y: draw(random, n, -6, 6) }
}

export const DotProduct = createDerivedStep(
  NumberAnswer,
  pair,
  ({ x, y }) => ({
    prompt: <Display>{xAndY(x, y)}</Display>,
    label: '\\mathbf{x}^T\\mathbf{y}',
    answer: String(dot(x, y)),
    solution: <Display>{tex`\mathbf{x}^T\mathbf{y}=${products(x, y)}=${dot(x, y)}`}</Display>,
  }),
  { name: 'IA1M/vectors/dot-product' },
)

export const similaritySign = (random: Random) => {
  const sign = random.sample([-1, 0, 1])
  const x = [nonZero(random, -3, 3), random.int(-3, 4)]
  if (sign === 0) {
    const k = random.sample([-1, 1])
    return { x, y: [-k * x[1]!, k * x[0]!] }
  }
  // Far enough from a right angle to be seen on the figure: |cos θ| ≥ 0.4.
  for (;;) {
    const y = draw(random, 2, -3, 3)
    const cos = dot(x, y) / Math.hypot(...x) / Math.hypot(...y)
    if (Math.sign(dot(x, y)) === sign && Math.abs(cos) >= 0.4) return { x, y }
  }
}

export const SimilaritySign = createDerivedStep(
  MultipleChoice,
  v.pipe(
    v.object(pair),
    v.transform((data) => ({ ...data, value: dot(data.x, data.y) })),
  ),
  ({ x, y, value }) => ({
    prompt: (
      <>
        <Display>
          <TwoVectors x={x} y={y} />
        </Display>
        <p>Without computing it, what is the sign of {tex`\mathbf{x}^T\mathbf{y}`}?</p>
      </>
    ),
    choices: { positive: 'Positive', zero: 'Zero', negative: 'Negative' },
    answer: value > 0 ? 'positive' : value < 0 ? 'negative' : 'zero',
    shuffle: true,
  }),
  {
    name: 'IA1M/vectors/similarity-sign',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        <p>
          The angle between {tex`\mathbf{x}`} and {tex`\mathbf{y}`} is{' '}
          {ctx.data.value > 0
            ? 'smaller than 90°'
            : ctx.data.value < 0
              ? 'larger than 90°'
              : 'exactly 90°'}
          . Indeed,{' '}
          {tex`\mathbf{x}^T\mathbf{y}=${products(ctx.data.x, ctx.data.y)}=${ctx.data.value}`}.
        </p>
      </>
    ),
  },
)

export const squaredNorm = (random: Random) => ({ x: draw(random, 3, -6, 6) })

export const SquaredNorm = createDerivedStep(
  NumberAnswer,
  { x: numbers },
  ({ x }) => ({
    prompt: <Display>{tex`\mathbf{x}=${vec(x)}`}</Display>,
    label: '||\\mathbf{x}||^2',
    answer: String(dot(x, x)),
    solution: (
      <Display>{tex`||\mathbf{x}||^2=\mathbf{x}^T\mathbf{x}=${squares(x)}=${dot(x, x)}`}</Display>
    ),
  }),
  { name: 'IA1M/vectors/squared-norm' },
)

export const squaredDistance = drawPair

export const SquaredDistance = createDerivedStep(
  NumberAnswer,
  pair,
  ({ x, y }) => {
    const difference = x.map((c, i) => c - y[i]!)
    return {
      prompt: <Display>{xAndY(x, y)}</Display>,
      label: '||\\mathbf{x}-\\mathbf{y}||^2',
      answer: String(dot(difference, difference)),
      solution: (
        <Display>
          {tex`||\mathbf{x}-\mathbf{y}||^2=\left|\left|${vec(difference)}\right|\right|^2=${squares(difference)}=${dot(difference, difference)}`}
        </Display>
      ),
    }
  },
  { name: 'IA1M/vectors/squared-distance' },
)

export const orthogonal = (random: Random) => {
  const isOrthogonal = random.int(0, 2) === 1
  const x = draw(random, 3, -3, 3)
  if (!x.some((c) => c !== 0)) x[0] = 1
  // Not orthogonal, but only just: the dot product must be computed to tell.
  for (;;) {
    const y = draw(random, 3, -3, 3)
    const value = dot(x, y)
    if (!y.some((c) => c !== 0)) continue
    if (isOrthogonal ? value === 0 : value !== 0 && Math.abs(value) <= 3) return { x, y }
  }
}

export const Orthogonal = createDerivedStep(
  MultipleChoice,
  v.pipe(
    v.object(pair),
    v.transform((data) => ({ ...data, value: dot(data.x, data.y) })),
  ),
  ({ x, y, value }) => ({
    prompt: (
      <>
        <Display>{xAndY(x, y)}</Display>
        <p>
          Are {tex`\mathbf{x}`} and {tex`\mathbf{y}`} orthogonal?
        </p>
      </>
    ),
    choices: { orthogonal: 'Orthogonal', notOrthogonal: 'Not orthogonal' },
    answer: value === 0 ? 'orthogonal' : 'notOrthogonal',
    shuffle: true,
  }),
  {
    name: 'IA1M/vectors/orthogonal',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        <p>
          {tex`\mathbf{x}^T\mathbf{y}=${products(ctx.data.x, ctx.data.y)}=${ctx.data.value}`}, so
          the vectors are {ctx.data.value === 0 ? 'orthogonal' : 'not orthogonal'}.
        </p>
      </>
    ),
  },
)

export const missingComponent = (random: Random) => {
  for (;;) {
    const [a, b, d, e] = draw(random, 4, -4, 4) as [number, number, number, number]
    const c = nonZero(random, -2, 2)
    const t = -(a * d + b * e) / c
    if (Number.isInteger(t) && Math.abs(t) <= 10) return { x: [a, b, c], y: [d, e] }
  }
}

/** x and the first two components of y; the third, t, makes them orthogonal. */
export const MissingComponent = createDerivedStep(
  NumberAnswer,
  pair,
  ({ x, y }) => {
    const [a, b, c] = x as [number, number, number]
    const [d, e] = y as [number, number]
    const known = a * d + b * e
    const t = -known / c || 0
    return {
      prompt: (
        <>
          <Display>
            {tex`\mathbf{x}=${vec(x)},\qquad\mathbf{y}=\begin{pmatrix}${d}\\${e}\\t\end{pmatrix}`}
          </Display>
          <p>
            For which {tex`t`} are {tex`\mathbf{x}`} and {tex`\mathbf{y}`} orthogonal?
          </p>
        </>
      ),
      label: 't',
      answer: String(t),
      solution: (
        <p>
          They are orthogonal when{' '}
          {tex`\mathbf{x}^T\mathbf{y}=${paren(a)}\cdot ${paren(d)}+${paren(b)}\cdot ${paren(e)}+${paren(c)}\,t=${known}+${paren(c)}\,t=0`}
          , that is when {tex`t=${t}`}.
        </p>
      ),
    }
  },
  { name: 'IA1M/vectors/missing-component' },
)

export const dependenceFigure2D = (random: Random) => {
  const x = [nonZero(random, -3, 3), random.int(-3, 4)]
  if (random.int(0, 2) === 1) {
    const k = random.sample([-2, -1, 2])
    return { x, y: x.map((c) => k * c) }
  }
  for (;;) {
    const y = draw(random, 2, -3, 3)
    if (x[0]! * y[1]! - x[1]! * y[0]! !== 0) return { x, y }
  }
}

export const DependenceFigure2D = createDerivedStep(
  MultipleChoice,
  v.pipe(
    v.object(pair),
    v.transform((data) => ({ ...data, ratio: vec(data.x).ratio(data.y) })),
  ),
  ({ x, y, ratio }) => ({
    prompt: (
      <>
        <Display>
          <TwoVectors x={x} y={y} />
        </Display>
        <p>
          Are {tex`\mathbf{x}`} and {tex`\mathbf{y}`} linearly dependent or linearly independent?
        </p>
      </>
    ),
    choices: { dependent: 'Linearly dependent', independent: 'Linearly independent' },
    answer: ratio === undefined ? 'independent' : 'dependent',
    shuffle: true,
  }),
  {
    name: 'IA1M/vectors/dependence-figure-2d',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        <Show
          when={ctx.data.ratio !== undefined}
          fallback={
            <p>
              The arrows are not on the same line through the origin: no {tex`\alpha`} gives{' '}
              {tex`\mathbf{y}=\alpha\mathbf{x}`}, so they are linearly independent.
            </p>
          }
        >
          <p>
            The arrows are on the same line through the origin:{' '}
            {tex`\mathbf{y}=${ctx.data.ratio}\mathbf{x}`}, so they are linearly dependent.
          </p>
        </Show>
      </>
    ),
  },
)

export const dependenceFigure3D = (random: Random) => {
  const dependent = random.int(0, 2) === 1
  for (;;) {
    const [x1, x2] = [draw(random, 3, -2, 2), draw(random, 3, -2, 2)]
    if (vec(x1).cross(x2).isZero()) continue
    const [a, b] = [random.sample([-1, 1]), random.sample([-1, 1])]
    const x3 = dependent ? x1.map((c, i) => a * c + b * x2[i]!) : draw(random, 3, -2, 2)
    const det = vec(x1).det(x2, x3).N()
    if (dependent === (det === 0)) return { x1, x2, x3 }
  }
}

export const DependenceFigure3D = createDerivedStep(
  MultipleChoice,
  v.pipe(
    v.object({ x1: numbers, x2: numbers, x3: numbers }),
    v.transform((data) => ({ ...data, det: vec(data.x1).det(data.x2, data.x3).N() })),
  ),
  ({ x1, x2, x3, det }) => ({
    prompt: (
      <>
        <Display>
          <ThreeVectors3D x1={x1} x2={x2} x3={x3} />
        </Display>
        <p>
          Turn the figure to see whether {tex`\mathbf{x_3}`} lies in the plane{' '}
          {tex`\mathrm{span}(\mathbf{x_1},\mathbf{x_2})`}. Are the three vectors linearly dependent
          or linearly independent?
        </p>
      </>
    ),
    choices: { dependent: 'Linearly dependent', independent: 'Linearly independent' },
    answer: det === 0 ? 'dependent' : 'independent',
    shuffle: true,
  }),
  {
    name: 'IA1M/vectors/dependence-figure-3d',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        <p>
          {ctx.data.det === 0
            ? 'x₃ lies in the plane spanned by x₁ and x₂: the three vectors are coplanar, so they are linearly dependent.'
            : 'x₃ points out of the plane spanned by x₁ and x₂: the three vectors are not coplanar, so they are linearly independent.'}{' '}
          Their triple product is{' '}
          {tex`${vec(ctx.data.x1).detMatrix(ctx.data.x2, ctx.data.x3)}=${ctx.data.det}`}.
        </p>
      </>
    ),
  },
)

export const Preparation = () => (
  <Sequence id="ia1m-session-1-preparation">
    <FeatureVector data={() => featureVector(createRandom())} />
    <NotAFeature data={() => notAFeature(createRandom())} />
    <Transpose data={() => transpose(createRandom())} />
    <VectorSum data={() => vectorSum(createRandom())} />
    <VectorDifference data={() => vectorDifference(createRandom())} />
    <ScalarMultiple data={() => scalarMultiple(createRandom())} />
    <LinearCombination data={() => linearCombination(createRandom())} />
    <DotProduct data={() => dotProduct(createRandom())} />
    <SimilaritySign data={() => similaritySign(createRandom())} />
    <SquaredNorm data={() => squaredNorm(createRandom())} />
    <SquaredDistance data={() => squaredDistance(createRandom())} />
    <Orthogonal data={() => orthogonal(createRandom())} />
    <MissingComponent data={() => missingComponent(createRandom())} />
    <DependenceFigure2D data={() => dependenceFigure2D(createRandom())} />
    <DependenceFigure3D data={() => dependenceFigure3D(createRandom())} />
  </Sequence>
)

// In session: exercises with a context, or that take longer, with the same data for everyone.

/** The price of a house estimated as a dot product: prices per unit times features. */
export const PriceEstimate = createStep({
  name: 'IA1M/vectors/price-estimate',
  options: { allowResubmissions: true },
  schema: {
    data: v.pipe(
      v.object({ prices: Vector, house: Vector }),
      v.transform((data) => ({ ...data, price: dot(data.prices.N(), data.house.N()) })),
    ),
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>
        A real estate agent estimates the price of a house from its area (m²), its number of rooms
        and its age (years), with these prices in euros, per m², per room and per year of age:
      </p>
      <Display>{tex`\mathbf{p}=${ctx.data.prices}`}</Display>
      <p>Estimate the price of the house</p>
      <Display>{tex`\mathbf{x}=${ctx.data.house}`}</Display>
      <Attempt>
        {tex`\mathbf{p}^T\mathbf{x}=`}
        {ctx.inputs.attempt}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.price),
  feedback: (ctx) => (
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
        {tex`\mathbf{p}^T\mathbf{x}=${products(ctx.data.prices.N(), ctx.data.house.N())}=${ctx.data.price}`}
        , so the estimated price is {ctx.data.price} €.
      </p>
    </Show>
  ),
})

const Person = v.object({ name: v.string(), ratings: Vector })

/** The dot products of the first person's ratings with those of the three others. */
export const Similarity = createStep({
  name: 'IA1M/vectors/similarity',
  options: { allowResubmissions: true },
  schema: {
    data: v.pipe(
      v.object({ people: v.array(Person) }),
      v.transform((data) => {
        const [first, ...others] = data.people
        return {
          ...data,
          // Bold lowercase initials name the vectors: a for Adam.
          letters: data.people.map((p) => `\\mathbf{${p.name[0]!.toLowerCase()}}`),
          scores: others.map((p) => dot(first!.ratings.N(), p.ratings.N())),
        }
      }),
    ),
    inputs: { b: 'expr', c: 'expr', d: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>
        Four people rate movies: {tex`1`} means they liked it, {tex`-1`} that they disliked it, and{' '}
        {tex`0`} that they have not seen it.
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
        Each person is described by the vector of their ratings. Compare {ctx.data.people[0]!.name}{' '}
        ({tex`${ctx.data.letters[0]!}`}) to the others:
      </p>
      <For each={[ctx.inputs.b, ctx.inputs.c, ctx.inputs.d]}>
        {(field, i) => (
          <Attempt>
            {tex`${ctx.data.letters[0]!}^T${ctx.data.letters[i() + 1]!}=`}
            {field}
          </Attempt>
        )}
      </For>
    </>
  ),
  grade: (ctx) =>
    [ctx.inputs.b, ctx.inputs.c, ctx.inputs.d].map((attempt, i) =>
      attempt.isEqual(ctx.data.scores[i]!),
    ),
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
      <Display>{tex`\mathbf{z}=\alpha\mathbf{x}+\beta\mathbf{y}`}</Display>
      <p>with</p>
      <Display>
        {tex`\mathbf{x}=${ctx.data.x},\qquad\mathbf{y}=${ctx.data.y},\qquad\mathbf{z}=${ctx.data.z}`}
      </Display>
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
          <Display>
            {tex`${ctx.inputs.alpha}${ctx.data.x}+${ctx.inputs.beta}${ctx.data.y}=${ctx.data.x.scale(ctx.inputs.alpha).add(ctx.data.y.scale(ctx.inputs.beta))}`}
          </Display>
          <p>
            which is not {tex`\mathbf{z}`}. Write one equation per component, solve this system of
            two equations, and try again!
          </p>
        </>
      }
    >
      <p>
        Indeed:{' '}
        {tex`\mathbf{z}=${ctx.data.alpha}${ctx.data.x}+${paren(ctx.data.beta)}${ctx.data.y}`}.
      </p>
    </Show>
  ),
})

const triple = { x1: Vector, x2: Vector, x3: Vector }
const xs = (data: { x1: Vector; x2: Vector; x3: Vector }) =>
  tex`\mathbf{x_1}=${data.x1},\qquad\mathbf{x_2}=${data.x2},\qquad\mathbf{x_3}=${data.x3}`

/**
 * Whether x3 is in span(x1, x2). A wrong answer asks for the triple product,
 * which tells whether the three vectors are coplanar.
 */
export const InSpan = createDerivedStep(
  MultipleChoice,
  v.pipe(
    v.object(triple),
    v.transform((data) => ({ ...data, det: data.x1.det(data.x2, data.x3).N() })),
  ),
  (data) => ({
    prompt: (
      <>
        <Display>{xs(data)}</Display>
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
          <Display>
            <ThreeVectors3D x1={ctx.data.x1.N()} x2={ctx.data.x2.N()} x3={ctx.data.x3.N()} />
          </Display>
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
        <Display>
          {tex`${data.vectors.map((x, i) => `\\mathbf{x_${i + 1}}=${x.latex()}`).join(',\\qquad ')}`}
        </Display>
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

const HOUSES = { x: [150, 5, 30], y: [95, 2, 8] }

export const InSession = () => (
  <Sequence id="ia1m-session-1">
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
    <NumberAnswer
      options={{ allowResubmissions: true }}
      prompt={
        <>
          <p>Two houses are described by their area (m²), their number of rooms and their age:</p>
          <Display>{tex`\mathbf{x}=${expr(HOUSES.x, 'vector')},\qquad\mathbf{y}=${expr(HOUSES.y, 'vector')}`}</Display>
          <p>Compute their dot product.</p>
        </>
      }
      label="\mathbf{x}^T\mathbf{y}"
      answer={String(dot(HOUSES.x, HOUSES.y))}
      solution={
        <Display>
          {tex`\mathbf{x}^T\mathbf{y}=\underbrace{150\cdot 95}_{\text{area}}+\underbrace{5\cdot 2}_{\text{rooms}}+\underbrace{30\cdot 8}_{\text{age}}=14250+10+240=14500`}
        </Display>
      }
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
    </NumberAnswer>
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
