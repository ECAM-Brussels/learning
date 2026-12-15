import { Attempt } from '@learning/components'
import { createDerivedStep, createStep, expr, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { Simple } from '@learning/exercises/math/Simple'
import { randomInt, range, shuffle } from 'es-toolkit'
import { For, Show } from 'solid-js'
import * as v from 'valibot'
import { VectorAnswer } from '../questions.shared'

// Each question's numbers are drawn by the function before it,
// given in the page as `data={randomFeatureVector}`:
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
            Write house {house + 1} as a feature vector {tex`\vec{x}`}, with its features in the
            order of the table.
          </p>
        </>
      ),
      label: '\\vec{x}',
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
          \vec{x}=${expr([ctx.data.areas[house()]!, ctx.data.rooms[house()]!, ctx.data.ages[house()]!], 'vector')}`}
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
      \vec{p}=${ctx.data.prices}`}
      <p>Estimate the price of the house</p>
      {tex`
      \vec{x}=${ctx.data.house}`}
      <Attempt>
        {tex`\vec{p}^T\vec{x}=`}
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
            {tex`\vec{p}^T`} and down the column {tex`\vec{x}`}
            at the same time, multiply the components two by two, and add up the results. Try again!
          </p>
        }
      >
        <p>Indeed:</p>
        {tex`
        \vec{p}^T\vec{x}=${ctx.data.prices.dot(ctx.data.house).expanded()}=${price()}`}
        <p>So the estimated price is {price()} €.</p>
      </Show>
    )
  },
})

/** The dot product of two houses, and why their area weighs the most in it. */
export const HousesDotProduct = () => (
  <Simple
    options={{ allowResubmissions: true }}
    prompt={
      <>
        <p>Two houses are described by their area (m²), their number of rooms and their age:</p>
        <p>
          {tex`
          \vec{x}=${expr([150, 5, 30], 'vector')}\qquad\text{and}\qquad
          \vec{y}=${expr([95, 2, 8], 'vector')}.`}
          Compute their dot product.
        </p>
      </>
    }
    label="\vec{x}^T\vec{y} ="
    grade={(attempt) => attempt.isEqual(14500)}
    feedback={(ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        {tex`
        \vec{x}^T\vec{y}=\underbrace{150\cdot 95}_{\text{area}}+\underbrace{5\cdot 2}_{\text{rooms}}+\underbrace{30\cdot 8}_{\text{age}}=14250+10+240=14500`}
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
)
