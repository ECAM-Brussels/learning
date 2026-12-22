// @ts-check
// JavaScript rather than TypeScript: ESLint imports it (`.remarkrc.js`, through `issues.js`), in whichever Node the editor runs.

export const environments = /** @type {const} */ ([
  'definition',
  'example',
  'exercise',
  'info',
  'proposition',
  'question',
  'remark',
])
/** @typedef {typeof environments[number]} EnvironmentType */
/** @typedef {import('./ast.js').Node} Node */

/**
 * What each directive, `:::name`, is: one of the boxes (`environments`), a block of classes (`div`),
 * a numbered list shown one item at a time (`steps`), a presentation (`deck`),
 * or a part of a slide, which only means something directly in one of the directives `in` lists (`deck.ts`).
 *
 * @type {Record<string, { kind: 'environment' | 'div' | 'steps' | 'deck' | 'slide'; in?: string[] }>}
 */
export const directives = {
  ...Object.fromEntries(environments.map((name) => [name, { kind: 'environment' }])),
  div: { kind: 'div' },
  steps: { kind: 'steps' },
  deck: { kind: 'deck' },
  notes: { kind: 'slide', in: ['deck', 'column', 'incremental'] },
  incremental: { kind: 'slide', in: ['deck', 'column', 'incremental'] },
  columns: { kind: 'slide', in: ['deck', 'column', 'incremental'] },
  column: { kind: 'slide', in: ['columns'] },
}

const titleFields = ['title', 'subtitle', 'author', 'institute', 'date']
/** Fields of a deck's brackets that configure the deck rather than its title slide. */
const deckFields = ['teachers', 'id']

/**
 * The `key="value"` fields in a deck's brackets:
 * those of its title slide, and the deck's own (`teachers`, `id`).
 *
 * @param {string} source
 */
export function deckBrackets(source) {
  const pair = /\s*([a-z]+)="([^"]*)"\s*/y
  /** @type {Record<string, string>} */
  const title = {}
  /** @type {{ teachers?: string; id?: string }} */
  const deck = {}
  /** @type {string[]} */
  const issues = []
  while (pair.lastIndex < source.length) {
    const start = pair.lastIndex
    const [, field, value = ''] = pair.exec(source) ?? []
    if (field && titleFields.includes(field)) title[field] = value
    else if (field === 'teachers' || field === 'id') deck[field] = value
    else {
      // What follows is left out: the checks of the page report it (`issues.js`).
      issues.push(
        `Unexpected \`${source.slice(start).trim()}\` in the deck's brackets: ` +
          `write its title slide as ${titleFields.map((name) => `${name}="…"`).join(', ')}, ` +
          `and who may draw on it as ${deckFields.map((name) => `${name}="…"`).join(', ')}`,
      )
      break
    }
  }
  return { title, deck, issues }
}

/**
 * The Tailwind classes of a `:::div[…]`, from the page's source between the brackets of its label:
 * the label's text has lost them, since Markdown reads `lg:grid` in it as a directive, `:grid`.
 *
 * @param {string} source
 * @param {Node} label
 */
export function divClasses(source, label) {
  const { start, end } = label.position ?? { start: {}, end: {} }
  if (start.offset === undefined || end.offset === undefined) return ''
  return readClasses(source.slice(start.offset + 1, end.offset - 1))
}

/**
 * The classes written in a div's brackets, without Markdown's escapes.
 *
 * @param {string} written
 */
export function readClasses(written) {
  return written
    .replaceAll(/\\([!-/:-@[-`{-~])/g, '$1')
    .trim()
    .split(/\s+/)
    .join(' ')
}
