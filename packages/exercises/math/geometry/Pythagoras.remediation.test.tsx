import { MultipleChoice } from '@learning/core'
import {
  answers,
  asks,
  ends,
  refuses,
  shows,
  testConversation,
  testFeedback,
} from '@learning/core/testing'
import { describe } from 'bun:test'
import { Pythagoras, PythagorasEquation, PythagorasSquare, PythagorasTheorem } from './Pythagoras'
import { OppositeSide } from './TrigonometricRatios'

testFeedback(Pythagoras)
testFeedback(PythagorasEquation)
testFeedback(PythagorasSquare)
testFeedback(PythagorasTheorem)

describe("Pythagoras's feedback", () => {
  testConversation('a near miss, with a hint, then tried again', () => <Pythagoras a="3" b="4" />, [
    answers(Pythagoras, '-5'),
    shows('Une longueur peut-elle être négative ?'),
    answers(Pythagoras, '5'),
    ends(),
  ])

  testConversation('a square for a length, with a hint', () => <Pythagoras a="3" b="4" />, [
    answers(Pythagoras, '25'),
    shows('Ta réponse est-elle c, ou c^2 ?'),
  ])

  testConversation(
    'a second near miss, back to the theorem, then which mistake it was and a tip',
    () => <Pythagoras a="3" b="4" />,
    [
      answers(Pythagoras, '-5'),
      answers(Pythagoras, '-5'),
      shows('Repartons du théorème de Pythagore'),
      answers(PythagorasEquation, 'c^2=a^2+b^2'),
      answers(PythagorasSquare, '25'),
      answers(Pythagoras, '5'),
      asks(MultipleChoice, "Tu avais d'abord trouvé c = -5. D'où venait cette réponse"),
      answers(MultipleChoice, "J'ai oublié la racine carrée"),
      shows("Non, c'était plutôt : « J'ai gardé la racine carrée négative »."),
      shows('Compare ta réponse aux côtés de la figure'),
      ends(),
    ],
  )

  testConversation(
    'back to the theorem after an answer no mistake gives',
    () => <Pythagoras a="3" b="4" />,
    [
      answers(Pythagoras, '6'),
      shows('Repartons du théorème de Pythagore'),
      answers(PythagorasEquation, 'c^2=a^2+b^2'),
      answers(PythagorasSquare, '25'),
      answers(Pythagoras, '5'),
      ends(),
    ],
  )

  testConversation(
    'the hypotenuse, from the theorem written wrong, then its square',
    () => <Pythagoras a="3" b="4" />,
    [
      answers(Pythagoras, '7'),
      shows('Repartons du théorème de Pythagore'),
      asks(PythagorasEquation, 'Écris le théorème de Pythagore dans ce triangle'),
      asks(PythagorasEquation, 'ca = 3b = 4'),
      refuses(PythagorasEquation, 'a^2+b^2', { because: 'Écris une égalité' }),
      answers(PythagorasEquation, 'a+b=c'),
      shows("Clique sur « Verser » et regarde où va l'eau"),
      shows('Écris maintenant le théorème à nouveau'),
      answers(PythagorasEquation, 'a^2+c^2=b^2'),
      shows("Regarde bien la figure : quel côté est opposé à l'angle droit ?"),
      answers(PythagorasEquation, 'a^2+c^2=b^2'),
      shows("Quel côté est opposé à l'angle droit"),
      answers(OppositeSide, 'a'),
      shows("Non : a est un côté de l'angle droit"),
      shows("c est l'hypoténuse"),
      answers(PythagorasEquation, '3^2+4^2=c^2'),
      shows("C'est bien ça : remplace les côtés connus par leurs longueurs"),
      asks(PythagorasSquare, 'Dans ce triangle, c^2 = a^2 + b^2. Que vaut c^2'),
      asks(PythagorasSquare, 'ca = 3b = 4'),
      answers(PythagorasSquare, '49'),
      shows('c^2&=a^2+b^2\\\\&=3^2+4^2\\\\&=9+16\\\\&=25'),
      shows("Il ne reste plus qu'à trouver c"),
      answers(Pythagoras, '5'),
      asks(MultipleChoice, "Tu avais d'abord trouvé c = 7"),
      answers(MultipleChoice, "J'ai additionné les longueurs au lieu de leurs carrés"),
      shows("Écris d'abord le théorème avec les lettres"),
      ends(),
    ],
  )

  testConversation(
    'a side of the right angle, named',
    () => <Pythagoras a="5" c="13" names="pqr" />,
    [
      answers(Pythagoras, '\\sqrt{194}'),
      answers(PythagorasEquation, 'q^2=r^2-p^2'),
      answers(PythagorasSquare, '144'),
      answers(Pythagoras, '12'),
      answers(MultipleChoice, "J'ai additionné les carrés au lieu de les soustraire"),
      ends(),
    ],
  )

  testConversation('an exact value, not a decimal', () => <Pythagoras a="2" b="3" />, [
    refuses(Pythagoras, '3.61', { because: 'Donne la valeur exacte' }),
    answers(Pythagoras, '\\sqrt{13}'),
    ends(),
  ])

  testConversation(
    'named vertices, the figure turned: the theorem is chosen',
    () => <Pythagoras a="8" c="17" vertices="PQR" rotation={135} />,
    [
      answers(Pythagoras, '9'),
      asks(
        PythagorasTheorem,
        'Quelle égalité le théorème de Pythagore donne-t-il dans ce triangle',
      ),
      asks(PythagorasTheorem, '178?PQR'),
      answers(PythagorasTheorem, 'hypotenuseA'),
      shows("C'est PQ^2 = QR^2 + PR^2 : le carré de l'hypoténuse PQ"),
      asks(PythagorasSquare, '178?PQR'),
      answers(PythagorasSquare, '225'),
      answers(Pythagoras, '15'),
      answers(MultipleChoice, "J'ai soustrait les longueurs au lieu de leurs carrés"),
      ends(),
    ],
  )
})
