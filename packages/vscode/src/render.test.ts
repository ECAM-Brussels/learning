import { describe, expect, test } from 'bun:test'
import { dirname, join } from 'node:path'
import { loadKatex, renderFormula } from './render'

const katex = loadKatex(join(dirname(require.resolve('katex/package.json')), 'dist'))
const findFonts = (svg: string) =>
  [...svg.matchAll(/@font-face\{[^}]*?font-family:(KaTeX_\w+)/g)].map(([, family]) => family)

describe('a formula in a hover', () => {
  test("shows as KaTeX draws it on the site, in the editor's colour", () => {
    const svg = renderFormula(katex, '\\frac{1}{2}', true, '#e6e6e6')
    expect(svg).toStartWith('<svg')
    expect(svg).toContain('class="katex-display"')
    expect(svg).toContain('color:#e6e6e6')
  })

  test("understands the site's macros", () => {
    expect(renderFormula(katex, '\\exponentialE^{\\imaginaryI}', false, '#000')).not.toContain(
      'katex-error',
    )
  })

  test('shows a mistake in the LaTeX in red, as the site does', () => {
    expect(renderFormula(katex, '\\frac{1', false, '#000')).toContain('katex-error')
  })

  test('holds the fonts the formula uses, and no other', () => {
    expect(findFonts(renderFormula(katex, 'x^2', false, '#000')).toSorted()).toEqual([
      'KaTeX_Main',
      'KaTeX_Math',
    ])
    expect(findFonts(renderFormula(katex, '\\mathbb{R}', false, '#000'))).toContain('KaTeX_AMS')
  })

  test('is as large as the formula, a line of its own taller than an inline one', () => {
    const size = (svg: string) => /width="(\d+)" height="(\d+)"/.exec(svg)!.slice(1).map(Number)
    const [narrow] = size(renderFormula(katex, 'x', false, '#000'))
    const [wide, low] = size(renderFormula(katex, 'x + y + z + t', false, '#000'))
    const [, high] = size(renderFormula(katex, '\\frac{x}{y}', true, '#000'))
    expect(wide).toBeGreaterThan(narrow! * 3)
    expect(high).toBeGreaterThan(low!)
  })
})
