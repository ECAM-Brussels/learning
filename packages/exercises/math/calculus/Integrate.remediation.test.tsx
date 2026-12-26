import { MultipleChoice } from '@learning/core'
import { answers, asks, ends, shows, testConversation, testFeedback } from '@learning/core/testing'
import { describe } from 'bun:test'
import { Derivative } from './Derivative'
import { Antiderivative, Integrate, LinearInside } from './Integrate'
import { IntegrationByParts, IntegrationTechnique } from './IntegrationTechniques'

testFeedback(Integrate)
testFeedback(Antiderivative)
testFeedback(LinearInside)

describe('Antiderivative in another variable', () => {
  testConversation(
    'a constant is integrated in the variable named',
    () => <Antiderivative expr="5" variable="t" />,
    [asks(Antiderivative, '\\mathrm{d}t'), answers(Antiderivative, '5t + C'), ends()],
  )
})

describe("Antiderivative's remediation", () => {
  testConversation(
    'an antiderivative without its constant: is it the only one',
    () => <Antiderivative expr="3x^2 + 2x" />,
    [
      answers(Antiderivative, 'x^3 + x^2'),
      shows("Est-ce l'unique primitive"),
      answers(Antiderivative, 'x^3 + x^2 + C'),
      ends(),
    ],
  )

  testConversation(
    'the inside not divided: a hint at it, then the right answer',
    () => <Antiderivative expr="\cos(3x)" />,
    [
      answers(Antiderivative, '\\sin(3x) + C'),
      shows("que donne l'intérieur"),
      answers(Antiderivative, '\\frac{1}{3}\\sin(3x) + C'),
      ends(),
    ],
  )

  testConversation(
    'the inside not divided again: the rule in one step, then which mistake it was',
    () => <Antiderivative expr="\cos(3x)" />,
    [
      answers(Antiderivative, '\\sin(3x) + C'),
      answers(Antiderivative, '\\sin(3x) + C'),
      asks(LinearInside, "L'intérieur de \\cos(3x) est 3x"),
      answers(LinearInside, { attemptFactor: '\\frac{1}{3}', attemptPrimitive: '\\sin(3x)' }),
      answers(Antiderivative, '\\frac{1}{3}\\sin(3x) + C'),
      asks(MultipleChoice, "Tu avais d'abord trouvé"),
      answers(MultipleChoice, "J'ai oublié de diviser par la dérivée de l'intérieur de \\cos(3x)"),
      shows("On divise par la dérivée de l'intérieur"),
      ends(),
    ],
  )

  testConversation(
    'a constant factor wrong in an integral that needs a technique: by how much',
    () => <Antiderivative expr="x\cos(x^2)" />,
    [
      answers(Antiderivative, '\\sin(x^2) + C'),
      shows('tu obtiens 2 fois la fonction à intégrer'),
      answers(Antiderivative, '\\frac{1}{2}\\sin(x^2) + C'),
      ends(),
    ],
  )

  testConversation(
    'an answer no frequent mistake gives: each term of the sum, then the question again',
    () => <Antiderivative expr="3x^2 + 2x" />,
    [
      answers(Antiderivative, 'x^2 + C'),
      shows('Intégrons chaque terme'),
      answers(Antiderivative, 'x^3 + C'),
      answers(Antiderivative, 'x^2 + C'),
      shows('On additionne leurs primitives'),
      answers(Antiderivative, 'x^3 + x^2 + C'),
      ends(),
    ],
  )

  testConversation(
    'an answer no frequent mistake gives, for one term: the answer checked by differentiating it',
    () => <Antiderivative expr="x^3" />,
    [
      answers(Antiderivative, 'x^2 + x + C'),
      shows('Vérifions ta réponse en la dérivant'),
      answers(Derivative, '2x + 1'),
      shows('Compare avec x^3'),
      answers(Antiderivative, '\\frac{x^4}{4} + C'),
      ends(),
    ],
  )
})

describe('Antiderivative of an integral that needs a technique', () => {
  testConversation(
    'an answer no frequent mistake gives: the technique chosen, then applied, then the question again',
    () => <Antiderivative expr="x e^x" />,
    [
      answers(Antiderivative, 'x^2 e^x + C'),
      answers(IntegrationTechnique, 'parts'),
      answers(IntegrationByParts, { u: 'x', v: 'e^x' }),
      shows('Termine le calcul'),
      answers(Antiderivative, '(x - 1)e^x + C'),
      ends(),
    ],
  )
})

describe('LinearInside', () => {
  testConversation(
    'the factor and the antiderivative of the outside, in either order',
    () => <LinearInside f="\cos(3x)" />,
    [
      answers(LinearInside, { attemptFactor: '\\sin(3x)', attemptPrimitive: '\\frac{1}{3}' }),
      ends(),
    ],
  )

  testConversation(
    'a wrong factor: the coach says what it is',
    () => <LinearInside f="\cos(3x)" />,
    [
      answers(LinearInside, { attemptFactor: '3', attemptPrimitive: '\\sin(3x)' }),
      shows("Le facteur est l'inverse de la dérivée de l'intérieur"),
      answers(LinearInside, { attemptFactor: '\\frac{1}{3}', attemptPrimitive: '\\sin(3x)' }),
      ends(),
    ],
  )
})

