import { defineQuestion, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'

import { choices, nonZero, numbers } from './_questions'

export const secondDerivativeDual = defineQuestion('second-derivative-dual', {
  skill: 'numerical/automatic-differentiation/second-derivative',
  step: MultipleChoice,
  generate: (random) => ({ a: random.int(1, 3), n: random.int(2, 5) }),
  render: (data) => {
    const { a, n } = data
    return {
      prompt: () => (
        <p>
          Sachant que {tex`\epsilon^2 = \delta^2 = 0`}, que vaut le coefficient de{' '}
          {tex`\epsilon\delta`} dans {tex`(${a} + \epsilon + \delta)^${n}`}
          {'\u202f'}?
        </p>
      ),
      ...numbers(n * (n - 1) * a ** (n - 2), [
        n * a ** (n - 1),
        (n * (n - 1) * a ** (n - 2)) / 2,
        a ** n,
        n * (n + 1) * a ** (n - 2),
      ]),
    }
  },
})

export const newtonMinimum = defineQuestion('newton-minimum', {
  skill: 'numerical/optimisation/newton-raphson',
  step: MultipleChoice,
  generate: (random) => ({
    a: random.sample([1, 2]),
    b: nonZero(random, -6, 6),
    c: random.int(0, 6),
    x0: random.int(-2, 3),
  }),
  render: (data) => {
    const { a, b, c, x0 } = data
    return {
      prompt: () => (
        <p>
          En appliquant une itération de Newton-Raphson pour minimiser{' '}
          {tex`f(x) = ${a === 1 ? '' : a}x^2 ${b < 0 ? '-' : '+'} ${Math.abs(b)}x + ${c}`} en
          partant de {tex`x_0 = ${x0}`}, que vaut {tex`x_1`}
          {'\u202f'}?
        </p>
      ),
      ...numbers(-b / (2 * a), [-b / a, b / (2 * a), x0 - (2 * a * x0 + b)]),
    }
  },
})

export const gradientDescent = defineQuestion('gradient-descent', {
  skill: 'numerical/optimisation/gradient-descent',
  step: MultipleChoice,
  generate: (random) => ({
    a: random.sample([1, 2]),
    x0: nonZero(random, -3, 3),
    eta: random.sample([0.1, 0.25]),
  }),
  render: (data) => {
    const { a, x0, eta } = data
    return {
      prompt: () => (
        <p>
          En appliquant une itération de la descente de gradient à{' '}
          {tex`f(x) = ${a === 1 ? '' : a}x^2`} avec {tex`x_0 = ${x0}`} et {tex`\eta = ${eta}`}, que
          vaut {tex`x_1`}
          {'\u202f'}?
        </p>
      ),
      ...numbers(x0 - eta * 2 * a * x0, [
        x0 + eta * 2 * a * x0,
        x0 - eta * a * x0,
        x0 - 2 * a * x0,
      ]),
    }
  },
})

export const gradientDirection = defineQuestion('gradient-direction', {
  skill: 'numerical/optimisation/gradient-descent',
  step: MultipleChoice,
  generate: (random) => ({ positive: random.int(0, 2) }),
  render: (data) => {
    const { positive } = data
    return {
      prompt: () => (
        <p>
          Lors d'une descente de gradient, si {tex`f'(x_n) ${positive ? '>' : '<'} 0`}, où se situe{' '}
          {tex`x_{n+1}`} par rapport à {tex`x_n`}
          {'\u202f'}?
        </p>
      ),
      ...choices(positive ? 'left' : 'right', [positive ? 'right' : 'left', 'same'], (key) =>
        key === 'left' ? 'À gauche' : key === 'right' ? 'À droite' : 'Au même endroit',
      ),
    }
  },
})
