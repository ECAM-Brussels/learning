import { answers, asks, conversation, ends } from '@learning/core/testing'
import { describe, test } from 'bun:test'
import { Simple } from '../Simple'
import { Derivative } from './Derivative.step'
import { DerivativeAtPoint } from './DerivativeAtPoint'

describe('DerivativeAtPoint', () => {
  test(
    'a right value ends the exercise',
    conversation(
      () => <DerivativeAtPoint f="x^3" x="2" />,
      [
        asks(DerivativeAtPoint, 'Calcule la dérivée de x^3 en x = 2'),
        answers(DerivativeAtPoint, '12'),
        ends(),
      ],
    ),
  )

  test(
    'a wrong value asks for the derivative, then its value at the point',
    conversation(
      () => <DerivativeAtPoint f="x^3" x="2" />,
      [
        answers(DerivativeAtPoint, '6'),
        asks(Derivative, 'Calcule la dérivée de x^3'),
        answers(Derivative, '3x^2'),
        asks(Simple, 'Maintenant, évaluez 3x^2 en x = 2'),
        answers(Simple, '12'),
        ends(),
      ],
    ),
  )
})
