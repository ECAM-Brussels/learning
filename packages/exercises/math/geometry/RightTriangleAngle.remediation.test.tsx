import { MultipleChoice } from '@learning/core'
import { answers, asks, ends, shows, testConversation, testFeedback } from '@learning/core/testing'
import { describe } from 'bun:test'
import { RightTriangleAngle } from './RightTriangleAngle'
import { AngleRelation, OppositeSide } from './TrigonometricRatios'

testFeedback(RightTriangleAngle)
testFeedback(OppositeSide)
testFeedback(AngleRelation)

describe("RightTriangleAngle's feedback", () => {
  testConversation(
    'the other acute angle: the sides seen from the angle, the equality, then which mistake it was',
    () => <RightTriangleAngle a="4" b="3" angle="A" />,
    [
      answers(RightTriangleAngle, '36.9'),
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
      asks(MultipleChoice, "Tu avais d'abord trouvé \\widehat{A} = 36{,}9"),
      asks(MultipleChoice, "J'ai confondu le côté opposé et le côté adjacent"),
      answers(MultipleChoice, "J'ai confondu le côté opposé et le côté adjacent"),
      shows("Avant de choisir le rapport, marque sur la figure le côté opposé à l'angle"),
      ends(),
    ],
  )

  testConversation(
    'the calculator, the ratio and the rounding: named, then tried again each time',
    () => <RightTriangleAngle a="4" b="3" angle="A" />,
    [
      answers(RightTriangleAngle, '0.9'),
      shows('Ta réponse est en radians : vérifie le mode de ta calculatrice'),
      answers(RightTriangleAngle, '1.33'),
      shows("Ta réponse est-elle l'angle \\widehat{A}, ou sa tangente ?"),
      answers(RightTriangleAngle, '53.2'),
      shows("Il faut l'arrondir au dixième"),
      answers(RightTriangleAngle, '53'),
      shows("Tu as arrondi à l'unité, mais il faut arrondir au dixième"),
      answers(RightTriangleAngle, '52.4'),
      shows(
        "Tu as arrondi sa tangente avant de calculer l'angle : garde sa valeur exacte, et n'arrondis que l'angle",
      ),
      answers(RightTriangleAngle, '53.1'),
      ends(),
    ],
  )

  testConversation(
    'rounded with a zero, then badly twice: named, then explained',
    () => <RightTriangleAngle a="4" b="3" angle="A" />,
    [
      answers(RightTriangleAngle, '53.0'),
      shows("Tu as arrondi à l'unité, mais il faut arrondir au dixième"),
      answers(RightTriangleAngle, '53.2'),
      shows("Il faut l'arrondir au dixième"),
      answers(RightTriangleAngle, '53.2'),
      shows(
        "Arrondir au dixième, c'est garder un chiffre après la virgule, en regardant le suivant : 53{,}13\\ldots devient 53{,}1",
      ),
      answers(RightTriangleAngle, '53.1'),
      ends(),
    ],
  )

  testConversation(
    'the calculator in radians twice: more concrete the second time',
    () => <RightTriangleAngle a="4" b="3" angle="A" />,
    [
      answers(RightTriangleAngle, '0.9'),
      answers(RightTriangleAngle, '0.9'),
      shows('Ta calculatrice est toujours en radians : passe-la en mode DEG'),
      answers(RightTriangleAngle, '53.1'),
      ends(),
    ],
  )

  testConversation(
    'no mistake found: the sides, then the equality, the sides again after a wrong one',
    () => <RightTriangleAngle a="4" b="3" angle="A" />,
    [
      answers(RightTriangleAngle, '40'),
      answers(OppositeSide, 'a'),
      answers(OppositeSide, 'c'),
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
      shows('Ta réponse est une valeur approchée de \\widehat{A}, mais il faut sa valeur exacte'),
      answers(RightTriangleAngle, '\\arcsin(\\frac{1}{2})'),
      shows('Ta réponse est en radians'),
      answers(RightTriangleAngle, '30'),
      ends(),
    ],
  )

  testConversation(
    'in radians to the hundredth',
    () => <RightTriangleAngle b="5" c="13" angle="B" unit="radians" decimals={2} />,
    [
      answers(RightTriangleAngle, '22.62'),
      shows('Ta réponse est en degrés'),
      answers(RightTriangleAngle, '0.39'),
      ends(),
    ],
  )

  testConversation(
    'other names, the figure turned',
    () => <RightTriangleAngle a="5" b="12" angle="L" vertices="KLM" rotation={200} />,
    [
      answers(RightTriangleAngle, '22.6'),
      answers(OppositeSide, 'b'),
      answers(OppositeSide, 'c'),
      shows('Le côté qui reste, LM, est donc adjacent à \\widehat{L}'),
      answers(AngleRelation, 'right'),
      answers(RightTriangleAngle, '67.4'),
      answers(MultipleChoice, "J'ai confondu le côté opposé et le côté adjacent"),
      ends(),
    ],
  )
})
