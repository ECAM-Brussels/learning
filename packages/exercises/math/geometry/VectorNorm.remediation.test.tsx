import { answers, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { GridPythagoras } from './GridPythagoras'
import { VectorNorm } from './VectorNorm'

describe("VectorNorm's feedback", () => {
  testConversation(
    'down the scaffolding, to Pythagoras on the grid, then the norm again',
    () => <VectorNorm x="-2" y="5" figure={false} />,
    [
      answers(VectorNorm, '3'),
      shows('Représentons-le sur un quadrillage'),
      answers(VectorNorm, '7'),
      shows("Traçons le triangle rectangle dont elle est l'hypoténuse"),
      answers(VectorNorm, '7'),
      shows("Comptons les carreaux le long des côtés de l'angle droit"),
      answers(VectorNorm, '7'),
      shows('calculons-la avec le théorème de Pythagore'),
      answers(GridPythagoras, '7'),
      shows('Ta réponse vaut BC + AC'),
      answers(GridPythagoras, '\\sqrt{29}'),
      shows('Cette longueur est la norme de \\vec v'),
      answers(VectorNorm, '\\sqrt{29}'),
      ends(),
    ],
  )

  testConversation('a negative norm, then its square', () => <VectorNorm x="3" y="4" triangle />, [
    answers(VectorNorm, '-5'),
    shows('une norme, une longueur, est positive'),
    answers(VectorNorm, '25'),
    shows('Tu as trouvé \\|\\vec v\\|^2 = 25'),
    answers(VectorNorm, '5'),
    ends(),
  ])
})

describe('GridPythagoras', () => {
  testConversation(
    'the length of the arrow, in the words of Pythagoras',
    () => <GridPythagoras x="3" y="-4" />,
    [
      answers(GridPythagoras, '7'),
      shows('Ta réponse vaut BC + AC'),
      answers(GridPythagoras, '5'),
      ends(),
    ],
  )
})
