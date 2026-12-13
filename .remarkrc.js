// Markdown syntax extensions used by the MDX content (see packages/mdx/config.ts).
// eslint-plugin-mdx reads this file so that it parses MDX the same way the site does:
// without remark-math, braces in $\frac{a}{b}$ would be parsed as JSX expressions.

import { closestAddress, internalAddress, pageAddresses } from './eslint/routes.js'

const directiveTypes = new Set(['containerDirective', 'leafDirective', 'textDirective'])

/**
 * Replaces directive nodes (:::exercise ... :::) with their children.
 * eslint-mdx does not descend into directives, so JSX and expressions inside them
 * would be invisible to ESLint and their imports reported as unused.
 */
function unwrapDirectives() {
  const unwrap = (node) => {
    if (!('children' in node)) return
    node.children = node.children.flatMap((child) => {
      unwrap(child)
      return directiveTypes.has(child.type) ? child.children : [child]
    })
  }
  const data = this.data()
  ;(data.fromMarkdownExtensions ??= []).push({ transforms: [unwrap] })
}

/** Reports a Markdown link to an address of the site that is not one of its pages. */
function checkPageLinks() {
  const addresses = pageAddresses()
  return (tree, file) => {
    const visit = (node) => {
      if ((node.type === 'link' || node.type === 'definition') && typeof node.url === 'string') {
        const address = internalAddress(node.url)
        if (address !== null && !addresses.has(address)) {
          const closest = closestAddress(address, addresses)
          file.message(
            `${node.url} is not a page of the site` +
              (closest ? ` (did you mean ${closest}?)` : ''),
            node,
            'page-links:missing',
          )
        }
      }
      node.children?.forEach(visit)
    }
    visit(tree)
  }
}

export default {
  plugins: [
    'remark-frontmatter',
    'remark-gfm',
    'remark-math',
    'remark-directive',
    unwrapDirectives,
    checkPageLinks,
  ],
}
