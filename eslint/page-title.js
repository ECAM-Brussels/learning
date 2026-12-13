import { readFrontmatter } from '../packages/mdx/frontmatter.js'
import { needsTitle } from './routes.js'

const isTitle = (property) =>
  // What a spread holds can't be read here: it may give the title.
  property.type === 'SpreadElement' ||
  property.type === 'JSXSpreadAttribute' ||
  (property.key ?? property.name)?.name === 'title'

/**
 * `title` is optional on `Meta`, for a home page that takes its course's:
 * any other page without one would be missing from the breadcrumbs.
 *
 * @type {import('eslint').Rule.RuleModule}
 */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Require a title on every page that no layout gives one' },
    messages: {
      missing:
        'Give this page a title, with `title: …` in an MDX page\'s frontmatter or `<Meta title="…">` in TSX: without one, it is missing from the breadcrumbs and shows its course\'s title in the browser tab.',
    },
  },
  create(context) {
    if (!needsTitle(context.filename)) return {}
    let titled = false
    let untitled
    const check = (node, properties) => {
      if (properties.some(isTitle)) titled = true
      else untitled ??= node
    }
    const frontmatter = readFrontmatter(context.sourceCode.text)
    // `pages/meta` reports an invalid one.
    if (frontmatter?.meta?.title !== undefined || frontmatter?.issues.length) titled = true
    return {
      JSXOpeningElement(node) {
        if (node.name.type === 'JSXIdentifier' && node.name.name === 'Meta') {
          check(node, node.attributes)
        }
      },
      'Program:exit'() {
        if (titled) return
        context.report({
          ...(untitled ? { node: untitled } : { loc: { line: 1, column: 0 } }),
          messageId: 'missing',
        })
      },
    }
  },
}
