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
      shows('Calcule maintenant ses côtés'),
      answers(AxisLength, '4'),
      shows("Puis l'autre côté de l'angle droit"),
      answers(AxisLength, '3'),
      shows("Reste l'hypoténuse AB"),
      asks(Pythagoras, 'Calcule la valeur exacte de AB'),
      answers(Pythagoras, '5'),
      shows("C'est la longueur AB demandée"),
      answers(CoordinatePythagoras, '5'),
      ends(),
    ],
  )

  testConversation(
    'the triangle drawn: straight to its sides, then which mistake it was',
    () => <CoordinatePythagoras A={['4', '1']} B={['1', '5']} triangle />,
    [
      answers(CoordinatePythagoras, '\\sqrt{7}'),
      shows("Pas tout à fait. Calculons les côtés de l'angle droit."),
      answers(AxisLength, '3'),
      answers(AxisLength, '4'),
      answers(Pythagoras, '5'),
      answers(CoordinatePythagoras, '5'),
      asks(WhichMistake, "Tu avais d'abord trouvé AB = \\sqrt{7}"),
      asks(WhichMistake, "J'ai calculé (-3)^2 = -9"),
      answers(WhichMistake, 'square'),
      shows("Conseil : les différences de coordonnées sont les côtés de l'angle droit"),
      ends(),
    ],
  )

  testConversation(
    'a side wrong in the scaffold: corrected there, with one final question, about AB',
    () => <CoordinatePythagoras A={['4', '1']} B={['1', '5']} triangle />,
    [
      answers(CoordinatePythagoras, '\\sqrt{7}'),
      answers(AxisLength, '5'),
      answers(AxisLength, '3'),
      asks(AxisLength, ''),
      answers(AxisLength, '4'),
      answers(Pythagoras, '5'),
      answers(CoordinatePythagoras, '5'),
      asks(WhichMistake, "Tu avais d'abord trouvé AB = \\sqrt{7}"),
      answers(WhichMistake, 'square'),
      ends(),
    ],
  )

  testConversation(
    'ordinates added, then a wrong pick at the end',
    () => <CoordinatePythagoras A={['1', '-2']} B={['4', '2']} />,
    [
      answers(CoordinatePythagoras, '3'),
      answers(RightAngleVertex, '4 ; -2'),
      answers(AxisLength, '3'),
      answers(AxisLength, '4'),
      answers(Pythagoras, '5'),
      answers(CoordinatePythagoras, '5'),
      answers(WhichMistake, 'root'),
      shows(
        "Non : en oubliant la racine carrée, tu aurais trouvé AB = 25. Ta réponse s'obtient en additionnant des coordonnées au lieu de les soustraire",
      ),
      shows("Conseil : un côté du triangle va d'un point à l'autre"),
      ends(),
    ],
  )

  testConversation(
    'a near miss with a hint, then another one: the sides, then which mistake it was',
    () => <CoordinatePythagoras A={['1', '1']} B={['4', '5']} triangle legs />,
    [
      answers(CoordinatePythagoras, '-5'),
      shows('Presque ! Une longueur peut-elle être négative ?'),
      answers(CoordinatePythagoras, '25'),
      shows("Reste l'hypoténuse AB"),
      answers(Pythagoras, '5'),
      answers(CoordinatePythagoras, '5'),
      asks(WhichMistake, "Tu avais d'abord trouvé AB = 25"),
      answers(WhichMistake, 'root'),
      shows("Conseil : Pythagore donne l'aire du carré construit sur AB"),
      ends(),
    ],
  )

  testConversation(
    'the sides labelled: straight to the hypotenuse',
    () => <CoordinatePythagoras A={['1', '1']} B={['4', '5']} triangle legs />,
    [
      answers(CoordinatePythagoras, '7'),
      shows("Reste l'hypoténuse AB"),
      answers(Pythagoras, '5'),
      answers(CoordinatePythagoras, '5'),
      answers(WhichMistake, 'lengths'),
      ends(),
    ],
  )

  testConversation(
    'letters as coordinates, which are not drawn: straight to Pythagoras',
    () => <CoordinatePythagoras A={['a', 'b']} B={['c', 'd']} />,
    [
      answers(CoordinatePythagoras, '1'),
      shows('Pas tout à fait. Le triangle ABC, avec C\\left(c\\,;\\,b\\right), est rectangle en C'),
      asks(Pythagoras, 'c-a'),
      answers(Pythagoras, '\\sqrt{(c-a)^2 + (d-b)^2}'),
      shows("C'est la longueur AB demandée"),
      answers(CoordinatePythagoras, '\\sqrt{(a-c)^2 + (b-d)^2}'),
      ends(),
    ],
  )
})

describe("AxisLength's feedback", () => {
  testConversation(
    'the ordinates added: where both points are, then which mistake it was',
    () => <AxisLength names="AC" P={['-1', '2']} Q={['-1', '6']} />,
    [
      answers(AxisLength, '8'),
      shows("Pas tout à fait. Sur l'axe des ordonnées, A est en 2 et C en 6."),
      answers(AxisLength, '4'),
      asks(WhichMistake, "Tu avais d'abord trouvé AC = 8"),
      answers(WhichMistake, 'sum'),
      shows('Conseil : sur la figure, compte les carreaux entre les deux points'),
      ends(),
    ],
  )

  testConversation(
    'subtracted the wrong way: a hint, then tried again',
    () => <AxisLength names="AC" P={['-1', '2']} Q={['-1', '6']} />,
    [
      answers(AxisLength, '-4'),
      shows('Presque ! Une longueur peut-elle être négative ?'),
      answers(AxisLength, '4'),
      ends(),
    ],
  )
})
