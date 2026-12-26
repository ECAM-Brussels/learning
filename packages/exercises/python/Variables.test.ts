import { grade } from '@learning/core/testing'
import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { Variables } from './Variables.step.tsx'

setDefaultTimeout(120_000)

describe('Variables', () => {
  const question = { vars: { largeur: 3, longueur: 4 }, answer: 12, calculate: "l'aire" }

  test('a student who defines both variables and computes with them is right', async () => {
    const code = dedent /* python */ `
      largeur = 3
      longueur = 4
      largeur * longueur
    `
    expect(await grade(Variables, question, { code })).toBe(true)
  })

  test('a student who gives a variable another value is wrong', async () => {
    const code = dedent /* python */ `
      largeur = 3
      longueur = 5
      12
    `
    expect(await grade(Variables, question, { code })).toBe(false)
  })

  test('a student who misses a variable is wrong', async () => {
    expect(await grade(Variables, question, { code: 'largeur = 3\nlargeur * 4' })).toBe(false)
  })
})
