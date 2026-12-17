import { answers, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { CompleteSquare } from './CompleteSquare'
import { Expand } from './Expand'
import { MakeSquaredBinomial } from './MakeSquaredBinomial'

describe("CompleteSquare's remediation", () => {
  testConversation('the completed square, at once', () => <CompleteSquare expr="x^2 - 6x + 2" />, [
    answers(CompleteSquare, '(x - 3)^2 - 7'),
    shows('Parfait'),
    ends(),
  ])

  testConversation(
    'the polynomial copied: the goal recalled, then tried again',
    () => <CompleteSquare expr="x^2 - 6x + 2" />,
    [
      answers(CompleteSquare, 'x^2 - 6x + 2'),
      shows("L'objectif de l'exercice"),
      answers(CompleteSquare, '(x - 3)^2 - 7'),
      ends(),
    ],
  )

  testConversation(
    'a wrong leading coefficient, with a hint to factor it out',
    () => <CompleteSquare expr="2(x - 1)^2 + 3" />,
    [
      answers(CompleteSquare, '(x - 1)^2 + 3'),
      shows("Le coefficient de x^2 n'est pas correct"),
      shows('mettre en évidence'),
      answers(CompleteSquare, '2(x - 1)^2 + 3'),
      ends(),
    ],
  )

  testConversation(
    'a wrong remarkable identity: which term completes it, then tried again',
    () => <CompleteSquare expr="x^2 - 6x + 2" />,
    [
      answers(CompleteSquare, '(x - 6)^2 - 34'),
      shows("Ton produit remarquable n'est pas correct."),
      answers(MakeSquaredBinomial, '9'),
      shows('Super, tu as trouvé le bon produit remarquable'),
      answers(CompleteSquare, '(x - 3)^2 - 7'),
      ends(),
    ],
  )

  testConversation(
    'a wrong remarkable identity when a is not 1: factor a out first',
    () => <CompleteSquare expr="2(x - 1)^2 + 3" />,
    [
      answers(CompleteSquare, '2(x - 2)^2 - 3'),
      shows("il faut d'abord mettre en évidence le facteur"),
      answers(MakeSquaredBinomial, '1'),
      answers(CompleteSquare, '2(x - 1)^2 + 3'),
      ends(),
    ],
  )

  testConversation(
    'a wrong constant term: the answer expanded, to compare',
    () => <CompleteSquare expr="x^2 - 6x + 2" />,
    [
      answers(CompleteSquare, '(x - 3)^2 + 2'),
      shows('mais pas le terme constant'),
      answers(Expand, 'x^2 - 6x + 11'),
      shows("n'a pas le même terme constant"),
      answers(CompleteSquare, '(x - 3)^2 - 7'),
      ends(),
    ],
  )
})
