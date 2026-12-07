import { escapes } from './jsx-no-break-space.js'
import { pageLang } from './routes.js'

const NARROW = ' '
const NBSP = ' '

// Only the space before the mark is checked, and only when the mark ends a word (followed by a
// space or the end of the text), so that URLs, times and `a:b` in JSX text are left alone.
const pattern = /([\p{L}\p{N}).»*_]?)([ \t\n\u00A0\u202F]*)([?!;:])(?=\s|$)/gu

const CODE = new Set(['code', 'Code', 'pre', 'kbd', 'samp'])

const names = {
  [NBSP]: 'no-break space (U+00A0)',
  [NARROW]: 'narrow no-break space (U+202F)',
}

const describe = (space) =>
  !space
    ? 'no space'
    : space === NBSP
      ? 'a no-break space'
      : space === NARROW
        ? 'a narrow no-break space'
        : 'a normal space'

const previousString = (node) => {
  const siblings = node.parent?.children ?? []
  const previous = siblings[siblings.indexOf(node) - 1]
  const expression = previous?.type === 'JSXExpressionContainer' && previous.expression
  return expression?.type === 'Literal' && typeof expression.value === 'string'
    ? expression.value
    : undefined
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'layout',
    fixable: 'whitespace',
    docs: {
      description: 'Require French no-break spaces before ? ! ; and : in JSX text and MDX prose',
    },
    messages: {
      space: 'Put a {{name}} before “{{mark}}” in French text, not {{found}}.',
    },
  },
  create(context) {
    if (pageLang(context.filename) !== 'fr') return {}
    // Solid's compiler drops a literal no-break space in JSX text (`jsx-no-break-space.js`).
    const mdx = context.filename.endsWith('.mdx')
    const check = (node) => {
      for (let parent = node.parent; parent; parent = parent.parent) {
        if (parent.type !== 'JSXElement') continue
        const { name } = parent.openingElement
        if (name.type === 'JSXIdentifier' && CODE.has(name.name)) return
      }
      // The raw text, not `node.value`, so that offsets match the source despite entities.
      const text = context.sourceCode.getText(node)
      for (const match of text.matchAll(pattern)) {
        const [, before, space, mark] = match
        const expected = mark === ':' ? NBSP : NARROW
        // A space written as an expression, `x{'\u202f'}?`, as Solid's compiler drops a literal one
        // in JSX text. Prettier may put the mark on the next line: JSX drops that line break.
        const previous = !before && match.index === 0 ? previousString(node)?.at(-1) : undefined
        if (previous === NBSP || previous === NARROW) {
          if (previous !== expected) {
            const at = node.range[0] + match.index + space.length
            context.report({
              node,
              loc: {
                start: context.sourceCode.getLocFromIndex(at),
                end: context.sourceCode.getLocFromIndex(at + 1),
              },
              messageId: 'space',
              data: { mark, name: names[expected], found: describe(previous) },
            })
          }
          continue
        }
        // Nothing before the mark in this text node: it follows an expression, such as `{x}?`.
        if (!before && !space) continue
        // JSX drops a line break and the spaces and tabs around it, so what renders is what
        // follows the indentation of the mark's line (Prettier often wraps before the mark).
        // Markdown (`MDText`, from eslint-mdx) renders a line break as a space instead.
        const rendered =
          node.type !== 'JSXText'
            ? space
            : space.includes('\n')
              ? space.slice(space.lastIndexOf('\n') + 1).replace(/^[ \t]+/, '')
              : space
        if (rendered === expected) continue
        const start = node.range[0] + match.index + before.length
        const end = start + space.length
        context.report({
          node,
          loc: {
            start: context.sourceCode.getLocFromIndex(start),
            end: context.sourceCode.getLocFromIndex(end + 1),
          },
          messageId: 'space',
          data: { mark, name: names[expected], found: describe(rendered) },
          fix: (fixer) => fixer.replaceTextRange([start, end], mdx ? expected : escapes[expected]),
        })
      }
    }
    return { JSXText: check, MDText: check }
  },
}
