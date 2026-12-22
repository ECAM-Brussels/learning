// @ts-check
// JavaScript rather than TypeScript: ESLint imports it (`.remarkrc.js`), in whichever Node the editor runs.
// The pipeline compiles pages with the same functions, so that what ESLint accepts is what the site understands.
import { readLabel, readText } from './ast.js'
import { deckBrackets, directives, environments } from './directives.js'
import { readFence } from './fence.js'

/** @typedef {import('./ast.js').Node} Node */

/** @typedef {{ message: string; node: Node; rule: 'code' | 'directive' }} Issue */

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
   * @param {string[]} around the names of the directives around it
   * @param {string | undefined} parent the name of the directive it is directly in
   */
  const visit = (node, around, parent) => {
    if (node.type === 'code') {
      for (const message of readFence(node.lang, node.meta, node.value ?? '').issues)
        report(message, node)
    }
    if (directiveTypes.has(node.type)) checkDirective(node, around, parent)
    const isContainer = node.type === 'containerDirective'
    const inside = isContainer ? [...around, node.name ?? ''] : around
    // A div's brackets hold classes, whose colons are no directives.
    const label = isContainer && node.name === 'div' ? readLabel(node).label : undefined
    for (const child of node.children ?? []) {
      if (child !== label) visit(child, inside, isContainer ? (node.name ?? undefined) : undefined)
    }
  }

  /** @param {Node} node @param {string[]} around @param {string | undefined} parent */
  const checkDirective = (node, around, parent) => {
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
    const label = readLabel(node).label
    const attributes = Object.keys(node.attributes ?? {})
    if (!Object.hasOwn(directives, name)) {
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
      if (around.includes('deck')) report('A deck cannot be inside another deck', node)
      const brackets = deckBrackets(label ? readText(label) : '')
      for (const message of brackets.issues) report(message, label ?? node)
      const id = brackets.deck.id ?? ''
      if (deckIds.has(id)) {
        report(
          id
            ? `Another deck of this page has the id "${id}"`
            : 'Give each deck of this page its own `id="…"` in its brackets: their drawings would mix',
          node,
        )
      }
      deckIds.set(id, node)
      const children = readLabel(node).children
      const section = children.findIndex((child) => child.type === 'heading' && child.depth === 1)
      for (const child of children.slice(section === -1 ? children.length : section)) {
        if (child.type === 'mdxJsxFlowElement' && child.name === 'Deck.Stack') {
          report(
            'A section is already a stack: `<Deck.Stack>` can only come before the first `#`',
            child,
          )
        }
      }
      return
    }
    if (attributes.length) report(`\`:::${name}\` takes no attributes in braces`, node)
    const parents = directives[name]?.in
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
