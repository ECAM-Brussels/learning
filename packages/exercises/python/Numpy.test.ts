import { grade } from '@learning/core/testing'
import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { LinearCombination, VectorProduct, Vectorization } from './Numpy.step.tsx'

setDefaultTimeout(120_000)

describe('LinearCombination', () => {
  const question = {
    c: [2, -1] as [number, number],
    v: [
      [1, 2],
      [3, 4],
    ] as [number[], number[]],
  }

  test('a student who combines two NumPy arrays is right', async () => {
    const code = dedent /* python */ `
      import numpy as np

      2 * np.array([1, 2]) - np.array([3, 4])
    `
    expect(await grade(LinearCombination, question, { code })).toBe(true)
  })

  test('a student who combines lists rather than arrays is wrong', async () => {
    const code = dedent /* python */ `
      import numpy as np

      2 * [1, 2] - [3, 4]
    `
    expect(await grade(LinearCombination, question, { code })).toBe(false)
  })

  test('a student who types the result is wrong', async () => {
    const code = dedent /* python */ `
      import numpy as np

      np.array([-1, 0])
    `
    expect(await grade(LinearCombination, question, { code })).toBe(false)
  })
})

describe('VectorProduct', () => {
  const vectors = [
    [1, 2, 3],
    [4, 5, 6],
  ] as [number[], number[]]

  test('a student who computes the dot product with np.dot or @ is right', async () => {
    const question = { type: 'dot' as const, v: vectors }
    const dot = 'import numpy as np\nnp.dot(np.array([1, 2, 3]), np.array([4, 5, 6]))'
    const at = 'import numpy as np\nnp.array([1, 2, 3]) @ np.array([4, 5, 6])'
    expect(await grade(VectorProduct, question, { code: dot })).toBe(true)
    expect(await grade(VectorProduct, question, { code: at })).toBe(true)
    expect(await grade(VectorProduct, question, { code: 'import numpy as np\n32' })).toBe(false)
  })

  test('a student who computes the dot product where the cross product is asked is wrong', async () => {
    const question = { type: 'cross' as const, v: vectors }
    const cross = 'import numpy as np\nnp.cross([1, 2, 3], [4, 5, 6])'
    const dot = 'import numpy as np\nnp.dot([1, 2, 3], [4, 5, 6])'
    expect(await grade(VectorProduct, question, { code: cross })).toBe(true)
    expect(await grade(VectorProduct, question, { code: dot })).toBe(false)
  })
})

describe('Vectorization', () => {
  const question = { x: ['0', '1', '2'], fn: 'sin', latex: (x: string) => `\\sin(${x})` }

  test('a student who applies np.sin to the whole array is right', async () => {
    const code = 'import numpy as np\nnp.sin(np.array([0, 1, 2]))'
    expect(await grade(Vectorization, question, { code })).toBe(true)
  })

  test('a student who computes each coordinate apart is wrong, though the values are right', async () => {
    const code = 'import numpy as np\nnp.array([np.sin(0), np.sin(1), np.sin(2)])'
    expect(await grade(Vectorization, question, { code })).toBe(false)
  })
})
