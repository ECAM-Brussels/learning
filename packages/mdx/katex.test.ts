import { expect, test } from 'bun:test'
import { findLatexError, renderLatex } from './katex.ts'

test("a formula the site shows has no error, with the site's macros", () => {
  expect(findLatexError('\\frac{1}{2} + \\exponentialE^{\\imaginaryI \\pi}', true)).toBeUndefined()
})

test('a formula the site refuses gets the reason KaTeX gives', () => {
  expect(findLatexError('\\frac{1')).toContain("expected '}'")
  expect(findLatexError('\\unknowncommand{x}')).toContain('\\unknowncommand')
})

/** What the two forms of a formula's only vector hold. */
const readForms = (latex: string) => {
  const html = renderLatex(latex)
  const start = html.indexOf('vec-bold')
  return { arrow: html.slice(html.indexOf('vec-arrow'), start), bold: html.slice(start) }
}

test('a vector is drawn under an arrow and in bold, for the course to choose', () => {
  const { arrow, bold } = readForms('\\vec{x}')
  expect(arrow).toContain('katex-accent')
  expect(bold).not.toContain('katex-accent')
  expect(bold).toContain('<span class="mord mathbf">x</span>')
  // Without braces, and nested in another sign.
  expect(renderLatex('\\vec x')).toBe(renderLatex('\\vec{x}'))
  expect(readForms('\\vec{\\tilde{x}_1}').bold).toContain('mathbf')
})

test('a vector with a Greek name is bold too, which KaTeX has no upright letter for', () => {
  expect(readForms('\\vec{\\alpha}').bold).toContain('boldsymbol')
})

test('a vector stands wherever a letter does, and only its name changes', () => {
  for (const latex of [
    '\\vec{x}^T\\vec{y}',
    '\\frac{\\vec u}{\\|\\vec{u}\\|}',
    'a_{\\vec{u}}',
    '\\sqrt{\\vec{u}}',
  ])
    expect(renderLatex(latex)).not.toContain('katex-error')
  expect(renderLatex('\\overrightarrow{AB}')).not.toContain('vec-bold')
})

test('a formula writes no HTML of its own', () => {
  expect(renderLatex('\\htmlClass{fixed}{x}')).not.toContain('fixed"')
  expect(renderLatex('\\htmlStyle{color: red}{x}')).not.toContain('style="color: red')
})
