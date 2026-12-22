import { createHash } from 'node:crypto'
import { parseSync, type Plugin } from 'vite'

/**
 * Keeps what `server$` marks on the server, in both builds, so that the browser's and the server's agree:
 *
 * - `answer={server$('b')}` on a step, in a page: the value moves into a server function, `grader`,
 *   which grades the step's answers with it (`gradeRequest`), and the browser gets a value of the same form, `''`.
 *   The keys of an object written in another attribute, which the hidden value names (a multiple choice's `choices`),
 *   are renamed after what each shows, in that order, so that neither tells the answer.
 * - `render: server$((params) => …)` in `defineQuestion('id', { step, … })`: the render moves into a server function,
 *   which draws the question and grades its answers (`serveQuestion`).
 *
 * A course may use `server$`, which a maintainer reviews, but writes no `'use server'` of its own.
 * Before Solid's compiler, which turns the functions written here into server functions.
 */
export const serverValues = (): Plugin => ({
  name: 'server-values',
  enforce: 'pre',
  transform: {
    filter: { id: /\.(tsx|ts|mdx)$/, code: /server\$|use server/ },
    handler(code, id) {
      try {
        const transformed = transformServerValues(code, id)
        return transformed === null ? null : { code: transformed, map: null }
      } catch (error) {
        this.error(error instanceof Error ? error.message : String(error))
      }
    },
  },
})

type Node = { type: string; start: number; end: number; [key: string]: unknown }
type Edit = { start: number; end: number; text: string }

const isNode = (value: unknown): value is Node =>
  typeof value === 'object' && value !== null && typeof (value as Node).type === 'string'

function* walk(node: unknown, parents: Node[] = []): Generator<[Node, Node[]]> {
  if (Array.isArray(node)) {
    for (const child of node) yield* walk(child, parents)
    return
  }
  if (!isNode(node)) return
  yield [node, parents]
  for (const [key, child] of Object.entries(node)) {
    if (key !== 'type' && key !== 'start' && key !== 'end') yield* walk(child, [node, ...parents])
  }
}

const isServerCall = (node: Node): node is Node & { arguments: Node[] } =>
  node.type === 'CallExpression' &&
  isNode(node.callee) &&
  node.callee.type === 'Identifier' &&
  node.callee.name === 'server$'

/** The value written in the source: literals, and lists and objects of them. */
function evaluate(node: Node, where: string): unknown {
  if (node.type === 'Literal') return node.value
  if (node.type === 'TemplateLiteral' && (node.expressions as Node[]).length === 0) {
    return ((node.quasis as Node[])[0]!.value as { cooked: string }).cooked
  }
  if (node.type === 'ArrayExpression')
    return (node.elements as Node[]).map((n) => evaluate(n, where))
  if (node.type === 'ObjectExpression') {
    return Object.fromEntries(
      (node.properties as Node[]).map((p) => [readKey(p, where), evaluate(p.value as Node, where)]),
    )
  }
  throw new Error(
    `${where}: server$ in a page takes a value written in place, such as 'b' or ['a', 'c']: ` +
      'the build keeps it on the server, and anything it refers to would reach the browser',
  )
}

function readKey(property: Node, where: string): string {
  const key = property.key as Node
  if (property.type === 'Property' && !property.computed) {
    if (key.type === 'Identifier') return key.name as string
    if (key.type === 'Literal') return String(key.value)
  }
  throw new Error(`${where}: an object whose keys server$ names must write them out`)
}

/** A value of the same form that tells nothing: `''` for a key, `[]` for a list of them. */
function redact(value: unknown): unknown {
  if (typeof value === 'string') return ''
  if (typeof value === 'number') return 0
  if (typeof value === 'boolean') return false
  if (Array.isArray(value)) return []
  if (value && typeof value === 'object') return {}
  return value
}

/** A choice's name after its source, as `nameAfterContent` in `gradeRequest.ts` names a drawn choice after its data. */
const nameAfterContent = (content: string) =>
  `c${createHash('sha256').update(content).digest('hex').slice(0, 8)}`

const namedKeys = (value: unknown) =>
  (Array.isArray(value) ? value : [value]).filter((v): v is string => typeof v === 'string')

export function transformServerValues(code: string, id: string): string | null {
  if (id.endsWith('.mdx')) {
    if (!code.includes('server$(')) return null
    // Read only as TSX: in MDX, the value would stay in the browser.
    throw new Error(`${id}: write an exercise with server$ in a _ file, which the page imports`)
  }
  const { program, errors } = parseSync(id, code)
  if (errors.length > 0) return null
  const content = /[/\\]content[/\\]/.test(id)
  const edits: Edit[] = []
  // Each only where it is used: Solid's compiler leaves out of the browser's build an import only a server function uses.
  const imports = new Set<'gradeRequest' | 'serveQuestion'>()
  for (const [node, parents] of walk(program)) {
    if (content && node.type === 'ExpressionStatement' && node.directive === 'use server') {
      throw new Error(
        `${id}: a course writes no server function of its own; server$ keeps a value on the server`,
      )
    }
    if (!isServerCall(node)) continue
    const where = `${id}:${code.slice(0, node.start).split('\n').length}`
    const [parent, grandparent] = parents
    if (parent?.type === 'JSXExpressionContainer' && grandparent?.type === 'JSXAttribute') {
      continue // Handled with its element below.
    }
    if (parent?.type === 'Property' && readKey(parent, where) === 'render') {
      edits.push(rewriteRender(code, node, parents, where))
      imports.add('serveQuestion')
      continue
    }
    throw new Error(
      `${where}: server$ marks an attribute of a step in a page, such as answer={server$('b')}, ` +
        "or a question's render in defineQuestion",
    )
  }
  for (const [node] of walk(program)) {
    if (node.type !== 'JSXOpeningElement') continue
    const element = rewriteElement(code, node, id)
    if (element.length > 0) {
      edits.push(...element)
      imports.add('gradeRequest')
    }
  }
  if (edits.length === 0) return null
  if (imports.size > 0) {
    const names = [...imports].map((name) => `${name} as __${name}`).join(', ')
    edits.push({
      start: 0,
      end: 0,
      text: `import { ${names} } from '@learning/core/src/exercise/gradeRequest';`,
    })
  }
  let transformed = code
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    transformed = transformed.slice(0, edit.start) + edit.text + transformed.slice(edit.end)
  }
  return transformed
}

