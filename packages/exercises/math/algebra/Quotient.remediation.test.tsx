import { answers, asks, ends, refuses, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { Quotient } from './Quotient'

describe("Quotient's feedback", () => {
  testConversation(
    'a wrong quotient, the product expanded step by step',
    () => <Quotient expr="x^2 - 5x + 6" factor="x - 2" />,
    [
      asks(
        Quotient,
        'Complète la factorisation : x^2 - 5x + 6 = \\left(x - 2\\right) \\cdot \\Big(',
      ),
      answers(Quotient, 'x+3'),
      shows('\\left(x-2\\right)\\left(x+3\\right)&=x\\cdot x+x\\cdot3-2\\cdot x-2\\cdot3'),
      shows('&=x^2+3x-2x-6\\\\&=x^2+x-6'),
      shows('et non x^2 - 5x + 6'),
      answers(Quotient, 'x-3'),
      ends(),
    ],
  )

  testConversation(
    'a factor that is no sum, without brackets',
    () => <Quotient expr="6x^2 + 4x" factor="2x" />,
    [
      asks(Quotient, '6x^2 + 4x = 2x \\cdot \\Big('),
      refuses(Quotient, '\\frac{6x^2+4x}{2x}', { because: 'Il faut un polynôme' }),
      answers(Quotient, '3x+2'),
      ends(),
    ],
  )
})
