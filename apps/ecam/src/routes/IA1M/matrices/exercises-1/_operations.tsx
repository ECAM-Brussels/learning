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
          What is {tex`\vec{x}^T`} for{' '}
          {tex`\vec{x}=\begin{pmatrix}${x.join(' \\\\ ')}\end{pmatrix}`}?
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
    name: 'IA1M/vectors/transpose',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        <p>Transposing turns the column into a row, and keeps the components in the same order:</p>
        {tex`
        \vec{x}^T=\begin{pmatrix}${ctx.data.x.join(' & ')}\end{pmatrix}`}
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
        Compute the sum of {tex`\vec{x}=${x}`} and {tex`\vec{y}=${y}`}.
      </p>
    ),
    label: '\\vec{x}+\\vec{y}',
    answer: x.add(y),
  }),
  {
    name: 'IA1M/vectors/sum',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        {tex`
        \vec{x}+\vec{y}=${ctx.data.x}+${ctx.data.y}=${ctx.data.x.add(ctx.data.y)}`}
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
        Compute the difference of {tex`\vec{x}=${x}`} and {tex`\vec{y}=${y}`}.
      </p>
    ),
    label: '\\vec{x}-\\vec{y}',
    answer: x.subtract(y),
  }),
  {
    name: 'IA1M/vectors/difference',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        {tex`
        \vec{x}-\vec{y}=${ctx.data.x}-${ctx.data.y}=${ctx.data.x.subtract(ctx.data.y)}`}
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
          Compute {tex`${coefficient(alpha)}\vec{x}`} for {tex`\vec{x}=${x}`}.
        </p>
      ),
      label: `${coefficient(alpha)}\\vec{x}`,
      answer: x.scale(alpha),
    }
  },
  {
    name: 'IA1M/vectors/scalar-multiple',
    feedback: (ctx) => {
      // 1x is written x, and -1x is written -x.
      const coefficient = (c: number) => (c === 1 ? '' : c === -1 ? '-' : c)
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          {tex`
          ${coefficient(ctx.data.alpha)}\vec{x}=${coefficient(ctx.data.alpha)}${ctx.data.x}=${ctx.data.x.scale(ctx.data.alpha)}`}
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
    const combination = `${coefficient(alpha)}\\vec{x}${beta > 0 ? '+' : ''}${coefficient(beta)}\\vec{y}`
    return {
      prompt: (
        <p>
          Compute {tex`${combination}`} for {tex`\vec{x}=${x}`} and {tex`\vec{y}=${y}`}.
        </p>
      ),
      label: combination,
      answer: x.scale(alpha).add(y.scale(beta)),
    }
  },
  {
    name: 'IA1M/vectors/linear-combination',
    feedback: (ctx) => {
      // 1x is written x, and -1x is written -x.
      const coefficient = (c: number) => (c === 1 ? '' : c === -1 ? '-' : c)
      const ax = () => ctx.data.x.scale(ctx.data.alpha)
      const by = () => ctx.data.y.scale(ctx.data.beta)
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          {tex`
          ${coefficient(ctx.data.alpha)}\vec{x}${ctx.data.beta > 0 ? '+' : ''}${coefficient(ctx.data.beta)}\vec{y}
          =${ax()}+${by()}=${ax().add(by())}`}
        </>
      )
    },
  },
)
