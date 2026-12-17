import { describe } from 'bun:test'

// Before any exercise, so that they load with the mocks.
await import('../../../packages/core/src/exercise/test.mocks')
const { answers, ends, shows, testConversation } = await import('@learning/core/testing')
const { DrawParabola } = await import('./_drawing')
const { ParabolaEquation, TranslateParabola } = await import('./_translation')

// The parabolas are drawn by dragging points, which a conversation can't do:
// these check what is asked, from the vertex each step computes.
describe('DrawParabola', () => {
  testConversation(
    'asks to draw the parabola of the equation',
    () => <DrawParabola expr="x^2 - 6x + 2" />,
    [shows('y=x^2-6x+2')],
  )
})

describe('TranslateParabola', () => {
  testConversation(
    'asks to bring the vertex of y = ax² to the vertex of the parabola',
    () => <TranslateParabola expr="-2x^2 + 4x + 1" />,
    [shows('y=-2x^2'), shows('S=(1,3)')],
  )
})

describe('ParabolaEquation', () => {
  testConversation('the right equation', () => <ParabolaEquation a="1" p="2" q="-3" />, [
    answers(ParabolaEquation, '(x-2)^2-3'),
    shows('Correct'),
    ends(),
  ])

  testConversation(
    'the vertex on the wrong side: the sign inside the square, then again',
    () => <ParabolaEquation a="1" p="2" q="-3" />,
    [
      answers(ParabolaEquation, '(x+2)^2-3'),
      shows('Ta parabole a son sommet en'),
      answers(ParabolaEquation, '(x-2)^2-3'),
      shows('Correct'),
      ends(),
    ],
  )

  testConversation(
    'upside down: the sign of a, then again',
    () => <ParabolaEquation a="1" p="2" q="-3" />,
    [
      answers(ParabolaEquation, '-(x-2)^2-3'),
      shows('le signe de'),
      answers(ParabolaEquation, '(x-2)^2-3'),
      ends(),
    ],
  )
})
