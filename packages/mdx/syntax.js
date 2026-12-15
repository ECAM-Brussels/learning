// @ts-check
// JavaScript rather than TypeScript: ESLint imports it (`.remarkrc.js`), in whichever Node the editor runs.
// The pipeline (`config.ts`, `deck.ts`) reads code blocks and decks with these functions,
// and `.remarkrc.js` checks every page with `syntaxIssues`, so that what ESLint accepts is what the site understands.

/** The boxes a directive writes, `:::example[Un titre]`, each an `Environment` of `@learning/components`. */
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

/**
 * Directives that only mean something in a `:::::deck`, and those each must be directly in (`deck.ts`'s `block`):
 * a slide's, a column's or an incremental list's.
 */
const deckDirectives = /** @type {Record<string, string[]>} */ ({
  notes: ['deck', 'column', 'incremental'],
  incremental: ['deck', 'column', 'incremental'],
  columns: ['deck', 'column', 'incremental'],
  column: ['columns'],
})

/** The fences of a framework's component, and the language `Code` takes for each. */
const jsLangs = /** @type {Record<string, string>} */ ({
  tsx: 'tsx',
  jsx: 'jsx',
  ts: 'typescript',
  typescript: 'typescript',
  js: 'javascript',
  javascript: 'javascript',
})

/**
 * The options a code block takes after its language, `true` for a word and `string` for `name="value"`.
 * `run` is the word that makes a Python block run; a JavaScript block runs with `framework`.
 */
const options = /** @type {Record<'python' | 'js', Record<string, true | string>>} */ ({
  python: { run: true, math: true, highlight: '', manual: true, side: true },
  js: { framework: '', root: '', highlight: '', manual: true, side: true },
})

/**
 * @typedef {object} Fence
 * @property {boolean} runs Whether the block is an editor that runs, rather than highlighted code.
 * @property {Record<string, unknown>} props The props of `Code`, for a block that runs.
 * @property {string[]} issues What is wrong with its options, which the pipeline ignores.
 */

/**
 * What a code block's options (its `meta`, after the language) ask for.
 *
 * @param {string | null | undefined} lang
 * @param {string | null | undefined} meta
 * @param {string} value The code
 * @returns {Fence}
 */
export function readFence(lang, meta, value) {
  /** @type {string[]} */
  const issues = []
  /** @type {Map<string, string | true>} */
  const given = new Map()
  const pair = /\s*([A-Za-z][\w-]*)(?:="([^"]*)")?\s*/y
  const source = meta ?? ''
  while (pair.lastIndex < source.length) {
    const start = pair.lastIndex
    const match = pair.exec(source)
    if (!match) {
      issues.push(
        `Can't read \`${source.slice(start).trim()}\`: write words, such as \`run\`, or \`name="value"\``,
      )
      break
    }
    const [, name = '', value] = match
    if (given.has(name)) issues.push(`\`${name}\` is given twice`)
    given.set(name, value ?? true)
  }

  const kind = lang === 'python' ? 'python' : lang && lang in jsLangs ? 'js' : undefined
  /** @type {Record<string, true | string>} */
  const allowed = kind ? options[kind] : {}
  for (const [name, value] of given) {
    if (!(name in allowed)) {
      if (name === 'run' && kind === 'js') {
        issues.push(
          'A JavaScript block runs with `framework="solid"` or `framework="react"`, not `run`',
        )
      } else if (name === 'run' && (lang === 'py' || lang === 'python3')) {
        issues.push(`Write \`python run\`: only a \`python\` block runs`)
      } else {
        const names = Object.keys(allowed)
        issues.push(
          `\`${name}\` is not an option of a code block in ${lang ? `\`${lang}\`` : 'no language'}` +
            (names.length
              ? `: it takes ${names.map((n) => `\`${n}\``).join(', ')}`
              : ', which takes none'),
        )
      }
    } else if (allowed[name] === true && value !== true) {
      issues.push(`\`${name}\` is a word, without a value`)
    } else if (allowed[name] !== true && value === true) {
      issues.push(`\`${name}\` takes a value, \`${name}="…"\``)
    }
  }

  const flag = (/** @type {string} */ name) => given.get(name) === true
  const text = (/** @type {string} */ name) => {
    const value = given.get(name)
    return typeof value === 'string' ? value : undefined
  }
  const framework = text('framework')
  if (framework !== undefined && framework !== 'solid' && framework !== 'react') {
    issues.push('`framework` is "solid" or "react"')
  }
  const runs =
    kind === 'python'
      ? flag('run')
      : kind === 'js' && (framework === 'solid' || framework === 'react')
  if (kind && !runs) {
    const needs = kind === 'python' ? '`run`' : '`framework="…"`'
    for (const name of ['math', 'root', 'highlight', 'manual', 'side'].filter((n) =>
      given.has(n),
    )) {
      if (name in allowed)
        issues.push(`\`${name}\` only applies to a block that runs, with ${needs}`)
    }
  }

  // Lines after `#| hidden` run after the student's code but aren't shown.
  const lines = value.split('\n')
  const marker = kind === 'python' ? lines.findIndex((line) => line.trim() === '#| hidden') : -1
  if (kind === 'python' && marker !== -1 && !runs) {
    issues.push('`#| hidden` only hides lines of a block that runs, `python run`: here it is shown')
  }
  const shown = marker === -1 ? value : lines.slice(0, marker).join('\n')
  const hidden = marker === -1 ? undefined : lines.slice(marker + 1).join('\n')

  const highlight = readLines(text('highlight') ?? '', shown.split('\n').length, issues)
  if (!runs) return { runs: false, props: {}, issues }
  const root = text('root')
  const shared = {
    highlight,
    mode: flag('manual') ? 'manual' : 'automatic',
    ...(flag('side') ? { layout: 'side' } : {}),
  }
  return {
    runs: true,
    props:
      kind === 'js'
        ? {
            lang: jsLangs[lang ?? ''],
            children: value,
            run: true,
            framework,
            ...(root ? { root } : {}),
            ...shared,
          }
        : {
            lang,
            children: shown,
            ...(hidden ? { hidden } : {}),
            run: true,
            math: flag('math'),
            ...shared,
          },
    issues,
  }
}

