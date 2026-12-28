import { answers, asks, asksHelp, conversation, ends, shows } from '@learning/core/testing'
import { describe, test } from 'bun:test'
import { Antiderivative } from './Integrate.step'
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
  test(
    'the right technique ends the exercise',
    conversation(
      () => <IntegrationTechnique expr="x e^x" />,
      [answers(IntegrationTechnique, 'parts'), ends()],
    ),
  )

  test(
    'a wrong technique: the coach says which, and what calls for it',
    conversation(
      () => <IntegrationTechnique expr="x\cos(x^2)" />,
      [
        answers(IntegrationTechnique, 'parts'),
        shows('Un changement de variable'),
        shows('u = x^2'),
        ends(),
      ],
    ),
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
    test(
      `∫${f} taken for a substitution: ${says}`,
      conversation(
        () => <IntegrationTechnique expr={f} />,
        [answers(IntegrationTechnique, 'substitution'), shows(says), ends()],
      ),
    )
})

describe('Substitution', () => {
  test(
    'u and the integral in u',
    conversation(
      () => <Substitution expr="x\cos(x^2)" />,
      [answers(Substitution, { u: 'x^2', integral: '\\frac{\\cos u}{2}' }), ends()],
    ),
  )

  test(
    'a u that leaves x: the coach says so',
    conversation(
      () => <Substitution expr="x\cos(x^2)" />,
      [
        answers(Substitution, { u: 'x + \\sin x', integral: '\\cos u' }),
        shows('ne disparaît pas'),
        answers(Substitution, { u: 'x^2', integral: '\\frac{\\cos u}{2}' }),
        ends(),
      ],
    ),
  )

  test(
    'a u that fits but makes the integral no simpler: the coach says so',
    conversation(
      () => <Substitution expr="x\cos(x^2)" />,
      [
        answers(Substitution, { u: '\\cos(x^2)', integral: 'u' }),
        shows("n'est pas plus simple"),
        answers(Substitution, { u: 'x^2', integral: '\\frac{\\cos u}{2}' }),
        ends(),
      ],
    ),
  )

  test(
    'the right u, but the integral in u wrong: the coach writes du',
    conversation(
      () => <Substitution expr="x\cos(x^2)" />,
      [
        answers(Substitution, { u: 'x^2', integral: '\\cos u' }),
        shows('remplace'),
        answers(Substitution, { u: 'x^2', integral: '\\frac{\\cos u}{2}' }),
        ends(),
      ],
    ),
  )
})

describe('the help of Substitution and IntegrationByParts', () => {
  test(
    'u asked as a multiple choice, then the step',
    conversation(
      () => <Substitution expr="x\cos(x^2)" />,
      [
        asksHelp(Substitution),
        asks(ChooseU, 'Quel u choisir'),
        answers(ChooseU, 'u = x^2'),
        answers(Substitution, { u: 'x^2', integral: '\\frac{\\cos u}{2}' }),
        ends(),
      ],
    ),
  )

  test(
    'u among the factors of the product',
    conversation(
      () => <IntegrationByParts expr="x e^x" />,
      [
        asksHelp(IntegrationByParts),
        answers(ChooseU, 'u = x'),
        answers(IntegrationByParts, { u: 'x', v: 'e^x' }),
        ends(),
      ],
    ),
  )
})

describe('IntegrationByParts', () => {
  test(
    'u and v',
    conversation(
      () => <IntegrationByParts expr="x e^x" />,
      [answers(IntegrationByParts, { u: 'x', v: 'e^x' }), ends()],
    ),
  )

  test(
    'either factor in the cyclic case',
    conversation(
      () => <IntegrationByParts expr="e^x \sin x" />,
      [answers(IntegrationByParts, { u: 'e^x', v: '-\\cos x' }), ends()],
    ),
  )

  test(
    'a u that leaves an integral no simpler: the coach says which factor to take',
    conversation(
      () => <IntegrationByParts expr="x e^x" />,
      [
        answers(IntegrationByParts, { u: 'e^x', v: '\\frac{x^2}{2}' }),
        shows("n'est pas plus simple"),
        answers(IntegrationByParts, { u: 'x', v: 'e^x' }),
        ends(),
      ],
    ),
  )

  test(
    'a wrong v: the antiderivative of the rest, then the step again',
    conversation(
      () => <IntegrationByParts expr="x e^x" />,
      [
        answers(IntegrationByParts, { u: 'x', v: 'e^{x+1}' }),
        asks(Antiderivative, 'les primitives'),
        answers(Antiderivative, 'e^x + C'),
        answers(IntegrationByParts, { u: 'x', v: 'e^x' }),
        ends(),
      ],
    ),
  )
})

describe('PartialFractions and TrigonometricRewrite', () => {
  test(
    'a decomposition into partial fractions',
    conversation(
      () => <PartialFractions expr="\frac{1}{x(x+1)}" />,
      [answers(PartialFractions, '\\frac{1}{x} - \\frac{1}{x+1}'), ends()],
    ),
  )

  test(
    'a decomposition that is not equal to the function',
    conversation(
      () => <PartialFractions expr="\frac{1}{x(x+1)}" />,
      [
        answers(PartialFractions, '\\frac{1}{x} + \\frac{1}{x+1}'),
        shows('remets-la au même dénominateur'),
        answers(PartialFractions, '\\frac{1}{x} - \\frac{1}{x+1}'),
        ends(),
      ],
    ),
  )

  test(
    'a power of a sine rewritten by a formula',
    conversation(
      () => <TrigonometricRewrite expr="\sin^2 x" />,
      [answers(TrigonometricRewrite, '\\frac{1 - \\cos(2x)}{2}'), ends()],
    ),
  )

  test(
    'a rewriting that still holds a power: the formulas',
    conversation(
      () => <TrigonometricRewrite expr="\sin^2 x" />,
      [
        answers(TrigonometricRewrite, '1 - \\cos^2 x'),
        shows('Il reste un produit ou une puissance'),
        answers(TrigonometricRewrite, '\\frac{1 - \\cos(2x)}{2}'),
        ends(),
      ],
    ),
  )
})

