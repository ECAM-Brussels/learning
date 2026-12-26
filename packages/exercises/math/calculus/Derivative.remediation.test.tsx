import { MultipleChoice } from '@learning/core'
import { answers, asks, ends, shows, testConversation, testFeedback } from '@learning/core/testing'
import { describe } from 'bun:test'
import { Derivative } from './Derivative'
import { ChainRule, ProductRule, QuotientRule } from './DerivativeRules'

testFeedback(Derivative)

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

describe('Each frequent mistake of a derivative', () => {
  const hints = [
    [
      'x^2\\sin(3x)',
      '2x\\sin(3x)',
      'combien de termes a la dérivée',
      '2x\\sin(3x) + 3x^2\\cos(3x)',
    ],
    [
      '\\frac{x}{x+1}',
      '\\frac{1}{x+1}',
      'Regarde le dénominateur de la dérivée de',
      '\\frac{1}{(x+1)^2}',
    ],
    ['\\frac{x^2}{x+1}', '2x', 'comment dérive-t-on un quotient', '\\frac{x^2 + 2x}{(x+1)^2}'],
    ['x^3 - 2x', 'x^2 - 2', "où est passé l'exposant", '3x^2 - 2'],
    [
      '\\sqrt{x}\\cos(x)',
      '\\frac{\\cos x}{2\\sqrt{x}} + \\sqrt{x}\\sin x',
      'Vérifie le signe de la dérivée de',
      '\\frac{\\cos x}{2\\sqrt{x}} - \\sqrt{x}\\sin x',
    ],
    ['x^2 + 3', '2x + 3', 'Que vaut la dérivée de 3', '2x'],
    ['e^{x^2}', 'x^2 e^{x^2 - 1} \\cdot 2x', "la variable est dans l'exposant", '2x e^{x^2}'],
    ['2^x', '2^x', 'Regarde la base de', '2^x \\ln 2'],
    ['\\log(x)', '\\frac{1}{x}', 'Regarde la base du logarithme', '\\frac{1}{x \\ln 10}'],
  ] as const

  for (const [f, wrong, hint, right] of hints)
    testConversation(
      `(${f})' = ${wrong}: a hint at where the mistake is, then the right answer`,
      () => <Derivative f={f} />,
      [answers(Derivative, wrong), shows(hint), answers(Derivative, right), ends()],
    )
})

describe('The help on a derivative made of parts', () => {
  testConversation(
    'a sum answered with no frequent mistake: the derivative of each term, then the sum, and no question on a mistake it was not',
    () => <Derivative f="x^3 - 2x" />,
    [
      answers(Derivative, 'x'),
      shows("Dérivons d'abord les parties de x^3 - 2x"),
      asks(Derivative, 'Calcule la dérivée de x^3'),
      answers(Derivative, '3x^2'),
      asks(Derivative, 'Calcule la dérivée de 2x'),
      answers(Derivative, '2'),
      shows('On additionne les dérivées des termes'),
      answers(Derivative, '3x^2 - 2'),
      ends(),
    ],
  )

  testConversation(
    'a constant factor: the derivative of what it multiplies, then the constant kept in front',
    () => <Derivative f="5\sin(x)" />,
    [
      answers(Derivative, 'x'),
      asks(Derivative, 'Calcule la dérivée de \\sin(x)'),
      answers(Derivative, '\\cos(x)'),
      shows('Une constante en facteur reste en facteur'),
      answers(Derivative, '5\\cos(x)'),
      ends(),
    ],
  )

  testConversation(
    'the exponent kept twice: the power on its own, from the table, then the whole function',
    () => <Derivative f="x^3 - 2x" />,
    [
      answers(Derivative, '3x^3 - 2'),
      answers(Derivative, '3x^3 - 2'),
      shows('Retrouve la dérivée de x^3 dans le tableau des dérivées usuelles'),
      asks(Derivative, 'Calcule la dérivée de x^3'),
      answers(Derivative, '3x^2'),
      asks(Derivative, 'Calcule la dérivée de x^3 - 2x'),
      answers(Derivative, '3x^2 - 2'),
      answers(MultipleChoice, "J'ai gardé l'exposant de x^3 au lieu de le diminuer de 1"),
      shows("L'exposant descend en coefficient et diminue de 1"),
      ends(),
    ],
  )
})
