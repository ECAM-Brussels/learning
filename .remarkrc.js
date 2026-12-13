// Markdown syntax extensions used by the MDX content (see packages/mdx/config.ts).
// eslint-plugin-mdx reads this file so that it parses MDX the same way the site does:
// without remark-math, braces in $\frac{a}{b}$ would be parsed as JSX expressions.

import { closestAddress, internalAddress, pageAddresses } from './eslint/routes.js'
import { syntaxIssues } from './packages/mdx/syntax.js'

const directiveTypes = new Set(['containerDirective', 'leafDirective', 'textDirective'])

/**
 * Replaces directive nodes (:::exercise ... :::) with their children.
 * eslint-mdx does not descend into directives, so JSX and expressions inside them
 * would be invisible to ESLint and their imports reported as unused.
 * What the site's pipeline would ignore or refuse is found first, for `checkSyntax` to report.
 */
function unwrapDirectives() {
  const unwrap = (node) => {
    if (!('children' in node)) return
    node.children = node.children.flatMap((child) => {
      unwrap(child)
      return directiveTypes.has(child.type) ? child.children : [child]
    })
  }
  const transform = (tree) => {
    tree.data = { ...tree.data, syntaxIssues: syntaxIssues(tree) }
    unwrap(tree)
  }
  const data = this.data()
  ;(data.fromMarkdownExtensions ??= []).push({ transforms: [transform] })
}

/** Reports code blocks' options and directives that the site's pipeline (`packages/mdx/config.ts`) would ignore or refuse. */
function checkSyntax() {
  return (tree, file) => {
    for (const { message, node, rule } of tree.data?.syntaxIssues ?? []) {
      file.message(message, node, `mdx-syntax:${rule}`)
    }
  }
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
    checkSyntax,
  ],
}
