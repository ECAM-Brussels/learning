import { grade } from '@learning/core/testing'
import { describe, expect, test } from 'bun:test'
import { DualMultiplication, FunctionExtension } from './DualNumbers'

describe('DualMultiplication', () => {
  const question = { z1: '1 + 3 \\epsilon', z2: '2 - 4 \\epsilon' }

  test('a student who expands and drops ε² is right', async () => {
    expect(await grade(DualMultiplication, question, { attempt: '2 + 2\\epsilon' })).toBe(true)
  })

  test('a student who keeps the ε² term is wrong', async () => {
    expect(
      await grade(DualMultiplication, question, { attempt: '2 + 2\\epsilon - 12\\epsilon^2' }),
    ).toBe(false)
  })

  test('a student who multiplies only the real parts is wrong', async () => {
    expect(await grade(DualMultiplication, question, { attempt: '2' })).toBe(false)
  })
})

describe('FunctionExtension', () => {
  test('f(a + bε) is f(a) + f′(a) b ε, left exact', async () => {
    expect(
      await grade(FunctionExtension, { expr: 'x^2', a: 2, b: 3 }, { attempt: '4 + 12\\epsilon' }),
    ).toBe(true)
    expect(
      await grade(
        FunctionExtension,
        { expr: '\\sin(x)', a: 2, b: 1 },
        { attempt: '\\sin(2) + \\cos(2)\\epsilon' },
      ),
    ).toBe(true)
    expect(
      await grade(FunctionExtension, { expr: 'e^x', a: 1, b: -1 }, { attempt: 'e - e\\epsilon' }),
    ).toBe(true)
  })

  test('a student who forgets to multiply the derivative by b is wrong', async () => {
    expect(
      await grade(FunctionExtension, { expr: 'x^2', a: 2, b: 3 }, { attempt: '4 + 4\\epsilon' }),
    ).toBe(false)
  })
})
