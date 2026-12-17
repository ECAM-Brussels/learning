import { render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'

const { choose, stored, submit } = await import('./test.helpers')
const { Basis, InSpan, InSpanFigure, ReadCoefficients } = await import('./_span')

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

  test('a wrong answer about three vectors of ℝ³ asks whether they are dependent', async () => {
    render(() => (
      <Basis
        id="basis-r3-wrong"
        vectors={[
          [1, 0, 1],
          [0, 2, 1],
          [1, 1, 0],
        ]}
      />
    ))
    await waitFor(() => screen.getByLabelText('No'))
    choose('No')
    submit()
    await waitFor(() => expect(stored('basis-r3-wrong')).toMatchObject({ correct: false }))
    await waitFor(() => screen.getByLabelText('Linearly independent'))
    expect(screen.queryByText(/So these vectors/)).toBeNull()
    choose('Linearly independent')
    submit()
    await waitFor(() => screen.getByText(/So these vectors form a basis/))
  })

  test('a wrong answer about two vectors of ℝ² asks whether they are dependent', async () => {
    render(() => (
      <Basis
        id="basis-r2-wrong"
        vectors={[
          [2, -1],
          [-6, 3],
        ]}
      />
    ))
    await waitFor(() => screen.getByLabelText('Yes'))
    choose('Yes')
    submit()
    await waitFor(() => expect(stored('basis-r2-wrong')).toMatchObject({ correct: false }))
    await waitFor(() => screen.getByLabelText('Linearly dependent'))
    choose('Linearly dependent')
    submit()
    await waitFor(() => screen.getByText(/So these vectors don't form a basis/))
  })
})

// z = 2x - y
const plane = { x: [2, 1], y: [-1, 1], z: [5, 1] }

describe('InSpanFigure', () => {
  test('a right answer goes on to read α and β', async () => {
    render(() => <InSpanFigure id="span-figure-right" {...plane} />)
    await waitFor(() => screen.getByLabelText('Yes'))
    choose('Yes')
    submit()
    await waitFor(() => expect(stored('span-figure-right')).toMatchObject({ correct: true }))
    await waitFor(() => screen.getByText(/Read on the figure/))
  })

  test('a wrong answer asks whether x and y are dependent, then recalls that they span the plane', async () => {
    render(() => <InSpanFigure id="span-figure-wrong" {...plane} />)
    await waitFor(() => screen.getByLabelText('No'))
    choose('No')
    submit()
    await waitFor(() => expect(stored('span-figure-wrong')).toMatchObject({ correct: false }))
    await waitFor(() => screen.getByLabelText('Linearly independent'))
    expect(screen.queryByText(/Read on the figure/)).toBeNull()
    choose('Linearly independent')
    submit()
    await waitFor(() => screen.getByText(/span the whole plane/))
    screen.getByText(/Read on the figure/)
  })
})

// Answers to ReadCoefficients are graded by SymAPI, whose contract only core's tests record:
// these tests check the question and its feedback, and the grading is tried on the dev server.
describe('ReadCoefficients', () => {
  test('asks for α and β, without the coordinates', async () => {
    render(() => <ReadCoefficients id="read" {...plane} />)
    await waitFor(() => screen.getByText(/Read on the figure/))
    expect(screen.getAllByTestId('math-field')).toHaveLength(2)
    expect(screen.queryByText(/begin\{pmatrix\}/)).toBeNull()
  })

  test('a wrong answer shows the parallelogram, and marks α and β each', async () => {
    localStorage.setItem(
      '/:read-wrong:0',
      JSON.stringify([
        // α = 2 is right, β is -1.
        { data: {}, state: { alpha: '2', beta: '1' }, submitted: true, correct: false },
      ]),
    )
    render(() => <ReadCoefficients id="read-wrong" {...plane} />)
    await waitFor(() => screen.getByText(/Project/))
    expect(screen.getAllByText('✓')).toHaveLength(1)
    expect(screen.getAllByText('❌')).toHaveLength(1)
  })
})
