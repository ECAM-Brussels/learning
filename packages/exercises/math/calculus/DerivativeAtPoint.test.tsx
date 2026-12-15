import { answers, asks, ends, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { Simple } from '../Simple'
import { Derivative } from './Derivative'
import { DerivativeAtPoint } from './DerivativeAtPoint'

describe('DerivativeAtPoint', () => {
  testConversation('a right value ends the exercise', () => <DerivativeAtPoint f="x^3" x="2" />, [
    asks(DerivativeAtPoint, 'Calculez la dérivée de x^3 en x = 2'),
    answers(DerivativeAtPoint, '12'),
    ends(),
  ])

  testConversation(
    'a wrong value asks for the derivative, then its value at the point',
    () => <DerivativeAtPoint f="x^3" x="2" />,
    [
      answers(DerivativeAtPoint, '6'),
      asks(Derivative, 'Calculez la dérivée de x^3'),
      answers(Derivative, '3x^2'),
      asks(Simple, 'Maintenant, évaluez 3x^2 en x = 2'),
      answers(Simple, '12'),
      ends(),
    ],
  )
})
