// Markdown syntax extensions used by the MDX content (see packages/mdx/config.ts).
// eslint-plugin-mdx reads this file so that it parses MDX the same way the site does:
// without remark-math, braces in $\frac{a}{b}$ would be parsed as JSX expressions.

import { closestAddress, internalAddress, pageAddresses } from './eslint/routes.js'
import { syntaxIssues } from './packages/mdx/syntax.js'

const directiveTypes = new Set(['containerDirective', 'leafDirective', 'textDirective'])

/**
 * `<div class="…" />` at the classes of a `:::div[…]`, for ESLint's Tailwind rules to check as they check JSX:
 * eslint-mdx takes an expression's tree as given, whereas it finds an element's attributes in the source.
 */
function classesExpression({ value, start, end }) {
  const at = {
    range: [start.offset, end.offset],
    loc: {
      start: { line: start.line, column: start.column - 1 },
      end: { line: end.line, column: end.column - 1 },
    },
  }
  const name = (name) => ({ ...at, type: 'JSXIdentifier', name })
  const element = {
    ...at,
    type: 'JSXElement',
    openingElement: {
      ...at,
      type: 'JSXOpeningElement',
      name: name('div'),
      attributes: [
        {
          ...at,
          type: 'JSXAttribute',
          name: name('class'),
          // Without quotes, the Tailwind rules read all of it as the classes.
          value: { ...at, type: 'Literal', value, raw: value },
        },
      ],
      selfClosing: true,
    },
    closingElement: null,
    children: [],
  }
  return {
    type: 'mdxFlowExpression',
    value: '',
    position: { start, end },
    data: {
      estree: {
        ...at,
        type: 'Program',
        sourceType: 'module',
        body: [{ ...at, type: 'ExpressionStatement', expression: element }],
        comments: [],
      },
    },
  }
}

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
      if (!directiveTypes.has(child.type)) return [child]
      const [label, ...rest] = child.children
      const classes = child.name === 'div' && label?.data?.classes
      return classes ? [classesExpression(classes), ...rest] : child.children
    })
  }
  const transform = (tree) => {
    tree.data = { ...tree.data, syntaxIssues: syntaxIssues(tree) }
    unwrap(tree)
  }
  const data = this.data()
  ;(data.fromMarkdownExtensions ??= []).push({
    exit: {
      // The source between a container's brackets, for a div's classes: its label has read `lg:grid` as a directive.
      directiveContainerLabelString(token) {
        const label = this.stack.at(-1)
        label.data = {
          ...label.data,
          classes: { value: this.sliceSerialize(token), start: token.start, end: token.end },
        }
      },
    },
    transforms: [transform],
  })
}

/** Reports code blocks' options and directives that the site's pipeline (`packages/mdx/config.ts`) would ignore or refuse. */
function checkSyntax() {
  return (tree, file) => {
    for (const { message, node, rule } of tree.data?.syntaxIssues ?? []) {
      file.message(message, node, `mdx-syntax:${rule}`)
    }
  }
}

/**
 * The site's own address. A link written with it would open in a new tab, as `packages/mdx/index.tsx` opens
 * every link starting with `http`, and would reload the whole site: write the path alone.
 */
const siteOrigin = 'https://learning-next.ecam.be'

/** Reports a Markdown link to an address of the site that is not one of its pages, or that names the site. */
function checkPageLinks() {
  const addresses = pageAddresses()
  return (tree, file) => {
    const visit = (node) => {
      if ((node.type === 'link' || node.type === 'definition') && typeof node.url === 'string') {
        const url = new URL(node.url, siteOrigin)
        if (
          node.url.startsWith(siteOrigin) ||
          (node.url.startsWith('//') && url.origin === siteOrigin)
        ) {
          file.message(
            `write ${url.pathname + url.search + url.hash} rather than the site's address, ` +
              'which opens in a new tab and loads the whole site again',
            node,
            'page-links:own-site',
          )
        }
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
