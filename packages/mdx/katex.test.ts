import { expect, test } from 'bun:test'
import { findLatexError } from './katex.ts'

test("a formula the site shows has no error, with the site's macros", () => {
  expect(findLatexError('\\frac{1}{2} + \\exponentialE^{\\imaginaryI \\pi}', true)).toBeUndefined()
})

test('a formula the site refuses gets the reason KaTeX gives', () => {
  expect(findLatexError('\\frac{1')).toContain("expected '}'")
  expect(findLatexError('\\unknowncommand{x}')).toContain('\\unknowncommand')
})
