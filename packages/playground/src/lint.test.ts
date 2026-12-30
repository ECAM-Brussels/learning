import { describe, expect, test } from 'bun:test'
import { lintCode } from './lint'
import { lintProse } from './lintProse'
import { buildShadow } from './shadow'
import { templates } from './templates'

/** What the editor underlines in a page, each report with the text it underlines. */
function lint(source: string) {
  const shadow = buildShadow(source)
  return [...lintCode(source, shadow), ...lintProse(source, shadow)].map((report) => ({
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

  test('is offered a fix for each space and each word, which the editor applies', () => {
    const source = 'Que vaut x ? Les étudiants répondent:'
    const shadow = buildShadow(source)
    const fixes = lintProse(source, shadow)
      .flatMap((report) => (report.fix ? [report.fix] : []))
      .toSorted((a, b) => b.start - a.start)
    const fixed = fixes.reduce(
      (text, fix) => text.slice(0, fix.start) + fix.text + text.slice(fix.end),
      source,
    )
    expect(fixed).toBe('Que vaut x\u202f? Les étudiant·es répondent\u00a0:')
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

  test('may import what only its `step` blocks use, but not what nothing uses', () => {
    const page = (code: string) =>
      `import { describeNumericIssue } from '@learning/core'\n\n\`\`\`step A\n${code}\n\`\`\``
    expect(lint(page('feedback\n  say #describeNumericIssue(issue)'))).toEqual([])
    expect(lint(page('feedback\n  say Non.')).map(({ text }) => text)).toEqual([
      'describeNumericIssue',
    ])
  })

  test('may give a component children written in Markdown', () => {
    expect(
      lint('<Figure fit={[[0, 0], [4, 3]]} label="Un triangle">\n  <Figure.Grid />\n</Figure>'),
    ).toEqual([])
  })

  test('may use what the platform gives a page without an import', () => {
    expect(
      lint('export const f = expr(\'x^2\')\n\n<Factor id="a" expr={f} />\n\n{tex`${f}`}'),
    ).toEqual([])
  })
})

describe('A template of the playground', () => {
  test.each(templates.map((template) => [template.name, template.source]))(
    '« %s » starts without a warning',
    (_, source) => {
      expect(lint(source)).toEqual([])
    },
  )
})
