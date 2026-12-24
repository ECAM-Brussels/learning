import { expect, test } from 'bun:test'
import { renderFormula } from './render'

test("draws a formula in the editor's colour, with the site's macros, sized in pixels", () => {
  const svg = renderFormula('\\exponentialE^{\\imaginaryI \\pi}', false, '#e6e6e6')
  expect(svg).toStartWith('<svg')
  expect(svg).toContain('fill="#e6e6e6"')
  expect(svg).not.toContain('merror')
  expect(svg).toMatch(/width="\d+"/)
})

test('shows a mistake in the LaTeX within the formula', () => {
  expect(renderFormula('\\frac{1', false, '#000')).toContain('merror')
})
