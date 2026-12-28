import { describe, test } from 'bun:test'

const { drawsWholeNumbers } = await import('./test.helpers')
const { answers, ends, shows, conversation } = await import('@learning/core/testing')
const { DependenceTwoVectors, FindRatio, ParallelVectors, randomDependenceFigure2D } =
  await import('./_dependence-two-vectors')

drawsWholeNumbers({ randomDependenceFigure2D })

describe('DependenceTwoVectors', () => {
  test(
    'independent vectors of ℝ³, recognised',
    conversation(
      () => <DependenceTwoVectors x={[1, 2, -1]} y={[2, 4, 1]} />,
      [answers(DependenceTwoVectors, 'Linearly independent'), shows('Indeed! There is no'), ends()],
    ),
  )

  test(
    'independent vectors, recognised',
    conversation(
      () => <DependenceTwoVectors x={[2, -1]} y={[4, 1]} />,
      [answers(DependenceTwoVectors, 'Linearly independent'), shows('Indeed! There is no'), ends()],
    ),
  )

  test(
    'dependent vectors taken for independent: parallel, then the ratio, then what follows',
    conversation(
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
    ),
  )

  test(
    'dependent vectors taken for independent, and not parallel either: the drawing',
    conversation(
      () => <DependenceTwoVectors x={[1, 2]} y={[3, 6]} />,
      [
        answers(DependenceTwoVectors, 'Linearly independent'),
        answers(ParallelVectors, 'Not parallel'),
        shows('drag the heads of the arrows'),
      ],
    ),
  )

  test(
    'independent vectors taken for dependent: not parallel, so independent, then asked again',
    conversation(
      () => <DependenceTwoVectors x={[2, -1]} y={[4, 1]} />,
      [
        answers(DependenceTwoVectors, 'Linearly dependent'),
        answers(ParallelVectors, 'Not parallel'),
        shows('not parallel are linearly independent'),
        answers(DependenceTwoVectors, 'Linearly independent'),
        shows('Indeed! There is no'),
        ends(),
      ],
    ),
  )

  test(
    'the zero vector, explained rather than a ratio asked',
    conversation(
      () => <DependenceTwoVectors x={[0, 0]} y={[1, 2]} />,
      [
        answers(DependenceTwoVectors, 'Linearly dependent'),
        shows('always linearly dependent'),
        ends(),
      ],
    ),
  )
})

describe('ParallelVectors', () => {
  test(
    'vectors that are not parallel',
    conversation(
      () => <ParallelVectors x={[2, -1]} y={[4, 1]} />,
      [answers(ParallelVectors, 'Not parallel'), shows("don't lie on the same line"), ends()],
    ),
  )

  test(
    'after the drawing, a wrong answer explained, then what follows',
    conversation(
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
    ),
  )
})
