import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'

await import('../../../../../../packages/core/src/exercise/test.mocks')

if (!('IntersectionObserver' in globalThis))
  Object.assign(globalThis, {
    IntersectionObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return []
      }
    },
  })

const {
  Coplanar,
  DependentOrIndependentTwoVectors,
  Multiple,
  Parallel,
  DependentOrIndependentThreeVectors,
} = await import('./vectors.exercises')

const stored = (id: string) =>
  (
    JSON.parse(localStorage.getItem(`/:${id}:0`) ?? 'null') as
      { state: unknown; data: unknown; correct?: boolean }[] | null
  )?.[0]
const choose = (label: string) => fireEvent.click(screen.getAllByLabelText(label).at(-1)!)
const submit = () => fireEvent.click(screen.getAllByRole('button', { name: 'Soumettre' }).at(-1)!)

describe('DependentOrIndependentTwoVectors', () => {
  test('saves the vectors and grades independent vectors', async () => {
    render(() => <DependentOrIndependentTwoVectors id="independent" x={[2, -1]} y={[4, 1]} />)
    await waitFor(() => screen.getByLabelText('Linearly independent'))
    choose('Linearly independent')
    submit()
    await waitFor(() => expect(stored('independent')).toMatchObject({ correct: true }))
    expect(stored('independent')?.state).toEqual({ selection: ['independent'] })
    expect(stored('independent')?.data).toMatchObject({ x: [2, -1], y: [4, 1] })
    await waitFor(() => screen.getByText(/Indeed! There is no/))
  })

  test('asks whether dependent vectors are parallel after a wrong answer', async () => {
    render(() => <DependentOrIndependentTwoVectors id="dependent" x={[1, 2]} y={[3, 6]} />)
    await waitFor(() => screen.getByLabelText('Linearly independent'))
    choose('Linearly independent')
    submit()
    await waitFor(() => expect(stored('dependent')).toMatchObject({ correct: false }))
    await waitFor(() => screen.getByLabelText('Not parallel'))
  })
})

describe('DependentOrIndependentTwoVectors, asked again', () => {
  test('independent vectors answered wrongly get the hint and the same question again', async () => {
    render(() => <DependentOrIndependentTwoVectors id="self" x={[2, -1]} y={[4, 1]} />)
    await waitFor(() => screen.getByLabelText('Linearly dependent'))
    choose('Linearly dependent')
    submit()
    await waitFor(() => screen.getByText(/Check carefully/))
    await waitFor(() => expect(screen.getAllByLabelText('Linearly independent')).toHaveLength(2))
    choose('Linearly independent')
    submit()
    await waitFor(() => screen.getByText(/Indeed! There is no/))
  })
})

describe('Parallel', () => {
  test('makes the student draw the vectors after "not parallel"', async () => {
    render(() => <Parallel id="parallel" x={[1, 2]} y={[3, 6]} />)
    await waitFor(() => screen.getByLabelText('Not parallel'))
    choose('Not parallel')
    submit()
    await waitFor(() => expect(stored('parallel')).toMatchObject({ correct: false }))
    await waitFor(() => screen.getByText(/drag the heads of the arrows/))
  })

  test('ends after the drawing even when the answer is still wrong', async () => {
    render(() => <Parallel id="after" x={[1, 2]} y={[3, 6]} afterDrawing />)
    await waitFor(() => screen.getByText(/Look at your drawing/))
    choose('Not parallel')
    submit()
    await waitFor(() => screen.getByText(/same line through the origin/))
    expect(screen.queryByText(/drag the heads/)).toBeNull()
  })
})

describe('Multiple', () => {
  test('asks for y = αx', async () => {
    render(() => <Multiple id="multiple" x={[1, 2]} y={[3, 6]} />)
    await waitFor(() => screen.getByText('\\mathbf{y}=\\alpha\\mathbf{x}'))
    await waitFor(() => screen.getByText(/mathbf\{x\}=.*bmatrix\}1\\\\2/))
  })

  test('asks for x = αy when x is zero, since no α gives y = αx', async () => {
    render(() => <Multiple id="zero" x={[0, 0]} y={[1, 2]} />)
    await waitFor(() => screen.getByText('\\mathbf{x}=\\alpha\\mathbf{y}'))
  })
})

// Dependent, though no two of them are parallel: x3 = -2 x1 + x2.
const three = { x1: [1, 0, 2], x2: [2, 1, 0], x3: [0, 1, -4] }

describe('DependentOrIndependentThreeVectors', () => {
  test('explains a right answer with the triple product', async () => {
    render(() => <DependentOrIndependentThreeVectors id="three-right" {...three} />)
    await waitFor(() => screen.getByLabelText('Linearly dependent'))
    choose('Linearly dependent')
    submit()
    await waitFor(() => expect(stored('three-right')).toMatchObject({ correct: true }))
    await waitFor(() => screen.getByText(/Indeed! Their triple product is/))
  })

  test('asks whether the vectors are coplanar after a wrong answer', async () => {
    render(() => <DependentOrIndependentThreeVectors id="three-wrong" {...three} />)
    await waitFor(() => screen.getByLabelText('Linearly independent'))
    choose('Linearly independent')
    submit()
    await waitFor(() => expect(stored('three-wrong')).toMatchObject({ correct: false }))
    await waitFor(() => screen.getByLabelText('Not coplanar'))
  })

  test('asked again, explains a wrong answer instead of starting over', async () => {
    render(() => <DependentOrIndependentThreeVectors id="three-again" {...three} again />)
    await waitFor(() => screen.getByText(/Now, are the vectors/))
    choose('Linearly independent')
    submit()
    await waitFor(() => screen.getByText(/so the vectors are/))
    expect(screen.queryByLabelText('Not coplanar')).toBeNull()
  })
})

describe('Coplanar', () => {
  test('stands alone: shows the vectors, and ends after a right answer', async () => {
    render(() => <Coplanar id="coplanar-alone" {...three} />)
    await waitFor(() => screen.getByText(/mathbf\{x_1\}=.*bmatrix\}1\\\\0\\\\2/))
    choose('Coplanar')
    submit()
    await waitFor(() => screen.getByText(/Right! Remember/))
    expect(screen.queryByText(/Now, are the vectors/)).toBeNull()
  })

  test('asks for the determinant after a wrong answer', async () => {
    render(() => <Coplanar id="coplanar-wrong" {...three} />)
    await waitFor(() => screen.getByLabelText('Not coplanar'))
    choose('Not coplanar')
    submit()
    await waitFor(() => screen.getByText('Compute the determinant'))
    await waitFor(() => screen.getByText(/vmatrix\}1 & 2 & 0/))
  })

  test('shows its children after a right answer, as in the three vectors question', async () => {
    render(() => (
      <Coplanar id="coplanar-next" {...three}>
        <DependentOrIndependentThreeVectors {...three} again />
      </Coplanar>
    ))
    await waitFor(() => screen.getByLabelText('Coplanar'))
    choose('Coplanar')
    submit()
    await waitFor(() => screen.getByText(/Now, are the vectors/))
  })
})
