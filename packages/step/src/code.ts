import ts from 'typescript'
import { clauseText, type Line } from './parse'
import { findStringEnd } from './text'

/**
 * The operands of a condition joined by `&&` outside brackets and strings, each with its offset:
 * `if vertices === undefined && names` holds two, the second of which names a value.
 */
export function splitConditions(text: string) {
  const parts: { text: string; start: number }[] = []
  let depth = 0
  let from = 0
  let i = 0
  while (i < text.length) {
    const char = text[i]!
    if (char === '"' || char === "'" || char === '`') i = findStringEnd(text, i)
    else if ('([{'.includes(char)) depth++
    else if (')]}'.includes(char)) depth--
    else if (depth === 0 && text.startsWith('&&', i)) {
      parts.push({ text: text.slice(from, i), start: from })
      from = i + 2
      i++
    }
    i++
  }
  parts.push({ text: text.slice(from), start: from })
  return parts.map((part) => {
    const leading = part.text.length - part.text.trimStart().length
    return { text: part.text.trim(), start: part.start + leading }
  })
}

/** The parts of a list, `a, b`, apart by its commas outside brackets and strings, each with its offset. */
export function splitTopLevel(text: string) {
  const parts: { text: string; start: number }[] = []
  let depth = 0
  let from = 0
  let quote: string | undefined
  for (let i = 0; i <= text.length; i++) {
    const c = text[i]
    if (quote) {
      if (c === '\\') i++
      else if (c === quote) quote = undefined
    } else if (c === '"' || c === "'" || c === '`') quote = c
    else if (c !== undefined && '([{'.includes(c)) depth++
    else if (c !== undefined && ')]}'.includes(c)) depth--
    else if (c === undefined || (c === ',' && depth === 0)) {
      const part = text.slice(from, i)
      const lead = part.length - part.trimStart().length
      parts.push({ text: part.trim(), start: from + lead })
      from = i + 1
    }
  }
  return parts
}

/**
 * A value a line defines; or, `shared`, the values a case shared by several steps adds (`caseValues`),
 * `text` being its helper's name, which `if [name] from helper` reads.
 */
export type Definition = {
  line: Line
  name: string
  text: string
  start: number
  shared?: boolean
  /** The values a shared case gives, `gives part`, each where the file names it. */
  given?: { name: string; start: number }[]
  /** Code the compiler writes for what starts at `start`, rather than copies from it: a case's `name`. */
  written?: boolean
}

/** The value a line defines, `expected = to.subtract(from).norm()`, if it defines one. */
export function readDefinition(source: string, line: Line): Definition | undefined {
  const { text, start } = clauseText(source, { ...line, restStart: line.start })
  const match = /^([A-Za-z_]\w*)\s*=(?!=)\s*/.exec(text)
  if (!match) return undefined
  return {
    line,
    name: match[1]!,
    text: text.slice(match[0].length),
    start: start + match[0].length,
  }
}

/** A step's id of a skill, as `packages/skills` writes them, rather than a function that finds one. */
export const skillId = /^[\w-]+(\/[\w-]+)*$/

/** The names of a step's inputs, from `inputs { length: 'exact' }`, which values read to be computed once it is answered. */
export function readInputNames(
  code: string,
  start: number,
  fail: (message: string, offset: number) => never,
) {
  const file = ts.createSourceFile('x.ts', `(${code}\n)`, ts.ScriptTarget.Latest, true)
  const statement = file.statements[0]
  const literal =
    statement &&
    ts.isExpressionStatement(statement) &&
    ts.isParenthesizedExpression(statement.expression)
      ? statement.expression.expression
      : undefined
  if (!literal || !ts.isObjectLiteralExpression(literal))
    fail(
      'Write the inputs as `{ name: schema }`, which tells the values that read the answer',
      start,
    )
  return literal.properties.flatMap((property) =>
    property.name && (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))
      ? [property.name.text]
      : [],
  )
}

