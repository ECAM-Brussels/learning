import { answers, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { Expand } from './Expand'

describe("Expand's remediation", () => {
  testConversation(
    'a wrong expansion, said so, then asked again',
    () => <Expand expr="(x + 2)^2" />,
    [
      answers(Expand, 'x^2 + 4'),
      shows("Ton développement n'est pas correct."),
      answers(Expand, 'x^2 + 4x + 4'),
      ends(),
    ],
  )

  testConversation(
    'an answer left factored, said so, then asked again',
    () => <Expand expr="(x + 2)^2" />,
    [
      answers(Expand, '(x+2)(x+2)'),
      shows("Tu n'as pas entièrement développé ta réponse."),
      answers(Expand, '4 + 4x + x^2'),
      ends(),
    ],
  )
})
