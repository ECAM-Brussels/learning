import { answers, asks, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { MultipleChoice } from '../../MultipleChoice'
import { Derivative } from './Derivative'
import { Antiderivative, Integrate, LinearInside } from './Integrate'
import { DefiniteSubstitution } from './IntegrationTechniques'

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
      answers(LinearInside, { factor: '\\frac{1}{3}', primitive: '\\sin(3x)' }),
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

describe('LinearInside', () => {
  testConversation(
    'the factor and the antiderivative of the outside, in either order',
    () => <LinearInside f="\cos(3x)" />,
    [answers(LinearInside, { factor: '\\sin(3x)', primitive: '\\frac{1}{3}' }), ends()],
  )

  testConversation(
    'a wrong factor: the coach says what it is',
    () => <LinearInside f="\cos(3x)" />,
    [
      answers(LinearInside, { factor: '3', primitive: '\\sin(3x)' }),
      shows("Le facteur est l'inverse de la dérivée de l'intérieur"),
      answers(LinearInside, { factor: '\\frac{1}{3}', primitive: '\\sin(3x)' }),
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

  testConversation(
    'the bounds of x kept after a change of variable: the coach gives those of u',
    () => <Integrate expr="\frac{2x}{x^2+1}" low="1" high="2" />,
    [
      answers(Integrate, '\\ln 2'),
      shows('u va de 2 à 5'),
      answers(Integrate, '\\ln\\frac{5}{2}'),
      ends(),
    ],
  )

  testConversation(
    'the bounds of u used back in x: the coach says to take those of x again',
    () => <Integrate expr="\frac{2x}{x^2+1}" low="1" high="2" />,
    [
      answers(Integrate, '\\ln\\frac{26}{5}'),
      shows('2 et 5 sont celles de u'),
      answers(Integrate, '\\ln\\frac{5}{2}'),
      ends(),
    ],
  )

  testConversation(
    'another wrong value for an integral by substitution: the student writes it in u with its bounds',
    () => <Integrate expr="\frac{2x}{x^2+1}" low="1" high="2" />,
    [
      answers(Integrate, '1'),
      answers(DefiniteSubstitution, {
        u: 'x^2+1',
        integral: '\\frac{1}{u}',
        low: '2',
        high: '5',
      }),
      shows('avec ses nouvelles bornes'),
      answers(Integrate, '\\ln\\frac{5}{2}'),
      ends(),
    ],
  )

  testConversation(
    'with bounds="keep", the student finds an antiderivative in x instead',
    () => <Integrate expr="\frac{2x}{x^2+1}" low="1" high="2" bounds="keep" />,
    [answers(Integrate, '1'), asks(Antiderivative, 'primitive')],
  )
})
