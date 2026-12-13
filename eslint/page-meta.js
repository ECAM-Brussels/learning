import { readFrontmatter } from '../packages/mdx/frontmatter.js'

/**
 * Checks an MDX page's frontmatter against what `Meta` takes, as the build does,
 * and asks for one instead of `defineMeta`.
 *
 * @type {import('eslint').Rule.RuleModule}
 */
export default {
  meta: {
    type: 'problem',
    docs: { description: "Check an MDX page's frontmatter" },
    messages: {
      invalid: '{{message}}',
      defineMeta:
        "Give the page's metadata as its frontmatter, between `---` lines at the top of the page, rather than with `defineMeta`.",
    },
  },
  create(context) {
    const { sourceCode } = context
    return {
      Program() {
        for (const issue of readFrontmatter(sourceCode.text)?.issues ?? []) {
          context.report({
            loc: {
              start: sourceCode.getLocFromIndex(issue.start),
              end: sourceCode.getLocFromIndex(issue.end),
            },
            messageId: 'invalid',
            data: { message: issue.message },
          })
        }
      },
      CallExpression(node) {
        if (node.callee.type === 'Identifier' && node.callee.name === 'defineMeta') {
          context.report({ node, messageId: 'defineMeta' })
        }
      },
    }
  },
}
