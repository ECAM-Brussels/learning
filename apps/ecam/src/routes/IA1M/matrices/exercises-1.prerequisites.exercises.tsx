import { createDerivedStep, Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { Simple } from '@learning/exercises/math/Simple'
import { randomInt, range, sample, sum } from 'es-toolkit'
import * as v from 'valibot'
import { VectorAnswer } from './questions.shared'

// Prerequisites: calculations already covered in Calculus, which students should master.
// Each question's numbers are drawn by the function before it, given as `data={randomVectorSum}`:
// they are saved with the answer, and restored on the next visit.
// `randomInt(a, b)` draws an integer from a to b - 1.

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

export const randomDotProduct2D = () => {
  return { x: range(2).map(() => randomInt(-6, 7)), y: range(2).map(() => randomInt(-6, 7)) }
}

export const randomDotProduct = () => {
  const n = randomInt(3, 5)
  return { x: range(n).map(() => randomInt(-6, 7)), y: range(n).map(() => randomInt(-6, 7)) }
}

export const DotProduct = createDerivedStep(
  Simple,
  { x: 'vector', y: 'vector' },
  (data) => ({
    prompt: (
      <p>
        Compute the dot product of {tex`\vec{x}=${data.x}`} and {tex`\vec{y}=${data.y}`}.
      </p>
    ),
    label: '\\vec{x}^T\\vec{y} =',
    grade: (attempt) => attempt.isEqual(data.x.dot(data.y)),
  }),
  {
    name: 'IA1M/vectors/dot-product',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite:'}</p>
        {tex`
        \vec{x}^T\vec{y}=${ctx.data.x.dot(ctx.data.y).expanded()}=${ctx.data.x.dot(ctx.data.y)}`}
      </>
    ),
  },
)

export const randomSquaredNorm = () => ({ x: range(3).map(() => randomInt(-6, 7)) })

export const SquaredNorm = createDerivedStep(
  Simple,
  { x: 'vector' },
  (data) => ({
    prompt: <p>Compute the squared norm of {tex`\vec{x}=${data.x}`}.</p>,
    label: '||\\vec{x}||^2 =',
    grade: (attempt) => attempt.isEqual(data.x.dot(data.x)),
  }),
  {
    name: 'IA1M/vectors/squared-norm',
    feedback: (ctx) => (
      <>
        <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
        {tex`
        ||\vec{x}||^2=\vec{x}^T\vec{x}=${ctx.data.x.dot(ctx.data.x).expanded()}=${ctx.data.x.dot(ctx.data.x)}`}
      </>
    ),
  },
)

export const randomOrthogonal = () => {
  const isOrthogonal = randomInt(0, 2) === 1
  const x = range(3).map(() => randomInt(-3, 4))
  if (!x.some((c) => c !== 0)) x[0] = 1
  // Not orthogonal, but only just: the dot product must be computed to tell.
  for (;;) {
    const y = range(3).map(() => randomInt(-3, 4))
    const xy = sum(x.map((c, i) => c * y[i]!))
    if (!y.some((c) => c !== 0)) continue
    if (isOrthogonal ? xy === 0 : xy !== 0 && Math.abs(xy) <= 3) return { x, y }
  }
}

export const Orthogonal = createDerivedStep(
  MultipleChoice,
  { x: 'vector', y: 'vector' },
  ({ x, y }) => ({
    prompt: (
      <p>
        Are {tex`\vec{x}=${x}`} and {tex`\vec{y}=${y}`} orthogonal?
      </p>
    ),
    choices: { orthogonal: 'Orthogonal', notOrthogonal: 'Not orthogonal' },
    answer: x.dot(y).N() === 0 ? 'orthogonal' : 'notOrthogonal',
    shuffle: true,
  }),
  {
    name: 'IA1M/vectors/orthogonal',
    feedback: (ctx) => {
      const value = () => ctx.data.x.dot(ctx.data.y).N()
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          {tex`
          \vec{x}^T\vec{y}=${ctx.data.x.dot(ctx.data.y).expanded()}=${value()}`}
          <p>So the vectors are {value() === 0 ? 'orthogonal' : 'not orthogonal'}.</p>
        </>
      )
    },
  },
)

export const randomMissingComponent = () => {
  for (;;) {
    const [a, b, d, e] = range(4).map(() => randomInt(-4, 5)) as [number, number, number, number]
    const c = sample([-2, -1, 1, 2])
    const t = -(a * d + b * e) / c
    if (Number.isInteger(t) && Math.abs(t) <= 10) return { x: [a, b, c], y: [d, e] }
  }
}

/** x and the first two components of y; the third, t, makes them orthogonal. */
export const MissingComponent = createDerivedStep(
  Simple,
  { x: 'vector', y: v.array(v.number()) },
  (data) => ({
    prompt: (
      <p>
        For which {tex`t`} are {tex`\vec{x}=${data.x}`} and{' '}
        {tex`\vec{y}=\begin{pmatrix}${data.y[0]}\\${data.y[1]}\\t\end{pmatrix}`} orthogonal?
      </p>
    ),
    label: 't =',
    grade: (attempt) => {
      const [a, b, c] = data.x.N()
      const [d, e] = data.y
      return attempt.isEqual(-(a! * d! + b! * e!) / c!)
    },
  }),
  {
    name: 'IA1M/vectors/missing-component',
    feedback: (ctx) => {
      const t = () => {
        const [a, b, c] = ctx.data.x.N()
        const [d, e] = ctx.data.y
        return -(a! * d! + b! * e!) / c! || 0
      }
      return (
        <>
          <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
          <p>They are orthogonal when</p>
          {tex`
          \vec{x}^T\vec{y}=${ctx.data.x.dot([...ctx.data.y, 't']).expanded()}=0`}
          <p>that is when</p>
          {tex`
          t=${t()}`}
        </>
      )
    },
  },
)

export const Prerequisites = () => (
  <Sequence id="IA1M-session-1-prerequisites">
    <VectorSum data={randomVectorSum} />
    <VectorDifference data={randomVectorDifference} />
    <ScalarMultiple data={randomScalarMultiple} />
    <LinearCombination data={randomLinearCombination2D} />
    <LinearCombination data={randomLinearCombination3D} />
    <DotProduct data={randomDotProduct2D} />
    <DotProduct data={randomDotProduct} />
    <Orthogonal data={randomOrthogonal} />
    <MissingComponent data={randomMissingComponent} />
    <SquaredNorm data={randomSquaredNorm} />
  </Sequence>
)
