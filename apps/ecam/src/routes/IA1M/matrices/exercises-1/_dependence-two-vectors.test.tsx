import { render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'

const { choose, drawsWholeNumbers, stored, submit } = await import('./test.helpers')
const { DependenceTwoVectors, FindRatio, ParallelVectors, randomDependenceFigure2D } =
  await import('./_dependence-two-vectors')

drawsWholeNumbers({ randomDependenceFigure2D })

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
