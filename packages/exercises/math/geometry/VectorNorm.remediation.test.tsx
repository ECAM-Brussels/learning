import { MultipleChoice } from '@learning/core'
import { answers, asks, ends, shows, testConversation, testFeedback } from '@learning/core/testing'
import { describe } from 'bun:test'
import { AxisLength, RightAngleVertex } from './CoordinatePythagoras'
import { Pythagoras } from './Pythagoras'
import { VectorArrow, VectorFromPoints } from './VectorComponents'
import { VectorNorm } from './VectorNorm'

testFeedback(VectorFromPoints)
testFeedback(VectorArrow)

testFeedback(VectorNorm)

describe("VectorNorm's feedback", () => {
  testConversation(
    'components added: the triangle of the arrow, then which mistake it was',
    () => <VectorNorm components={['-2', '5']} />,
    [
      answers(VectorNorm, '3'),
      shows(
        "Appelons A l'origine et B l'extrémité de la flèche. Construisons le triangle rectangle d'hypoténuse AB",
      ),
      answers(RightAngleVertex, '-2 ; 0'),
      answers(AxisLength, '2'),
      answers(AxisLength, '5'),
      answers(Pythagoras, '\\sqrt{29}'),
      shows("C'est la norme de \\vec v"),
      answers(VectorNorm, '\\sqrt{29}'),
      asks(MultipleChoice, "Tu avais d'abord trouvé \\|\\vec v\\| = 3"),
      answers(MultipleChoice, "J'ai additionné les composantes au lieu de leurs carrés"),
      shows('Dessine la flèche et son triangle rectangle'),
      ends(),
    ],
  )

  testConversation(
    'not drawn: the student places the tip of the arrow first',
    () => <VectorNorm components={['-2', '5']} figure={false} />,
    [
      answers(VectorNorm, '6'),
      shows('Représentons \\vec v dans un repère'),
      answers(VectorArrow, '5 ; -2'),
      shows("Ni l'abscisse ni l'ordonnée de l'extrémité ne correspondent"),
      answers(VectorArrow, '-2 ; 5'),
      shows("Appelons A l'origine et B l'extrémité de la flèche"),
      answers(RightAngleVertex, '0 ; 5'),
      answers(AxisLength, '5'),
      answers(AxisLength, '2'),
      answers(Pythagoras, '\\sqrt{29}'),
      answers(VectorNorm, '\\sqrt{29}'),
      ends(),
    ],
  )

  testConversation(
    'A and B given, the norm of B: a wrong pick at the end',
    () => <VectorNorm A={['-1', '2']} B={['2', '6']} triangle />,
    [
      answers(VectorNorm, '\\sqrt{40}'),
      shows("Calculons les côtés de l'angle droit."),
      answers(AxisLength, '3'),
      answers(AxisLength, '4'),
      answers(Pythagoras, '5'),
      answers(VectorNorm, '5'),
      answers(MultipleChoice, "J'ai oublié la racine carrée"),
      shows("Non, c'était plutôt : « J'ai calculé la distance de l'origine à B »."),
      ends(),
    ],
  )

  testConversation(
    'a near miss with a hint, tried again',
    () => <VectorNorm components={['-3', '4']} />,
    [
      answers(VectorNorm, '-5'),
      shows('Une norme peut-elle être négative ?'),
      answers(VectorNorm, '5'),
      ends(),
    ],
  )
})

describe("VectorFromPoints's feedback", () => {
  testConversation(
    'subtracted the wrong way: tried again',
    () => <VectorFromPoints A={['1', '-2']} B={['4', '2']} />,
    [
      answers(VectorFromPoints, { attemptX: '-3', attemptY: '-4' }),
      shows('Pour aller de A à B, dans quel sens avance-t-on ?'),
      answers(VectorFromPoints, { attemptX: '3', attemptY: '4' }),
      ends(),
    ],
  )

  testConversation(
    'subtracted the wrong way twice: the arrow, then which mistake it was',
    () => <VectorFromPoints A={['1', '-2']} B={['4', '2']} />,
    [
      answers(VectorFromPoints, { attemptX: '-3', attemptY: '-4' }),
      answers(VectorFromPoints, { attemptX: '-3', attemptY: '-4' }),
      shows('Suis la flèche de A à B'),
      answers(VectorFromPoints, { attemptX: '3', attemptY: '4' }),
      asks(MultipleChoice, "Tu avais d'abord trouvé \\overrightarrow{AB}"),
      answers(MultipleChoice, "J'ai soustrait les coordonnées de B de celles de A"),
      shows('Dis-toi « arrivée moins départ » : les coordonnées de B moins celles de A'),
      ends(),
    ],
  )

  testConversation(
    'no mistake found: the arrow drawn, to follow',
    () => <VectorFromPoints A={['1', '-2']} B={['4', '2']} />,
    [
      answers(VectorFromPoints, { attemptX: '3', attemptY: '3' }),
      shows('Suis la flèche de A à B'),
      answers(VectorFromPoints, { attemptX: '3', attemptY: '4' }),
      ends(),
    ],
  )

  testConversation(
    'letters as coordinates: B minus A',
    () => <VectorFromPoints A={['a', 'b']} B={['c', 'd']} />,
    [
      answers(VectorFromPoints, { attemptX: '1', attemptY: '1' }),
      shows('sont les coordonnées de B moins celles de A'),
      answers(VectorFromPoints, { attemptX: 'c-a', attemptY: 'd-b' }),
      ends(),
    ],
  )
})
