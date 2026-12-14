import { answers, asks, ends, refuses, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { MultipleChoice } from '../../MultipleChoice'
import { WhichMistake } from '../../WhichMistake'
import { Pythagoras, PythagorasEquation, PythagorasSquare } from './Pythagoras'
import { OppositeSide } from './TrigonometricRatios'

describe("Pythagoras's feedback", () => {
  testConversation('a near miss, with a hint, then tried again', () => <Pythagoras a="3" b="4" />, [
    answers(Pythagoras, '-5'),
    shows('Presque ! Une longueur peut-elle être négative ?'),
    answers(Pythagoras, '5'),
    ends(),
  ])

  testConversation('a square for a length, with a hint', () => <Pythagoras a="3" b="4" />, [
    answers(Pythagoras, '25'),
    shows('Presque ! Ta réponse est-elle c, ou c^2 ?'),
  ])

  testConversation(
    'a second near miss, back to the theorem, then which mistake it was and a tip',
    () => <Pythagoras a="3" b="4" />,
    [
      answers(Pythagoras, '-5'),
      answers(Pythagoras, '-5'),
      shows('Pas tout à fait. Repartons du théorème de Pythagore'),
      answers(PythagorasEquation, 'c^2=a^2+b^2'),
      answers(PythagorasSquare, '25'),
      answers(Pythagoras, '5'),
      asks(WhichMistake, "Tu avais d'abord trouvé c = -5. D'où venait cette réponse"),
      answers(WhichMistake, 'root'),
      shows(
        "Non : en oubliant la racine carrée, tu aurais trouvé c = 25. Ta réponse s'obtient en gardant la racine carrée négative",
      ),
      shows('Conseil : une longueur est toujours positive.'),
      ends(),
    ],
  )

  testConversation(
    'back to the theorem after an answer no mistake gives',
    () => <Pythagoras a="3" b="4" />,
    [
      answers(Pythagoras, '6'),
      shows('Pas tout à fait. Repartons du théorème de Pythagore'),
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
      shows('Pas tout à fait. Repartons du théorème de Pythagore'),
      asks(PythagorasEquation, 'Écris le théorème de Pythagore dans ce triangle'),
      refuses(PythagorasEquation, 'a^2+b^2', { because: 'Écris une égalité' }),
      answers(PythagorasEquation, 'a+b=c'),
      shows("Clique sur « Verser » et regarde où va l'eau"),
      shows('Écris maintenant le théorème à nouveau'),
      answers(PythagorasEquation, 'a^2+c^2=b^2'),
      shows("Presque ! Regarde bien la figure : quel côté est opposé à l'angle droit ?"),
      answers(PythagorasEquation, 'a^2+c^2=b^2'),
      shows("Quel côté est opposé à l'angle droit"),
      answers(OppositeSide, 'a'),
      shows("Non : a est un côté de l'angle droit"),
      shows("c est l'hypoténuse"),
      answers(PythagorasEquation, '3^2+4^2=c^2'),
      shows("C'est bien ça : remplace les côtés connus par leurs longueurs"),
      asks(PythagorasSquare, 'Que vaut c^2'),
      answers(PythagorasSquare, '49'),
      shows('Pas tout à fait'),
      shows('c^2&=a^2+b^2\\\\&=3^2+4^2\\\\&=9+16\\\\&=25'),
      shows("Il ne reste plus qu'à trouver c"),
      answers(Pythagoras, '5'),
      asks(WhichMistake, "Tu avais d'abord trouvé c = 7"),
      answers(WhichMistake, 'lengths'),
      shows('Conseil : le théorème de Pythagore parle des aires des carrés'),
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
      answers(WhichMistake, 'operation'),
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
      shows('Quelle égalité le théorème de Pythagore donne-t-il dans ce triangle'),
      answers(MultipleChoice, 'hypotenuseA'),
      shows("C'est PQ^2 = QR^2 + PR^2 : le carré de l'hypoténuse PQ"),
      answers(PythagorasSquare, '225'),
      answers(Pythagoras, '15'),
      answers(WhichMistake, 'lengths'),
      ends(),
    ],
  )
})
