import { answers, ends, refuses, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { Pythagoras } from './Pythagoras'

describe("Pythagoras's feedback", () => {
  testConversation(
    'the hypotenuse, after the frequent mistakes',
    () => <Pythagoras a="3" b="4" />,
    [
      answers(Pythagoras, '7'),
      shows('Ta réponse vaut BC + AC'),
      answers(Pythagoras, '25'),
      shows('Tu as trouvé AB^2 = 25. Que vaut alors AB'),
      answers(Pythagoras, '\\sqrt{7}'),
      shows("Avec ta réponse, l'hypoténuse AB ne serait pas le plus long côté du triangle"),
      answers(Pythagoras, '-5'),
      shows('une longueur est positive'),
      answers(Pythagoras, '6'),
      shows('AB^2&=6^2\\\\&=36'),
      shows('BC^2+AC^2&=3^2+4^2\\\\&=9+16\\\\&=25'),
      answers(Pythagoras, '5'),
      ends(),
    ],
  )

  testConversation('a leg, after adding the squares', () => <Pythagoras a="5" c="13" />, [
    answers(Pythagoras, '\\sqrt{194}'),
    shows("Avec ta réponse, l'hypoténuse AB ne serait pas le plus long côté du triangle"),
    answers(Pythagoras, '12'),
    ends(),
  ])

  testConversation('an exact value, not a decimal', () => <Pythagoras a="2" b="3" />, [
    refuses(Pythagoras, '3.61', { because: 'Donne la valeur exacte' }),
    answers(Pythagoras, '\\sqrt{13}'),
    ends(),
  ])

  testConversation(
    'other names, the figure turned',
    () => <Pythagoras a="8" c="17" vertices="PQR" rotation={135} />,
    [
      answers(Pythagoras, '9'),
      shows('Ta réponse vaut PQ - QR'),
      answers(Pythagoras, '\\sqrt{353}'),
      shows("Avec ta réponse, l'hypoténuse PQ ne serait pas le plus long côté du triangle"),
      answers(Pythagoras, '15'),
      ends(),
    ],
  )
})
