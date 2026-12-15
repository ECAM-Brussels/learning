import { render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'

const { drawsWholeNumbers } = await import('./test.helpers')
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
  test('a vector of ℝ² is entered in two boxes, one of ℝ³ in three', async () => {
    render(() => (
      <>
        <LinearCombination id="r2" x={[1, 2]} y={[3, 4]} alpha={2} beta={-1} />
        <LinearCombination id="r3" x={[1, 2, 3]} y={[4, 5, 6]} alpha={2} beta={-1} />
      </>
    ))
    await waitFor(() => expect(screen.getAllByTestId('math-field')).toHaveLength(5))
  })
})
