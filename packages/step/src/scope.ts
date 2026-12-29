import ts from 'typescript'
import { writeFormulas } from './code'

/** The globals an expression may read, which the scope never holds. */
const globals = new Set([
  'Array',
  'BigInt',
  'Boolean',
  'Date',
  'Error',
  'Infinity',
  'JSON',
  'Map',
  'Math',
  'NaN',
  'Number',
  'Object',
  'Promise',
  'RegExp',
  'Set',
  'String',
  'Symbol',
  'console',
  'isFinite',
  'isNaN',
  'parseFloat',
  'parseInt',
  'undefined',
])

/** What reading the scope in an expression gives: the code, and where each of its offsets comes from in the expression. */
export type Scoped = {
  code: string
  /** Where a character of `code` is in the expression, or `undefined` for one it inserts, `scope.`. */
  toInput: (offset: number) => number | undefined
  names: string[]
  /** Where the expression reads each name, of the scope or of the module (`module`). */
  reads: { name: string; at: number; module: boolean }[]
}

/**
 * An expression, or JSX, whose free names read `scope`: `names[0]` becomes `scope.names[0]`,
 * `{ length }` becomes `{ length: scope.length }`, so that TypeScript checks each against the scope's type.
 * A name the module knows (`known`: imports, its own declarations) or a global is left as it is,
 * as is one the expression declares itself, such as an arrow function's parameter.
 * `alias`, the name a step gives its data (`data PythagorasData as triangle`), reads the whole scope.
 */
export function readScope(
  code: string,
  known: ReadonlySet<string>,
  scope = 'scope',
  alias?: string,
): Scoped {
  const prefix = '('
  const file = ts.createSourceFile('x.tsx', `${prefix}${code}\n)`, ts.ScriptTarget.Latest, true)
  const references: { node: ts.Identifier; bound: ReadonlySet<string> }[] = []
  const visit = (node: ts.Node, bound: ReadonlySet<string>) => {
    if (ts.isTypeNode(node)) return
    if (ts.isIdentifier(node) && isReference(node)) references.push({ node, bound })
    // A function's parameters, and the names a block declares, are bound inside it only.
    const inner = new Set(bound)
    if (ts.isFunctionLike(node))
      for (const parameter of node.parameters) bindNames(parameter.name, inner)
    if (ts.isBlock(node) || ts.isSourceFile(node))
      for (const statement of node.statements) {
        if (ts.isVariableStatement(statement))
          for (const declaration of statement.declarationList.declarations)
            bindNames(declaration.name, inner)
        else if (ts.isFunctionDeclaration(statement) && statement.name)
          inner.add(statement.name.text)
      }
    if (
      (ts.isForOfStatement(node) || ts.isForInStatement(node)) &&
      ts.isVariableDeclarationList(node.initializer)
    )
      for (const declaration of node.initializer.declarations) bindNames(declaration.name, inner)
    ts.forEachChild(node, (child) => visit(child, inner))
  }
  visit(file, new Set())
  const edits: { at: number; insert: string; remove?: number }[] = []
  const names = new Set<string>()
  const reads: Scoped['reads'] = []
  for (const { node, bound } of references) {
    const name = node.text
    if (bound.has(name) || globals.has(name) || name === scope) continue
    const at = node.getStart(file) - prefix.length
    reads.push({ name, at, module: known.has(name) })
    if (known.has(name)) continue
    if (name === alias) {
      edits.push({
        at,
        insert: ts.isShorthandPropertyAssignment(node.parent) ? `${name}: ${scope}` : scope,
        remove: ts.isShorthandPropertyAssignment(node.parent) ? 0 : name.length,
      })
      continue
    }
    names.add(name)
    const insert = ts.isShorthandPropertyAssignment(node.parent)
      ? `${name}: ${scope}.`
      : `${scope}.`
    edits.push({ at, insert })
  }
  edits.sort((a, b) => a.at - b.at)
  let result = ''
  let last = 0
  const insertions: { gen: number; at: number; length: number; removed: number }[] = []
  for (const { at, insert, remove = 0 } of edits) {
    result += code.slice(last, at)
    insertions.push({ gen: result.length, at, length: insert.length, removed: remove })
    result += insert
    last = at + remove
  }
  result += code.slice(last)
  // What replaces a name maps to it, so that the editor gives the alias the scope's type on hover.
  const toInput = (offset: number) => {
    let shift = 0
    for (const { gen, at, length, removed } of insertions) {
      if (offset < gen) break
      if (offset < gen + length)
        return removed > 0 ? at + Math.min(offset - gen, removed - 1) : undefined
      shift += length - removed
    }
    return offset - shift
  }
  return { code: result, toInput, names: [...names], reads }
}

/** Adds the names a binding declares, its destructured ones included. */
function bindNames(name: ts.BindingName, names: Set<string>) {
  if (ts.isIdentifier(name)) names.add(name.text)
  else
    for (const element of name.elements)
      if (!ts.isOmittedExpression(element)) bindNames(element.name, names)
}

/** Whether an identifier names what it declares: a parameter, a variable, a destructured binding. */
function isDeclaration(node: ts.Identifier) {
  const parent = node.parent
  return (
    ((ts.isParameter(parent) ||
      ts.isVariableDeclaration(parent) ||
      ts.isBindingElement(parent) ||
      ts.isFunctionDeclaration(parent) ||
      ts.isFunctionExpression(parent) ||
      ts.isClassDeclaration(parent)) &&
      parent.name === node) ||
    (ts.isBindingElement(parent) && parent.propertyName === undefined && parent.name === node)
  )
}

/** Whether an identifier reads a value, rather than naming a property, a JSX tag or attribute, or a type. */
function isReference(node: ts.Identifier) {
  const parent = node.parent
  if (ts.isPropertyAccessExpression(parent) && parent.name === node) return false
  if (ts.isQualifiedName(parent)) return false
  if (
    (ts.isPropertyAssignment(parent) ||
      ts.isMethodDeclaration(parent) ||
      ts.isPropertyDeclaration(parent) ||
      ts.isGetAccessor(parent) ||
      ts.isSetAccessor(parent)) &&
    parent.name === node
  )
    return false
  if (ts.isBindingElement(parent) && parent.propertyName === node) return false
  if (ts.isJsxAttribute(parent)) return false
  if (
    (ts.isJsxOpeningElement(parent) ||
      ts.isJsxSelfClosingElement(parent) ||
      ts.isJsxClosingElement(parent)) &&
    parent.tagName === node
  )
    return false
  if (ts.isLabeledStatement(parent) || ts.isBreakOrContinueStatement(parent)) return false
  if (ts.isTypeReferenceNode(parent) || ts.isExpressionWithTypeArguments(parent)) return false
  return !isDeclaration(node)
}

/** The names an expression written in a `.step` file reads, its formulas values (`writeFormulas`), each at its offset there. */
export function readWrittenScope(code: string, known: ReadonlySet<string>) {
  const formulas = writeFormulas(code)
  const scoped = readScope(formulas.code, known)
  return {
    names: scoped.names,
    reads: scoped.reads.map((read) => ({ ...read, at: formulas.toInput(read.at) ?? 0 })),
  }
}
