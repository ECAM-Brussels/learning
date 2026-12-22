import { createQuestionBank, defineQuestion, server$, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'

const power = (k: number) => (k === 1 ? 'x' : `x^{${k}}`)

const powerRule = defineQuestion('doc/power-rule', {
  skill: 'analysis/derivatives',
  step: MultipleChoice,
  generate: (random) => ({ a: random.int(2, 10), n: random.int(2, 7) }),
  render: (data) => {
    const { a, n } = data
    return {
      prompt: (
        <p>
          Quelle est la dérivée de {tex`${a}x^{${n}}`}
          {'\u202f'}?
        </p>
      ),
      choices: {
        right: tex`${a * n}${power(n - 1)}`,
        exponent: tex`${a}${power(n - 1)}`,
        coefficient: tex`${a * n}x^{${n}}`,
        antiderivative: tex`\frac{${a}}{${n + 1}}x^{${n + 1}}`,
      },
      answer: 'right',
      shuffle: true,
    }
  },
})

/** The same question drawn on the server, which keeps its answer: its text is Markdown, with maths between `$`. */
const powerRuleOnServer = defineQuestion('doc/power-rule-on-server', {
  skill: 'analysis/derivatives',
  step: MultipleChoice,
  generate: (random) => ({ a: random.int(2, 10), n: random.int(2, 7) }),
  render: server$((data: { a: number; n: number }) => {
    const { a, n } = data
    return {
      markdown: true,
      prompt: `Quelle est la dérivée de $${a}x^{${n}}$\u202f?`,
      choices: {
        right: `$${a * n}${power(n - 1)}$`,
        exponent: `$${a}${power(n - 1)}$`,
        coefficient: `$${a * n}x^{${n}}$`,
        antiderivative: `$\\frac{${a}}{${n + 1}}x^{${n + 1}}$`,
      },
      answer: 'right',
    }
  }),
})

export const bank = createQuestionBank(powerRule)

const bankOnServer = createQuestionBank(powerRuleOnServer)

export const Practice = bank.Practice

export const PracticeOnServer = bankOnServer.Practice
