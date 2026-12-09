import { answers, asks, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { Derivative } from './Derivative'
import { Antiderivative, Integrate } from './Integrate'

describe("Antiderivative's remediation", () => {
  testConversation(
    'an antiderivative without its constant',
    () => <Antiderivative expr="3x^2 + 2x" />,
    [answers(Antiderivative, 'x^3 + x^2'), shows("Est-ce l'unique solution"), ends()],
  )

  testConversation(
    'a wrong antiderivative is differentiated, then asked again',
    () => <Antiderivative expr="3x^2 + 2x" />,
    [
      answers(Antiderivative, 'x^3'),
      asks(Derivative, 'Calculez la dérivée de x^3'),
      answers(Derivative, '3x^2'),
      answers(Antiderivative, 'x^3 + x^2 + C'),
      ends(),
    ],
  )
})

describe("Integrate's remediation", () => {
  testConversation(
    'a wrong integral goes through its antiderivative, then is asked again',
    () => <Integrate expr="3x^2 + 2x" low="0" high="2" />,
    [
      answers(Integrate, '10'),
      answers(Antiderivative, 'x^3 + x^2 + C'),
      answers(Integrate, '12'),
      ends(),
    ],
  )
})
