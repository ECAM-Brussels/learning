import { grade } from '@learning/core/testing'
import { describe, expect, test } from 'bun:test'
import { CompleteSquare } from './CompleteSquare.step.tsx'

describe('CompleteSquare', () => {
  const question = { expr: '2(x - 1)^2 + 3' }

  test('a student who writes the completed square is right, however it is arranged', async () => {
    expect(await grade(CompleteSquare, question, { attempt: '2(x - 1)^2 + 3' })).toBe(true)
    expect(await grade(CompleteSquare, question, { attempt: '3 + 2(x - 1)^2' })).toBe(true)
  })

  test('a student who copies the expanded polynomial is wrong: x must appear once', async () => {
    expect(await grade(CompleteSquare, question, { attempt: '2x^2 - 4x + 5' })).toBe(false)
  })

  test('a student who forgets to multiply the constant by the leading coefficient is wrong', async () => {
    expect(await grade(CompleteSquare, question, { attempt: '2(x - 1)^2 + 4' })).toBe(false)
  })
})
