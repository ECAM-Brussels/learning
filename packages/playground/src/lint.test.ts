import { describe, expect, test } from 'bun:test'
import { lintCode, lintProse } from './lint'
import { buildShadow } from './shadow'

/** What the editor underlines in a page, each report with the text it underlines. */
function lint(source: string) {
  const shadow = buildShadow(source)
  return [...lintCode(shadow), ...lintProse(source, shadow)].map((report) => ({
    text: source.slice(report.start, report.end),
    message: report.message,
  }))
}

describe('The prose of a page', () => {
  test('is told the space that goes before a question mark and a colon', () => {
    expect(lint('Que vaut x ? Le programme suivant:')).toEqual([
      {
        text: ' ?',
        message:
          'Mettez une espace fine insécable avant «\u00a0?\u00a0», pas une espace ordinaire.',
      },
      {
        text: ':',
        message: 'Mettez une espace insécable avant «\u00a0:\u00a0».',
      },
    ])
  })

  test('is told to name people inclusively', () => {
    expect(lint('Les étudiants répondent.')).toEqual([
      {
        text: 'étudiants',
        message:
          "Écrivez «\u00a0étudiant·es\u00a0» plutôt que «\u00a0étudiants\u00a0», et accordez les mots qui s'y rapportent.",
      },
    ])
  })

  test('is right with the spaces the site asks for', () => {
    expect(lint('Que vaut x\u202f? Le programme suivant\u00a0: les étudiant·es.')).toEqual([])
  })

  test('leaves alone the code, the formulas and the addresses in it', () => {
    expect(
      lint(
        'export const f = expr(\'x\')\n\nAvec $a:b$, `x ?` et {f ? 1 : 2}, voir <https://a.be/b:c>.\n\n```python\nprint(a ? b)\n```\n\n<Factor id="a" expr={f} />',
      ),
    ).toEqual([])
  })
})

describe('The code of a page', () => {
  test('is told what ESLint says of it, where it is in the page', () => {
    expect(lint('Un calcul {(() => { const inutile = 1; return 2 })()}.')).toEqual([
      {
        text: 'inutile',
        message: "'inutile' is assigned a value but never used. (no-unused-vars)",
      },
    ])
  })

  test('may use what the platform gives a page without an import', () => {
    expect(
      lint('export const f = expr(\'x^2\')\n\n<Factor id="a" expr={f} />\n\n{tex`${f}`}'),
    ).toEqual([])
  })
})
