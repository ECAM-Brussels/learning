import { answers, conversation, ends, shows } from '@learning/core/testing'
import { describe, test } from 'bun:test'
import { RightAngleVertex } from './distance'

describe("RightAngleVertex's feedback", () => {
  test(
    'C on B, then on no side parallel to an axis, then on one only, then right',
    conversation(
      () => <RightAngleVertex A={['-1', '2']} B={['2', '6']} />,
      [
        answers(RightAngleVertex, '2 ; 6'),
        shows('C est confondu avec B'),
        answers(RightAngleVertex, '0 ; 0'),
        shows("Ni AC ni BC n'est parallèle à un axe"),
        answers(RightAngleVertex, '2 ; 0'),
        shows("Le côté AC n'est parallèle à aucun axe"),
        answers(RightAngleVertex, '-1 ; 6'),
        ends(),
      ],
    ),
  )
})