/** The operators whose operands a test decides on: a promise there would read as true, or never equal. */
const testOperators = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken,
  ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsEqualsToken,
  ts.SyntaxKind.EqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsToken,
  ts.SyntaxKind.LessThanToken,
  ts.SyntaxKind.LessThanEqualsToken,
  ts.SyntaxKind.GreaterThanToken,
  ts.SyntaxKind.GreaterThanEqualsToken,
])

/** The operators that compare, by their names in `operators` of `@learning/core`. */
const comparisons = new Set(['equals', 'differs', 'less', 'atMost', 'greater', 'atLeast'])

/** Whether a call compiled from an operator compares: `$operators.equals(a, b)`. */
export const isComparisonCall = (node: ts.Node): node is ts.CallExpression =>
  ts.isCallExpression(node) &&
  ts.isPropertyAccessExpression(node.expression) &&
  ts.isIdentifier(node.expression.expression) &&
  node.expression.expression.text === '$operators' &&
  comparisons.has(node.expression.name.text)

/**
 * A test with `await` before each call it decides on, as the operand of `!`, `&&`, `===`, `<`, `?:`…,
 * so that a teacher writes `when !atLow.isEqual(0) && attempt.isEqual(atHigh)`: a check may ask SymAPI.
 * Awaiting a value already there changes nothing; a pending value used otherwise, TypeScript reports.
 */
export function awaitOperands(code: string) {
  const file = ts.createSourceFile('x.ts', `(${code}\n)`, ts.ScriptTarget.Latest, true)
  const inserts: { at: number; text: string }[] = []
  const wrap = (node: ts.Expression) => {
    let inner: ts.Expression = node
    while (ts.isParenthesizedExpression(inner)) inner = inner.expression
    if (!ts.isCallExpression(inner)) return
    // Through Promise.resolve: `await` on a value already there makes TypeScript suggest it has no effect.
    inserts.push(
      { at: node.getStart(file) - 1, text: '(await Promise.resolve(' },
      { at: node.end - 1, text: '))' },
    )
  }
  const visit = (node: ts.Node): void => {
    if (ts.isFunctionLike(node)) return
    if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken)
      wrap(node.operand)
    if (ts.isBinaryExpression(node) && testOperators.has(node.operatorToken.kind)) {
      wrap(node.left)
      wrap(node.right)
    }
    if (ts.isConditionalExpression(node)) wrap(node.condition)
    // What the compiler wrote, a formula or an operation, is a value already there.
    if (isComparisonCall(node))
      for (const operand of node.arguments) if (!/^\(*\$/.test(operand.getText(file))) wrap(operand)
    ts.forEachChild(node, visit)
  }
  visit(file)
  inserts.sort((a, b) => a.at - b.at || (a.text === '))' ? -1 : 1))
  let result = ''
  const original: number[] = []
  let from = 0
  for (const insert of [...inserts, { at: code.length, text: '' }]) {
    for (let k = from; k < insert.at; k++) {
      original.push(k)
      result += code.charAt(k)
    }
    for (const _ of insert.text) original.push(insert.at)
    result += insert.text
    from = insert.at
  }
  original.push(code.length)
  return {
    code: result,
    /** An offset in the test as written, from one in the test with its awaits. */
    toOriginal: (offset: number) => original[offset] ?? code.length,
  }
}

/** Whether an expression awaits, outside any function of its own: its function is then `async`. */
export function awaits(code: string) {
  const file = ts.createSourceFile('x.ts', `(${code}\n)`, ts.ScriptTarget.Latest, true)
  const visit = (node: ts.Node): boolean =>
    ts.isAwaitExpression(node) ||
    (!ts.isFunctionLike(node) && (ts.forEachChild(node, visit) ?? false))
  return visit(file)
}

