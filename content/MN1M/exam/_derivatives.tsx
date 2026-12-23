import { defineQuestion, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'

import { dual, nonZero, numbers, texChoices } from './_questions'

export const secant = defineQuestion('secant', {
  skill: 'numerical/finite-differences/secant',
  step: MultipleChoice,
  generate: (random) => {
    const a = random.int(-3, 4)
    return { a, b: a + random.int(1, 4) }
  },
  render: (data) => {
    const { a, b } = data
    return {
      prompt: () => (
        <p>
          Que vaut la pente de la sécante à {tex`f(x) = x^2`} en {tex`x = ${a}`} et {tex`x = ${b}`}
          {'\u202f'}?
        </p>
      ),
      ...numbers(a + b, [b ** 2 - a ** 2, (a + b) / 2, 2 * b, b - a, a ** 2 + b ** 2, 2 * a]),
    }
  },
})

export const differenceQuotient = defineQuestion('difference-quotient', {
  skill: 'numerical/finite-differences/difference-quotient',
  step: MultipleChoice,
  generate: (random) => ({
    a: random.int(1, 5),
    h: random.sample([0.1, 0.5, 1]),
    central: random.int(0, 2),
  }),
  render: (data) => {
    const { a, h, central } = data
    return {
      prompt: () => (
        <p>
          Pour {tex`f(x) = x^2`}, {tex`a = ${a}`} et {tex`h = ${h}`}, que vaut le quotient
          différentiel {central ? 'central' : 'avant'}{' '}
          {central
            ? tex`\displaystyle \frac{f(a+h) - f(a-h)}{2h}`
            : tex`\displaystyle \frac{f(a+h) - f(a)}{h}`}
          {'\u202f'}?
        </p>
      ),
      ...numbers(central ? 2 * a : 2 * a + h, [
        central ? 2 * a + h : 2 * a,
        2 * a - h,
        2 * a + 2 * h,
        a ** 2,
      ]),
    }
  },
})

export const dualProduct = defineQuestion('dual-product', {
  skill: 'numerical/automatic-differentiation/dual-numbers',
  step: MultipleChoice,
  generate: (random) => ({
    a: random.int(1, 5),
    b: nonZero(random, -3, 3),
    c: random.int(1, 5),
    d: nonZero(random, -3, 3),
  }),
  render: (data) => {
    const { a, b, c, d } = data
    return {
      prompt: () => (
        <p>
          Que vaut {tex`(${dual(a, b)})(${dual(c, d)})`} après simplification{'\u202f'}?
        </p>
      ),
      ...texChoices(dual(a * c, a * d + b * c), [
        dual(a * c, b * d),
        dual(a * c, a * d - b * c),
        dual(a * c + b * d, a * d + b * c),
      ]),
    }
  },
})

export const tangent = defineQuestion('tangent', {
  skill: 'numerical/automatic-differentiation/tangent',
  step: MultipleChoice,
  generate: (random) => ({
    a: random.int(1, 4),
    value: random.int(1, 10),
    slope: nonZero(random, -9, 9),
  }),
  render: (data) => {
    const { a, value, slope } = data
    return {
      prompt: () => (
        <p>
          Le code <code>f({a} + epsilon)</code> affiche <code>{dual(value, slope, 'ε')}</code>.
          Quelle est l'équation de la tangente au graphe de {tex`f`} en {tex`x = ${a}`}
          {'\u202f'}?
        </p>
      ),
      ...texChoices(`y = ${slope}(x - ${a}) + ${value}`, [
        `y = ${value}(x - ${a}) + ${slope}`,
        `y = ${slope}x + ${value}`,
        `y = ${slope}(x + ${a}) + ${value}`,
      ]),
    }
  },
})

export const newtonRoot = defineQuestion('newton-root', {
  skill: 'numerical/newton-raphson',
  step: MultipleChoice,
  generate: (random) => ({ x0: random.sample([1, 2, 4]), c: random.sample([2, 3, 5, 6, 7]) }),
  render: (data) => {
    const { x0, c } = data

    const step = (x0 ** 2 - c) / (2 * x0)
    return {
      prompt: () => (
        <p>
          En appliquant une itération de Newton-Raphson à {tex`f(x) = x^2 - ${c}`} en partant de{' '}
          {tex`x_0 = ${x0}`}, que vaut {tex`x_1`}
          {'\u202f'}?
        </p>
      ),
      ...numbers(x0 - step, [x0 + step, x0 - 2 * step, x0 - (x0 ** 2 - c)]),
    }
  },
})
