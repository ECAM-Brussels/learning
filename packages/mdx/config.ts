import { defineMdastPlugin } from 'satteri'
import { deck } from './deck.ts'
import { renderLatex } from './katex.ts'
import { divClasses, readFence } from './syntax.js'

function component(
  name: string,
  attributes: Record<string, unknown>,
): {
  type: 'mdxJsxFlowElement'
  name: string
  attributes: {
    type: 'mdxJsxAttribute'
    name: string
    value: null | { type: 'mdxJsxAttributeValueExpression'; value: string }
  }[]
  children: []
}
function component<C extends unknown[]>(
  name: string,
  attributes: Record<string, unknown>,
  children: C,
): {
  type: 'mdxJsxFlowElement'
  name: string
  attributes: {
    type: 'mdxJsxAttribute'
    name: string
    value: null | { type: 'mdxJsxAttributeValueExpression'; value: string }
  }[]
  children: C
}
function component(name: string, attributes: Record<string, unknown>, children: unknown[] = []) {
  return {
    type: 'mdxJsxFlowElement' as const,
    name,
    attributes: Object.entries(attributes)
      .filter(([, value]) => value !== false && value != null)
      .map(([name, value]) => ({
        type: 'mdxJsxAttribute' as const,
        name,
        value:
          value === true
            ? null
            : { type: 'mdxJsxAttributeValueExpression' as const, value: JSON.stringify(value) },
      })),
    children,
  }
}

type TextNode = { value?: string; children?: TextNode[] }
/** A node's text, including that of links: GFM turns an email, such as an annotator's, into one. */
const readText = (node: TextNode): string =>
  node.value ?? node.children?.map(readText).join('') ?? ''

const directives = ({ source }: { source: string }) =>
  defineMdastPlugin({
    name: 'directives',
    options: { position: true },
    containerDirective(node, ctx) {
      const [labelNode, ...children] = node.children
      const isLabel = Boolean(
        (labelNode as { data?: { directiveLabel?: boolean } } | undefined)?.data?.directiveLabel,
      )
      const label = isLabel ? readText(labelNode as unknown as TextNode) : undefined

      ctx.setProperty(node, 'children', isLabel ? children : node.children)
      if (node.name === 'div') {
        const classes = isLabel ? divClasses(source, labelNode as never) : ''
        ctx.setProperty(node, 'data', { hName: 'div', hProperties: { class: classes } })
        return
      }
      ctx.setProperty(node, 'data', {
        hName: 'div',
        hProperties: {
          'data-type': node.name,
          'data-label': label,
          ...node.attributes,
        },
      })
    },
  })

const code = defineMdastPlugin({
  name: 'code-meta',
  code(node) {
    // What the options of a block don't say is left out: `.remarkrc.js` reports it.
    const fence = readFence(node.lang, node.meta, node.value)
    if (fence.runs) return component('Code', fence.props)
    return component('Highlight', {
      lang: node.lang === 'mdx' ? 'jsx' : node.lang,
      code: node.value,
    })
  },
})

/**
 * The LaTeX of a `tex` template without values, as `tex` displays it, as `String.raw` reads the template:
 * on its own line with `tex.display`, within the text with `tex.inline`, and otherwise on its own line when it has several.
 */
export function readStaticTex(expression: string) {
  const match = /^\s*tex(?:\.(display|inline))?`((?:[^`\\$]|\\[^`]|\$(?!\{))*)`\s*$/.exec(
    expression,
  )
  if (!match) return undefined
  const [, kind, latex = ''] = match
  return { latex, displayMode: kind ? kind === 'display' : latex.includes('\n') }
}

/** Formulas the page writes out are rendered as it is built, so that the browser needn't load KaTeX for them. */
const formula = (latex: string, displayMode: boolean) =>
  component('Formula', { html: renderLatex(latex, displayMode) })

const math = defineMdastPlugin({
  name: 'math',
  inlineMath: (node) => formula(node.value, false),
  math: (node) => formula(node.value, true),
  mdxTextExpression(node) {
    const tex = readStaticTex(node.value)
    if (tex) return formula(tex.latex, tex.displayMode)
  },
  mdxFlowExpression(node) {
    const tex = readStaticTex(node.value)
    if (tex) return formula(tex.latex, tex.displayMode)
  },
})

const steps = defineMdastPlugin({
  name: 'steps',
  containerDirective(node, ctx) {
    if (node.name !== 'steps') return

    const [labelNode, ...children] = node.children
    const isLabel = Boolean(
      (labelNode as { data?: { directiveLabel?: boolean } } | undefined)?.data?.directiveLabel,
    )

    const list = isLabel ? children[0] : labelNode
    if (list?.type !== 'list' || !list.ordered) return

    const sections = list.children.map((item) => component('section', {}, [...item.children]))
    const wrapped = component('Steps', {}, sections)

    const rest = isLabel ? children.slice(1) : node.children.slice(1)
    if (isLabel && labelNode) {
      ctx.setProperty(node, 'children', [labelNode, wrapped, ...rest])
      return
    }
    ctx.setProperty(node, 'children', [wrapped, ...rest])
  },
})

export default {
  features: { math: true, directive: true },
  mdx: { jsx: true, providerImportSource: '@learning/mdx' },
  // deck last: it moves what the others have turned into components.
  mdastPlugins: [code, steps, directives, math, deck],
}
