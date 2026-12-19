import { createDerivedStep, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { randomInt, range, sample, shuffle } from 'es-toolkit'
import * as v from 'valibot'
import { VectorAnswer } from '../questions.shared'

// Each question's numbers are drawn by the function before it,
// given in the page as `data={randomTranspose}`:
// they are saved with the answer, and restored on the next visit.
// `randomInt(a, b)` draws an integer from a to b - 1.

export const randomTranspose = () => {
  // The first and last components differ, so that the reversed choices differ from the right ones.
  const [a, c] = shuffle([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]).slice(0, 2)
  return { x: [a!, randomInt(-5, 6), c!] }
}

export const Transpose = createDerivedStep(
  MultipleChoice,
  { x: v.array(v.number()) },
  ({ x }) => {
    const row = (cs: number[]) => tex`\begin{pmatrix}${cs.join(' & ')}\end{pmatrix}`
    const column = (cs: number[]) => tex`\begin{pmatrix}${cs.join(' \\\\ ')}\end{pmatrix}`
    const reversed = [...x].reverse()
    return {
      prompt: (
        <p>
          What is {tex`\mathbf{x}^T`} for{' '}
          {tex`\mathbf{x}=\begin{pmatrix}${x.join(' \\\\ ')}\end{pmatrix}`}?
        </p>
      ),
      choices: {
        row: row(x),
        reversedRow: row(reversed),
        column: column(x),
        reversedColumn: column(reversed),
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
        \mathbf{x}^T=\begin{pmatrix}${ctx.data.x.join(' & ')}\end{pmatrix}`}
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
    // 1x is written x, and -1x is written -x.
    const coefficient = (c: number) => (c === 1 ? '' : c === -1 ? '-' : c)
    return {
      prompt: (
        <p>
          Compute {tex`${coefficient(alpha)}\mathbf{x}`} for {tex`\mathbf{x}=${x}`}.
        </p>
      ),
      label: `${coefficient(alpha)}\\mathbf{x}`,
      answer: x.scale(alpha),
    }
  },
  {
    feedback: (ctx) => {
      // 1x is written x, and -1x is written -x.
      const coefficient = (c: number) => (c === 1 ? '' : c === -1 ? '-' : c)
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          {tex`
          ${coefficient(ctx.data.alpha)}\mathbf{x}=${coefficient(ctx.data.alpha)}${ctx.data.x}=${ctx.data.x.scale(ctx.data.alpha)}`}
        </>
      )
    },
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
    // 1x is written x, and -1x is written -x.
    const coefficient = (c: number) => (c === 1 ? '' : c === -1 ? '-' : c)
    const combination = `${coefficient(alpha)}\\mathbf{x}${beta > 0 ? '+' : ''}${coefficient(beta)}\\mathbf{y}`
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
      // 1x is written x, and -1x is written -x.
      const coefficient = (c: number) => (c === 1 ? '' : c === -1 ? '-' : c)
      const ax = () => ctx.data.x.scale(ctx.data.alpha)
      const by = () => ctx.data.y.scale(ctx.data.beta)
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          {tex`
          ${coefficient(ctx.data.alpha)}\mathbf{x}${ctx.data.beta > 0 ? '+' : ''}${coefficient(ctx.data.beta)}\mathbf{y}
          =${ax()}+${by()}=${ax().add(by())}`}
        </>
      )
    },
  },
)
