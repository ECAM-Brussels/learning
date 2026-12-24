import { parseExpressionAt, type Expression, type Node } from 'acorn'

/** A formula written `` tex`…` `` without `${…}`, which the playground shows as `tex` would. */
export class TexLiteral {
  constructor(
    readonly latex: string,
    readonly displayMode?: boolean,
  ) {}
}

export type Literal =
  string | number | boolean | null | undefined | TexLiteral | Literal[] | { [key: string]: Literal }

const REFUSED =
  'Seules des valeurs écrites telles quelles sont acceptées\u00a0: ' +
  'un texte, un nombre, true ou false, une liste [ … ], un objet { … }, ou tex`…` sans ${…}'

class NotLiteral extends Error {}

function readKey(node: Node): string {
  if (node.type === 'Identifier') return (node as Node & { name: string }).name
  if (node.type === 'Literal') {
    const { value } = node as Node & { value: unknown }
    if (typeof value === 'string' || typeof value === 'number') return String(value)
  }
  throw new NotLiteral()
}

/** `tex`, `tex.display` or `tex.inline`, and the display mode it asks for. */
function readTexTag(tag: Expression): { displayMode?: boolean } | undefined {
  if (tag.type === 'Identifier' && tag.name === 'tex') return {}
  if (
    tag.type === 'MemberExpression' &&
    !tag.computed &&
    tag.object.type === 'Identifier' &&
    tag.object.name === 'tex' &&
    tag.property.type === 'Identifier' &&
    (tag.property.name === 'display' || tag.property.name === 'inline')
  ) {
    return { displayMode: tag.property.name === 'display' }
  }
  return undefined
}

function read(node: Node): Literal {
  const expression = node as Expression
  switch (expression.type) {
    case 'Literal':
      if ('regex' in expression || 'bigint' in expression) throw new NotLiteral()
      return expression.value as string | number | boolean | null
    case 'Identifier':
      if (expression.name === 'undefined') return undefined
      break
    case 'UnaryExpression':
      if (
        (expression.operator === '-' || expression.operator === '+') &&
        expression.argument.type === 'Literal' &&
        typeof expression.argument.value === 'number'
      ) {
        return expression.operator === '-' ? -expression.argument.value : expression.argument.value
      }
      break
    case 'TemplateLiteral':
      if (expression.expressions.length === 0) return expression.quasis[0]?.value.cooked ?? ''
      break
    case 'TaggedTemplateExpression': {
      const tag = readTexTag(expression.tag)
      if (tag && expression.quasi.expressions.length === 0) {
        return new TexLiteral(expression.quasi.quasis[0]?.value.raw ?? '', tag.displayMode)
      }
      break
    }
    case 'ArrayExpression':
      return expression.elements.map((element) => {
        if (!element || element.type === 'SpreadElement') throw new NotLiteral()
        return read(element)
      })
    case 'ObjectExpression':
      return Object.fromEntries(
        expression.properties.map((property) => {
          if (
            property.type !== 'Property' ||
            property.kind !== 'init' ||
            property.computed ||
            property.method ||
            property.shorthand
          ) {
            throw new NotLiteral()
          }
          return [readKey(property.key), read(property.value)]
        }),
      )
    default:
      break
  }
  throw new NotLiteral()
}

/**
 * The value an attribute's `{…}` writes, read without running it:
 * only what is written as it is, so that nothing a page holds can run in the reader's browser.
 */
export function readLiteral(code: string): { value: Literal } | { error: string } {
  try {
    const node = parseExpressionAt(code, 0, { ecmaVersion: 'latest' })
    if (code.slice(node.end).trim() !== '') return { error: REFUSED }
    return { value: read(node) }
  } catch (error) {
    if (error instanceof NotLiteral || error instanceof SyntaxError) return { error: REFUSED }
    throw error
  }
}
