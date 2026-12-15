import { grade } from '@learning/core/testing'
import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { Calculator, getRep } from './Calculator'

// Pyodide takes seconds to load on the first run.
setDefaultTimeout(120_000)

describe('Calculator', () => {
  test('a student who has Python compute 4³ is right, whether the result is shown or printed', async () => {
    const question = { prompt: '4^3', answer: 4 ** 3 }
    expect(await grade(Calculator, question, { code: '4 ** 3' })).toBe(true)
    expect(await grade(Calculator, question, { code: 'print(4 ** 3)' })).toBe(true)
    expect(await grade(Calculator, question, { code: '4 * 3' })).toBe(false)
  })

  test('a student who types the exact value of 0.1 · 0.1 is wrong: the exercise asks for the float Python computes', async () => {
    const question = { prompt: '0.1 \\cdot 0.1', answer: 0.1 * 0.1, inexact: ['0.1'] }
    expect(await grade(Calculator, question, { code: '0.1 * 0.1' })).toBe(true)
    expect(await grade(Calculator, question, { code: '0.01' })).toBe(false)
  })

  test('a student who computes a power of a complex number with j is right', async () => {
    const question = { prompt: '(3 + 2i)^5', answer: '(-597+122j)' }
    expect(await grade(Calculator, question, { code: '(3 + 2j) ** 5' })).toBe(true)
    expect(await grade(Calculator, question, { code: '(3 + 2) ** 5' })).toBe(false)
  })

  test('a student whose code fails is wrong', async () => {
    expect(await grade(Calculator, { prompt: '4^3', answer: 64 }, { code: '4 **' })).toBe(false)
  })
})

describe('getRep, the number a float really holds, shown after an inexact calculation', () => {
  test.each([
    ['0.1', '0.1000000000000000055511151231257827021181583404541015625'],
    ['0.5', '0.5'],
    ['3', '3'],
    ['-2.5', '-2.5'],
    ['1e-7', '9.99999999999999954748111825886258685613938723690807819366455078125E-8'],
    ['0', '0'],
  ])('%p is %p, as Python’s Decimal writes it', (number, rep) => {
    expect(getRep(number)).toBe(rep)
  })
})
