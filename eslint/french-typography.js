import { pageLang } from './routes.js'

const NARROW = ' '
const NBSP = ' '

// Only the space before the mark is checked, and only when the mark ends a word (followed by a
// space or the end of the text), so that URLs, times and `a:b` in JSX text are left alone.
const pattern = /([\p{L}\p{N}).»*_]?)([ \t\n\u00A0\u202F]*)([?!;:])(?=\s|$)/gu

const CODE = new Set(['code', 'Code', 'pre', 'kbd', 'samp'])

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
        // Nothing before the mark in this text node: it follows an expression, such as `{x}?`.
        if (!before && !space) continue
        const expected = mark === ':' ? NBSP : NARROW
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
          data: {
            mark,
            name: mark === ':' ? 'no-break space (U+00A0)' : 'narrow no-break space (U+202F)',
            found: !rendered
              ? 'no space'
              : rendered === NBSP
                ? 'a no-break space'
                : rendered === NARROW
                  ? 'a narrow no-break space'
                  : 'a normal space',
          },
          fix: (fixer) => fixer.replaceTextRange([start, end], expected),
        })
      }
    }
    return { JSXText: check, MDText: check }
  },
}
