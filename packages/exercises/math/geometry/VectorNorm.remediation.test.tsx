import { answers, asks, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { WhichMistake } from '../../WhichMistake'
import { CoordinatePythagoras } from './CoordinatePythagoras'
import { Pythagoras } from './Pythagoras'
import { VectorNorm } from './VectorNorm'

describe("VectorNorm's feedback", () => {
  testConversation(
    'by its components, down the scaffolding, to the length of its arrow',
    () => <VectorNorm components={['-2', '5']} figure={false} />,
    [
      answers(VectorNorm, '3'),
      shows('Représentons \\vec v dans un repère'),
      answers(VectorNorm, '7'),
      shows("Traçons le triangle rectangle dont la flèche de \\vec v est l'hypoténuse"),
      answers(VectorNorm, '7'),
      shows("Mesurons les côtés de l'angle droit"),
      answers(VectorNorm, '7'),
      shows("Tracée depuis l'origine"),
      answers(CoordinatePythagoras, '7'),
      answers(WhichMistake, 'lengths'),
      answers(Pythagoras, '\\sqrt{29}'),
      shows("C'est la longueur AB demandée"),
      answers(CoordinatePythagoras, '\\sqrt{29}'),
      shows('Cette longueur est la norme de \\vec v'),
      answers(VectorNorm, '\\sqrt{29}'),
      ends(),
    ],
  )

  testConversation(
    'from A to B, after the coordinates added and the norm of B',
    () => <VectorNorm A={['-1', '2']} B={['2', '6']} />,
    [
      answers(VectorNorm, '\\sqrt{65}'),
      shows('Ta réponse vient de la somme des coordonnées de A et de B'),
      answers(VectorNorm, '\\sqrt{40}'),
      shows("Ta réponse est la distance de l'origine à B"),
      answers(VectorNorm, '5'),
      ends(),
    ],
  )

  testConversation(
    'a negative norm, then its square',
    () => <VectorNorm components={['3', '4']} triangle />,
    [
      answers(VectorNorm, '-5'),
      shows('une norme, une longueur, est positive'),
      answers(VectorNorm, '25'),
      shows('Tu as trouvé \\|\\vec v\\|^2 = 25'),
      answers(VectorNorm, '5'),
      ends(),
    ],
  )

  testConversation(
    'letters as components, which are not drawn: straight to the length of its arrow, without a figure',
    () => <VectorNorm components={['a', 'b']} />,
    [answers(VectorNorm, '1'), shows('à B\\left(a\\,;\\,b\\right)'), asks(CoordinatePythagoras)],
  )
})
