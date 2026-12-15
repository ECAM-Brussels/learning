import { answers, asks, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { MultipleChoice } from '../../MultipleChoice'
import { Derivative } from './Derivative'
import { ChainRule, ProductRule, QuotientRule } from './DerivativeRules'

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

describe('Derivative in another variable', () => {
  testConversation(
    'a function of t, with a parameter, is differentiated with respect to the variable named',
    () => <Derivative f="a t^2" variable="t" notation="leibniz" />,
    [
      asks(Derivative, '\\frac{\\mathrm d}{\\mathrm d t}\\left(a t^2\\right) ='),
      answers(Derivative, '2at'),
      ends(),
    ],
  )

  testConversation(
    "a function of t alone needs no variable, and the composition's help is in t",
    () => <Derivative f="t^2\sin(3t)" />,
    [
      answers(Derivative, '2t\\sin(3t) + t^2\\cos(3t)'),
      answers(Derivative, '2t\\sin(3t) + t^2\\cos(3t)'),
      asks(ChainRule, "\\sin(3t) est une composée d'intérieur u = 3t"),
      answers(ChainRule, { outer: '\\cos(3t)', inner: '3' }),
      answers(Derivative, '2t\\sin(3t) + 3t^2\\cos(3t)'),
      asks(MultipleChoice, "Tu avais d'abord trouvé"),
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
    'the same mistake again: the composition in one step, its outside and inside apart, then which mistake it was',
    () => <Derivative f="x^2\sin(3x)" />,
    [
      answers(Derivative, '2x\\sin(3x) + x^2\\cos(3x)'),
      answers(Derivative, '2x\\sin(3x) + x^2\\cos(3x)'),
      asks(ChainRule, "\\sin(3x) est une composée d'intérieur u = 3x"),
      answers(ChainRule, { outer: '\\cos(3x)', inner: '3' }),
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
    'an answer no frequent mistake gives: the product rule at the top, in one step',
    () => <Derivative f="x^2\sin(3x)" />,
    [
      answers(Derivative, '\\sin(3x)'),
      asks(ProductRule, 'x^2\\sin(3x) est un produit'),
      answers(ProductRule, { du: '2x', dv: '3\\cos(3x)' }),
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

  testConversation(
    'the quotient rule swapped twice: the quotient rule in one step, then which mistake it was',
    () => <Derivative f="\frac{x}{x+1}" />,
    [
      answers(Derivative, '\\frac{x - (x+1)}{(x+1)^2}'),
      answers(Derivative, '\\frac{x - (x+1)}{(x+1)^2}'),
      asks(QuotientRule, '\\frac{x}{x+1} est un quotient'),
      answers(QuotientRule, { du: '1', dv: '1' }),
      answers(Derivative, '\\frac{1}{(x+1)^2}'),
      answers(
        MultipleChoice,
        "J'ai inversé les termes du numérateur de la dérivée de \\frac{x}{x + 1}",
      ),
      ends(),
    ],
  )
})
