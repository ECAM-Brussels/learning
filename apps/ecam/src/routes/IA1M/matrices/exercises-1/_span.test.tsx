import { render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'

const { choose, stored, submit } = await import('./test.helpers')
const { Basis, Coefficients, InSpan } = await import('./_span')

describe('Coefficients', () => {
  test('asks for a linear combination', async () => {
    render(() => <Coefficients id="coefficients" x={[1, 2]} y={[3, -1]} z={[-1, 5]} />)
    await waitFor(() => screen.getByText(/as a linear combination of/))
    expect(screen.getAllByTestId('math-field')).toHaveLength(2)
  })

  test('marks α and β each right or wrong', async () => {
    localStorage.setItem(
      '/:coefficients-marks:0',
      JSON.stringify([
        // α = 2 is right, β is -1.
        { data: {}, state: { alpha: '2', beta: '1' }, submitted: true, correct: false },
      ]),
    )
    render(() => <Coefficients id="coefficients-marks" x={[1, 2]} y={[3, -1]} z={[-1, 5]} />)
    await waitFor(() => expect(screen.getAllByText('✓')).toHaveLength(1))
    expect(screen.getAllByText('❌')).toHaveLength(1)
  })

  test('or for coordinates in a basis', async () => {
    render(() => <Coefficients id="coordinates" x={[2, 1]} y={[1, 3]} z={[7, 11]} basis />)
    await waitFor(() => screen.getByText(/Find the coordinates/))
  })
})

describe('InSpan', () => {
  test('a wrong answer asks for the triple product', async () => {
    render(() => <InSpan id="in-span" x1={[1, 0, 2]} x2={[0, 1, -1]} x3={[2, 3, 1]} />)
    await waitFor(() => screen.getByLabelText('No'))
    choose('No')
    submit()
    await waitFor(() => expect(stored('in-span')).toMatchObject({ correct: false }))
    await waitFor(() => screen.getByText('Compute the determinant'))
  })

  test('a right answer explains it', async () => {
    render(() => <InSpan id="not-in-span" x1={[1, 1, 0]} x2={[0, 1, 2]} x3={[1, 0, 1]} />)
    await waitFor(() => screen.getByLabelText('No'))
    choose('No')
    submit()
    await waitFor(() => screen.getByText(/not coplanar/))
  })
})

describe('Basis', () => {
  test('too few vectors', async () => {
    render(() => (
      <Basis
        id="basis-few"
        vectors={[
          [1, 2, 0],
          [0, 1, 1],
        ]}
      />
    ))
    await waitFor(() => screen.getByLabelText('Yes'))
    choose('Yes')
    submit()
    await waitFor(() => expect(stored('basis-few')).toMatchObject({ correct: false }))
    await waitFor(() => screen.getByText(/has exactly 3 vectors/))
  })

  test('dependent vectors', async () => {
    render(() => (
      <Basis
        id="basis-dependent"
        vectors={[
          [2, -1],
          [-6, 3],
        ]}
      />
    ))
    await waitFor(() => screen.getByLabelText('No'))
    choose('No')
    submit()
    await waitFor(() => expect(stored('basis-dependent')).toMatchObject({ correct: true }))
    await waitFor(() => screen.getByText(/linearly dependent/))
  })

  test('a basis of ℝ³', async () => {
    render(() => (
      <Basis
        id="basis-r3"
        vectors={[
          [1, 0, 1],
          [0, 2, 1],
          [1, 1, 0],
        ]}
      />
    ))
    await waitFor(() => screen.getByLabelText('Yes'))
    choose('Yes')
    submit()
    await waitFor(() => expect(stored('basis-r3')).toMatchObject({ correct: true }))
  })
})
