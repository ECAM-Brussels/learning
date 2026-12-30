import { answers, conversation, ends, refuses } from '@learning/core/testing'
import { test } from 'bun:test'
import { CommonFactor } from './CommonFactor.step'

test(
  '0, a factor of no term, is refused before it is graded',
  conversation(
    () => <CommonFactor expr="6x^2 + 4x" />,
    [
      refuses(CommonFactor, '0', { because: "0 n'est un facteur d'aucun terme." }),
      answers(CommonFactor, '2x'),
      ends(),
    ],
  ),
)
