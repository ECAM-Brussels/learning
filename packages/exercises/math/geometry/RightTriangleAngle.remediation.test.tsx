import { answers, asks, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { WhichMistake } from '../../WhichMistake'
import { RightTriangleAngle } from './RightTriangleAngle'
import { AngleRelation, OppositeSide } from './TrigonometricRatios'

describe("RightTriangleAngle's feedback", () => {
  testConversation(
    'the other acute angle: the sides seen from the angle, then the equality',
    () => <RightTriangleAngle a="4" b="3" angle="A" />,
    [
      answers(RightTriangleAngle, '36.9'),
      shows('Pas tout à fait.'),
      shows("D'où vient ta réponse"),
      answers(WhichMistake, 'sides'),
      shows("Repérons les côtés vus de l'angle \\widehat{A}"),
      asks(OppositeSide, "Quel côté est opposé à l'angle \\widehat{A}"),
      answers(OppositeSide, 'b'),
      shows("Non : c'est BC, le seul côté qui ne passe pas par A"),
      shows("Puis l'hypoténuse"),
      asks(OppositeSide, "Quel côté est opposé à l'angle droit"),
      answers(OppositeSide, 'c'),
      shows('Le côté qui reste, AC, est donc adjacent à \\widehat{A}'),
      asks(AngleRelation, "Quelle égalité relie l'angle \\widehat{A} aux deux côtés connus"),
      answers(AngleRelation, 'right'),
      shows('Avec cette égalité, calcule à nouveau \\widehat{A}'),
      answers(RightTriangleAngle, '53.1'),
      ends(),
    ],
  )

  testConversation(
    'slips, corrected at once, and a bad rounding',
    () => <RightTriangleAngle a="4" b="3" angle="A" />,
    [
      answers(RightTriangleAngle, '0.9'),
      shows('Presque !'),
      answers(WhichMistake, 'unit'),
      shows('Corrige alors ta réponse'),
      answers(RightTriangleAngle, '1.33'),
      answers(WhichMistake, 'unit'),
      shows('Non : avec ta calculatrice en radians, tu aurais trouvé \\widehat{A}=0,9'),
      shows('Corrige alors ta réponse'),
      answers(RightTriangleAngle, '53.2'),
      shows("Presque ! Il faut l'arrondir au dixième"),
      answers(RightTriangleAngle, '53.1'),
      ends(),
    ],
  )

  testConversation(
    'no mistake found: the equality, and the sides after a wrong one',
    () => <RightTriangleAngle a="4" b="3" angle="A" />,
    [
      answers(RightTriangleAngle, '40'),
      shows('Pas tout à fait.'),
      answers(AngleRelation, 'swapped'),
      shows("Repérons d'abord les côtés vus de l'angle \\widehat{A}"),
      answers(OppositeSide, 'a'),
      answers(OppositeSide, 'c'),
      shows("Avec ces côtés, choisis à nouveau l'égalité"),
      answers(AngleRelation, 'right'),
      answers(RightTriangleAngle, '53.1'),
      ends(),
    ],
  )

  testConversation(
    'an exact value, when the teacher requires it',
    () => <RightTriangleAngle a="1" c="2" angle="A" exact />,
    [
      answers(RightTriangleAngle, '30.0'),
      shows(
        'Presque ! Ta réponse est une valeur approchée de \\widehat{A}, mais il faut sa valeur exacte',
      ),
      answers(RightTriangleAngle, '\\arcsin(\\frac{1}{2})'),
      shows('Presque !'),
      answers(WhichMistake, 'unit'),
      answers(RightTriangleAngle, '30'),
      ends(),
    ],
  )

  testConversation(
    'in radians to the hundredth',
    () => <RightTriangleAngle b="5" c="13" angle="B" unit="radians" decimals={2} />,
    [
      answers(RightTriangleAngle, '22.62'),
      answers(WhichMistake, 'unit'),
      answers(RightTriangleAngle, '0.39'),
      ends(),
    ],
  )

  testConversation(
    'other names, the figure turned',
    () => <RightTriangleAngle a="5" b="12" angle="L" vertices="KLM" rotation={200} />,
    [
      answers(RightTriangleAngle, '22.6'),
      answers(WhichMistake, 'sides'),
      answers(OppositeSide, 'b'),
      answers(OppositeSide, 'c'),
      shows('Le côté qui reste, LM, est donc adjacent à \\widehat{L}'),
      answers(AngleRelation, 'right'),
      answers(RightTriangleAngle, '67.4'),
      ends(),
    ],
  )
})
