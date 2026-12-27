import { answers, asks, asksHelp, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { Antiderivative } from './Integrate.step.tsx'
import {
  ChooseU,
  CyclicParts,
  IntegrationByParts,
  IntegrationTechnique,
  PartialFractions,
  Substitution,
  TrigonometricRewrite,
  TrigonometricSubstitution,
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

describe('IntegrationTechnique, what the coach says of each technique a student missed', () => {
  const missed = [
    ['x^3', 'Les fonctions de la table suffisent'],
    ['x e^x', 'Une intégration par parties'],
    ['e^x \\sin x', 'Deux intégrations par parties'],
    ['\\frac{1}{x(x+1)}', 'Une décomposition en fractions simples'],
    ['\\sin^2 x', 'Une formule de trigonométrie ramène'],
    ['\\sqrt{4 - x^2}', 'Une substitution trigonométrique'],
  ] as const

  for (const [f, says] of missed)
    testConversation(
      `∫${f} taken for a substitution: ${says}`,
      () => <IntegrationTechnique expr={f} />,
      [answers(IntegrationTechnique, 'substitution'), shows(says), ends()],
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

describe('the help of Substitution and IntegrationByParts', () => {
  testConversation(
    'u asked as a multiple choice, then the step',
    () => <Substitution expr="x\cos(x^2)" />,
    [
      asksHelp(Substitution),
      asks(ChooseU, 'Quel u choisir'),
      answers(ChooseU, 'u = x^2'),
      answers(Substitution, { u: 'x^2', integral: '\\frac{\\cos u}{2}' }),
      ends(),
    ],
  )

  testConversation(
    'u among the factors of the product',
    () => <IntegrationByParts expr="x e^x" />,
    [
      asksHelp(IntegrationByParts),
      answers(ChooseU, 'u = x'),
      answers(IntegrationByParts, { u: 'x', v: 'e^x' }),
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

describe('CyclicParts', () => {
  testConversation(
    'the relation of the two integrations by parts, then I isolated',
    () => <CyclicParts expr="e^x \sin x" />,
    [
      asks(CyclicParts, 'Deux intégrations par parties donnent'),
      answers(CyclicParts, '\\frac{e^x(\\sin x - \\cos x)}{2}'),
      ends(),
    ],
  )

  testConversation(
    'I not divided: the coach says how to isolate it',
    () => <CyclicParts expr="e^x \sin x" />,
    [
      answers(CyclicParts, 'e^x(\\sin x - \\cos x)'),
      shows('Rassemble les I'),
      answers(CyclicParts, '\\frac{e^x(\\sin x - \\cos x)}{2}'),
      ends(),
    ],
  )
})

describe('TrigonometricSubstitution', () => {
  testConversation(
    'x as a function of θ, and the integral in θ',
    () => <TrigonometricSubstitution expr="\sqrt{4 - x^2}" />,
    [
      answers(TrigonometricSubstitution, {
        substitution: '2\\sin\\theta',
        integral: '4\\cos^2\\theta',
      }),
      ends(),
    ],
  )

  testConversation(
    'a substitution that leaves the root: the three forms',
    () => <TrigonometricSubstitution expr="\sqrt{4 - x^2}" />,
    [
      answers(TrigonometricSubstitution, { substitution: '2\\tan\\theta', integral: '\\theta' }),
      shows('ne fait pas disparaître la racine'),
      answers(TrigonometricSubstitution, {
        substitution: '2\\sin\\theta',
        integral: '4\\cos^2\\theta',
      }),
      ends(),
    ],
  )

  testConversation(
    'dx forgotten: the coach writes it',
    () => <TrigonometricSubstitution expr="\sqrt{4 - x^2}" />,
    [
      answers(TrigonometricSubstitution, {
        substitution: '2\\sin\\theta',
        integral: '2\\cos\\theta',
      }),
      shows('remplace aussi'),
      answers(TrigonometricSubstitution, {
        substitution: '2\\sin\\theta',
        integral: '4\\cos^2\\theta',
      }),
      ends(),
    ],
  )
})

describe("Antiderivative's help for the cyclic case and a trigonometric substitution", () => {
  testConversation(
    'the cyclic case: the first integration by parts, then I isolated, then the question again',
    () => <Antiderivative expr="e^x \sin x" />,
    [
      answers(Antiderivative, 'e^x \\sin x + C'),
      answers(IntegrationTechnique, 'cyclic-parts'),
      answers(IntegrationByParts, { u: '\\sin x', v: 'e^x' }),
      shows('intègre-la encore par parties'),
      answers(CyclicParts, '\\frac{e^x(\\sin x - \\cos x)}{2}'),
      shows('Termine le calcul'),
      answers(Antiderivative, '\\frac{e^x(\\sin x - \\cos x)}{2} + C'),
      ends(),
    ],
  )

  testConversation(
    'a trigonometric substitution: x and the integral in θ, then back to x with the triangle',
    () => <Antiderivative expr="\sqrt{1 - x^2}" />,
    [
      answers(Antiderivative, '\\frac{2}{3}(1 - x^2)^{3/2} + C'),
      answers(IntegrationTechnique, 'trigonometric-substitution'),
      answers(TrigonometricSubstitution, {
        substitution: '\\sin\\theta',
        integral: '\\cos^2\\theta',
      }),
      shows('reviens à x'),
      shows('Termine le calcul'),
      answers(Antiderivative, '\\frac{\\arcsin x + x\\sqrt{1 - x^2}}{2} + C'),
      ends(),
    ],
  )
})

describe('The triangle that takes a trigonometric substitution back to x', () => {
  testConversation('for x = tan θ', () => <Antiderivative expr="\sqrt{1 + x^2}" />, [
    answers(Antiderivative, 'x + C'),
    answers(IntegrationTechnique, 'trigonometric-substitution'),
    answers(TrigonometricSubstitution, {
      substitution: '\\tan\\theta',
      integral: '\\frac{1}{\\cos^3\\theta}',
    }),
    shows('reviens à x'),
    answers(Antiderivative, '\\frac{x\\sqrt{1 + x^2} + \\ln(x + \\sqrt{1 + x^2})}{2} + C'),
    ends(),
  ])

  testConversation('for x = 1 / cos θ', () => <Antiderivative expr="\sqrt{x^2 - 1}" />, [
    answers(Antiderivative, 'x + C'),
    answers(IntegrationTechnique, 'trigonometric-substitution'),
    answers(TrigonometricSubstitution, {
      substitution: '\\frac{1}{\\cos\\theta}',
      integral: '\\frac{\\sin^2\\theta}{\\cos^3\\theta}',
    }),
    shows('reviens à x'),
    answers(Antiderivative, '\\frac{x\\sqrt{x^2 - 1} - \\ln(x + \\sqrt{x^2 - 1})}{2} + C'),
    ends(),
  ])
})

describe('Integration techniques in another variable', () => {
  testConversation(
    'a substitution in a function of t, with the new variable u',
    () => <Substitution expr="t\cos(t^2)" />,
    [
      asks(Substitution, '\\mathrm{d}t'),
      answers(Substitution, { u: 't^2', integral: '\\frac{\\cos u}{2}' }),
      ends(),
    ],
  )

  testConversation(
    'a substitution in a function of u brings in t',
    () => <Substitution expr="u\cos(u^2)" />,
    [
      asks(Substitution, 't ='),
      answers(Substitution, { u: 'u^2', integral: '\\frac{\\cos t}{2}' }),
      ends(),
    ],
  )

  testConversation(
    'integration by parts in a function of t',
    () => <IntegrationByParts expr="t e^t" />,
    [answers(IntegrationByParts, { u: 't', v: 'e^t' }), ends()],
  )

  testConversation(
    'a trigonometric substitution of t, in θ',
    () => <TrigonometricSubstitution expr="\sqrt{4 - t^2}" />,
    [
      asks(TrigonometricSubstitution, 't ='),
      answers(TrigonometricSubstitution, {
        substitution: '2\\sin\\theta',
        integral: '4\\cos^2\\theta',
      }),
      ends(),
    ],
  )
})
