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

const { ExerciseOptions } = await import('@learning/core')
const {
  CoplanarVectors,
  DependenceTwoVectors,
  FindRatio,
  ParallelVectors,
  DependenceThreeVectors,
} = await import('./vectors.exercises')

const stored = (id: string) =>
  (
    JSON.parse(localStorage.getItem(`/:${id}:0`) ?? 'null') as
      { state: unknown; data: unknown; correct?: boolean }[] | null
  )?.[0]
const choose = (label: string) => fireEvent.click(screen.getAllByLabelText(label).at(-1)!)
const submit = () => fireEvent.click(screen.getAllByRole('button', { name: 'Soumettre' }).at(-1)!)

describe('DependenceTwoVectors', () => {
  test('saves the vectors and grades independent vectors', async () => {
    render(() => <DependenceTwoVectors id="independent" x={[2, -1]} y={[4, 1]} />)
    await waitFor(() => screen.getByLabelText('Linearly independent'))
    choose('Linearly independent')
    submit()
    await waitFor(() => expect(stored('independent')).toMatchObject({ correct: true }))
    expect(stored('independent')?.state).toEqual({ selection: ['independent'] })
    expect(stored('independent')?.data).toMatchObject({ x: [2, -1], y: [4, 1] })
    await waitFor(() => screen.getByText(/Indeed! There is no/))
  })

  test('asks whether dependent vectors are parallel after a wrong answer', async () => {
    render(() => <DependenceTwoVectors id="dependent" x={[1, 2]} y={[3, 6]} />)
    await waitFor(() => screen.getByLabelText('Linearly independent'))
    choose('Linearly independent')
    submit()
    await waitFor(() => expect(stored('dependent')).toMatchObject({ correct: false }))
    await waitFor(() => screen.getByLabelText('Not parallel'))
  })
})

describe('DependenceTwoVectors, with the zero vector', () => {
  test('explains the zero vector instead of asking for a ratio', async () => {
    render(() => <DependenceTwoVectors id="zero" x={[0, 0]} y={[1, 2]} />)
    await waitFor(() => screen.getByLabelText('Linearly dependent'))
    choose('Linearly dependent')
    submit()
    await waitFor(() => expect(stored('zero')).toMatchObject({ correct: true }))
    await waitFor(() => screen.getByText(/always linearly dependent/))
    expect(screen.queryByText(/find/)).toBeNull()
  })
})

describe('DependenceTwoVectors, independent vectors answered wrongly', () => {
  test('asks whether they are parallel, then reminds why they are independent', async () => {
    render(() => <DependenceTwoVectors id="independent-wrong" x={[2, -1]} y={[4, 1]} />)
    await waitFor(() => screen.getByLabelText('Linearly dependent'))
    choose('Linearly dependent')
    submit()
    await waitFor(() => expect(stored('independent-wrong')).toMatchObject({ correct: false }))
    await waitFor(() => screen.getByLabelText('Not parallel'))
    choose('Not parallel')
    submit()
    await waitFor(() => screen.getByText(/not parallel are linearly independent/))
    expect(screen.queryByText(/find/)).toBeNull()
  })
})

