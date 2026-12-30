import js from '@eslint/js'
import { listStepBlocks } from '@learning/mdx/fence'
import solid from 'eslint-plugin-solid/configs/v2-strict'
import { Linter } from 'eslint/universal'
import { allowed } from './components'
import * as globals from './globals'
import type { Report } from './lintProse'
import { toSourceOffset, type Shadow } from './shadow'

// A folder of its own: in the browser, ESLint has no process to ask it of.
const linter = new Linter({ configType: 'flat', cwd: '/' })

/** What a page has without importing it, which ESLint takes as defined. */
const given = Object.fromEntries(
  [
    ...Object.keys(globals),
    ...Object.keys(allowed).filter((name) => !name.includes('.')),
    'Deck',
  ].map((name) => [name, 'readonly' as const]),
)

/**
 * The rules of the site's code, as `eslint.config.js` sets them, on a page's code:
 * JavaScript's recommended ones and Solid's, besides `no-undef`, which TypeScript reports already.
 */
const config: Linter.Config[] = [
  {
    files: ['**/*.jsx'],
    ...solid,
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: given,
    },
    rules: {
      ...js.configs.recommended.rules,
      ...solid.rules,
      'no-undef': 'off',
      // As in `eslint.config.js`: async callbacks given as props, and arrays that components take.
      'solid/reactivity': 'off',
      'solid/prefer-for': 'off',
      // A component the page writes is the platform's, not one it imports.
      'solid/jsx-no-undef': 'off',
      // The shadow leaves out a component's children, written in Markdown: every tag would look empty.
      'solid/self-closing-comp': 'off',
    },
  },
]

/** Where a line and a column, counted from 1 as ESLint counts them, are in a text. */
function findOffset(lineStarts: number[], line: number, column: number) {
  return (lineStarts[line - 1] ?? 0) + column - 1
}

/**
 * ESLint's reports on a page's code, at their place in the page; none while it can't be read, which the compiler says.
 * The shadow leaves out the page's `step` blocks, which use what it imports: a name they hold isn't unused.
 */
export function lintCode(source: string, shadow: Shadow): Report[] {
  const usedInSteps = new Set(
    listStepBlocks(source).flatMap(({ codeStart, codeEnd }) =>
      source.slice(codeStart, codeEnd).match(/[\w$]+/g),
    ),
  )
  const lineStarts = [0, ...[...shadow.text.matchAll(/\n/g)].map((match) => match.index + 1)]
  return linter.verify(shadow.text, config, 'page.jsx').flatMap((message) => {
    if (message.fatal || message.ruleId === null) return []
    const unused = message.ruleId === 'no-unused-vars' && /^'([^']+)'/.exec(message.message)?.[1]
    if (unused && usedInSteps.has(unused)) return []
    const start = toSourceOffset(shadow, findOffset(lineStarts, message.line, message.column))
    const end = toSourceOffset(
      shadow,
      findOffset(
        lineStarts,
        message.endLine ?? message.line,
        message.endColumn ?? message.column + 1,
      ),
    )
    if (start === undefined || end === undefined) return []
    const report: Report = {
      start,
      end,
      message: `${message.message} (${message.ruleId})`,
      severity: message.severity === 2 ? 'error' : 'warning',
    }
    // ESLint's fix, only where the shadow copied the page's text: elsewhere it stands in for it.
    const [from = 0, to = 0] = message.fix?.range ?? []
    const copied = shadow.segments.some(
      (segment) => from >= segment.shadow && to <= segment.shadow + segment.length,
    )
    if (message.fix && copied) {
      report.fix = {
        start: toSourceOffset(shadow, from)!,
        end: toSourceOffset(shadow, to)!,
        text: message.fix.text,
      }
    }
    return [report]
  })
}
