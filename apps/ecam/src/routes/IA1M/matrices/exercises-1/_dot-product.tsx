import { Attempt } from '@learning/components'
import { createDerivedStep, createStep, expr, tex, Vector } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { Simple } from '@learning/exercises/math/Simple'
import { randomInt, range, sample, sum } from 'es-toolkit'
import { For, Show } from 'solid-js'
import * as v from 'valibot'
import { TwoVectors } from '../vectors.figures'

// Each question's numbers are drawn by the function before it,
// given in the page as `data={randomDotProduct2D}`:
// they are saved with the answer, and restored on the next visit.
// `randomInt(a, b)` draws an integer from a to b - 1.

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
        Compute the dot product of {tex`\vec{x}=${data.x}`} and {tex`\vec{y}=${data.y}`}.
      </p>
    ),
    label: '\\vec{x}^T\\vec{y} =',
    grade: (attempt) => attempt.isEqual(data.x.dot(data.y)),
  }),
  {
    name: 'IA1M/vectors/dot-product',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite:'}</p>
        {tex`
        \vec{x}^T\vec{y}=${ctx.data.x.dot(ctx.data.y).expanded()}=${ctx.data.x.dot(ctx.data.y)}`}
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
            <TwoVectors x={x} y={y} />
          </div>
          <p>Without computing it, what is the sign of {tex`\vec{x}^T\vec{y}`}?</p>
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
            The angle between {tex`\vec{x}`} and {tex`\vec{y}`} is{' '}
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
    const letter = (i: number) => `\\vec{${ctx.data.people[i]!.name[0]!.toLowerCase()}}`
    // Once graded, each line gets its own mark, rather than the grade of all three.
    // The dot products are whole numbers, so they are compared at once, without SymAPI.
    const isRight = (i: number) => {
      if (ctx.state.correct === undefined) return undefined
      const attempt = [ctx.state.saved?.b, ctx.state.saved?.c, ctx.state.saved?.d][i]
      const expected = ctx.data.people[0]!.ratings.dot(ctx.data.people[i + 1]!.ratings).N()
      return attempt !== undefined && expr(attempt).N() === expected
    }
    return (
      <>
        <p>
          A music app asks four people to rate songs: {tex`1`} means they liked it, {tex`-1`} that
          they disliked it, and {tex`0`} that they have not heard it.
        </p>
        <table class="mx-auto my-4">
          <thead>
            <tr>
              <th class="px-3">Person</th>
              <For each={ctx.data.people[0]!.ratings.N()}>
                {(_, i) => <th class="px-3">Song {i() + 1}</th>}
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
            <Attempt correct={isRight(i())}>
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
          Not quite: check the dot products marked with a cross. Multiply the ratings two by two,
          song by song, and add up the results. Try again!
        </p>
      }
    >
      <p>Indeed!</p>
    </Show>
  ),
})

const SONGS = [
  { name: 'Elise', ratings: [1, -1, 1, 0] },
  { name: 'Farid', ratings: [1, -1, 0, 1] },
  { name: 'Gaia', ratings: [-1, 1, -1, 1] },
  { name: 'Hugo', ratings: [0, 1, 1, -1] },
]

/** Whose tastes are closest to Elise's, from the dot products of their ratings. */
export const SongRatings = () => (
  <Similarity people={SONGS}>
    <MultipleChoice
      prompt={<p>Whose tastes are the most similar to Elise's?</p>}
      choices={{ Farid: 'Farid', Gaia: 'Gaia', Hugo: 'Hugo' }}
      answer="Farid"
      shuffle
      feedback={(ctx) => (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          <p>
            The largest dot product, {tex`\vec{e}^T\vec{f}=2`}, means the most similar tastes.
            Gaia's ratings, with {tex`\vec{e}^T\vec{g}=-3`}, are almost the opposite of Elise's,
            while Hugo's, with {tex`\vec{e}^T\vec{h}=0`}, tell us nothing about hers.
          </p>
        </>
      )}
    />
  </Similarity>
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
        Are {tex`\vec{x}=${x}`} and {tex`\vec{y}=${y}`} orthogonal?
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
          \vec{x}^T\vec{y}=${ctx.data.x.dot(ctx.data.y).expanded()}=${value()}`}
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
        For which {tex`t`} are {tex`\vec{x}=${data.x}`} and{' '}
        {tex`\vec{y}=\begin{pmatrix}${data.y[0]}\\${data.y[1]}\\t\end{pmatrix}`} orthogonal?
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
          \vec{x}^T\vec{y}=${ctx.data.x.dot([...ctx.data.y, 't']).expanded()}=0`}
          <p>that is when</p>
          {tex`
          t=${t()}`}
          <p>
            Setting a dot product to zero gives an equation: in the chapters on linear models and
            classification, {tex`\vec{\tilde{w}}^T\vec{\tilde{x}}=0`} is such an equation, whose
            solutions form the decision boundary.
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
    prompt: <p>Compute the squared norm of {tex`\vec{x}=${data.x}`}.</p>,
    label: '||\\vec{x}||^2 =',
    grade: (attempt) => attempt.isEqual(data.x.dot(data.x)),
  }),
  {
    name: 'IA1M/vectors/squared-norm',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        {tex`
        ||\vec{x}||^2=\vec{x}^T\vec{x}=${ctx.data.x.dot(ctx.data.x).expanded()}=${ctx.data.x.dot(ctx.data.x)}`}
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
        Compute the squared distance between {tex`\vec{x}=${data.x}`} and {tex`\vec{y}=${data.y}`}.
      </p>
    ),
    label: '||\\vec{x}-\\vec{y}||^2 =',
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
          ||\vec{x}-\vec{y}||^2=\left\|${difference()}\right\|^2
          =${difference().dot(difference()).expanded()}=${difference().dot(difference())}`}
        </>
      )
    },
  },
)
