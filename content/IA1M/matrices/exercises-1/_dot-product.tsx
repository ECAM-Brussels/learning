import { Attempt } from '@learning/components'
import { createDerivedStep, createStep, schemas, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { Simple } from '@learning/exercises/math/Simple'
import { randomInt, range, sample, sum } from 'es-toolkit'
import { createMemo, For, Show } from 'solid-js'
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
        Compute the dot product of {tex`\mathbf{x}=${data.x}`} and {tex`\mathbf{y}=${data.y}`}.
      </p>
    ),
    label: '\\mathbf{x}^T\\mathbf{y} =',
    grade: (attempt) => attempt.isEqual(data.x.dot(data.y)),
  }),
  {
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        {tex.steps(['\\mathbf{x}^T\\mathbf{y}', ...ctx.data.x.dot(ctx.data.y).steps()])}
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
          <p>Without computing it, what is the sign of {tex`\mathbf{x}^T\mathbf{y}`}?</p>
        </>
      ),
      choices: { positive: 'Positive', zero: 'Zero', negative: 'Negative' },
      answer: value > 0 ? 'positive' : value < 0 ? 'negative' : 'zero',
      shuffle: true,
    }
  },
  {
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

/** The dot products of the first person's ratings with those of the three others. */
export const Similarity = createStep({
  options: { allowResubmissions: true },
  schema: {
    data: { people: v.array(v.object({ name: v.string(), ratings: schemas.vector })) },
    inputs: { b: 'expr', c: 'expr', d: 'expr' },
  },
  prompt: (ctx) => {
    // Bold lowercase initials name the vectors: e for Elise.
    const letter = (i: number) => `\\mathbf{${ctx.data.people[i]!.name[0]!.toLowerCase()}}`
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
        {/* Each line gets its own mark once graded, rather than the grade of all three. */}
        <For each={['b', 'c', 'd'] as const}>
          {(name, i) => (
            <Attempt field={name}>
              {tex`${letter(0)}^T${letter(i() + 1)}=`}
              {ctx.inputs[name]}
            </Attempt>
          )}
        </For>
      </>
    )
  },
  grade: (ctx) => {
    const [first, ...others] = ctx.data.people
    const dot = (i: number) => first!.ratings.dot(others[i]!.ratings)
    return {
      b: ctx.inputs.b.isEqual(dot(0)),
      c: ctx.inputs.c.isEqual(dot(1)),
      d: ctx.inputs.d.isEqual(dot(2)),
    }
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
            The largest dot product, {tex`\mathbf{e}^T\mathbf{f}=2`}, means the most similar tastes.
            Gaia's ratings, with {tex`\mathbf{e}^T\mathbf{g}=-3`}, are almost the opposite of
            Elise's, while Hugo's, with {tex`\mathbf{e}^T\mathbf{h}=0`}, tell us nothing about hers.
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
        Are {tex`\mathbf{x}=${x}`} and {tex`\mathbf{y}=${y}`} orthogonal?
      </p>
    ),
    choices: { orthogonal: 'Orthogonal', notOrthogonal: 'Not orthogonal' },
    answer: x.dot(y).N() === 0 ? 'orthogonal' : 'notOrthogonal',
    shuffle: true,
  }),
  {
    feedback: (ctx) => {
      const value = () => ctx.data.x.dot(ctx.data.y).N()
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          {tex.steps(['\\mathbf{x}^T\\mathbf{y}', ...ctx.data.x.dot(ctx.data.y).steps()])}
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
    if (Number.isInteger(t) && Math.abs(t) <= 10) return { x: [a, b, c], y: [d, e, 't'] }
  }
}

/** x, and y whose last component is t: the t that makes them orthogonal. */
export const MissingComponent = createDerivedStep(
  Simple,
  { x: 'vector', y: 'vector' },
  (data) => ({
    prompt: (
      <p>
        For which {tex`t`} are {tex`\mathbf{x}=${data.x}`} and {tex`\mathbf{y}=${data.y}`}{' '}
        orthogonal?
      </p>
    ),
    label: 't =',
    grade: async (attempt) => {
      const [t] = await data.x.dot(data.y).roots()
      return attempt.isEqual(t!)
    },
  }),
  {
    feedback: (ctx) => {
      const t = createMemo(async () => (await ctx.data.x.dot(ctx.data.y).roots())[0]!, {
        name: 'missing-component-t',
      })
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          <p>They are orthogonal when</p>
          {tex.steps(['\\mathbf{x}^T\\mathbf{y}', ...ctx.data.x.dot(ctx.data.y).steps()], '= 0')}
          <p>that is when</p>
          {tex`
          t=${t()}`}
          <p>
            Setting a dot product to zero gives an equation: in the chapters on linear models and
            classification, {tex`\mathbf{\tilde{w}}^T\mathbf{\tilde{x}}=0`} is such an equation,
            whose solutions form the decision boundary.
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
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        {tex.steps([
          '||\\mathbf{x}||^2=\\mathbf{x}^T\\mathbf{x}',
          ...ctx.data.x.dot(ctx.data.x).steps(),
        ])}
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
    feedback: (ctx) => {
      const difference = () => ctx.data.x.subtract(ctx.data.y)
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          <p>
            The difference is {tex`\mathbf{x}-\mathbf{y}=${difference()}`}, and its squared norm
          </p>
          {tex.steps(['||\\mathbf{x}-\\mathbf{y}||^2', ...difference().dot(difference()).steps()])}
        </>
      )
    },
  },
)
