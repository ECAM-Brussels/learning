import { Attempt } from '@learning/components'
import { createDerivedStep, createStep, expr, Sequence, tex, Vector } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { Simple } from '@learning/exercises/math/Simple'
import { For, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import {
  DependentOrIndependentThreeVectors,
  DependentOrIndependentTwoVectors,
  Determinant,
} from './vectors.exercises'
import { ThreeVectors3D } from './vectors.figures'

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
            {tex`\mathbf{p}^T`} and down the column {tex`\mathbf{x}`}
            at the same time, multiply the components two by two, and add up the results. Try again!
          </p>
        }
      >
        <p>Indeed:</p>
        {tex`
        \mathbf{p}^T\mathbf{x}=${ctx.data.prices.dot(ctx.data.house).expanded()}=${price()}`}
        <p>So the estimated price is {price()} €.</p>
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
  prompt: (ctx) => {
    // Once graded, α and β each get their own mark, rather than the grade of both.
    // Compared as numbers, at once, without SymAPI; the tolerance absorbs rounding, as for 1/3.
    const isRight = (name: 'alpha' | 'beta') => {
      if (ctx.state.correct === undefined) return undefined
      const attempt = ctx.state.saved?.[name]
      return attempt !== undefined && Math.abs(expr(attempt).N() - ctx.data[name]) < 1e-9
    }
    return (
      <>
        <p>
          <Show
            when={ctx.data.basis}
            fallback={
              <>
                Write {tex`\mathbf{z}`} as a linear combination of {tex`\mathbf{x}`} and{' '}
                {tex`\mathbf{y}`}: find {tex`\alpha`} and {tex`\beta`} such that
              </>
            }
          >
            The vectors {tex`\mathbf{x}`} and {tex`\mathbf{y}`} form a basis of {tex`\mathbb{R}^2`}.
            Find the coordinates {tex`\alpha`} and {tex`\beta`} of {tex`\mathbf{z}`} in this basis,
            such that
          </Show>
        </p>
        {tex`
      \mathbf{z}=\alpha\mathbf{x}+\beta\mathbf{y}`}
        <p>with</p>
        {tex`
      \mathbf{x}=${ctx.data.x},\qquad\mathbf{y}=${ctx.data.y},\qquad\mathbf{z}=${ctx.data.z}`}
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
      <p>Indeed:</p>
      {tex`
      \mathbf{z}=${ctx.data.alpha}${ctx.data.x}+${ctx.data.beta < 0 ? `(${ctx.data.beta})` : ctx.data.beta}${ctx.data.y}`}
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
            <Show
              when={ctx.data.det === 0}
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
            <ThreeVectors3D
              x1={ctx.data.x1.N()}
              x2={ctx.data.x2.N()}
              x3={ctx.data.x3.N()}
              plane={[0, 1]}
            />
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
  <Sequence id="IA1M-session-1-draft">
    <PriceEstimate prices={[2800, 12000, -900]} house={[110, 4, 25]} />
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
            {tex`
            \mathbf{x}=${expr([150, 5, 30], 'vector')}\qquad\text{and}\qquad
            \mathbf{y}=${expr([95, 2, 8], 'vector')}.`}
            Compute their dot product.
          </p>
        </>
      }
      label="\mathbf{x}^T\mathbf{y} ="
      grade={(attempt) => attempt.isEqual(14500)}
      feedback={(ctx) => (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          {tex`
          \mathbf{x}^T\mathbf{y}=\underbrace{150\cdot 95}_{\text{area}}+\underbrace{5\cdot 2}_{\text{rooms}}+\underbrace{30\cdot 8}_{\text{age}}=14250+10+240=14500`}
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
