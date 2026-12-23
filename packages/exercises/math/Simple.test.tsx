import { grade } from '@learning/core/testing'
import { describe, expect, test } from 'bun:test'
import { Simple } from './Simple'

describe('Simple', () => {
  const question = {
    prompt: () => <p>Que vaut l'intégrale de x² entre 0 et 1 ?</p>,
    label: '\\int_0^1 x^2 \\, \\mathrm{d}x =',
    grade: (attempt: { isEqual: (other: string) => Promise<boolean> | boolean }) =>
      attempt.isEqual('\\frac{1}{3}'),
  }

  test("a student is graded by the page's own function, however the value is written", async () => {
    expect(await grade(Simple, question, { attempt: '\\frac{1}{3}' })).toBe(true)
    expect(await grade(Simple, question, { attempt: '\\frac{2}{6}' })).toBe(true)
    expect(await grade(Simple, question, { attempt: '0.5' })).toBe(false)
  })

  test('the page refuses an answer that is no formula', async () => {
    expect(await grade(Simple, question, { attempt: '\\frac{1}{' })).toBeNull()
  })
})
