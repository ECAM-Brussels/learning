import { answers, asks, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { MultipleChoice } from '../../MultipleChoice'
import { Derivative } from './Derivative'

describe("Derivative's question", () => {
  testConversation(
    'the derivative is written with a prime by default',
    () => <Derivative f="x^3 - 2x" />,
    [asks(Derivative, "\\left(x^3 - 2x\\right)' ="), answers(Derivative, '3x^2 - 2'), ends()],
  )

  testConversation(
    "or with Leibniz's notation, without an evaluation bar",
    () => <Derivative f="x^3 - 2x" notation="leibniz" />,
    [
      asks(Derivative, '\\frac{\\mathrm d}{\\mathrm d x}\\left(x^3 - 2x\\right) ='),
      answers(Derivative, '3x^2 - 2'),
      ends(),
    ],
  )
})

describe("Derivative's remediation", () => {
  testConversation(
    'the inside of a composition forgotten: a hint at it, then the right answer',
    () => <Derivative f="x^2\sin(3x)" />,
    [
      answers(Derivative, '2x\\sin(3x) + x^2\\cos(3x)'),
      shows('\\sin(3x) est une fonction composée'),
      answers(Derivative, '2x\\sin(3x) + 3x^2\\cos(3x)'),
      ends(),
    ],
  )

  testConversation(
    'the same mistake again: the inside, then the composition, then the function, then which mistake it was',
    () => <Derivative f="x^2\sin(3x)" />,
    [
      answers(Derivative, '2x\\sin(3x) + x^2\\cos(3x)'),
      answers(Derivative, '2x\\sin(3x) + x^2\\cos(3x)'),
      shows("Dérivons d'abord la partie de \\sin(3x)"),
      asks(Derivative, 'Calcule la dérivée de 3x'),
      answers(Derivative, '3'),
      shows('\\sin(3x) est une composée'),
      asks(Derivative, 'Calcule la dérivée de \\sin(3x)'),
      answers(Derivative, '3\\cos(3x)'),
      asks(Derivative, 'Calcule la dérivée de x^2\\sin(3x)'),
      answers(Derivative, '2x\\sin(3x) + 3x^2\\cos(3x)'),
      asks(MultipleChoice, "Tu avais d'abord trouvé"),
      answers(
        MultipleChoice,
        "J'ai oublié de multiplier par la dérivée de l'intérieur de \\sin(3x)",
      ),
      shows("On dérive une composée de l'extérieur vers l'intérieur"),
      ends(),
    ],
  )

  testConversation(
    'a product differentiated factor by factor: a hint at the product',
    () => <Derivative f="x^2\sin(3x)" />,
    [
      answers(Derivative, '6x\\cos(3x)'),
      shows('Regarde le produit'),
      answers(Derivative, '2x\\sin(3x) + 3x^2\\cos(3x)'),
      ends(),
    ],
  )

  testConversation(
    'the terms of the quotient rule swapped: a hint at its numerator',
    () => <Derivative f="\frac{x}{x+1}" />,
    [
      answers(Derivative, '\\frac{x - (x+1)}{(x+1)^2}'),
      shows('Regarde le numérateur de la dérivée de'),
      answers(Derivative, '\\frac{1}{(x+1)^2}'),
      ends(),
    ],
  )

  testConversation(
    'an answer no frequent mistake gives: each factor differentiated, then the product rule',
    () => <Derivative f="x^2\sin(3x)" />,
    [
      answers(Derivative, '\\sin(3x)'),
      shows("Dérivons d'abord les parties de x^2\\sin(3x)"),
      asks(Derivative, 'Calcule la dérivée de x^2'),
      answers(Derivative, '2x'),
      asks(Derivative, 'Calcule la dérivée de \\sin(3x)'),
      answers(Derivative, '3\\cos(3x)'),
      shows('est un produit'),
      answers(Derivative, '2x\\sin(3x) + 3x^2\\cos(3x)'),
      ends(),
    ],
  )

  testConversation(
    'a power: the exponent kept, a hint, then right',
    () => <Derivative f="x^3 - 2x" />,
    [
      answers(Derivative, '3x^3 - 2'),
      shows("Regarde l'exposant dans la dérivée de x^3"),
      answers(Derivative, '3x^2 - 2'),
      ends(),
    ],
  )
})
