import { render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'

const { choose, drawsWholeNumbers, stored, submit } = await import('./test.helpers')
const { ExerciseOptions } = await import('@learning/core')
const { CoplanarVectors, DependenceThreeVectors, randomDependenceFigure3D } =
  await import('./_dependence-three-vectors')

drawsWholeNumbers({ randomDependenceFigure3D })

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

  test('its children follow a right answer, or the explanation of a wrong one asked again', async () => {
    render(() => (
      <DependenceThreeVectors id="three-next" {...three} again>
        <p>What follows</p>
      </DependenceThreeVectors>
    ))
    await waitFor(() => screen.getByText(/Now, are the vectors/))
    choose('Linearly independent')
    submit()
    await waitFor(() => screen.getByText(/so the vectors are/))
    screen.getByText('What follows')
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
