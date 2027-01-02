import { describe, expect, test } from 'bun:test'
import { getRep } from './floats'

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
