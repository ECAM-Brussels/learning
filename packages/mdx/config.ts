import { defineMdastPlugin } from 'satteri'
import { deck } from './deck.ts'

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
const textOf = (node: TextNode): string => node.value ?? node.children?.map(textOf).join('') ?? ''

const directives = defineMdastPlugin({
  name: 'directives',
  containerDirective(node, ctx) {
    const [labelNode, ...children] = node.children
    const isLabel = Boolean(
      (labelNode as { data?: { directiveLabel?: boolean } } | undefined)?.data?.directiveLabel,
    )
    const label = isLabel ? textOf(labelNode as unknown as TextNode) : undefined

    ctx.setProperty(node, 'children', isLabel ? children : node.children)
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

/** The fences a framework's component is written in, and the language `Code` takes for each. */
const JS_LANGS: Record<string, string> = {
  tsx: 'tsx',
  jsx: 'jsx',
  ts: 'typescript',
  typescript: 'typescript',
  js: 'javascript',
  javascript: 'javascript',
}

function splitHidden(code: string): [string, string | undefined] {
  const lines = code.split('\n')
  const marker = lines.findIndex((line) => line.trim() === '#| hidden')
  if (marker === -1) return [code, undefined]
  return [lines.slice(0, marker).join('\n'), lines.slice(marker + 1).join('\n')]
}

const code = defineMdastPlugin({
  name: 'code-meta',
  code(node) {
    const run = node.meta?.includes('run') ?? false
    const highlight: number[] = []
    const match = node.meta?.match(/highlight="([^"]*)"/)
    const mode = node.meta?.includes('manual') ? 'manual' : 'automatic'
    const layout = node.meta && /(?:^|\s)side(?:\s|$)/.test(node.meta) ? { layout: 'side' } : {}
    if (match?.[1]) {
      const list = match[1].split(',').flatMap((item) => {
        const [start, end] = item.split('-').map(Number) as [number, number | undefined]
        return end !== undefined
          ? Array.from({ length: end - start + 1 }, (_, i) => start + i)
          : [start]
      })
      highlight.push(...list)
    }
    const framework = node.meta?.match(/framework="(solid|react)"/)?.[1]
    if (framework && node.lang && node.lang in JS_LANGS) {
      const root = /root="([^"]*)"/.exec(node.meta)?.[1]
      return component('Code', {
        lang: JS_LANGS[node.lang],
        children: node.value,
        run: true,
        framework,
        ...(root ? { root } : {}),
        highlight,
        mode,
        ...layout,
      })
    }
    if (node.lang === 'python' && run) {
      const math = node.meta?.includes('math') ?? false
      // Lines after `#| hidden` run after the student's code but aren't shown.
      const [shown, hidden] = splitHidden(node.value)
      return component('Code', {
        lang: node.lang,
        children: shown,
        ...(hidden ? { hidden } : {}),
        run,
        math,
        highlight,
        mode,
        ...layout,
      })
    }
    return component('Highlight', {
      lang: node.lang === 'mdx' ? 'jsx' : node.lang,
      code: node.value,
    })
  },
})

const math = defineMdastPlugin({
  name: 'math',
  inlineMath: (node) => component('Latex', { value: node.value }),
  math: (node) => component('Latex', { value: node.value, displayMode: true }),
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
