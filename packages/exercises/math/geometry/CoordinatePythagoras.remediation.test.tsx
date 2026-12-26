import { MultipleChoice } from '@learning/core'
import { answers, asks, ends, shows, testConversation, testFeedback } from '@learning/core/testing'
import { describe } from 'bun:test'
import { AxisLength, CoordinatePythagoras, RightAngleVertex } from './CoordinatePythagoras'
import { Pythagoras } from './Pythagoras'

testFeedback(AxisLength)
testFeedback(CoordinatePythagoras)

describe("CoordinatePythagoras's feedback", () => {
  testConversation(
    'the student places C, on the other corner, then the sides along the axes, then Pythagoras',
    () => <CoordinatePythagoras A={['-1', '2']} B={['2', '6']} figure={false} />,
    [
      answers(CoordinatePythagoras, '6'),
      shows("Construisons le triangle rectangle d'hypoténuse AB"),
      answers(RightAngleVertex, '2 ; 6'),
      shows('C est confondu avec B'),
      answers(RightAngleVertex, '0 ; 0'),
      shows("Ni AC ni BC n'est parallèle à un axe"),
      answers(RightAngleVertex, '2 ; 0'),
      shows("Le côté AC n'est parallèle à aucun axe"),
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
      shows("Calculons les côtés de l'angle droit."),
      answers(AxisLength, '3'),
      answers(AxisLength, '4'),
      answers(Pythagoras, '5'),
      answers(CoordinatePythagoras, '5'),
      asks(MultipleChoice, "Tu avais d'abord trouvé AB = \\sqrt{7}"),
      asks(MultipleChoice, "J'ai calculé (-3)^2 = -9"),
      answers(MultipleChoice, "J'ai calculé (-3)^2 = -9"),
      shows("Dessiner le triangle t'aidera à éviter les erreurs de signe"),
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
      asks(MultipleChoice, "Tu avais d'abord trouvé AB = \\sqrt{7}"),
      answers(MultipleChoice, "J'ai calculé (-3)^2 = -9"),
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
      answers(MultipleChoice, "J'ai oublié la racine carrée"),
      shows("Non, c'était plutôt : « J'ai additionné des coordonnées au lieu de les soustraire »."),
      shows('Compte les carreaux de chaque côté du triangle sur la figure'),
      ends(),
    ],
  )

  testConversation(
    'a near miss with a hint, then another one: the sides, then which mistake it was',
    () => <CoordinatePythagoras A={['1', '1']} B={['4', '5']} triangle legs />,
    [
      answers(CoordinatePythagoras, '-5'),
      shows('Une longueur peut-elle être négative ?'),
      answers(CoordinatePythagoras, '25'),
      shows("Reste l'hypoténuse AB"),
      answers(Pythagoras, '5'),
      answers(CoordinatePythagoras, '5'),
      asks(MultipleChoice, "Tu avais d'abord trouvé AB = 25"),
      answers(MultipleChoice, "J'ai oublié la racine carrée"),
      shows('Compare ta réponse aux côtés de la figure'),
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
      answers(
        MultipleChoice,
        "J'ai additionné les différences de coordonnées au lieu de leurs carrés",
      ),
      ends(),
    ],
  )

  testConversation(
    'letters as coordinates, which are not drawn: straight to Pythagoras',
    () => <CoordinatePythagoras A={['a', 'b']} B={['c', 'd']} />,
    [
      answers(CoordinatePythagoras, '1'),
      shows('Le triangle ABC, avec C\\left(c\\,;\\,b\\right), est rectangle en C'),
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
      shows("Sur l'axe des ordonnées, A est en 2 et C en 6."),
      answers(AxisLength, '4'),
      asks(MultipleChoice, "Tu avais d'abord trouvé AC = 8"),
      answers(MultipleChoice, "J'ai additionné les ordonnées"),
      shows('Compte les carreaux entre les deux points sur la figure'),
      ends(),
    ],
  )

  testConversation(
    'subtracted the wrong way: a hint, then tried again',
    () => <AxisLength names="AC" P={['-1', '2']} Q={['-1', '6']} />,
    [
      answers(AxisLength, '-4'),
      shows('Une longueur peut-elle être négative ?'),
      answers(AxisLength, '4'),
      ends(),
    ],
  )
})
