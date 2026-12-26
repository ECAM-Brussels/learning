import { answers, asks, ends, shows, testConversation } from '@learning/core/testing'
import { describe, expect, test } from 'bun:test'
import * as v from 'valibot'
import { Derivative } from './Derivative.step.tsx'
import { ChainRule, ChainRuleData, ProductRule, QuotientRule } from './DerivativeRules'

describe('ChainRule', () => {
  testConversation(
    'the outside at the inside, times the derivative of the inside',
    () => <ChainRule f="\sin(3x)" />,
    [
      asks(ChainRule, "\\sin(3x) est une composée d'intérieur u = 3x"),
      answers(ChainRule, { outer: '\\cos(3x)', inner: '3' }),
      ends(),
    ],
  )

  testConversation('a power of a polynomial', () => <ChainRule f="(x^2+1)^5" />, [
    answers(ChainRule, { outer: '5(x^2+1)^4', inner: '2x' }),
    ends(),
  ])

  test('a teacher gets an error for a function that is no composition', () => {
    expect(v.safeParse(ChainRuleData, { f: 'x^2' }).success).toBe(false)
  })
})

describe("ChainRule's remediation", () => {
  testConversation(
    'the factors swapped: the derivative is right',
    () => <ChainRule f="\sin(3x)" />,
    [answers(ChainRule, { outer: '3', inner: '\\cos(3x)' }), ends()],
  )

  testConversation(
    'the whole derivative in one box: the coach says that each box holds a factor',
    () => <ChainRule f="\sin(3x)" />,
    [
      answers(ChainRule, { outer: '3\\cos(3x)', inner: '1' }),
      shows('chaque case attend un facteur'),
      answers(ChainRule, { outer: '\\cos(3x)', inner: '3' }),
      ends(),
    ],
  )

  testConversation(
    'the factors swapped and the outside at x: the coach says so, not that the inside is wrong',
    () => <ChainRule f="\sin(3x)" />,
    [
      answers(ChainRule, { outer: '3', inner: '\\cos(x)' }),
      shows("Tu as calculé la dérivée de l'extérieur en x"),
      answers(ChainRule, { outer: '\\cos(3x)', inner: '3' }),
      ends(),
    ],
  )

  testConversation(
    'a wrong inside: the student differentiates it, then answers again',
    () => <ChainRule f="\sin(3x)" />,
    [
      answers(ChainRule, { outer: '\\cos(3x)', inner: '1' }),
      shows("Commençons par la dérivée de l'intérieur"),
      asks(Derivative, 'Calcule la dérivée de 3x'),
      answers(Derivative, '3'),
      answers(ChainRule, { outer: '\\cos(3x)', inner: '3' }),
      ends(),
    ],
  )

  testConversation(
    'the outside differentiated at x rather than at the inside: the coach says so',
    () => <ChainRule f="\sin(3x)" />,
    [
      answers(ChainRule, { outer: '\\cos(x)', inner: '3' }),
      shows("Tu as calculé la dérivée de l'extérieur en x"),
      answers(ChainRule, { outer: '\\cos(3x)', inner: '3' }),
      ends(),
    ],
  )

  testConversation(
    'another wrong outside: the outside alone, then the inside put back',
    () => <ChainRule f="\sin(3x)" />,
    [
      answers(ChainRule, { outer: '-\\cos(3x)', inner: '3' }),
      shows("Dérivons l'extérieur seul"),
      answers(Derivative, '\\cos(x)'),
      shows('Remplace x par 3x dans cette dérivée'),
      answers(ChainRule, { outer: '\\cos(3x)', inner: '3' }),
      ends(),
    ],
  )
})

describe('ProductRule', () => {
  testConversation(
    "the derivatives of the factors, in the product rule's boxes",
    () => <ProductRule f="x^2\sin(3x)" />,
    [
      asks(ProductRule, 'x^2\\sin(3x) est un produit. Complète sa dérivée'),
      answers(ProductRule, { du: '2x', dv: '3\\cos(3x)' }),
      ends(),
    ],
  )

  testConversation(
    'a constant factor stays in front of the rule',
    () => <ProductRule f="3x\sin x" />,
    [asks(ProductRule, '3 \\Big('), answers(ProductRule, { du: '1', dv: '\\cos x' }), ends()],
  )

  testConversation(
    'a wrong factor: the student differentiates it, then answers again',
    () => <ProductRule f="x^2\sin(3x)" />,
    [
      answers(ProductRule, { du: '2x', dv: '\\cos(3x)' }),
      shows('Ta dérivée de \\sin(3x) ne convient pas'),
      asks(Derivative, 'Calcule la dérivée de \\sin(3x)'),
      answers(Derivative, '3\\cos(3x)'),
      answers(ProductRule, { du: '2x', dv: '3\\cos(3x)' }),
      ends(),
    ],
  )
})

describe('QuotientRule', () => {
  testConversation(
    "the derivatives of the numerator and denominator, in the quotient rule's boxes",
    () => <QuotientRule f="\frac{x^2}{x+1}" />,
    [
      asks(QuotientRule, '\\frac{x^2}{x+1} est un quotient'),
      answers(QuotientRule, { du: '2x', dv: '1' }),
      ends(),
    ],
  )
})
