import { describe } from 'bun:test'

const { drawsWholeNumbers } = await import('./test.helpers')
const { answers, ends, shows, testConversation } = await import('@learning/core/testing')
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
  testConversation(
    'a vector of ℝ², in two boxes',
    () => <LinearCombination x={[1, 2]} y={[3, 4]} alpha={2} beta={-1} />,
    [
      // A vector of ℝ² hides the third box, which the type of the answer can't know.
      answers(LinearCombination, { x1: '-1', x2: '0' } as { x1: string; x2: string; x3: string }),
      shows('Right!'),
      ends(),
    ],
  )

  testConversation(
    'a vector of ℝ³, in three boxes, wrong in one component',
    () => <LinearCombination x={[1, 2, 3]} y={[4, 5, 6]} alpha={2} beta={-1} />,
    [answers(LinearCombination, { x1: '-2', x2: '-1', x3: '1' }), shows('Not quite.'), ends()],
  )
})
