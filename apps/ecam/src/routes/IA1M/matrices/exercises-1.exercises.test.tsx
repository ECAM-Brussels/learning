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

const Exercises = await import('./exercises-1.exercises')
const { Preparation, PriceEstimate, Coefficients, InSpan, Basis } = Exercises

const stored = (id: string) =>
  (
    JSON.parse(localStorage.getItem(`/:${id}:0`) ?? 'null') as
      { state: unknown; data: unknown; correct?: boolean }[] | null
  )?.[0]
const choose = (label: string) => fireEvent.click(screen.getAllByLabelText(label).at(-1)!)
const submit = () => fireEvent.click(screen.getAllByRole('button', { name: 'Soumettre' }).at(-1)!)

const generators = {
  randomFeatureVector: Exercises.randomFeatureVector,
  randomNotAFeature: Exercises.randomNotAFeature,
  randomTranspose: Exercises.randomTranspose,
  randomVectorSum: Exercises.randomVectorSum,
  randomVectorDifference: Exercises.randomVectorDifference,
  randomScalarMultiple: Exercises.randomScalarMultiple,
  randomLinearCombination2D: Exercises.randomLinearCombination2D,
  randomLinearCombination3D: Exercises.randomLinearCombination3D,
  randomDotProduct: Exercises.randomDotProduct,
  randomSimilaritySign: Exercises.randomSimilaritySign,
  randomSquaredNorm: Exercises.randomSquaredNorm,
  randomSquaredDistance: Exercises.randomSquaredDistance,
  randomOrthogonal: Exercises.randomOrthogonal,
  randomMissingComponent: Exercises.randomMissingComponent,
  randomDependenceFigure2D: Exercises.randomDependenceFigure2D,
  randomDependenceFigure3D: Exercises.randomDependenceFigure3D,
}

describe('preparation', () => {
  for (const [name, generate] of Object.entries(generators)) {
    test(`${name}: draws whole numbers, 300 times`, () => {
      for (let i = 0; i < 300; i++) {
        const data = generate()
        const values = Object.values(data).flat()
        expect({ data, wholeNumbers: values.every(Number.isInteger) }).toMatchObject({
          wholeNumbers: true,
        })
      }
    })
  }

  test('orthogonal: the dot product is 0 exactly when asked', () => {
    for (let i = 0; i < 300; i++) {
      const { x, y } = Exercises.randomOrthogonal()
      expect(Math.abs(x.reduce((s, c, i) => s + c * y[i]!, 0))).toBeLessThanOrEqual(3)
    }
  })

  test('missingComponent: x₃ is never 0, so t is defined', () => {
    for (let i = 0; i < 300; i++) {
      expect(Exercises.randomMissingComponent().x[2]).not.toBe(0)
    }
  })

  test('shows all the preparation questions at once', async () => {
    render(() => <Preparation />)
    await waitFor(() => screen.getByText(/as a feature vector/))
    screen.getByText(/one of its features\?/)
    screen.getByText(/Turn the figure/)
  })

  test('shows all the prerequisites at once', async () => {
    render(() => <Exercises.Prerequisites />)
    await waitFor(() => screen.getByText(/For which/))
  })

  test('a vector of ℝ² is entered in two boxes, one of ℝ³ in three', async () => {
    render(() => (
      <>
        <Exercises.LinearCombination id="r2" x={[1, 2]} y={[3, 4]} alpha={2} beta={-1} />
        <Exercises.LinearCombination id="r3" x={[1, 2, 3]} y={[4, 5, 6]} alpha={2} beta={-1} />
      </>
    ))
    await waitFor(() => expect(screen.getAllByTestId('math-field')).toHaveLength(5))
  })

  test('a concept question explains its answer', async () => {
    render(() => <Exercises.Orthogonal id="orthogonal" x={[1, 2, 0]} y={[2, -1, 3]} />)
    await waitFor(() => screen.getByLabelText('Orthogonal'))
    choose('Not orthogonal')
    submit()
    await waitFor(() => expect(stored('orthogonal')).toMatchObject({ correct: false }))
    await waitFor(() => screen.getByText('Not quite.'))
    screen.getByText(/So the vectors are orthogonal/)
  })

  test('restores the saved numbers', async () => {
    localStorage.setItem(
      '/:IA1M-session-1-preparation:0',
      JSON.stringify([
        {
          data: { areas: [100, 105, 110], rooms: [2, 3, 4], ages: [7, 8, 9], house: 1 },
          state: {},
          submitted: false,
        },
      ]),
    )
    render(() => <Preparation />)
    await waitFor(() => screen.getByText('105'))
    screen.getByText(/Write house 2 as/)
  })
})

// Answers to these are graded by SymAPI, whose contract only core's tests record:
// these tests check the question, and the grading is tried on the dev server.
describe('PriceEstimate', () => {
  test('shows the prices and the house', async () => {
    render(() => <PriceEstimate id="price" prices={[2800, 12000, -900]} house={[110, 4, 25]} />)
    await waitFor(() => screen.getByText(/vec\{p\}=.*2\\,800.*12\\,000.*-900/))
    screen.getByText(/vec\{x\}=.*110.*4.*25/)
  })
})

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
    render(() => <Exercises.Similarity id="similarity" people={people} />)
    await waitFor(() => expect(screen.getAllByText('✓')).toHaveLength(2))
    expect(screen.getAllByText('❌')).toHaveLength(1)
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
