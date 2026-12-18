import { describe } from 'bun:test'

const { drawsWholeNumbers } = await import('./test.helpers')
const { answers, asks, ends, shows, testConversation } = await import('@learning/core/testing')
const { ExerciseOptions } = await import('@learning/core')
const { CoplanarVectors, DependenceThreeVectors, Determinant, randomDependenceFigure3D } =
  await import('./_dependence-three-vectors')

drawsWholeNumbers({ randomDependenceFigure3D })

// Dependent, though no two of them are parallel: x3 = -2 x1 + x2.
const three = { x1: [1, 0, 2], x2: [2, 1, 0], x3: [0, 1, -4] }

describe('DependenceThreeVectors', () => {
  testConversation(
    'a right answer, explained by the triple product',
    () => <DependenceThreeVectors {...three} />,
    [
      answers(DependenceThreeVectors, 'Linearly dependent'),
      shows('Indeed! Their triple product is'),
      // Written out, then its value.
      shows('\\end{vmatrix}=0'),
      ends(),
    ],
  )

  testConversation(
    'a wrong answer, then not coplanar either: the determinant, the question again, and what follows',
    () => (
      <DependenceThreeVectors {...three}>
        <p>What follows</p>
      </DependenceThreeVectors>
    ),
    [
      answers(DependenceThreeVectors, 'Linearly independent'),
      answers(CoplanarVectors, 'Not coplanar'),
      asks(Determinant, 'Compute the determinant'),
      answers(Determinant, '1'),
      shows('Not quite: the determinant is not'),
      answers(Determinant, '0'),
      answers(DependenceThreeVectors, 'Linearly dependent'),
      shows('What follows'),
      ends(),
    ],
  )

  testConversation(
    'asked again, a wrong answer explained rather than started over, then what follows',
    () => (
      <DependenceThreeVectors {...three} again>
        <p>What follows</p>
      </DependenceThreeVectors>
    ),
    [
      shows('Now, are the vectors'),
      answers(DependenceThreeVectors, 'Linearly independent'),
      shows('so the vectors are'),
      shows('What follows'),
      ends(),
    ],
  )

  testConversation(
    'asked again, one attempt only, though the determinant allows several',
    () => (
      <ExerciseOptions allowResubmissions>
        <DependenceThreeVectors {...three} again />
      </ExerciseOptions>
    ),
    [answers(DependenceThreeVectors, 'Linearly independent'), shows('so the vectors are'), ends()],
  )

  testConversation(
    'a wrong answer, then coplanar: the question again',
    () => <DependenceThreeVectors {...three} />,
    [
      answers(DependenceThreeVectors, 'Linearly independent'),
      answers(CoplanarVectors, 'Coplanar'),
      answers(DependenceThreeVectors, 'Linearly dependent'),
      ends(),
    ],
  )
})

describe('CoplanarVectors', () => {
  testConversation('alone, it ends after a right answer', () => <CoplanarVectors {...three} />, [
    answers(CoplanarVectors, 'Coplanar'),
    shows('Right! Remember'),
    ends(),
  ])

  testConversation(
    'a wrong answer asks for the determinant, written with the vectors as columns',
    () => <CoplanarVectors {...three} />,
    [
      answers(CoplanarVectors, 'Not coplanar'),
      asks(Determinant, 'Compute the determinant'),
      shows('vmatrix}1 & 2 & 0'),
      answers(Determinant, '0'),
      shows('Indeed: the determinant is 0'),
    ],
  )
})
