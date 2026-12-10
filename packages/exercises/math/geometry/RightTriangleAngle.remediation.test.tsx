import { answers, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { RightTriangleAngle } from './RightTriangleAngle'

describe("RightTriangleAngle's feedback", () => {
  testConversation(
    'in degrees to the tenth, after the frequent mistakes',
    () => <RightTriangleAngle a="4" b="3" angle="A" />,
    [
      answers(RightTriangleAngle, '36.9'),
      shows("Ta réponse est la mesure de l'angle \\widehat{B}"),
      answers(RightTriangleAngle, '0.9'),
      shows('Ta réponse est la mesure de \\widehat{A} en radians'),
      answers(RightTriangleAngle, '1.33'),
      shows('Ta réponse est \\tan\\widehat{A}, et non \\widehat{A}'),
      answers(RightTriangleAngle, '53.2'),
      shows("il faut l'arrondir au dixième"),
      answers(RightTriangleAngle, '40'),
      shows('\\tan\\widehat{A}\\approx0,84'),
      shows('\\frac{BC}{AC}=\\frac{4}{3}\\approx1,33'),
      answers(RightTriangleAngle, '53.1'),
      ends(),
    ],
  )

  testConversation(
    'an exact value, when the teacher requires it',
    () => <RightTriangleAngle a="1" c="2" angle="A" exact />,
    [
      answers(RightTriangleAngle, '30.0'),
      shows('il faut sa valeur exacte'),
      answers(RightTriangleAngle, '\\arcsin(\\frac{1}{2})'),
      shows('en radians, et il la faut en degrés'),
      answers(RightTriangleAngle, '30'),
      ends(),
    ],
  )

  testConversation(
    'in radians to the hundredth',
    () => <RightTriangleAngle b="5" c="13" angle="B" unit="radians" decimals={2} />,
    [
      answers(RightTriangleAngle, '22.62'),
      shows('en degrés, et il la faut en radians'),
      answers(RightTriangleAngle, '0.39'),
      ends(),
    ],
  )

  testConversation(
    'other names, the figure turned',
    () => <RightTriangleAngle a="5" b="12" angle="B" vertices="KLM" rotation={200} />,
    [
      answers(RightTriangleAngle, '22.6'),
      shows(
        "Ta réponse est la mesure de l'angle \\widehat{K}. Quel côté est opposé à \\widehat{L}",
      ),
      answers(RightTriangleAngle, '60'),
      shows('\\frac{KM}{LM}'),
      answers(RightTriangleAngle, '67.4'),
      ends(),
    ],
  )
})
