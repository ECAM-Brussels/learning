import { answers, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { WhichMistake } from '../../WhichMistake'
import { AxisLength, CoordinatePythagoras } from './CoordinatePythagoras'
import { VectorArrow, VectorFromPoints } from './VectorComponents'
import { VectorNorm } from './VectorNorm'

describe("VectorNorm's feedback", () => {
  testConversation(
    'components added with their sign: the length of the arrow',
    () => <VectorNorm components={['-2', '5']} />,
    [
      answers(VectorNorm, '3'),
      shows('Pas tout à fait.'),
      answers(WhichMistake, 'lengths'),
      shows("Tracée depuis l'origine, la flèche de \\vec v va de A"),
      answers(CoordinatePythagoras, '\\sqrt{29}'),
      shows('Cette longueur est la norme de \\vec v'),
      answers(VectorNorm, '\\sqrt{29}'),
      ends(),
    ],
  )

  testConversation(
    'no mistake found, not drawn: the student places the tip of the arrow first',
    () => <VectorNorm components={['-2', '5']} figure={false} />,
    [
      answers(VectorNorm, '6'),
      shows('Pas tout à fait. Représentons \\vec v dans un repère'),
      answers(VectorArrow, '5 ; -2'),
      shows("ni l'abscisse ni l'ordonnée de l'extrémité ne correspondent"),
      answers(VectorArrow, '-2 ; 4'),
      shows("l'ordonnée de l'extrémité ne correspond pas à la seconde composante"),
      answers(VectorArrow, '-2 ; 5'),
      shows("Tracée depuis l'origine"),
      answers(CoordinatePythagoras, '\\sqrt{29}'),
      answers(VectorNorm, '\\sqrt{29}'),
      ends(),
    ],
  )

  testConversation(
    'coordinates of A and B added, a side wrong: the sides of the triangle',
    () => <VectorNorm A={['-1', '2']} B={['2', '6']} />,
    [
      answers(VectorNorm, '\\sqrt{65}'),
      answers(WhichMistake, 'side'),
      shows("La flèche de \\overrightarrow{AB} est l'hypoténuse du triangle ABC"),
      answers(AxisLength, '3'),
      answers(AxisLength, '4'),
      shows('Avec ces côtés, calcule à nouveau la norme de \\overrightarrow{AB}'),
      answers(VectorNorm, '5'),
      ends(),
    ],
  )

  testConversation(
    'the norm of B, a point taken for the vector: its components first',
    () => <VectorNorm A={['-1', '2']} B={['2', '6']} />,
    [
      answers(VectorNorm, '\\sqrt{40}'),
      answers(WhichMistake, 'originB'),
      shows("Calculons d'abord les composantes de \\overrightarrow{AB}"),
      answers(VectorFromPoints, { x: '2', y: '6' }),
      shows('Pas tout à fait.'),
      answers(WhichMistake, 'sum'),
      shows('Non : en additionnant les coordonnées de A et de B, tu aurais trouvé'),
      shows('Les composantes de \\overrightarrow{AB} disent comment aller de A à B'),
      answers(VectorFromPoints, { x: '3', y: '4' }),
      shows('Calcule maintenant la norme de \\overrightarrow{AB} à partir de ses composantes'),
      answers(VectorNorm, '5'),
      ends(),
    ],
  )

  testConversation(
    'a component squared as a negative number: the sides of the arrow',
    () => <VectorNorm components={['-3', '4']} />,
    [
      answers(VectorNorm, '\\sqrt{7}'),
      shows('Pas tout à fait.'),
      answers(WhichMistake, 'side'),
      shows("Tracée depuis l'origine, la flèche de \\vec v va de A"),
      answers(AxisLength, '3'),
      answers(AxisLength, '4'),
      answers(VectorNorm, '5'),
      ends(),
    ],
  )
})

describe("VectorFromPoints's feedback", () => {
  testConversation(
    'subtracted the wrong way',
    () => <VectorFromPoints A={['1', '-2']} B={['4', '2']} />,
    [
      answers(VectorFromPoints, { x: '-3', y: '-4' }),
      shows('Presque !'),
      answers(WhichMistake, 'reversed'),
      shows('Corrige alors ta réponse'),
      answers(VectorFromPoints, { x: '3', y: '4' }),
      ends(),
    ],
  )

  testConversation(
    'no mistake found: what the components mean, with the arrow drawn',
    () => <VectorFromPoints A={['1', '-2']} B={['4', '2']} />,
    [
      answers(VectorFromPoints, { x: '3', y: '3' }),
      shows('Pas tout à fait. Les composantes de \\overrightarrow{AB} disent comment aller'),
      answers(VectorFromPoints, { x: '3', y: '4' }),
      ends(),
    ],
  )
})
