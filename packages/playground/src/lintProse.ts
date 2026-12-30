import { expectedSpace, findMasculine, frenchSpace, NARROW, NBSP } from './prose.js'
import { maskProse, type Shadow } from './shadow'

/** A report on a page, between two places of its source, and the text that fixes it there, if one does. */
export type Report = {
  start: number
  end: number
  message: string
  severity: 'error' | 'warning'
  fix?: { start: number; end: number; text: string }
}

const describeSpace = (space: string) =>
  space === NBSP
    ? 'une espace insécable'
    : space === NARROW
      ? 'une espace fine insécable'
      : 'une espace ordinaire'

/**
 * What the site's prose rules report in a page's text (`eslint/french-typography.js`, `eslint/inclusive-writing.js`):
 * the space before `?`, `!`, `;` and `:`, and the masculine alone for people.
 */
export function lintProse(source: string, shadow: Shadow): Report[] {
  const text = maskProse(source, shadow)
  const reports: Report[] = []
  for (const match of text.matchAll(frenchSpace())) {
    const [, before = '', space = '', punctuation = ''] = match
    // Nothing before the mark: it follows code or a formula, as `{x}?` does.
    if (!before && !space) continue
    const expected = expectedSpace(punctuation)
    if (space === expected) continue
    const start = match.index + before.length
    reports.push({
      start,
      end: start + space.length + 1,
      message: `Mettez ${describeSpace(expected)} avant «\u00a0${punctuation}\u00a0»${space ? `, pas ${describeSpace(space)}` : ''}.`,
      severity: 'warning',
      fix: { start, end: start + space.length, text: expected },
    })
  }
  for (const { index, found, inclusive } of findMasculine(text)) {
    reports.push({
      start: index,
      end: index + found.length,
      message: `Écrivez «\u00a0${inclusive}\u00a0» plutôt que «\u00a0${found}\u00a0», et accordez les mots qui s'y rapportent.`,
      severity: 'warning',
      fix: { start: index, end: index + found.length, text: inclusive },
    })
  }
  return reports
}
