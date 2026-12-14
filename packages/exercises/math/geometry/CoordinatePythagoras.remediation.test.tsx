import { answers, asks, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { WhichMistake } from '../../WhichMistake'
import { AxisLength, CoordinatePythagoras, RightAngleVertex } from './CoordinatePythagoras'
import { Pythagoras } from './Pythagoras'

describe("CoordinatePythagoras's feedback", () => {
  testConversation(
    'the student places C, on the other corner, then the sides along the axes, then Pythagoras',
    () => <CoordinatePythagoras A={['-1', '2']} B={['2', '6']} figure={false} />,
    [
      answers(CoordinatePythagoras, '6'),
      shows("Pas tout à fait. Construisons le triangle rectangle d'hypoténuse AB"),
      answers(RightAngleVertex, '2 ; 6'),
      shows('Pas tout à fait : C est confondu avec B'),
      answers(RightAngleVertex, '0 ; 0'),
      shows("Pas tout à fait : ni AC ni BC n'est parallèle à un axe"),
      answers(RightAngleVertex, '2 ; 0'),
      shows("Pas tout à fait : le côté AC n'est parallèle à aucun axe"),
      answers(RightAngleVertex, '-1 ; 6'),
      shows("Le côté AC est parallèle à l'axe des ordonnées : seule l'ordonnée change"),
      answers(AxisLength, '8'),
      shows("D'où vient ta réponse"),
      answers(WhichMistake, 'sum'),
      shows('Corrige alors ta réponse'),
      answers(AxisLength, '3'),
      shows("Pas tout à fait. Sur l'axe des ordonnées, A est en 2 et C en 6 : combien d'unités"),
      answers(AxisLength, '4'),
      shows("Le côté CB est parallèle à l'axe des abscisses"),
      answers(AxisLength, '3'),
      shows("Ce sont les côtés de l'angle droit du triangle ABC"),
      asks(Pythagoras, 'Calcule la valeur exacte de AB'),
      answers(Pythagoras, '5'),
      shows("C'est la longueur AB demandée"),
      answers(CoordinatePythagoras, '5'),
      ends(),
    ],
  )

  testConversation(
    'the triangle drawn: straight to the sides along the axes',
    () => <CoordinatePythagoras A={['1', '1']} B={['4', '5']} triangle />,
    [
      answers(CoordinatePythagoras, '6'),
      shows("Le côté AC est parallèle à l'axe des abscisses : seule l'abscisse change"),
      answers(AxisLength, '3'),
      answers(AxisLength, '4'),
      answers(Pythagoras, '5'),
      answers(CoordinatePythagoras, '5'),
      ends(),
    ],
  )

  testConversation(
    'a sum of ordinates, a wrong pick, and no mistake giving the right answer offered',
    () => <CoordinatePythagoras A={['1', '-2']} B={['4', '2']} />,
    [
      answers(CoordinatePythagoras, '3'),
      shows('Pas tout à fait.'),
      answers(WhichMistake, 'abscissa'),
      shows('Non : en additionnant les abscisses, tu aurais trouvé AB = \\sqrt{41}'),
      shows('Corrige alors ta réponse'),
      answers(CoordinatePythagoras, '5'),
      ends(),
    ],
  )

  testConversation(
    'a negative length, then its square',
    () => <CoordinatePythagoras A={['1', '1']} B={['4', '5']} triangle />,
    [
      answers(CoordinatePythagoras, '-5'),
      shows('Presque !'),
      answers(WhichMistake, 'negative'),
      answers(CoordinatePythagoras, '25'),
      answers(WhichMistake, 'root'),
      answers(CoordinatePythagoras, '5'),
      ends(),
    ],
  )

  testConversation(
    'the square of a negative difference taken as negative',
    () => <CoordinatePythagoras A={['4', '1']} B={['1', '5']} />,
    [
      answers(CoordinatePythagoras, '\\sqrt{7}'),
      shows('Presque !'),
      answers(WhichMistake, 'negativeSquare'),
      answers(CoordinatePythagoras, '5'),
      ends(),
    ],
  )

  testConversation(
    'the sides of the right angle added: Pythagoras',
    () => <CoordinatePythagoras A={['1', '1']} B={['4', '5']} triangle />,
    [
      answers(CoordinatePythagoras, '7'),
      answers(WhichMistake, 'lengths'),
      shows('Le triangle ABC est rectangle en C, et AB est son hypoténuse'),
      answers(Pythagoras, '5'),
      answers(CoordinatePythagoras, '5'),
      ends(),
    ],
  )

  testConversation(
    'letters as coordinates, which are not drawn: straight to Pythagoras',
    () => <CoordinatePythagoras A={['a', 'b']} B={['c', 'd']} />,
    [
      answers(CoordinatePythagoras, '1'),
      shows("Soit C\\left(c\\,;\\,b\\right), qui a l'abscisse de B et l'ordonnée de A"),
      asks(Pythagoras, 'c-a'),
      answers(Pythagoras, '\\sqrt{(c-a)^2 + (d-b)^2}'),
      shows("C'est la longueur AB demandée"),
      answers(CoordinatePythagoras, '\\sqrt{(a-c)^2 + (b-d)^2}'),
      ends(),
    ],
  )
})
