import { answers, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { Root } from './Root'

describe("Root's feedback", () => {
  testConversation(
    'the value calculated step by step, then the divisors of the constant term',
    () => <Root expr="x^2 - 5x + 6" />,
    [
      answers(Root, '1'),
      shows('En remplaçant x par 1 dans x^2 - 5x + 6, on obtient'),
      shows('1^2-5\\cdot1+6&=1-5+6\\\\&=-4+6\\\\&=2\\neq0'),
      shows('essaie ses diviseurs'),
      answers(Root, '2'),
      ends(),
    ],
  )

  testConversation(
    'fractions when the leading coefficient is not ±1',
    () => <Root expr="2x^2 - 3x + 1" />,
    [
      answers(Root, '2'),
      shows("Ses racines rationnelles s'écrivent \\frac{p}{q}"),
      answers(Root, '\\frac{1}{2}'),
      ends(),
    ],
  )

  testConversation('0 when the constant term is 0', () => <Root expr="x^2 - 3x" />, [
    answers(Root, '1'),
    shows('Son terme constant est nul'),
    answers(Root, '0'),
    ends(),
  ])

  testConversation(
    'with a parameter, the terms collected last',
    () => <Root expr="x^2 - (a + 1)x + a" variable="x" />,
    [answers(Root, '2'), shows('&=4-2a-2+a'), answers(Root, '1'), ends()],
  )
})
