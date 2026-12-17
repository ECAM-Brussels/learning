import { render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'

const { choose, drawsWholeNumbers, stored, submit } = await import('./test.helpers')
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
  test('orthogonal: the dot product is 0 exactly when asked', () => {
    for (let i = 0; i < 300; i++) {
      const { x, y } = randomOrthogonal()
      expect(Math.abs(x.reduce((s, c, i) => s + c * y[i]!, 0))).toBeLessThanOrEqual(3)
    }
  })

  test('a concept question explains its answer', async () => {
    render(() => <Orthogonal id="orthogonal" x={[1, 2, 0]} y={[2, -1, 3]} />)
    await waitFor(() => screen.getByLabelText('Orthogonal'))
    choose('Not orthogonal')
    submit()
    await waitFor(() => expect(stored('orthogonal')).toMatchObject({ correct: false }))
    await waitFor(() => screen.getByText('Not quite.'))
    screen.getByText(/So the vectors are orthogonal/)
  })
})

describe('MissingComponent', () => {
  test('its feedback relates the equation to the decision boundary', async () => {
    localStorage.setItem(
      '/:missing:0',
      JSON.stringify([{ data: {}, state: { attempt: '0' }, submitted: true, correct: false }]),
    )
    render(() => <MissingComponent id="missing" x={[1, 2, 1]} y={[3, -1]} />)
    await waitFor(() => screen.getByText(/decision boundary/))
  })

  test('missingComponent: x₃ is never 0, so t is defined', () => {
    for (let i = 0; i < 300; i++) {
      expect(randomMissingComponent().x[2]).not.toBe(0)
    }
  })
})

describe('Similarity', () => {
  test('marks each dot product right or wrong, rather than all three at once', async () => {
    const people = [
      { name: 'Elise', ratings: [1, -1, 1, 0] },
      { name: 'Farid', ratings: [1, -1, 0, 1] },
      { name: 'Gaia', ratings: [-1, 1, -1, 1] },
      { name: 'Hugo', ratings: [0, 1, 1, -1] },
    ]
    localStorage.setItem(
      '/:similarity:0',
      JSON.stringify([
        // e·f = 2 and e·h = 0 are right; e·g is -3, not 3.
        { data: { people }, state: { b: '2', c: '3', d: '0' }, submitted: true, correct: false },
      ]),
    )
    render(() => <Similarity id="similarity" people={people} />)
    await waitFor(() => expect(screen.getAllByText('✓')).toHaveLength(2))
    expect(screen.getAllByText('❌')).toHaveLength(1)
  })
})
