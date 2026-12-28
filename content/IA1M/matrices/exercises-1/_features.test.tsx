import { describe, test } from 'bun:test'

const { drawsWholeNumbers } = await import('./test.helpers')
const { answers, ends, shows, conversation, typedVector } = await import('@learning/core/testing')
const { FeatureVector, PriceEstimate, randomFeatureVector, randomNotAFeature } =
  await import('./_features')

drawsWholeNumbers({ randomFeatureVector, randomNotAFeature })

const houses = { areas: [100, 105, 110], rooms: [2, 3, 4], ages: [7, 8, 9], house: 1 }

describe('FeatureVector', () => {
  test(
    'house 2 written as a vector',
    conversation(
      () => <FeatureVector {...houses} />,
      [
        shows('Write house 2 as a feature vector'),
        answers(FeatureVector, { x3: typedVector(105, 3, 8) }),
        shows('Right!'),
        ends(),
      ],
    ),
  )
})

describe('PriceEstimate', () => {
  test(
    'the price, as the dot product of the prices and the house',
    conversation(
      () => <PriceEstimate prices={[2800, 12000, -900]} house={[110, 4, 25]} />,
      [
        answers(PriceEstimate, '300000'),
        shows('Not quite: the estimate is not'),
        answers(PriceEstimate, '333500'),
        shows('So the estimated price is 333500 €.'),
        ends(),
      ],
    ),
  )
})
