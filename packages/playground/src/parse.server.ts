import config from '@learning/mdx/config'
import { readFence } from '@learning/mdx/fence'
import { readFrontmatter } from '@learning/mdx/frontmatter'
import { syntaxIssues } from '@learning/mdx/issues'
import { mdxToHast, mdxToMdast } from 'satteri'
import 'server-only'
import type { Attribute, Issue, Node, Parsed, Position } from './tree'

type Point = { line: number; column: number }
type HastNode = {
  type: string
  tagName?: string
  name?: string | null
  value?: string
  properties?: Record<string, unknown>
  /** `value` is a string written as such, `{ value }` the code of an expression, and none a bare `disabled`. */
  attributes?: { type: string; name?: string; value?: string | { value: string } | null }[]
  children?: HastNode[]
  data?: { _mdxExplicitJsx?: boolean }
  position?: { start: Point; end: Point }
}

function toPosition(position: HastNode['position']): Position | undefined {
  if (!position) return undefined
  return {
    line: position.start.line,
    column: position.start.column,
    endLine: position.end.line,
    endColumn: position.end.column,
  }
}

function toAttribute(attribute: NonNullable<HastNode['attributes']>[number]): Attribute {
  const { name = '', value } = attribute
  // `{...props}`, whose code is its value.
  if (attribute.type !== 'mdxJsxAttribute')
    return { expression: typeof value === 'string' ? value : '' }
  if (value === null || value === undefined) return { name, expression: 'true' }
  if (typeof value === 'string') return { name, text: value }
  return { name, expression: value.value }
}

/** The node the playground reads of one of satteri's. */
function toNode(node: HastNode): Node | undefined {
  const position = toPosition(node.position)
  const children = () => (node.children ?? []).flatMap((child) => toNode(child) ?? [])
  switch (node.type) {
    case 'text':
      return { type: 'text', value: node.value ?? '' }
    case 'element':
      return {
        type: 'element',
        tag: node.tagName ?? 'span',
        properties: node.properties ?? {},
        children: children(),
        position,
      }
    case 'mdxJsxFlowElement':
    case 'mdxJsxTextElement':
      return {
        type: 'component',
        // `<>…</>`, a fragment, has no name.
        name: node.name ?? '',
        written: node.data?._mdxExplicitJsx === true,
        attributes: (node.attributes ?? []).map(toAttribute),
        children: children(),
        position,
      }
    case 'mdxFlowExpression':
    case 'mdxTextExpression':
      return { type: 'expression', value: node.value ?? '', position }
    case 'mdxjsEsm':
      return { type: 'esm', value: node.value ?? '', position }
    default:
      // Comments, raw HTML (none in MDX) and the frontmatter show nothing.
      return undefined
  }
}

type CodeNode = HastNode & { lang?: string | null; meta?: string | null; value?: string }

/** The code blocks of a Markdown tree. */
function* findCode(node: CodeNode): Generator<CodeNode> {
  if (node.type === 'code') yield node
  for (const child of (node.children ?? []) as CodeNode[]) yield* findCode(child)
}

/** satteri's errors start with where they are, `3:7: Unexpected…`. */
function readError(error: unknown): Issue {
  const message = error instanceof Error ? error.message : String(error)
  const [, line = '1', column = '1', rest = message] = /^(\d+):(\d+):\s?([^]*)/.exec(message) ?? []
  const at = { line: Number(line), column: Number(column) }
  return {
    message: `La page ne peut pas être lue\u00a0: ${rest}`,
    position: { ...at, endLine: at.line, endColumn: at.column + 1 },
    severity: 'error',
  }
}

/**
 * A page's tree, as the site's pipeline compiles it, and what is wrong in it.
 * The pipeline leaves the frontmatter out: it is only checked.
 */
export function parsePageSource(source: string): Parsed {
  const issues: Issue[] = (readFrontmatter(source)?.issues ?? []).map((issue) => ({
    message: issue.message,
    position: { line: 1, column: 1, endLine: 1, endColumn: 4 },
    severity: 'error',
  }))
  try {
    const mdast = mdxToMdast(source, { features: config.features })
    for (const { message, node } of syntaxIssues(mdast)) {
      const position = toPosition((node as { position?: HastNode['position'] }).position)
      if (position) issues.push({ message, position, severity: 'warning' })
    }
    for (const node of findCode(mdast as never)) {
      const position = toPosition(node.position)
      const fence = readFence(node.lang, node.meta, node.value ?? '')
      if (position && (fence.runs || fence.playground)) {
        issues.push({
          message: fence.runs
            ? "Le code ne s'exécute pas dans le bac à sable\u00a0: il est seulement affiché."
            : "Un bac à sable ne s'ouvre pas dans un autre\u00a0: son code est seulement affiché.",
          position,
          severity: 'warning',
        })
      }
    }
    const tree = mdxToHast(source, {
      features: config.features,
      mdastPlugins: config.mdastPlugins,
    }) as HastNode
    return { nodes: (tree.children ?? []).flatMap((node) => toNode(node) ?? []), issues }
  } catch (error) {
    return { nodes: null, issues: [...issues, readError(error)] }
  }
}
