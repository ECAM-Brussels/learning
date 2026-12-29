// ESLint imports it (`.remarkrc.js`), and the pipeline compiles pages with the same functions,
// so that what ESLint accepts is what the site understands.
import { readLabel, readText, type Node } from './ast.ts'
import { deckBrackets, directives, environments } from './directives.ts'
import { readFence } from './fence.ts'

type Issue = { message: string; node: Node; rule: 'code' | 'directive' }

const directiveTypes = new Set(['containerDirective', 'leafDirective', 'textDirective'])

/**
 * What the pipeline would ignore or refuse in a page's Markdown tree, parsed with its directives:
 * a code block's options, and directives it doesn't know or that are out of place.
 */
export function syntaxIssues(tree: Node): Issue[] {
  const issues: Issue[] = []
  const deckIds = new Map<string, Node>()
  const report = (message: string, node: Node) =>
    issues.push({ message, node, rule: node.type === 'code' ? 'code' : 'directive' })

  /**
   * Visits `node`, `around` naming the directives around it and `parent` the one it is directly in,
   * `inSequence` whether a `Sequence` holds it.
   */
  const visit = (node: Node, around: string[], parent: string | undefined, inSequence = false) => {
    if (node.type === 'code') {
      const fence = readFence(node.lang, node.meta, node.value ?? '')
      for (const message of fence.issues) report(message, node)
      // Its lines are compiled as they are written (`listStepFences`), where indentation would shift them;
      // in an element or a box, a block starts at the first column, its lines unchanged.
      if (fence.step && node.position?.start.column !== 1)
        report(
          "Write a `step` block from the first column, outside lists: indented, its lines no longer read as a step's",
          node,
        )
      // A sequence saves its exercises' answers under its own id, by position.
      if (fence.step?.sequence && inSequence)
        report(
          'A `sequence` block is a sequence of its own: write it outside the `<Sequence>`, or its exercises inside it',
          node,
        )
      else if (fence.step && inSequence && /(?:^|\s)id=/.test(node.meta ?? ''))
        report(
          "A sequence saves the answers of its exercises under its own `id`, by position: remove the block's",
          node,
        )
    }
    if (directiveTypes.has(node.type)) checkDirective(node, around, parent)
    const isContainer = node.type === 'containerDirective'
    const inside = isContainer ? [...around, node.name ?? ''] : around
    // A div's brackets hold classes, whose colons are no directives.
    const label = isContainer && node.name === 'div' ? readLabel(node).label : undefined
    const sequence = inSequence || (node.type === 'mdxJsxFlowElement' && node.name === 'Sequence')
    for (const child of node.children ?? []) {
      if (child !== label)
        visit(child, inside, isContainer ? (node.name ?? undefined) : undefined, sequence)
    }
  }

  const checkDirective = (node: Node, around: string[], parent: string | undefined) => {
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
      if (first?.type !== 'list' || !first.ordered) {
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
