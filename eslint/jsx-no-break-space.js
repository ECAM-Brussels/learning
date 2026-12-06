// Solid's compiler turns a literal U+00A0 or U+202F in JSX text into a normal space, wherever it is
// in the line, whereas it keeps one written as a string expression. MDX keeps the literal ones,
// as its compiler makes JSX text into string props: this rule is for .jsx and .tsx files only.
export const escapes = { '\u00A0': "{'\\u00a0'}", '\u202F': "{'\\u202f'}" }

const names = {
  '\u00A0': 'no-break space (U+00A0)',
  '\u202F': 'narrow no-break space (U+202F)',
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    fixable: 'code',
    docs: {
      description: 'Require no-break spaces in JSX text to be written as string expressions',
    },
    messages: {
      literal:
        "Write this {{name}} as {{escape}}: Solid's compiler turns a literal one in JSX text into a normal space.",
    },
  },
  create(context) {
    const { sourceCode } = context
    return {
      JSXText(node) {
        // The raw text, not `node.value`, so that offsets match the source despite entities.
        const text = sourceCode.getText(node)
        for (const match of text.matchAll(/[\u00A0\u202F]/g)) {
          const start = node.range[0] + match.index
          const [char] = match
          context.report({
            node,
            loc: {
              start: sourceCode.getLocFromIndex(start),
              end: sourceCode.getLocFromIndex(start + 1),
            },
            messageId: 'literal',
            data: { name: names[char], escape: escapes[char] },
            fix: (fixer) => fixer.replaceTextRange([start, start + 1], escapes[char]),
          })
        }
      },
    }
  },
}
