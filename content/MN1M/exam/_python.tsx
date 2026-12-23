import { Highlight } from '@learning/components'
import { defineQuestion, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { range } from 'es-toolkit'
import { dedent } from 'es-toolkit/string'

import { codeChoices, fmt, list, numbers, texChoices } from './_questions'

export const exactBinary = defineQuestion('exact-binary', {
  skill: 'python/floating-point',
  step: MultipleChoice,
  generate: (random) => ({
    numerator: random.sample([1, 3, 5, 7]),
    power: random.int(1, 4),
    seed: random.int(0, 6),
  }),
  render: (data) => {
    const { numerator, power, seed } = data

    const inexact = ['0.1', '0.2', '0.3', '0.6', '0.7', '0.9']
    return {
      prompt: () => <p>Lequel de ces nombres est représentable exactement en binaire{'\u202f'}?</p>,
      ...texChoices(
        fmt((numerator % 2 ** power) / 2 ** power),
        [...inexact.slice(seed), ...inexact.slice(0, seed)].filter((_, i) => i % 2 === 0),
      ),
    }
  },
})

export const vectorPower = defineQuestion('vector-power', {
  skill: 'python/numpy/elementwise',
  step: MultipleChoice,
  generate: (random) => ({
    a: random.int(1, 5),
    b: random.int(1, 5),
    c: random.int(1, 5),
    k: random.sample([2, 3]),
  }),
  render: (data) => {
    const { a, b, c, k } = data
    return {
      prompt: () => (
        <p>
          Que vaut{' '}
          <code>
            np.array({list([a, b, c])}) ** {k}
          </code>
          {'\u202f'}?
        </p>
      ),
      ...codeChoices(`array(${list([a ** k, b ** k, c ** k])})`, [
        `array(${list([a * k, b * k, c * k])})`,
        fmt(a ** k + b ** k + c ** k),
        'Une erreur',
      ]),
    }
  },
})

export const norm = defineQuestion('norm', {
  skill: 'python/numpy/norm',
  step: MultipleChoice,
  generate: (random) => {
    const [a, b] = random.sample([
      [3, 4],
      [6, 8],
      [5, 12],
      [8, 15],
    ])
    return { a, b }
  },
  render: (data) => {
    const { a, b } = data
    return {
      prompt: () => (
        <p>
          Que vaut <code>np.linalg.norm({list([a, b])})</code>
          {'\u202f'}?
        </p>
      ),
      ...numbers(Math.hypot(a, b), [a + b, a ** 2 + b ** 2, Math.abs(b - a)]),
    }
  },
})

export const linspace = defineQuestion('linspace', {
  skill: 'python/numpy/linspace',
  step: MultipleChoice,
  generate: (random) => ({
    start: random.int(0, 3),
    step: random.sample([0.25, 0.5, 1, 2]),
    n: random.int(3, 6),
  }),
  render: (data) => {
    const { start, step, n } = data

    const stop = start + step * (n - 1)
    const points = (count: number, dx: number) => range(count).map((i) => start + i * dx)
    return {
      prompt: () => (
        <p>
          Que vaut <code>np.linspace({`${start}, ${fmt(stop)}, ${n}`})</code>
          {'\u202f'}?
        </p>
      ),
      ...codeChoices(list(points(n, step)), [
        list(points(n, (stop - start) / n)),
        list(points(n - 1, step)),
        list(points(n, step).map((x) => x + step)),
      ]),
    }
  },
})

export const missingReturn = defineQuestion('missing-return', {
  skill: 'python/functions',
  step: MultipleChoice,
  generate: (random) => ({
    a: random.int(2, 6),
    b: random.int(1, 6),
    x: random.int(1, 5),
    returns: random.int(0, 2),
  }),
  render: (data) => {
    const { a, b, x, returns } = data

    const value = a * x + b
    return {
      prompt: () => (
        <>
          <p>Quel est le résultat du programme suivant{'\u202f'}?</p>
          <Highlight
            lang="python"
            code={dedent /* python */ `
              def f(x):
                  ${returns ? 'return ' : ''}${a} * x + ${b}

              f(${x})
            `}
          />
        </>
      ),
      ...codeChoices(returns ? fmt(value) : 'None', [
        returns ? 'None' : fmt(value),
        fmt(a * (x + b)),
        'Une erreur',
      ]),
    }
  },
})

export const segments = defineQuestion('segments', {
  skill: 'python/plotting',
  step: MultipleChoice,
  generate: (random) => ({ n: random.int(3, 8) }),
  render: (data) => {
    const { n } = data
    return {
      prompt: () => (
        <p>
          Combien de segments de droite sont tracés par <code>plt.plot(x, y)</code> si{' '}
          <code>x</code> et <code>y</code> contiennent {tex`${n}`} valeurs{'\u202f'}?
        </p>
      ),
      ...numbers(n - 1, [n, n + 1, n - 2]),
    }
  },
})
