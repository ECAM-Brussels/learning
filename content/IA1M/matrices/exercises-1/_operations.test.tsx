import { describe, test } from 'bun:test'

const { drawsWholeNumbers } = await import('./test.helpers')
const { answers, ends, shows, conversation, typedVector } = await import('@learning/core/testing')
const {
  LinearCombination,
  randomLinearCombination2D,
  randomLinearCombination3D,
  randomScalarMultiple,
  randomTranspose,
  randomVectorDifference,
  randomVectorSum,
} = await import('./_operations')

drawsWholeNumbers({
  randomTranspose,
  randomVectorSum,
  randomVectorDifference,
  randomScalarMultiple,
  randomLinearCombination2D,
  randomLinearCombination3D,
})

describe('LinearCombination', () => {
  test(
    'a vector of ℝ², in two boxes',
    conversation(
      () => <LinearCombination x={[1, 2]} y={[3, 4]} alpha={2} beta={-1} />,
      [answers(LinearCombination, { x2: typedVector(-1, 0) }), shows('Right!'), ends()],
    ),
  )

  test(
    'a vector of ℝ³, in three boxes, wrong in one component',
    conversation(
      () => <LinearCombination x={[1, 2, 3]} y={[4, 5, 6]} alpha={2} beta={-1} />,
      [
        answers(LinearCombination, { x3: typedVector(-2, -1, 1) }),
        shows('Not quite.'),
        shows('2\\mathbf{x} - \\mathbf{y}'),
        ends(),
      ],
    ),
  )
})
