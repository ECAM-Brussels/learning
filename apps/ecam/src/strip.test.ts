import { describe, expect, test } from 'bun:test'
import { stripForBrowser } from '../strip'

describe('what the browser gets of a module', () => {
  test('leaves out a model answer, keeping every line in its place', () => {
    const code = `const page = <Root expr="x^2" solution={{\n  root: '0' }} />\n`
    const stripped = stripForBrowser(code, 'page.tsx')!
    expect(stripped).not.toContain("'0'")
    expect(stripped.split('\n')).toHaveLength(code.split('\n').length)
  })

  test("leaves out the examples of a feedback's cases, which only its tests read", () => {
    const code = [
      'const f = feedback({',
      "  guides: [{ name: 'g', steps: (g) => g, examples: [{ expr: 'x^2 - 9',",
      "    attempt: '(x - 3)^2' }] }],",
      '})',
    ].join('\n')
    const stripped = stripForBrowser(code, 'step.tsx')!
    expect(stripped).toContain('examples: []')
    expect(stripped).not.toContain('x^2 - 9')
    expect(stripped.split('\n')).toHaveLength(4)
  })

  test("leaves out a .step file's examples, right answers included", () => {
    const code = [
      "import { feedback as $feedback } from '@learning/core'",
      'const f = $feedback({',
      "  correctExamples: [{ attempt: '\\sqrt{25}' }],",
      "  mistakes: [{ name: 'm', examples: [{ attempt: '7' }] }],",
      '})',
    ].join('\n')
    const stripped = stripForBrowser(code, 'X.step.tsx')!
    expect(stripped).toContain('correctExamples: []')
    expect(stripped).not.toContain('sqrt')
    expect(stripped).not.toContain("'7'")
  })

  test('leaves alone examples outside a feedback', () => {
    expect(stripForBrowser("const page = { examples: ['x'] }", 'page.ts')).toBeNull()
  })
})