/** The names a module declares or imports, which its expressions read as they are rather than from the scope. */
export function findDeclarations(code: string) {
  const names = new Set<string>()
  const file = ts.createSourceFile('x.tsx', code, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX)
  const bind = (name: ts.BindingName) => {
    if (ts.isIdentifier(name)) names.add(name.text)
    else
      for (const element of name.elements) if (!ts.isOmittedExpression(element)) bind(element.name)
  }
  for (const statement of file.statements) {
    if (ts.isImportDeclaration(statement)) {
      const clause = statement.importClause
      if (clause?.name) names.add(clause.name.text)
      const bindings = clause?.namedBindings
      if (bindings && ts.isNamespaceImport(bindings)) names.add(bindings.name.text)
      if (bindings && ts.isNamedImports(bindings))
        for (const element of bindings.elements) names.add(element.name.text)
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) bind(declaration.name)
    } else if (
      (ts.isFunctionDeclaration(statement) ||
        ts.isClassDeclaration(statement) ||
        ts.isEnumDeclaration(statement)) &&
      statement.name
    )
      names.add(statement.name.text)
  }
  return names
}

export type Property = { name: string; text: string; start: number }

/** The properties of an object literal written in TypeScript, or `undefined`. */
export function listWrittenProperties(code: string): Property[] | undefined {
  const file = ts.createSourceFile('object.ts', `(${code})`, ts.ScriptTarget.Latest, true)
  const statement = file.statements[0]
  const expression =
    statement &&
    ts.isExpressionStatement(statement) &&
    ts.isParenthesizedExpression(statement.expression)
      ? statement.expression.expression
      : undefined
  if (!expression || !ts.isObjectLiteralExpression(expression)) return undefined
  return expression.properties.map((property) => {
    const start = property.getStart(file) - 1
    const name =
      property.name && !ts.isComputedPropertyName(property.name) ? property.name.getText(file) : ''
    return { name, text: code.slice(start, property.end - 1), start }
  })
}

/**
 * An expression whose string literals hold their text as it is written, a backslash a backslash,
 * as JavaScript writes them: `'\\frac{1}{x}'` becomes `'\\\\frac{1}{x}'`.
 */
export function writeStringsAsWritten(code: string) {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, code)
  const doubled: number[] = []
  for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
    if (token !== ts.SyntaxKind.StringLiteral) continue
    const from = scanner.getTokenStart()
    const literal = code.slice(from, scanner.getTokenEnd())
    for (let i = 1; i < literal.length - 1; i++) if (literal[i] === '\\') doubled.push(from + i)
  }
  let result = ''
  const inserted: number[] = []
  let last = 0
  for (const at of doubled) {
    result += code.slice(last, at)
    inserted.push(result.length)
    result += '\\'
    last = at
  }
  result += code.slice(last)
  const toInput = (offset: number) => {
    let before = 0
    for (const at of inserted) {
      if (offset === at) return undefined
      if (offset > at) before++
    }
    return offset - before
  }
  return { code: result, toInput }
}

/**
 * Reads code outside its strings, comments and regular expressions, the values of its templates included:
 * `visit` gets each character's offset and the last one before it that isn't a space,
 * and gives how many characters it has read, or 0.
 */
export function scanCode(code: string, visit: (at: number, previous: string) => number) {
  let i = 0
  let previous = ''
  const skipQuoted = (quote: string) => {
    for (i++; i < code.length && code[i] !== quote && code[i] !== '\n'; i++)
      if (code[i] === '\\') i++
    i++
  }
  const skipTemplate = () => {
    i++
    while (i < code.length && code[i] !== '`') {
      if (code[i] === '\\') i += 2
      else if (code.startsWith('${', i)) {
        i += 2
        previous = ''
        scan(true)
      } else i++
    }
    i++
  }
  /** Reads the code to its end, or to the brace that closes a template's `${`. */
  const scan = (nested: boolean) => {
    let depth = 0
    while (i < code.length) {
      const c = code[i]!
      if (c === "'" || c === '"') {
        skipQuoted(c)
        previous = c
      } else if (c === '`') {
        skipTemplate()
        previous = c
      } else if (code.startsWith('//', i))
        i = code.includes('\n', i) ? code.indexOf('\n', i) : code.length
      else if (code.startsWith('/*', i))
        i = code.includes('*/', i) ? code.indexOf('*/', i) + 2 : code.length
      else if (c === '/' && !/[\w$)\]}'"`]/.test(previous)) {
        skipQuoted('/')
        previous = '/'
      } else {
        const length = visit(i, previous)
        if (length > 0) {
          i += length
          previous = code[i - 1]!
          continue
        }
        if (c === '{') depth++
        if (c === '}' && --depth < 0 && nested) {
          i++
          return
        }
        if (/\S/.test(c)) previous = c
        i++
      }
    }
  }
  scan(false)
}

