import { expect, test } from 'bun:test'
import { renderFormula } from './render'

const findSize = (svg: string) => /width="(\d+)" height="(\d+)"/.exec(svg)!.slice(1).map(Number)

test("draws a formula in the editor's colour, needing no font", () => {
  const svg = renderFormula('\\frac{1}{2}', true, '#e6e6e6')
  expect(svg).toStartWith('<svg')
  expect(svg).toContain('fill="#e6e6e6"')
  expect(svg).not.toContain('font-family')
})

test("understands the site's macros", () => {
  expect(renderFormula('\\exponentialE^{\\imaginaryI \\pi}', false, '#000')).not.toContain('merror')
})

test('is as large as the formula, in pixels, a line of its own taller than an inline one', () => {
  const [narrow] = findSize(renderFormula('x', false, '#000'))
  const [wide, low] = findSize(renderFormula('x + y + z + t', false, '#000'))
  const [, high] = findSize(renderFormula('\\frac{x}{y}', true, '#000'))
  expect(wide).toBeGreaterThan(narrow! * 3)
  expect(high).toBeGreaterThan(low!)
})
