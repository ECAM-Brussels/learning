import { answers, asks, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { Antiderivative } from './Integrate'
import {
  IntegrationByParts,
  IntegrationTechnique,
  PartialFractions,
  Substitution,
  TrigonometricRewrite,
} from './IntegrationTechniques'

describe('IntegrationTechnique', () => {
  testConversation(
    'the right technique ends the exercise',
    () => <IntegrationTechnique expr="x e^x" />,
    [answers(IntegrationTechnique, 'parts'), ends()],
  )

  testConversation(
    'a wrong technique: the coach says which, and what calls for it',
    () => <IntegrationTechnique expr="x\cos(x^2)" />,
    [
      answers(IntegrationTechnique, 'parts'),
      shows('Un changement de variable'),
      shows('u = x^2'),
      ends(),
    ],
  )
})

describe('Substitution', () => {
  testConversation('u and the integral in u', () => <Substitution expr="x\cos(x^2)" />, [
    answers(Substitution, { u: 'x^2', integral: '\\frac{\\cos u}{2}' }),
    ends(),
  ])

  testConversation(
    'a u that leaves x: the coach says so',
    () => <Substitution expr="x\cos(x^2)" />,
    [
      answers(Substitution, { u: 'x + \\sin x', integral: '\\cos u' }),
      shows('ne disparaît pas'),
      answers(Substitution, { u: 'x^2', integral: '\\frac{\\cos u}{2}' }),
      ends(),
    ],
  )

  testConversation(
    'a u that fits but makes the integral no simpler: the coach says so',
    () => <Substitution expr="x\cos(x^2)" />,
    [
      answers(Substitution, { u: '\\cos(x^2)', integral: 'u' }),
      shows("n'est pas plus simple"),
      answers(Substitution, { u: 'x^2', integral: '\\frac{\\cos u}{2}' }),
      ends(),
    ],
  )

  testConversation(
    'the right u, but the integral in u wrong: the coach writes du',
    () => <Substitution expr="x\cos(x^2)" />,
    [
      answers(Substitution, { u: 'x^2', integral: '\\cos u' }),
      shows('remplace'),
      answers(Substitution, { u: 'x^2', integral: '\\frac{\\cos u}{2}' }),
      ends(),
    ],
  )
})

describe('IntegrationByParts', () => {
  testConversation('u and v', () => <IntegrationByParts expr="x e^x" />, [
    answers(IntegrationByParts, { u: 'x', v: 'e^x' }),
    ends(),
  ])

  testConversation(
    'either factor in the cyclic case',
    () => <IntegrationByParts expr="e^x \sin x" />,
    [answers(IntegrationByParts, { u: 'e^x', v: '-\\cos x' }), ends()],
  )

  testConversation(
    'a u that leaves an integral no simpler: the coach says which factor to take',
    () => <IntegrationByParts expr="x e^x" />,
    [
      answers(IntegrationByParts, { u: 'e^x', v: '\\frac{x^2}{2}' }),
      shows("n'est pas plus simple"),
      answers(IntegrationByParts, { u: 'x', v: 'e^x' }),
      ends(),
    ],
  )

  testConversation(
    'a wrong v: the antiderivative of the rest, then the step again',
    () => <IntegrationByParts expr="x e^x" />,
    [
      answers(IntegrationByParts, { u: 'x', v: 'e^{x+1}' }),
      asks(Antiderivative, 'les primitives'),
      answers(Antiderivative, 'e^x + C'),
      answers(IntegrationByParts, { u: 'x', v: 'e^x' }),
      ends(),
    ],
  )
})

describe('PartialFractions and TrigonometricRewrite', () => {
  testConversation(
    'a decomposition into partial fractions',
    () => <PartialFractions expr="\frac{1}{x(x+1)}" />,
    [answers(PartialFractions, '\\frac{1}{x} - \\frac{1}{x+1}'), ends()],
  )

  testConversation(
    'a decomposition that is not equal to the function',
    () => <PartialFractions expr="\frac{1}{x(x+1)}" />,
    [
      answers(PartialFractions, '\\frac{1}{x} + \\frac{1}{x+1}'),
      shows('remets-la au même dénominateur'),
      answers(PartialFractions, '\\frac{1}{x} - \\frac{1}{x+1}'),
      ends(),
    ],
  )

  testConversation(
    'a power of a sine rewritten by a formula',
    () => <TrigonometricRewrite expr="\sin^2 x" />,
    [answers(TrigonometricRewrite, '\\frac{1 - \\cos(2x)}{2}'), ends()],
  )

  testConversation(
    'a rewriting that still holds a power: the formulas',
    () => <TrigonometricRewrite expr="\sin^2 x" />,
    [
      answers(TrigonometricRewrite, '1 - \\cos^2 x'),
      shows('Il reste un produit ou une puissance'),
      answers(TrigonometricRewrite, '\\frac{1 - \\cos(2x)}{2}'),
      ends(),
    ],
  )
})

describe("Antiderivative's help for an integral that needs a technique", () => {
  testConversation(
    'an answer no frequent mistake gives: the technique, its step, then the question again',
    () => <Antiderivative expr="x e^x" />,
    [
      answers(Antiderivative, 'x^2 e^x + C'),
      asks(IntegrationTechnique, 'Quelle technique'),
      answers(IntegrationTechnique, 'parts'),
      answers(IntegrationByParts, { u: 'x', v: 'e^x' }),
      shows('Termine le calcul'),
      answers(Antiderivative, '(x - 1)e^x + C'),
      ends(),
    ],
  )
})
