import { describe, expect, test } from 'bun:test'
import { stripForBrowser } from '../strip'

describe('what the browser gets of a module', () => {
  test('leaves out a model answer, keeping every line in its place', () => {
    const code = `const page = <Root expr="x^2" solution={{\n  root: '0' }} />\n`
    const stripped = stripForBrowser(code, 'page.tsx')!
    expect(stripped).not.toContain("'0'")
    expect(stripped.split('\n')).toHaveLength(code.split('\n').length)
  })

  test("leaves out a model answer written in a page's own JSX, once compiled", () => {
    // As `mdx()` compiles `<Factor expr="x^2 - 1" solution={{ attempt: '(x - 1)(x + 1)' }} />`.
    const code = [
      'function MDXBody(props) {',
      '  return <><Factor id="f" expr="x^2 - 1" solution={{ attempt: "(x - 1)(x + 1)" }} /></>;',
      '}',
    ].join('\n')
    const stripped = stripForBrowser(code, 'page.mdx.jsx')!
    expect(stripped).toContain('expr="x^2 - 1"')
    expect(stripped).not.toContain('(x - 1)')
  })

  test("leaves out the examples of a feedback's branches, which only its tests read", () => {
    const code = [
      'const f = feedback({',
      "  steps: (f) => f.cases([{ name: 'g', steps: (b) => b, examples: [{ expr: 'x^2 - 9',",
      "    attempt: '(x - 3)^2' }] }]),",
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
      "  accept: [{ attempt: '\\sqrt{25}' }],",
      "  steps: (f) => f.cases([{ name: 'm', examples: [{ attempt: '7' }] }]),",
      '})',
    ].join('\n')
    const stripped = stripForBrowser(code, 'X.step.tsx')!
    expect(stripped).toContain('accept: []')
    expect(stripped).not.toContain('sqrt')
    expect(stripped).not.toContain("'7'")
  })

  test('leaves alone examples outside a feedback', () => {
    expect(stripForBrowser("const page = { examples: ['x'] }", 'page.ts')).toBeNull()
  })
})
