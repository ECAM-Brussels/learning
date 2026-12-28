import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { compileStepSource } from './step.server'

const quotient = readFileSync(
  `${import.meta.dir}/../../exercises/math/algebra/Quotient.step`,
  'utf8',
)

describe('A .step file of the step playground', () => {
  test('runs as the page of its examples, which use the step it declares', () => {
    const { page, issues } = compileStepSource(quotient)
    expect(issues).toEqual([])
    expect(page!.body).toContain('default: Examples')
    expect(page!.body).toContain('"x^2 - 5x + 6"')
    expect(page!.imports).not.toContain('./Quotient')
  })

  test('takes a step of any name, without a skill or a name to save its answers under', () => {
    const own = quotient
      .replace(/^ {2}(name|skill|migration) .*\n/gm, '')
      .replaceAll('Quotient', 'Essai')
    const { page, issues } = compileStepSource(own)
    expect(issues).toEqual([])
    expect(page!.body).toContain('default: Examples')
  })

  test("shows the teacher the compiler's mistake on its line", () => {
    const broken = quotient.replace('  grade attempt', '  grad attempt')
    const { page, issues } = compileStepSource(broken)
    expect(page).toBeNull()
    expect(issues).toMatchObject([
      {
        message: "A step doesn't know `grad`",
        position: { line: 33, column: 3 },
        severity: 'error',
      },
    ])
  })

  test('asks for an example, without which it has nothing to show', () => {
    const { page, issues } = compileStepSource(
      quotient.replace(/ \* @example\n \* <Quotient[^\n]*\n/, ''),
    )
    expect(page).toBeNull()
    expect(issues[0]!.message).toContain('`<Quotient id="exemple" … />`')
    // `step Quotient`, two lines up once the example is gone.
    expect(issues[0]!.position.line).toBe(12)
  })

  test('says where an example is no JSX', () => {
    const { issues } = compileStepSource(quotient.replace('factor="x - 2" />', 'factor="x - 2"'))
    expect(issues).toMatchObject([{ position: { line: 12, column: 4 } }])
    expect(issues[0]!.message).toStartWith("L'exemple n'est pas du JSX valide")
  })
})