/** `render: server$(fn)` in `defineQuestion('id', { step, … })`. */
function rewriteRender(
  code: string,
  call: Node & { arguments: Node[] },
  parents: Node[],
  where: string,
): Edit {
  const [, object, definition] = parents
  const args = definition?.arguments as Node[] | undefined
  const step = (object?.properties as Node[] | undefined)?.find(
    (p) => p.type === 'Property' && readKey(p, where) === 'step',
  )?.value as Node | undefined
  if (
    definition?.type !== 'CallExpression' ||
    !isNode(definition.callee) ||
    definition.callee.name !== 'defineQuestion' ||
    args?.[0]?.type !== 'Literal' ||
    step?.type !== 'Identifier'
  ) {
    throw new Error(
      `${where}: server$ around a render is for defineQuestion('id', { step: AStep, render: server$(…) })`,
    )
  }
  const render = code.slice(call.arguments[0]!.start, call.arguments[0]!.end)
  const questionId = JSON.stringify(args[0].value)
  return {
    start: call.start,
    end: call.end,
    text: `server$.remote(async (request) => { 'use server'; return __serveQuestion(${step.name as string}, ${questionId}, ${render}, request) })`,
  }
}

/** A step's element whose attributes `server$` marks. */
function rewriteElement(code: string, element: Node, id: string): Edit[] {
  const where = `${id}:${code.slice(0, element.start).split('\n').length}`
  const attributes = (element.attributes as Node[]).filter((a) => a.type === 'JSXAttribute')
  const hidden = attributes.flatMap((attribute) => {
    const value = attribute.value as Node | null
    const expression = value?.type === 'JSXExpressionContainer' ? (value.expression as Node) : null
    if (!expression || !isServerCall(expression)) return []
    const name = (attribute.name as Node).name as string
    return [{ attribute, expression, name, value: evaluate(expression.arguments[0]!, where) }]
  })
  if (hidden.length === 0) return []
  const tag = element.name as Node
  if (tag.type !== 'JSXIdentifier' && tag.type !== 'JSXMemberExpression') {
    throw new Error(`${where}: server$ marks an attribute of a step`)
  }
  const named = new Set(hidden.flatMap(({ value }) => namedKeys(value)))
  // The object whose keys the hidden values name, such as a multiple choice's choices.
  const keyed = attributes.find((attribute) => {
    const value = attribute.value as Node | null
    const object = value?.type === 'JSXExpressionContainer' ? (value.expression as Node) : null
    if (object?.type !== 'ObjectExpression' || named.size === 0) return false
    const keys = (object.properties as Node[]).map((p) => readKey(p, where))
    return [...named].every((key) => keys.includes(key))
  })
  const edits: Edit[] = []
  const names = new Map<string, string>()
  if (keyed) {
    const object = (keyed.value as Node).expression as Node
    const properties = (object.properties as Node[]).map((property) => {
      const value = property.value as Node
      const source = code.slice(value.start, value.end)
      const name = nameAfterContent(source)
      names.set(readKey(property, where), name)
      return { name, source }
    })
    properties.sort((a, b) => a.name.localeCompare(b.name))
    edits.push({
      start: object.start,
      end: object.end,
      text: `{ ${properties.map((p) => `${p.name}: ${p.source}`).join(', ')} }`,
    })
  }
  const rename = (value: unknown): unknown => {
    if (typeof value === 'string') return names.get(value) ?? value
    if (Array.isArray(value)) return value.map(rename)
    return value
  }
  for (const { expression, value } of hidden) {
    edits.push({
      start: expression.start,
      end: expression.end,
      text: `server$.redacted(${JSON.stringify(redact(value))})`,
    })
  }
  const values = Object.fromEntries(hidden.map(({ name, value }) => [name, rename(value)]))
  const exerciseId = attributes.find((a) => ((a.name as Node).name as string) === 'id')?.value as
    Node | undefined
  const only =
    exerciseId?.type === 'Literal' ? `{ sequenceId: ${JSON.stringify(exerciseId.value)} }` : '{}'
  const step = code.slice(tag.start, tag.end)
  edits.push({
    start: element.end - (element.selfClosing ? 2 : 1),
    end: element.end - (element.selfClosing ? 2 : 1),
    text: ` grader={async (request) => { 'use server'; return __gradeRequest(${step}, request, ${JSON.stringify(values)}, ${only}) }}`,
  })
  return edits
}