describe("Integrate's remediation", () => {
  testConversation(
    'the bounds swapped: the coach says so at once',
    () => <Integrate expr="3x^2 + 2x" low="0" high="2" />,
    [
      answers(Integrate, '-12'),
      shows('Les bornes sont inversées'),
      answers(Integrate, '12'),
      ends(),
    ],
  )

  testConversation(
    'F(a) forgotten: the coach says so at once',
    () => <Integrate expr="3x^2" low="1" high="2" />,
    [
      answers(Integrate, '8'),
      shows('Tu as oublié de soustraire F(a)'),
      answers(Integrate, '7'),
      ends(),
    ],
  )

  testConversation(
    'another wrong value goes through its antiderivatives, then is asked again',
    () => <Integrate expr="3x^2 + 2x" low="0" high="2" />,
    [
      answers(Integrate, '10'),
      answers(Antiderivative, 'x^3 + x^2 + C'),
      shows('Calcule maintenant'),
      answers(Integrate, '12'),
      ends(),
    ],
  )
})

describe('Each frequent mistake of an antiderivative', () => {
  const hints = [
    ['\\cos(3x)', '3\\sin(3x) + C', "que donne l'intérieur", '\\frac{1}{3}\\sin(3x) + C'],
    ['x^3', 'x^4 + C', 'retrouves-tu x^3', '\\frac{x^4}{4} + C'],
    ['x^3', '3x^2', 'On cherche une fonction dont la dérivée est x^3', '\\frac{x^4}{4} + C'],
    ['x + 3', '\\frac{x^2}{2} + 3', 'Quelle fonction a pour dérivée 3', '\\frac{x^2}{2} + 3x + C'],
    ['\\frac{1}{x^2}', '\\ln(x^2)', 'comme une puissance de x', '-\\frac{1}{x} + C'],
    ['\\frac{1}{x^2+1}', '\\ln(x^2+1)', 'Dérive le logarithme que tu as écrit', '\\arctan(x) + C'],
    ['x e^x', '\\frac{x^2}{2} e^x', 'est un produit', '(x - 1)e^x + C'],
    ['\\frac{x^2}{e^x}', '\\frac{x^3}{3e^x} + C', 'est un quotient', '-(x^2 + 2x + 2)e^{-x} + C'],
    ['e^x', '\\frac{e^{x+1}}{x+1}', "la variable est dans l'exposant", 'e^x + C'],
    ['2^x', '2^x + C', 'que donne sa base', '\\frac{2^x}{\\ln 2} + C'],
  ] as const

  for (const [f, wrong, hint, right] of hints)
    testConversation(
      `∫${f} = ${wrong}: a hint at where the mistake is, then the right answer`,
      () => <Antiderivative expr={f} />,
      [answers(Antiderivative, wrong), shows(hint), answers(Antiderivative, right), ends()],
    )
})

describe('The help on an antiderivative after the same mistake twice', () => {
  testConversation(
    'a sign wrong twice, which is also the derivative: the answer checked by differentiating it, then the sign is a right pick, with its own tip',
    () => <Antiderivative expr="3x^2 + \sin x" />,
    [
      answers(Antiderivative, 'x^3 + \\cos x + C'),
      shows('On cherche une fonction dont la dérivée est \\sin(x)'),
      answers(Antiderivative, 'x^3 + \\cos x + C'),
      shows('Vérifions ta réponse en la dérivant'),
      answers(Derivative, '3x^2 - \\sin x'),
      shows('Compare avec 3x^2 + \\sin x'),
      answers(Antiderivative, 'x^3 - \\cos x + C'),
      answers(MultipleChoice, 'Je me suis trompé·e de signe en intégrant \\sin(x)'),
      shows("Comme (\\cos x)' = -\\sin x"),
      ends(),
    ],
  )
})

describe('LinearInside, when the outside is wrong', () => {
  testConversation(
    'the outside integrated alone, then the inside put back',
    () => <LinearInside f="\cos(3x)" />,
    [
      answers(LinearInside, { attemptFactor: '\\frac{1}{3}', attemptPrimitive: '-\\sin(3x)' }),
      shows("Intégrons l'extérieur seul"),
      asks(Antiderivative, '\\cos(x)'),
      answers(Antiderivative, '\\sin(x) + C'),
      shows('Remplace x par 3x dans cette primitive'),
      answers(LinearInside, { attemptFactor: '\\frac{1}{3}', attemptPrimitive: '\\sin(3x)' }),
      ends(),
    ],
  )
})

describe("Integrate's remediation, when F(a) is added", () => {
  testConversation(
    'the coach says at once that F(a) is subtracted',
    () => <Integrate expr="3x^2" low="1" high="2" />,
    [
      answers(Integrate, '9'),
      shows("On soustrait F(a), on ne l'additionne pas"),
      answers(Integrate, '7'),
      ends(),
    ],
  )
})
