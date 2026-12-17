import { describe, expect, test } from 'bun:test'

const { drawsWholeNumbers } = await import('./test.helpers')
const { answers, ends, shows, testConversation } = await import('@learning/core/testing')
const {
  MissingComponent,
  Orthogonal,
  randomDotProduct,
  randomDotProduct2D,
  randomMissingComponent,
  randomOrthogonal,
  randomSimilaritySign,
  randomSquaredDistance,
  randomSquaredNorm,
  Similarity,
} = await import('./_dot-product')

drawsWholeNumbers({
  randomDotProduct2D,
  randomDotProduct,
  randomSimilaritySign,
  randomOrthogonal,
  randomMissingComponent,
  randomSquaredNorm,
  randomSquaredDistance,
})

describe('Orthogonal', () => {
  test('draws vectors whose dot product is small, often 0', () => {
    for (let i = 0; i < 300; i++) {
      const { x, y } = randomOrthogonal()
      expect(Math.abs(x.reduce((s, c, i) => s + c * y[i]!, 0))).toBeLessThanOrEqual(3)
    }
  })

  testConversation(
    'a wrong answer, explained by the dot product',
    () => <Orthogonal x={[1, 2, 0]} y={[2, -1, 3]} />,
    [answers(Orthogonal, 'Not orthogonal'), shows('So the vectors are orthogonal'), ends()],
  )
})

describe('MissingComponent', () => {
  test('draws an x₃ that is never 0, so that t is defined', () => {
    for (let i = 0; i < 300; i++) {
      expect(randomMissingComponent().x[2]).not.toBe(0)
    }
  })

  testConversation(
    'the equation it solves, related to the decision boundary',
    () => <MissingComponent x={[1, 2, 1]} y={[3, -1]} />,
    [answers(MissingComponent, '0'), shows('t=-1'), shows('decision boundary'), ends()],
  )
})

describe('Similarity', () => {
  const people = [
    { name: 'Elise', ratings: [1, -1, 1, 0] },
    { name: 'Farid', ratings: [1, -1, 0, 1] },
    { name: 'Gaia', ratings: [-1, 1, -1, 1] },
    { name: 'Hugo', ratings: [0, 1, 1, -1] },
  ]

  testConversation(
    'a wrong dot product, marked, then tried again',
    () => <Similarity people={people} />,
    [
      answers(Similarity, { b: '2', c: '3', d: '0' }),
      shows('check the dot products marked with a cross'),
      shows('✓'),
      shows('❌'),
      answers(Similarity, { b: '2', c: '-3', d: '0' }),
      shows('Indeed!'),
      ends(),
    ],
  )
})
