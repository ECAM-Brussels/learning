import { Highlight } from '@learning/components'
import { defineQuestion, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { range, sumBy } from 'es-toolkit'
import { dedent } from 'es-toolkit/string'

import { choices, codeChoices, fmt, list, numbers } from './_questions'

export const midpoints = defineQuestion('midpoints', {
  skill: 'numerical/integration/partition',
  step: MultipleChoice,
  generate: (random) => ({
    a: random.int(0, 3),
    dx: random.sample([0.5, 1, 2]),
    n: random.int(2, 5),
  }),
  render: (data) => {
    const { a, dx, n } = data

    const left = range(n).map((i) => a + i * dx)
    return {
      prompt: () => (
        <p>
          Quels sont les points milieux d'une partition de {tex`[${a}, ${fmt(a + n * dx)}]`} en{' '}
          {tex`${n}`} sous-intervalles{'\u202f'}?
        </p>
      ),
      ...codeChoices(list(left.map((x) => x + dx / 2)), [
        list(left),
        list(left.map((x) => x + dx)),
        list(left.map((x) => x + dx / n)),
      ]),
    }
  },
})

export const integrationRule = defineQuestion('integration-rule', {
  step: MultipleChoice,
  generate: (random) => ({
    b: random.sample([2, 4]),
    n: random.int(1, 3),
    trapezoid: random.int(0, 2),
  }),
  skill: (data) =>
    data.trapezoid ? 'numerical/integration/trapezoid' : 'numerical/integration/midpoint',
  render: (data) => {
    const { b, n, trapezoid } = data

    const dx = b / n
    const f = (x: number) => x ** 2
    const left = range(n).map((i) => i * dx)
    const sum = (g: (x: number) => number) => sumBy(left, (x) => g(x) * dx)
    const midpoint = sum((x) => f(x + dx / 2))
    const trapezes = sum((x) => (f(x) + f(x + dx)) / 2)
    return {
      prompt: () => (
        <p>
          Avec la {trapezoid ? 'règle des trapèzes' : 'méthode du point milieu'} et {tex`${n}`}{' '}
          sous-intervalle{n > 1 ? 's' : ''}, que vaut l'approximation de{' '}
          {tex`\int_0^${b} x^2 \, \mathrm{d}x`}
          {'\u202f'}?
        </p>
      ),
      ...numbers(trapezoid ? trapezes : midpoint, [
        trapezoid ? midpoint : trapezes,
        sum(f),
        sum((x) => f(x + dx)),
      ]),
    }
  },
})

export const integrationCode = defineQuestion('integration-code', {
  step: MultipleChoice,
  generate: (random) => ({ method: random.int(0, 3) }),
  skill: (data) =>
    (
      [
        'numerical/integration/midpoint',
        'numerical/integration/trapezoid',
        'numerical/integration/simpson',
      ] as const
    )[data.method]!,
  render: (data) => {
    const { method } = data

    const code = [
      'f(x + dx / 2)',
      '(f(x) + f(x + dx)) / 2',
      '(f(x) + 4 * f(x + dx / 2) + f(x + dx)) / 6',
    ][method]
    return {
      prompt: () => (
        <>
          <p>Quelle méthode d'intégration est utilisée dans le code suivant{'\u202f'}?</p>
          <Highlight
            lang="python"
            code={dedent /* python */ `
              x, dx = np.linspace(a, b, n, endpoint=False, retstep=True)
              y = ${code}
              np.sum(y * dx)
            `}
          />
        </>
      ),
      ...choices(
        String(method),
        ['0', '1', '2'],
        (key) => ['Règle du point milieu', 'Règle des trapèzes', 'Règle de Simpson'][Number(key)],
      ),
    }
  },
})
