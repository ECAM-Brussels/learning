// @ts-check
// JavaScript rather than TypeScript: `issues.js`, which ESLint imports, reads trees with it.

/**
 * A node of the Markdown tree, as satteri gives it with directives and MDX.
 *
 * @typedef {object} Node
 * @property {string} type
 * @property {string} [value]
 * @property {string | null} [name]
 * @property {string | null} [lang]
 * @property {string | null} [meta]
 * @property {string} [url]
 * @property {number} [depth]
 * @property {boolean | null} [ordered]
 * @property {unknown} [attributes] A directive's `{…}` attributes, or a JSX element's list of them.
 * @property {{ directiveLabel?: boolean | null; hName?: string; hProperties?: Record<string, unknown> }} [data]
 * @property {{ start: { offset?: number; line?: number }; end: { offset?: number; line?: number } }} [position]
 * @property {Node[]} [children]
 */

/**
 * A prop of an element built in the tree: `true` for a bare attribute, `{ expression }` for JavaScript,
 * and any other value as its JSON. `false` and `null` leave it out.
 *
 * @typedef {string | number | boolean | null | undefined | unknown[] | Record<string, unknown> | { expression: string }} Prop
 */

/**
 * A node's text, that of its children included: GFM turns an email, such as an annotator's, into a link.
 *
 * @param {Node} node
 * @returns {string}
 */
export const readText = (node) => node.value ?? node.children?.map(readText).join('') ?? ''

/**
 * A directive's label, the text between its brackets, apart from its other children.
 *
 * @param {Node} node
 */
export function readLabel(node) {
  const [first, ...rest] = node.children ?? []
  return first?.data?.directiveLabel
    ? { label: first, children: rest }
    : { label: undefined, children: node.children ?? [] }
}

/**
 * Whether a node is the directive `:::name`.
 *
 * @param {Node} node
 * @param {string} name
 */
export const isDirective = (node, name) => node.type === 'containerDirective' && node.name === name

/** @param {Prop} value */
const isExpression = (value) =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && 'expression' in value

/**
 * A JSX element in the tree, `<name {...props}>children</name>`, which MDX compiles like any other.
 *
 * @param {string} name
 * @param {Record<string, Prop>} props
 * @param {Node[]} [children]
 * @returns {import('satteri').MdxJsxFlowElement}
 */
export function jsx(name, props, children = []) {
  // satteri types children by what may be in each element; any node may be here.
  return /** @type {import('satteri').MdxJsxFlowElement} */ ({
    type: 'mdxJsxFlowElement',
    name,
    attributes: Object.entries(props)
      .filter(([, value]) => value !== false && value != null)
      .map(([name, value]) => ({
        type: 'mdxJsxAttribute',
        name,
        value:
          value === true
            ? null
            : {
                // Even a string: MDX writes an attribute's text as it is, unescaped.
                type: 'mdxJsxAttributeValueExpression',
                value: isExpression(value)
                  ? /** @type {{ expression: string }} */ (value).expression
                  : JSON.stringify(value),
              },
      })),
    children: /** @type {never} */ (children),
  })
}
