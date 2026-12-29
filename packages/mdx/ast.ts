import type { MdxJsxFlowElement } from 'satteri'

/** A node of the Markdown tree, as satteri gives it with directives and MDX. */
export type Node = {
  type: string
  value?: string
  name?: string | null
  lang?: string | null
  meta?: string | null
  url?: string
  depth?: number
  ordered?: boolean | null
  /** A directive's `{…}` attributes, or a JSX element's list of them. */
  attributes?: unknown
  data?: {
    directiveLabel?: boolean | null
    hName?: string
    hProperties?: Record<string, unknown>
  }
  position?: {
    start: { offset?: number; line?: number; column?: number }
    end: { offset?: number; line?: number }
  }
  children?: Node[]
}

/**
 * A prop of an element built in the tree: `true` for a bare attribute, `{ expression }` for JavaScript,
 * and any other value as its JSON. `false` and `null` leave it out.
 */
type Prop =
  | string
  | number
  | boolean
  | null
  | undefined
  | unknown[]
  | Record<string, unknown>
  | { expression: string }

/** A node's text, that of its children included: GFM turns an email, such as an annotator's, into a link. */
export const readText = (node: Node): string =>
  node.value ?? node.children?.map(readText).join('') ?? ''

/** A directive's label, the text between its brackets, apart from its other children. */
export function readLabel(node: Node) {
  const [first, ...rest] = node.children ?? []
  return first?.data?.directiveLabel
    ? { label: first, children: rest }
    : { label: undefined, children: node.children ?? [] }
}

/** Whether a node is the directive `:::name`. */
export const isDirective = (node: Node, name: string) =>
  node.type === 'containerDirective' && node.name === name

const isExpression = (value: Prop): value is { expression: string } =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && 'expression' in value

/** A JSX element in the tree, `<name {...props}>children</name>`, which MDX compiles like any other. */
export function jsx(
  name: string,
  props: Record<string, Prop>,
  children: Node[] = [],
): MdxJsxFlowElement {
  return {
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
                value: isExpression(value) ? value.expression : JSON.stringify(value),
              },
      })),
    // satteri types children by what may be in each element; any node may be here.
    children: children as never,
  }
}
