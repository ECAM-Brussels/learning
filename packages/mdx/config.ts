import { defineMdastPlugin, type MdastTarget, type MdastVisitorFn } from 'satteri'
import { jsx, readLabel, readText } from './ast.ts'
import { deck } from './deck.ts'
import { directives, divClasses } from './directives.ts'
import { readFence } from './fence.ts'
import { isDisplayedTex, renderLatex } from './katex.ts'

/** What each directive becomes, from the table of `directives.ts`; a deck becomes its own (`deck.ts`), once the rest has. */
const directivesPlugin = ({ source }: { source: string }) =>
  defineMdastPlugin({
    name: 'directives',
    options: { position: true },
    containerDirective(node, ctx) {
      const { kind } = Object.hasOwn(directives, node.name) ? directives[node.name]! : {}
      if (kind === 'deck') return
      const { label, children } = readLabel(node)
      // satteri types a directive's children by what Markdown may put there; ours are its own nodes.
      if (kind === 'div') {
        ctx.setProperty(node, 'children', children as never)
        ctx.setProperty(node, 'data', {
          hName: 'div',
          hProperties: { class: label ? divClasses(source, label) : '' },
        })
        return
      }
      const [list, ...rest] = children
      // `:::steps` shows the items of its numbered list one by one, each a section.
      const steps =
        kind === 'steps' && list?.type === 'list' && list.ordered
          ? [
              jsx(
                'Steps',
                {},
                (list.children ?? []).map((item) => jsx('section', {}, item.children)),
              ),
              ...rest,
            ]
          : children
      ctx.setProperty(node, 'children', steps as never)
      ctx.setProperty(node, 'data', {
        hName: 'div',
        hProperties: {
          'data-type': node.name,
          'data-label': label && readText(label),
          ...node.attributes,
        },
      })
    },
  })

/** Whether a `Sequence` holds the node, however deep. */
function inSequence(node: Readonly<MdastTarget>, ctx: Parameters<MdastVisitorFn<MdastTarget>>[1]) {
  for (let parent = ctx.parent(node); parent; parent = ctx.parent(parent))
    if (parent.type === 'mdxJsxFlowElement' && parent.name === 'Sequence') return true
  return false
}

const code = defineMdastPlugin({
  name: 'code-meta',
  code(node, ctx) {
    // What the options of a block don't say is left out: the checks of the page report it (`issues.ts`).
    const fence = readFence(node.lang, node.meta, node.value)
    if (fence.runs) return jsx('Code', fence.props as never)
    if (fence.playground) return jsx('Playground', { code: node.value })
    // The page imports it from its own blocks (`writeStepImport`).
    // In a sequence, it saves its answers under the sequence's id, by position, which an id of its own would override.
    // A `sequence` block's component gives the sequence its id itself.
    if (fence.step)
      return jsx(
        fence.step.name,
        fence.step.sequence || inSequence(node, ctx) ? {} : { id: fence.step.id },
      )
    return jsx('Highlight', {
      lang: node.lang === 'mdx' ? 'jsx' : node.lang,
      code: node.value,
    })
  },
})

/**
 * The LaTeX of a `tex` template without values, as `String.raw` reads it, and whether `tex` displays it on a line of its own.
 */
export function readStaticTex(expression: string) {
  const match = /^\s*tex(?:\.(display|inline))?`((?:[^`\\$]|\\[^`]|\$(?!\{))*)`\s*$/.exec(
    expression,
  )
  if (!match) return undefined
  const [, kind, latex = ''] = match
  return { latex, displayMode: isDisplayedTex(latex, kind ? kind === 'display' : undefined) }
}

/** Formulas the page writes out are rendered as it is built, so that the browser needn't load KaTeX for them. */
const formula = (latex: string, displayMode: boolean) =>
  jsx('Formula', { html: renderLatex(latex, displayMode) })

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

const markLine: MdastVisitorFn<MdastTarget> = (node, ctx) => {
  const line = node.position?.start.line
  if (!line) return
  const data = node.data as { hProperties?: object } | undefined
  ctx.setProperty(node, 'data', {
    ...data,
    hProperties: { ...data?.hProperties, 'data-line': String(line) },
  })
}

/**
 * Marks each block of Markdown with the line of the source it starts on, `data-line`,
 * where an editor beside the page leads a double click on it (`packages/vscode`, the playground's frame).
 * Only where an editor shows the page: the development server and the playground.
 */
export const sourceLines = defineMdastPlugin({
  name: 'source-lines',
  options: { position: true },
  paragraph: markLine,
  heading: markLine,
  list: markLine,
  blockquote: markLine,
  table: markLine,
})

export default {
  features: { math: true, directive: true },
  mdx: { jsx: true, providerImportSource: '@learning/mdx' },
  // deck last: it moves what the others have turned into components.
  mdastPlugins: [code, directivesPlugin, math, deck],
}