describe("Antiderivative's help for an integral that needs a technique", () => {
  test(
    'an answer no frequent mistake gives: the technique, its step, then the question again',
    conversation(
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
    ),
  )
})

describe('CyclicParts', () => {
  test(
    'the relation of the two integrations by parts, then I isolated',
    conversation(
      () => <CyclicParts expr="e^x \sin x" />,
      [
        asks(CyclicParts, 'Deux intégrations par parties donnent'),
        answers(CyclicParts, '\\frac{e^x(\\sin x - \\cos x)}{2}'),
        ends(),
      ],
    ),
  )

  test(
    'I not divided: the coach says how to isolate it',
    conversation(
      () => <CyclicParts expr="e^x \sin x" />,
      [
        answers(CyclicParts, 'e^x(\\sin x - \\cos x)'),
        shows('Rassemble les I'),
        answers(CyclicParts, '\\frac{e^x(\\sin x - \\cos x)}{2}'),
        ends(),
      ],
    ),
  )
})

describe('TrigonometricSubstitution', () => {
  test(
    'x as a function of θ, and the integral in θ',
    conversation(
      () => <TrigonometricSubstitution expr="\sqrt{4 - x^2}" />,
      [
        answers(TrigonometricSubstitution, {
          substitution: '2\\sin\\theta',
          integral: '4\\cos^2\\theta',
        }),
        ends(),
      ],
    ),
  )

  test(
    'a substitution that leaves the root: the three forms',
    conversation(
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
    ),
  )

  test(
    'dx forgotten: the coach writes it',
    conversation(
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
    ),
  )
})

describe("Antiderivative's help for the cyclic case and a trigonometric substitution", () => {
  test(
    'the cyclic case: the first integration by parts, then I isolated, then the question again',
    conversation(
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
    ),
  )

  test(
    'a trigonometric substitution: x and the integral in θ, then back to x with the triangle',
    conversation(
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
    ),
  )
})

describe('The triangle that takes a trigonometric substitution back to x', () => {
  test(
    'for x = tan θ',
    conversation(
      () => <Antiderivative expr="\sqrt{1 + x^2}" />,
      [
        answers(Antiderivative, 'x + C'),
        answers(IntegrationTechnique, 'trigonometric-substitution'),
        answers(TrigonometricSubstitution, {
          substitution: '\\tan\\theta',
          integral: '\\frac{1}{\\cos^3\\theta}',
        }),
        shows('reviens à x'),
        answers(Antiderivative, '\\frac{x\\sqrt{1 + x^2} + \\ln(x + \\sqrt{1 + x^2})}{2} + C'),
        ends(),
      ],
    ),
  )

  test(
    'for x = 1 / cos θ',
    conversation(
      () => <Antiderivative expr="\sqrt{x^2 - 1}" />,
      [
        answers(Antiderivative, 'x + C'),
        answers(IntegrationTechnique, 'trigonometric-substitution'),
        answers(TrigonometricSubstitution, {
          substitution: '\\frac{1}{\\cos\\theta}',
          integral: '\\frac{\\sin^2\\theta}{\\cos^3\\theta}',
        }),
        shows('reviens à x'),
        answers(Antiderivative, '\\frac{x\\sqrt{x^2 - 1} - \\ln(x + \\sqrt{x^2 - 1})}{2} + C'),
        ends(),
      ],
    ),
  )
})

describe('Integration techniques in another variable', () => {
  test(
    'a substitution in a function of t, with the new variable u',
    conversation(
      () => <Substitution expr="t\cos(t^2)" />,
      [
        asks(Substitution, '\\mathrm{d}t'),
        answers(Substitution, { u: 't^2', integral: '\\frac{\\cos u}{2}' }),
        ends(),
      ],
    ),
  )

  test(
    'a substitution in a function of u brings in t',
    conversation(
      () => <Substitution expr="u\cos(u^2)" />,
      [
        asks(Substitution, 't ='),
        answers(Substitution, { u: 'u^2', integral: '\\frac{\\cos t}{2}' }),
        ends(),
      ],
    ),
  )

  test(
    'integration by parts in a function of t',
    conversation(
      () => <IntegrationByParts expr="t e^t" />,
      [answers(IntegrationByParts, { u: 't', v: 'e^t' }), ends()],
    ),
  )

  test(
    'a trigonometric substitution of t, in θ',
    conversation(
      () => <TrigonometricSubstitution expr="\sqrt{4 - t^2}" />,
      [
        asks(TrigonometricSubstitution, 't ='),
        answers(TrigonometricSubstitution, {
          substitution: '2\\sin\\theta',
          integral: '4\\cos^2\\theta',
        }),
        ends(),
      ],
    ),
  )
})
