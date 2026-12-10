import { answers, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { AxisLength, CoordinatePythagoras } from './CoordinatePythagoras'
import { Pythagoras } from './Pythagoras'

describe("CoordinatePythagoras's feedback", () => {
  testConversation(
    'down the scaffolding, to the sides along the axes, then Pythagoras',
    () => <CoordinatePythagoras A={['-1', '2']} B={['2', '6']} figure={false} />,
    [
      answers(CoordinatePythagoras, '\\sqrt{17}'),
      shows('plutôt que de x_B - x_A'),
      shows('Plaçons A et B dans le repère'),
      answers(CoordinatePythagoras, '\\sqrt{65}'),
      shows('Ta réponse vient de la somme des coordonnées de A et de B'),
      shows('Traçons le triangle rectangle ABC'),
      answers(CoordinatePythagoras, '7'),
      shows("Ta réponse est la somme des côtés de l'angle droit"),
      shows("[AC] est parallèle à l'axe des abscisses"),
      answers(AxisLength, '1'),
      shows('Ta réponse est la somme des abscisses de A et C'),
      answers(AxisLength, '3'),
      shows("[CB] est parallèle à l'axe des ordonnées"),
      answers(AxisLength, '4'),
      shows("Ce sont les côtés de l'angle droit du triangle ABC"),
      answers(CoordinatePythagoras, '\\sqrt{40}'),
      shows("Ta réponse est la distance de l'origine à B"),
      shows('Le triangle ABC est rectangle en C'),
      answers(Pythagoras, '5'),
      shows("C'est la longueur AB demandée"),
      answers(CoordinatePythagoras, '5'),
      ends(),
    ],
  )

  testConversation(
    'a sign lost, then the triangle',
    () => <CoordinatePythagoras A={['1', '-2']} B={['4', '2']} />,
    [
      answers(CoordinatePythagoras, '3'),
      shows('plutôt que de y_B - y_A'),
      shows('Traçons le triangle rectangle ABC'),
      answers(CoordinatePythagoras, '5'),
      ends(),
    ],
  )

  testConversation(
    'a negative length, then its square',
    () => <CoordinatePythagoras A={['1', '1']} B={['4', '5']} triangle />,
    [
      answers(CoordinatePythagoras, '-5'),
      shows('une longueur est positive'),
      answers(CoordinatePythagoras, '25'),
      shows('Tu as trouvé AB^2 = 25'),
      answers(CoordinatePythagoras, '5'),
      ends(),
    ],
  )
})
