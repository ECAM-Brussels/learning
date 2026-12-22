import { evaluate } from 'satteri'
import config from './config'

export type Tree = { type: string; [prop: string]: unknown }

/** A component that renders as its name, for the tests to read the tree a page renders. */
export const named = (displayName: string) =>
  Object.assign((props: object) => ({ type: displayName, props }), { displayName })

/** The tree MDX renders, with components by name and props such as `title` rendered too. */
function render(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(render)
  if (node === null || typeof node !== 'object') return node
  const { type, props = {} } = node as { type: unknown; props?: Record<string, unknown> }
  const name = typeof type === 'string' ? type : (type as { displayName?: string }).displayName
  if (name === undefined) return render((type as (props: object) => unknown)(props))
  return {
    type: name,
    ...Object.fromEntries(Object.entries(props).map(([key, value]) => [key, render(value)])),
  }
}

/** A page compiled by the site's pipeline, and the tree it renders with `components`. */
export function compile(source: string, components: Record<string, unknown>) {
  const exports = evaluate(source, {
    features: config.features,
    mdastPlugins: config.mdastPlugins,
    providerImportSource: '@learning/mdx',
    Fragment: 'Fragment',
    jsx: (type, props) => ({ type, props }),
    jsxs: (type, props) => ({ type, props }),
    useMDXComponents: () => components,
  }) as { default: (props: object) => unknown; [name: string]: unknown }
  return { exports, tree: render(exports.default({})) as Tree }
}
