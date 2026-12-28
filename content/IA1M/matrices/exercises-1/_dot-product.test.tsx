import { describe, expect, test } from 'bun:test'

const { drawsWholeNumbers } = await import('./test.helpers')
const { answers, ends, shows, conversation } = await import('@learning/core/testing')
const {
  DotProduct,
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
  SquaredDistance,
  SquaredNorm,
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

describe('DotProduct', () => {
  test(
    'a wrong dot product: the products, their values, then the sum',
    conversation(
      () => <DotProduct x={[5, -1, 3]} y={[2, 4, -1]} />,
      [
        answers(DotProduct, '4'),
        shows('Not quite'),
        shows('10 + \\left(-4\\right) + \\left(-3\\right)'),
        shows('&=3'),
        ends(),
      ],
    ),
  )
})

describe('SquaredNorm', () => {
  test(
    'a wrong squared norm: the squares, their values, then the sum',
    conversation(
      () => <SquaredNorm x={[2, -3, 1]} />,
      [answers(SquaredNorm, '2'), shows('Not quite'), shows('4+9+1'), shows('&=14'), ends()],
    ),
  )
})

describe('SquaredDistance', () => {
  test(
    'a wrong squared distance: the difference, then its squared norm worked out',
    conversation(
      () => <SquaredDistance x={[3, 0]} y={[2, 2]} />,
      [answers(SquaredDistance, '3'), shows('Not quite'), shows('1+4'), shows('&=5'), ends()],
    ),
  )
})

describe('Orthogonal', () => {
  test('draws vectors whose dot product is small, often 0', () => {
    for (let i = 0; i < 300; i++) {
      const { x, y } = randomOrthogonal()
      expect(Math.abs(x.reduce((s, c, i) => s + c * y[i]!, 0))).toBeLessThanOrEqual(3)
    }
  })

  test(
    'a wrong answer, explained by the dot product',
    conversation(
      () => <Orthogonal x={[1, 2, 0]} y={[2, -1, 3]} />,
      [answers(Orthogonal, 'Not orthogonal'), shows('So the vectors are orthogonal'), ends()],
    ),
  )
})

describe('MissingComponent', () => {
  test('draws an x₃ that is never 0, so that t is defined', () => {
    for (let i = 0; i < 300; i++) {
      expect(randomMissingComponent().x[2]).not.toBe(0)
    }
  })

  test(
    'the equation it solves, related to the decision boundary',
    conversation(
      () => <MissingComponent x={[1, 2, 1]} y={[3, -1, 't']} />,
      [
        answers(MissingComponent, '0'),
        shows('&= t + 1 = 0'),
        shows('t=-1'),
        shows('decision boundary'),
        ends(),
      ],
    ),
  )
})

describe('Similarity', () => {
  const people = [
    { name: 'Elise', ratings: [1, -1, 1, 0] },
    { name: 'Farid', ratings: [1, -1, 0, 1] },
    { name: 'Gaia', ratings: [-1, 1, -1, 1] },
    { name: 'Hugo', ratings: [0, 1, 1, -1] },
  ]

  test(
    'a wrong dot product, then tried again',
    conversation(
      () => <Similarity people={people} />,
      [
        answers(Similarity, { b: '2', c: '3', d: '0' }),
        shows('Incorrect'),
        shows('check the dot products marked with a cross'),
        answers(Similarity, { b: '2', c: '-3', d: '0' }),
        shows('Correct'),
        shows('Indeed!'),
        ends(),
      ],
    ),
  )
})