describe('ParallelVectors', () => {
  test('grades vectors that are not parallel', async () => {
    render(() => <ParallelVectors id="not-parallel" x={[2, -1]} y={[4, 1]} />)
    await waitFor(() => screen.getByLabelText('Not parallel'))
    choose('Not parallel')
    submit()
    await waitFor(() => expect(stored('not-parallel')).toMatchObject({ correct: true }))
    await waitFor(() => screen.getByText(/don't lie on the same line/))
  })

  test('makes the student draw the vectors after a wrong answer', async () => {
    render(() => <ParallelVectors id="parallel" x={[1, 2]} y={[3, 6]} />)
    await waitFor(() => screen.getByLabelText('Not parallel'))
    choose('Not parallel')
    submit()
    await waitFor(() => expect(stored('parallel')).toMatchObject({ correct: false }))
    await waitFor(() => screen.getByText(/drag the heads of the arrows/))
  })

  test('after the drawing, explains a wrong answer and goes on with its children', async () => {
    render(() => (
      <ParallelVectors id="after" x={[1, 2]} y={[3, 6]} afterDrawing>
        <p>What follows</p>
      </ParallelVectors>
    ))
    await waitFor(() => screen.getByText(/Look at your drawing/))
    choose('Not parallel')
    submit()
    await waitFor(() => screen.getByText(/same line through the origin/))
    expect(screen.queryByText(/drag the heads/)).toBeNull()
    screen.getByText('What follows')
  })
})

describe('FindRatio', () => {
  test('asks for y = αx', async () => {
    render(() => <FindRatio id="ratio" x={[1, 2]} y={[3, 6]} />)
    await waitFor(() => screen.getByText('\\vec{y}=\\alpha\\vec{x}'))
    await waitFor(() => screen.getByText(/vec\{x\}=.*bmatrix\}1\\\\2/))
  })
})

// Dependent, though no two of them are parallel: x3 = -2 x1 + x2.
const three = { x1: [1, 0, 2], x2: [2, 1, 0], x3: [0, 1, -4] }

describe('DependenceThreeVectors', () => {
  test('explains a right answer with the triple product', async () => {
    render(() => <DependenceThreeVectors id="three-right" {...three} />)
    await waitFor(() => screen.getByLabelText('Linearly dependent'))
    choose('Linearly dependent')
    submit()
    await waitFor(() => expect(stored('three-right')).toMatchObject({ correct: true }))
    await waitFor(() => screen.getByText(/Indeed! Their triple product is/))
  })

  test('asks whether the vectors are coplanar after a wrong answer', async () => {
    render(() => <DependenceThreeVectors id="three-wrong" {...three} />)
    await waitFor(() => screen.getByLabelText('Linearly independent'))
    choose('Linearly independent')
    submit()
    await waitFor(() => expect(stored('three-wrong')).toMatchObject({ correct: false }))
    await waitFor(() => screen.getByLabelText('Not coplanar'))
  })

  test('asked again, explains a wrong answer instead of starting over', async () => {
    render(() => <DependenceThreeVectors id="three-again" {...three} again />)
    await waitFor(() => screen.getByText(/Now, are the vectors/))
    choose('Linearly independent')
    submit()
    await waitFor(() => screen.getByText(/so the vectors are/))
    expect(screen.queryByLabelText('Not coplanar')).toBeNull()
  })
})

describe('DependenceThreeVectors, after the determinant', () => {
  test('allows one attempt, though Determinant allows several', async () => {
    render(() => (
      <ExerciseOptions allowResubmissions>
        <DependenceThreeVectors id="three-once" {...three} again />
      </ExerciseOptions>
    ))
    await waitFor(() => screen.getByText(/Now, are the vectors/))
    choose('Linearly independent')
    submit()
    await waitFor(() => screen.getByText(/so the vectors are/))
    expect(screen.queryByRole('button', { name: 'Soumettre' })).toBeNull()
  })
})

describe('CoplanarVectors', () => {
  test('stands alone: shows the vectors, and ends after a right answer', async () => {
    render(() => <CoplanarVectors id="coplanar-alone" {...three} />)
    await waitFor(() => screen.getByText(/vec\{x_1\}=.*bmatrix\}1\\\\0\\\\2/))
    choose('Coplanar')
    submit()
    await waitFor(() => screen.getByText(/Right! Remember/))
    expect(screen.queryByText(/Now, are the vectors/)).toBeNull()
  })

  test('asks for the determinant after a wrong answer', async () => {
    render(() => <CoplanarVectors id="coplanar-wrong" {...three} />)
    await waitFor(() => screen.getByLabelText('Not coplanar'))
    choose('Not coplanar')
    submit()
    await waitFor(() => screen.getByText('Compute the determinant'))
    await waitFor(() => screen.getByText(/vmatrix\}1 & 2 & 0/))
  })

  test('shows its children after a right answer, as in the three vectors question', async () => {
    render(() => (
      <CoplanarVectors id="coplanar-next" {...three}>
        <DependenceThreeVectors {...three} again />
      </CoplanarVectors>
    ))
    await waitFor(() => screen.getByLabelText('Coplanar'))
    choose('Coplanar')
    submit()
    await waitFor(() => screen.getByText(/Now, are the vectors/))
  })
})