/**
 * Code whose formulas, `$3\cos(3x)$`, are values, their LaTeX as it is written:
 * an expression (`expr`), or, where values are written as a student types them (`asTyped`: examples, defaults),
 * the LaTeX itself.
 * A `$` starts a formula where it can't continue a name, and the next `$` of its line ends it;
 * strings, template literals and comments keep theirs.
 */
export function writeFormulas(code: string, asTyped = false) {
  const formulas: { open: number; close: number }[] = []
  let i = 0
  const skipQuoted = (quote: string) => {
    for (i++; i < code.length && code[i] !== quote && code[i] !== '\n'; i++)
      if (code[i] === '\\') i++
  }
  const skipTemplate = () => {
    let depth = 0
    for (i++; i < code.length; i++) {
      const char = code[i]
      if (char === '\\') i++
      else if (depth === 0 && char === '`') return
      else if (char === '$' && code[i + 1] === '{') {
        depth++
        i++
      } else if (char === '}' && depth > 0) depth--
    }
  }
  while (i < code.length) {
    const char = code[i]!
    if (char === "'" || char === '"') skipQuoted(char)
    else if (char === '`') skipTemplate()
    else if (code.startsWith('//', i))
      i = !code.includes('\n', i) ? code.length : code.indexOf('\n', i)
    else if (code.startsWith('/*', i))
      i = !code.includes('*/', i) ? code.length : code.indexOf('*/', i) + 1
    else if (char === '$' && !/[\w$]/.test(code[i - 1] ?? '')) {
      const close = code.indexOf('$', i + 1)
      const newline = code.indexOf('\n', i + 1)
      const formula = code.slice(i + 1, close)
      if (
        close > i + 1 &&
        (newline === -1 || close < newline) &&
        !/[`\s]/.test(formula[0]!) &&
        !formula.includes('`')
      ) {
        formulas.push({ open: i, close })
        i = close
      }
    }
    i++
  }
  if (formulas.length === 0)
    return { code, toInput: (offset: number) => offset as number | undefined }
  const [before, after] = asTyped ? ['$tex.raw`', '`'] : ['$expr($tex.raw`', '`)']
  let result = ''
  // Each piece of the result and where it starts in the code: `undefined` for what is written in place of a `$`.
  const pieces: { gen: number; length: number; at: number | undefined }[] = []
  let last = 0
  const copy = (from: number, to: number) => {
    pieces.push({ gen: result.length, length: to - from, at: from })
    result += code.slice(from, to)
  }
  const write = (text: string, at: number) => {
    // Its first character stands for the `$`, so that a mistake about the whole formula is reported there.
    pieces.push({ gen: result.length, length: 1, at })
    pieces.push({ gen: result.length + 1, length: text.length - 1, at: undefined })
    result += text
  }
  for (const { open, close } of formulas) {
    copy(last, open)
    write(before, open)
    copy(open + 1, close)
    write(after, close)
    last = close + 1
  }
  copy(last, code.length)
  const toInput = (offset: number) => {
    const piece = pieces.findLast((p) => p.gen <= offset)
    if (!piece) return offset
    if (piece.at === undefined) return undefined
    return piece.at + (offset - piece.gen)
  }
  return { code: result, toInput }
}
