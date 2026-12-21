import { describe } from 'bun:test'

await import('./test.helpers')
const { answers, asks, ends, shows, testConversation } = await import('@learning/core/testing')
const { DependenceThreeVectors, Determinant } = await import('./_dependence-three-vectors')
const { DependenceTwoVectors, FindRatio, ParallelVectors } =
  await import('./_dependence-two-vectors')
const { Basis, InSpan, InSpanFigure, ReadCoefficients } = await import('./_span')

describe('InSpan', () => {
  testConversation(
    'a wrong answer asks for the triple product',
    () => <InSpan x1={[1, 0, 2]} x2={[0, 1, -1]} x3={[2, 3, 1]} />,
    [answers(InSpan, 'No'), asks(Determinant, 'Compute the determinant')],
  )

  testConversation(
    'a right answer, explained',
    () => <InSpan x1={[1, 1, 0]} x2={[0, 1, 2]} x3={[1, 0, 1]} />,
    [answers(InSpan, 'No'), shows('not coplanar'), ends()],
  )
})

describe('Basis', () => {
  testConversation(
    'too few vectors',
    () => (
      <Basis
        vectors={[
          [1, 2, 0],
          [0, 1, 1],
        ]}
      />
    ),
    [answers(Basis, 'Yes'), shows('has exactly 3 vectors'), ends()],
  )

  testConversation(
    'dependent vectors of ℝ², recognised',
    () => (
      <Basis
        vectors={[
          [2, -1],
          [-6, 3],
        ]}
      />
    ),
    [answers(Basis, 'No'), shows('linearly dependent'), ends()],
  )

  testConversation(
    'a basis of ℝ³, recognised',
    () => (
      <Basis
        vectors={[
          [1, 0, 1],
          [0, 2, 1],
          [1, 1, 0],
        ]}
      />
    ),
    [answers(Basis, 'Yes'), ends()],
  )

  testConversation(
    'three vectors of ℝ³ wrongly said not to be a basis: are they dependent, then the conclusion',
    () => (
      <Basis
        vectors={[
          [1, 0, 1],
          [0, 2, 1],
          [1, 1, 0],
        ]}
      />
    ),
    [
      answers(Basis, 'No'),
      answers(DependenceThreeVectors, 'Linearly independent'),
      shows('So these vectors form a basis'),
      ends(),
    ],
  )

  const dependentPair = () => (
    <Basis
      vectors={[
        [2, -1],
        [-6, 3],
      ]}
    />
  )

  testConversation(
    'two dependent vectors of ℝ² wrongly said to be a basis: dependent, so not a basis, and the ratio',
    dependentPair,
    [
      answers(Basis, 'Yes'),
      answers(DependenceTwoVectors, 'Linearly dependent'),
      shows("So these vectors don't form a basis"),
      answers(FindRatio, '-3'),
      ends(),
    ],
  )

  testConversation(
    'two dependent vectors of ℝ² wrongly said to be a basis, then independent: parallel, the ratio, then the conclusion',
    dependentPair,
    [
      answers(Basis, 'Yes'),
      answers(DependenceTwoVectors, 'Linearly independent'),
      answers(ParallelVectors, 'Parallel'),
      answers(FindRatio, '-3'),
      shows("So these vectors don't form a basis"),
      ends(),
    ],
  )
})

// z = 2x - y
const plane = { x: [2, 1], y: [-1, 1], z: [5, 1] }

describe('InSpanFigure', () => {
  testConversation('a right answer goes on to read α and β', () => <InSpanFigure {...plane} />, [
    answers(InSpanFigure, 'Yes'),
    asks(ReadCoefficients, 'Read on the figure'),
    answers(ReadCoefficients, { alpha: '2', beta: '-1' }),
    ends(),
  ])

  testConversation(
    'a wrong answer asks whether x and y are dependent, recalls that they span the plane, then α and β',
    () => <InSpanFigure {...plane} />,
    [
      answers(InSpanFigure, 'No'),
      answers(DependenceTwoVectors, 'Linearly independent'),
      shows('span the whole plane'),
      answers(ReadCoefficients, { alpha: '2', beta: '-1' }),
      ends(),
    ],
  )
})

describe('ReadCoefficients', () => {
  testConversation(
    'a wrong β: the projections shown, then tried again',
    () => <ReadCoefficients {...plane} />,
    [
      answers(ReadCoefficients, { alpha: '2', beta: '1' }),
      shows('Incorrect'),
      shows('Project'),
      answers(ReadCoefficients, { alpha: '2', beta: '-1' }),
      shows('Correct'),
      shows('Right!'),
      ends(),
    ],
  )
})
