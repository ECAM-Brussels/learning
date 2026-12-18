import { describe } from 'bun:test'

const { drawsWholeNumbers } = await import('./test.helpers')
const { answers, ends, shows, testConversation } = await import('@learning/core/testing')
const { DependenceTwoVectors, FindRatio, ParallelVectors, randomDependenceFigure2D } =
  await import('./_dependence-two-vectors')

drawsWholeNumbers({ randomDependenceFigure2D })

describe('DependenceTwoVectors', () => {
  testConversation(
    'independent vectors of ℝ³, recognised',
    () => <DependenceTwoVectors x={[1, 2, -1]} y={[2, 4, 1]} />,
    [answers(DependenceTwoVectors, 'Linearly independent'), shows('Indeed! There is no'), ends()],
  )

  testConversation(
    'independent vectors, recognised',
    () => <DependenceTwoVectors x={[2, -1]} y={[4, 1]} />,
    [answers(DependenceTwoVectors, 'Linearly independent'), shows('Indeed! There is no'), ends()],
  )

  testConversation(
    'dependent vectors taken for independent: parallel, then the ratio, then what follows',
    () => (
      <DependenceTwoVectors x={[1, 2]} y={[3, 6]}>
        <p>What follows</p>
      </DependenceTwoVectors>
    ),
    [
      answers(DependenceTwoVectors, 'Linearly independent'),
      answers(ParallelVectors, 'Parallel'),
      answers(FindRatio, '2'),
      shows('Not quite!'),
      answers(FindRatio, '3'),
      shows('Indeed'),
      shows('What follows'),
      ends(),
    ],
  )

  testConversation(
    'dependent vectors taken for independent, and not parallel either: the drawing',
    () => <DependenceTwoVectors x={[1, 2]} y={[3, 6]} />,
    [
      answers(DependenceTwoVectors, 'Linearly independent'),
      answers(ParallelVectors, 'Not parallel'),
      shows('drag the heads of the arrows'),
    ],
  )

  testConversation(
    'independent vectors taken for dependent: not parallel, so independent, then asked again',
    () => <DependenceTwoVectors x={[2, -1]} y={[4, 1]} />,
    [
      answers(DependenceTwoVectors, 'Linearly dependent'),
      answers(ParallelVectors, 'Not parallel'),
      shows('not parallel are linearly independent'),
      answers(DependenceTwoVectors, 'Linearly independent'),
      shows('Indeed! There is no'),
      ends(),
    ],
  )

  testConversation(
    'the zero vector, explained rather than a ratio asked',
    () => <DependenceTwoVectors x={[0, 0]} y={[1, 2]} />,
    [
      answers(DependenceTwoVectors, 'Linearly dependent'),
      shows('always linearly dependent'),
      ends(),
    ],
  )
})

describe('ParallelVectors', () => {
  testConversation(
    'vectors that are not parallel',
    () => <ParallelVectors x={[2, -1]} y={[4, 1]} />,
    [answers(ParallelVectors, 'Not parallel'), shows("don't lie on the same line"), ends()],
  )

  testConversation(
    'after the drawing, a wrong answer explained, then what follows',
    () => (
      <ParallelVectors x={[1, 2]} y={[3, 6]} afterDrawing>
        <p>What follows</p>
      </ParallelVectors>
    ),
    [
      shows('Look at your drawing'),
      answers(ParallelVectors, 'Not parallel'),
      shows('same line through the origin'),
      shows('What follows'),
      ends(),
    ],
  )
})
