import { createDerivedStep, expr, tex, vector } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { randomInt, range, sample, shuffle } from 'es-toolkit'
import { VectorAnswer } from '../questions.shared'

// Each question's numbers are drawn by the function before it,
// given in the page as `generate={randomTranspose}`:
// they are saved with the answer, and restored on the next visit.
// `randomInt(a, b)` draws an integer from a to b - 1.

export const randomTranspose = () => {
  // The first and last components differ, so that the reversed choices differ from the right ones.
  const [a, c] = shuffle([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]).slice(0, 2)
  return { x: [a!, randomInt(-5, 6), c!] }
}

export const Transpose = createDerivedStep(
  MultipleChoice,
  { x: 'vector' },
  ({ x }) => {
    const reversed = vector([...x.components].reverse())
    return {
      prompt: (
        <p>
          What is {tex`\mathbf{x}^T`} for {tex`\mathbf{x}=${x}`}?
        </p>
      ),
      choices: {
        row: tex`${x.transpose()}`,
        reversedRow: tex`${reversed.transpose()}`,
        column: tex`${x}`,
        reversedColumn: tex`${reversed}`,
      },
      answer: 'row',
      shuffle: true,
    }
  },
  {
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        <p>Transposing turns the column into a row, and keeps the components in the same order:</p>
        {tex`
        \mathbf{x}^T=${ctx.data.x.transpose()}`}
      </>
    ),
  },
)

export const randomVectorSum = () => ({
  x: range(3).map(() => randomInt(-6, 7)),
  y: range(3).map(() => randomInt(-6, 7)),
})

export const VectorSum = createDerivedStep(
  VectorAnswer,
  { x: 'vector', y: 'vector' },
  ({ x, y }) => ({
    prompt: (
      <p>
        Compute the sum of {tex`\mathbf{x}=${x}`} and {tex`\mathbf{y}=${y}`}.
      </p>
    ),
    label: '\\mathbf{x}+\\mathbf{y}',
    answer: x.add(y),
  }),
  {
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        {tex`
        \mathbf{x}+\mathbf{y}=${ctx.data.x}+${ctx.data.y}=${ctx.data.x.add(ctx.data.y)}`}
      </>
    ),
  },
)

export const randomVectorDifference = () => ({
  x: range(3).map(() => randomInt(-6, 7)),
  y: range(3).map(() => randomInt(-6, 7)),
})

export const VectorDifference = createDerivedStep(
  VectorAnswer,
  { x: 'vector', y: 'vector' },
  ({ x, y }) => ({
    prompt: (
      <p>
        Compute the difference of {tex`\mathbf{x}=${x}`} and {tex`\mathbf{y}=${y}`}.
      </p>
    ),
    label: '\\mathbf{x}-\\mathbf{y}',
    answer: x.subtract(y),
  }),
  {
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        {tex`
        \mathbf{x}-\mathbf{y}=${ctx.data.x}-${ctx.data.y}=${ctx.data.x.subtract(ctx.data.y)}`}
      </>
    ),
  },
)

export const randomScalarMultiple = () => ({
  x: range(3).map(() => randomInt(-5, 6)),
  alpha: sample([-4, -3, -2, 2, 3, 4]),
})

export const ScalarMultiple = createDerivedStep(
  VectorAnswer,
  { x: 'vector', alpha: 'number' },
  ({ x, alpha }) => {
    const multiple = expr('a\\mathbf{x}').subs({ a: alpha })
    return {
      prompt: (
        <p>
          Compute {tex`${multiple}`} for {tex`\mathbf{x}=${x}`}.
        </p>
      ),
      label: multiple,
      answer: x.scale(alpha),
    }
  },
  {
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        {tex`
        ${expr('a\\mathbf{x}').subs({ a: ctx.data.alpha })}=${ctx.data.alpha}${ctx.data.x}=${ctx.data.x.scale(ctx.data.alpha)}`}
      </>
    ),
  },
)

export const randomLinearCombination2D = () => ({
  x: range(2).map(() => randomInt(-4, 5)),
  y: range(2).map(() => randomInt(-4, 5)),
  alpha: sample([-3, -2, -1, 1, 2, 3]),
  beta: sample([-3, -2, -1, 1, 2, 3]),
})

export const randomLinearCombination3D = () => ({
  x: range(3).map(() => randomInt(-4, 5)),
  y: range(3).map(() => randomInt(-4, 5)),
  alpha: sample([-3, -2, -1, 1, 2, 3]),
  beta: sample([-3, -2, -1, 1, 2, 3]),
})

export const LinearCombination = createDerivedStep(
  VectorAnswer,
  { x: 'vector', y: 'vector', alpha: 'number', beta: 'number' },
  ({ x, y, alpha, beta }) => {
    const combination = expr('a\\mathbf{x} + b\\mathbf{y}').subs({ a: alpha, b: beta })
    return {
      prompt: (
        <p>
          Compute {tex`${combination}`} for {tex`\mathbf{x}=${x}`} and {tex`\mathbf{y}=${y}`}.
        </p>
      ),
      label: combination,
      answer: x.scale(alpha).add(y.scale(beta)),
    }
  },
  {
    feedback: (ctx) => {
      const combination = () =>
        expr('a\\mathbf{x} + b\\mathbf{y}').subs({ a: ctx.data.alpha, b: ctx.data.beta })
      const ax = () => ctx.data.x.scale(ctx.data.alpha)
      const by = () => ctx.data.y.scale(ctx.data.beta)
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          {tex`
          ${combination()}=${ax()}+${by()}=${ax().add(by())}`}
        </>
      )
    },
  },
)