/**
 * The lines `highlight="1,4-6"` lists, each between 1 and `count`.
 *
 * @param {string} list
 * @param {number} count
 * @param {string[]} issues
 */
function readLines(list, count, issues) {
  /** @type {number[]} */
  const lines = []
  if (!list.trim()) return lines
  for (const item of list.split(',')) {
    const [, from, to] = /^\s*(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(item) ?? []
    const start = Number(from)
    const end = to === undefined ? start : Number(to)
    if (!from || start < 1 || end < start || end > count) {
      issues.push(
        `\`highlight\` lists lines between 1 and ${count}, such as "2,4-6": \`${item.trim()}\` is not`,
      )
      continue
    }
    for (let line = start; line <= end; line++) lines.push(line)
  }
  return lines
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
  while (pair.lastIndex < source.length) {
    const start = pair.lastIndex
    const [, field, value = ''] = pair.exec(source) ?? []
    if (field && titleFields.includes(field)) title[field] = value
    else if (field === 'teachers' || field === 'id') deck[field] = value
    else {
      throw new Error(
        `Unexpected \`${source.slice(start).trim()}\` in the deck's brackets: ` +
          `write its title slide as ${titleFields.map((name) => `${name}="…"`).join(', ')}, ` +
          `and who may draw on it as ${deckFields.map((name) => `${name}="…"`).join(', ')}`,
      )
    }
  }
  return { title, deck }
}

/**
 * @typedef {object} Node
 * @property {string} type
 * @property {string} [name]
 * @property {string | null} [lang]
 * @property {string | null} [meta]
 * @property {string} [value]
 * @property {Record<string, unknown> | null} [attributes]
 * @property {{ directiveLabel?: boolean }} [data]
 * @property {{ start: { offset?: number }; end: { offset?: number } }} [position]
 * @property {Node[]} [children]
 */

/** @typedef {{ message: string; node: Node; rule: 'code' | 'directive' }} Issue */

/** @param {Node} node @returns {string} */
const readText = (node) => node.value ?? node.children?.map(readText).join('') ?? ''

/** @param {Node} node */
const findLabel = (node) => {
  const first = node.children?.[0]
  return first?.data?.directiveLabel ? first : undefined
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

const directiveTypes = new Set(['containerDirective', 'leafDirective', 'textDirective'])

/**
 * What the pipeline would ignore or refuse in a page's Markdown tree, parsed with its directives:
 * a code block's options, and directives it doesn't know or that are out of place.
 *
 * @param {Node} tree
 * @returns {Issue[]}
 */
export function syntaxIssues(tree) {
  /** @type {Issue[]} */
  const issues = []
  /** @type {Map<string, Node>} */
  const deckIds = new Map()
  const report = (/** @type {string} */ message, /** @type {Node} */ node) =>
    issues.push({ message, node, rule: node.type === 'code' ? 'code' : 'directive' })

  /**
   * @param {Node} node
   * @param {string[]} directives the names of the directives around it
   * @param {string | undefined} parent the name of the directive it is directly in
   */
  const visit = (node, directives, parent) => {
    if (node.type === 'code') {
      for (const message of readFence(node.lang, node.meta, node.value ?? '').issues)
        report(message, node)
    }
    if (directiveTypes.has(node.type)) checkDirective(node, directives, parent)
    const isContainer = node.type === 'containerDirective'
    const inside = isContainer ? [...directives, node.name ?? ''] : directives
    // A div's brackets hold classes, whose colons are no directives.
    const label = isContainer && node.name === 'div' ? findLabel(node) : undefined
    for (const child of node.children ?? []) {
      if (child !== label) visit(child, inside, isContainer ? node.name : undefined)
    }
  }

  /** @param {Node} node @param {string[]} directives @param {string | undefined} parent */
  const checkDirective = (node, directives, parent) => {
    const name = node.name ?? ''
    if (node.type !== 'containerDirective') {
      const written = node.type === 'textDirective' ? `:${name}` : `::${name}`
      report(
        `\`${written}\` is read as a directive, which the site doesn't show: ` +
          `write \`\\:\` for a colon, or \`:::${name}\` … \`:::\` for a box`,
        node,
      )
      return
    }
    const label = findLabel(node)
    const attributes = Object.keys(node.attributes ?? {})
    const known = [...environments, 'div', 'steps', 'deck', ...Object.keys(deckDirectives)]
    if (!known.includes(name)) {
      report(
        `\`:::${name}\` is not a box the site knows: it shows its content as plain text. ` +
          `The boxes are ${environments.map((n) => `\`${n}\``).join(', ')}, ` +
          `besides \`div\`, \`steps\` and \`deck\``,
        node,
      )
      return
    }
    if (name === 'div') {
      if (attributes.length) {
        report("Write a `:::div`'s classes in brackets, as `:::div[mx-auto]`, not in braces", node)
      } else if (!label?.children?.length) {
        report('`:::div` takes Tailwind classes in brackets, as `:::div[mx-auto]`', node)
      } else if (/(^|\s)\*/.test(label.children.map((child) => child.value ?? ':').join(''))) {
        report(
          "Write `*:` and `**:` in a div's brackets as `[&>*]:` and `[&_*]:`: Prettier escapes a star that starts a class, hiding it from Tailwind",
          label,
        )
      }
      return
    }
    if (name === 'deck') {
      if (attributes.length) {
        report(
          'Write a deck\'s title slide in brackets, as `:::::deck[title="…"]`, not in braces',
          node,
        )
      }
      if (directives.includes('deck')) report('A deck cannot be inside another deck', node)
      try {
        const id = deckBrackets(label ? readText(label) : '').deck.id ?? ''
        if (deckIds.has(id)) {
          report(
            id
              ? `Another deck of this page has the id "${id}"`
              : 'Give each deck of this page its own `id="…"` in its brackets: their drawings would mix',
            node,
          )
        }
        deckIds.set(id, node)
      } catch (error) {
        report(/** @type {Error} */ (error).message, label ?? node)
      }
      return
    }
    if (attributes.length) report(`\`:::${name}\` takes no attributes in braces`, node)
    const parents = deckDirectives[name]
    if (parents && !parents.includes(parent ?? '')) {
      report(
        name === 'column'
          ? '`:::column` only means something directly in a `::::columns`'
          : `\`:::${name}\` only means something in a deck's slide, directly in \`:::::deck\`, \`:::column\` or \`:::incremental\``,
        node,
      )
    }
    if (label && (parents || name === 'steps')) {
      report(`\`:::${name}\` shows no title: remove its brackets`, label)
    }
    if (name === 'steps') {
      const first = node.children?.find((child) => child !== label)
      if (first?.type !== 'list' || !(/** @type {{ ordered?: boolean }} */ (first).ordered)) {
        report(
          '`:::steps` starts with a numbered list, `1. …`, whose items it shows one by one',
          node,
        )
      }
    }
  }

  visit(tree, [], undefined)
  return issues
}
