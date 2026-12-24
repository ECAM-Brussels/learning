import { describe, expect, test } from 'bun:test'
import { buildShadow, toShadowOffset, toSourceOffset } from './shadow'

/** The pieces of code the editor's TypeScript reads in a page. */
const readCode = (source: string) =>
  buildShadow(source).segments.map((segment) =>
    source.slice(segment.source, segment.source + segment.length),
  )

describe('The code of a page that the editor checks', () => {
  test('is its exports, its expressions and its components with their props', () => {
    const source = [
      "export const f = expr('x^2')",
      '',
      '# Titre',
      '',
      'La fonction {tex`f(x) = ${f}`} est un polynôme.',
      '',
      '<Factor id="a" expr={f} />',
    ].join('\n')
    expect(readCode(source)).toEqual([
      "export const f = expr('x^2')",
      'tex`f(x) = ${f}`',
      '<Factor id="a" expr={f} />',
    ])
  })

  test('leaves out formulas, code and the frontmatter, whose braces are no code', () => {
    const source = [
      '---',
      'title: Essai',
      '---',
      '',
      'La fraction $\\frac{a}{b}$ et le code `{x}`.',
      '',
      '```js',
      'const a = {}',
      '```',
      '',
      '$$',
      '\\sqrt{2}',
      '$$',
    ].join('\n')
    expect(readCode(source)).toEqual([])
  })

  test("leaves out a comment, a directive's attributes and a link", () => {
    expect(readCode('{/* note */}\n\n:::div{.note}\nTexte <https://example.com>\n:::')).toEqual([])
  })

  test('closes a component that has children, which are Markdown', () => {
    const shadow = buildShadow('<Sequence id="s">\n  <Expand expr="x" />\n</Sequence>')
    expect(shadow.text).toContain('<Sequence id="s">{__children}</Sequence>')
    expect(shadow.text).toContain('<Expand expr="x" />')
  })

  test('maps a place of the source to the shadow and back', () => {
    const source = 'Texte {expr("x")} et {1 + 1}'
    const shadow = buildShadow(source)
    const offset = source.indexOf('1 + 1')
    const inShadow = toShadowOffset(shadow, offset)!
    expect(shadow.text.slice(inShadow, inShadow + 5)).toBe('1 + 1')
    expect(toSourceOffset(shadow, inShadow)).toBe(offset)
    expect(toShadowOffset(shadow, source.indexOf('Texte'))).toBeUndefined()
  })

  test('reads a template literal and a string with braces as part of the expression', () => {
    expect(readCode("{tex`\\frac{${a}}{2}` + '}'} suite")).toEqual(["tex`\\frac{${a}}{2}` + '}'"])
  })
})
