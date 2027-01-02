import ts from 'typescript'
import { isComparisonCall, scanCode, writeFormulas } from './code'
import { findMargins, writeQuantities, type UnitMistake } from './quantities'
import { writeWords } from './words'

/** The operators that compute on expressions, vectors and quantities as on numbers, each by its name in `operators` of `@learning/core`. */
const operators = new Map<ts.SyntaxKind, string>([
  [ts.SyntaxKind.PlusToken, 'add'],
  [ts.SyntaxKind.MinusToken, 'subtract'],
  [ts.SyntaxKind.AsteriskToken, 'multiply'],
  [ts.SyntaxKind.SlashToken, 'divide'],
  [ts.SyntaxKind.AsteriskAsteriskToken, 'power'],
  [ts.SyntaxKind.EqualsEqualsToken, 'equals'],
  [ts.SyntaxKind.ExclamationEqualsToken, 'differs'],
  [ts.SyntaxKind.LessThanToken, 'less'],
  [ts.SyntaxKind.LessThanEqualsToken, 'atMost'],
  [ts.SyntaxKind.GreaterThanToken, 'greater'],
  [ts.SyntaxKind.GreaterThanEqualsToken, 'atLeast'],
])
/** The contrary of each order, which `!` writes: undecided, as `x < 2` is, neither holds. */
const contraries = new Map([
  ['less', 'atLeast'],
  ['atLeast', 'less'],
  ['greater', 'atMost'],
  ['atMost', 'greater'],
])
const equalities = new Set(['equals', 'differs'])

/**
 * Where code writes `@` between two operands.
 * In the text of an element, such as `a@b`, it is found too: only the parsed code tells it from an operator.
 */
function findDots(code: string) {
  const found = new Set<number>()
  scanCode(code, (at, previous) => {
    if (code[at] === '@' && /[\w$)\]}`]/.test(previous)) found.add(at)
    return 0
  })
  return found
}

const unwrap = (node: ts.Expression): ts.Expression =>
  ts.isParenthesizedExpression(node) ? unwrap(node.expression) : node

/** Whether an expression is text by its form alone, which `+` joins. */
function isText(wrapped: ts.Expression): boolean {
  const node = unwrap(wrapped)
  return (
    ts.isStringLiteralLike(node) ||
    ts.isTemplateExpression(node) ||
    (ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.PlusToken &&
      (isText(node.left) || isText(node.right)))
  )
}

/** Whether an expression reads `Math`: `Math.PI`, `Math.abs`. */
const isMath = (node: ts.Expression) =>
  ts.isPropertyAccessExpression(node) &&
  ts.isIdentifier(node.expression) &&
  node.expression.text === 'Math'

/** Whether an expression is a JavaScript number by its form alone: `2`, `names.length`, `Math.abs(x)`. */
function isPlainNumber(wrapped: ts.Expression): boolean {
  const node = unwrap(wrapped)
  if (ts.isNumericLiteral(node)) return true
  if (ts.isPrefixUnaryExpression(node)) return isPlainNumber(node.operand)
  if (ts.isCallExpression(node)) return isMath(node.expression)
  if (ts.isPropertyAccessExpression(node)) return node.name.text === 'length' || isMath(node)
  return ts.isBinaryExpression(node) && isPlainNumber(node.left) && isPlainNumber(node.right)
}

const isNothing = (wrapped: ts.Expression) => {
  const node = unwrap(wrapped)
  return (
    node.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(node) && node.text === 'undefined')
  )
}

/**
 * Code whose operators compute on expressions, vectors and quantities as on numbers:
 * `a + b` becomes `$operators.add(a, b)`, whose types say what each may be given,
 * `a == b` the comparison of what they mean, and `u @ v`, as in Python, the dot product.
 * `a == b ± 1%` compares within a tolerance, `$operators.equals(a, b, { tolerance: '1%' })`.
 * `===` stays JavaScript's, as do operators on what is a number or a text by its form.
 */
export function writeOperators(code: string) {
  const mistakes: UnitMistake[] = []
  const unchanged = {
    code,
    toInput: (offset: number) => offset as number | undefined,
    mistakes,
  }
  if (!/[-+*/@%<>±]|[!=]=/.test(code)) return unchanged
  const dots = findDots(code)
  // Read as `%`, which is as long and binds as Python's `@` does.
  const margins = findMargins(code)
  const parsed = margins.hide(code).split('')
  for (const at of dots) parsed[at] = '%'
  const prefix = '('
  const file = ts.createSourceFile(
    'x.tsx',
    `${prefix}${parsed.join('')}\n)`,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  let result = ''
  /** Each character of the result, by where the code holds it. */
  const from: (number | undefined)[] = []
  const copy = (start: number, end: number) => {
    // Offsets of the parsed file, whose first character is the prefix's.
    for (
      let at = Math.max(start - prefix.length, 0);
      at < Math.min(end - prefix.length, code.length);
      at++
    ) {
      from.push(at)
      result += code.charAt(at)
    }
  }
  /** Writes a call, its name standing for the operator, where a mistake about its operands is reported. */
  const call = (name: string, operator: number, operands: (() => void)[]) => {
    const object = '$operators.'
    const opening = `${object}${name}(`
    for (let i = 0; i < opening.length; i++)
      from.push(i === object.length ? operator - prefix.length : undefined)
    result += opening
    operands.forEach((operand, i) => {
      if (i > 0) {
        from.push(undefined, undefined)
        result += ', '
      }
      operand()
    })
    // As its name, so that a mistake about the whole call has both ends.
    from.push(operator - prefix.length)
    result += ')'
  }
  const findName = (node: ts.BinaryExpression) => {
    const { kind } = node.operatorToken
    if (kind === ts.SyntaxKind.PercentToken)
      return dots.has(node.operatorToken.getStart(file) - prefix.length) ? 'dot' : 'remainder'
    const name = operators.get(kind)
    if (!name) return undefined
    if (equalities.has(name))
      return isNothing(node.left) || isNothing(node.right) ? undefined : name
    if (name === 'add' && (isText(node.left) || isText(node.right))) return undefined
    return isPlainNumber(node.left) && isPlainNumber(node.right) ? undefined : name
  }
  const isMinus = (node: ts.Node): node is ts.PrefixUnaryExpression =>
    ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken
  /** `a == b ± t`, read as `a == b | t`, whose `|` binds less than `==`. */
  const writeMargin = (node: ts.BinaryExpression, at: number) => {
    const { left, right } = node
    const name = ts.isBinaryExpression(left) && operators.get(left.operatorToken.kind)
    const percentage = margins.percentages.get(at)
    copy(node.pos, node.getStart(file))
    if (
      !name ||
      !equalities.has(name) ||
      isNothing(left.left) ||
      isNothing(left.right) ||
      (percentage && !ts.isNumericLiteral(right))
    ) {
      mistakes.push({
        message:
          '`±` goes last in a comparison with `==` or `!=`: `attempt == expected ± 0.01`, or `± 1%`',
        at,
      })
      return writeTrimmed(left)
    }
    call(name, left.operatorToken.getStart(file), [
      () => writeTrimmed(left.left),
      () => writeTrimmed(left.right),
      () => {
        const add = (text: string, place: (i: number) => number | undefined) => {
          for (let i = 0; i < text.length; i++) from.push(place(i))
          result += text
        }
        add('{ tolerance: ', (i) => (i === 2 ? at : undefined))
        const start = right.getStart(file) - prefix.length
        if (percentage) add(`'${percentage}%'`, () => start)
        else writeTrimmed(right)
        add(' }', () => undefined)
      },
    ])
  }
  const write = (node: ts.Node): void => {
    if (ts.isTypeNode(node)) return copy(node.pos, node.end)
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.BarToken) {
      const at = node.operatorToken.getStart(file) - prefix.length
      if (margins.found.has(at)) return writeMargin(node, at)
    }
    if (ts.isBinaryExpression(node)) {
      const { left, right } = node
      const name = findName(node)
      const operator = node.operatorToken.getStart(file)
      // `-a ** 2`, which JavaScript refuses, is the opposite of the square, as in mathematics and in Python.
      if (node.operatorToken.kind === ts.SyntaxKind.AsteriskAsteriskToken && isMinus(left)) {
        copy(node.pos, node.getStart(file))
        return call('negate', left.getStart(file), [
          () =>
            call('power', operator, [() => writeTrimmed(left.operand), () => writeTrimmed(right)]),
        ])
      }
      if (name) {
        copy(node.pos, node.getStart(file))
        return call(name, operator, [() => writeTrimmed(left), () => writeTrimmed(right)])
      }
    }
    if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
      const compared = unwrap(node.operand)
      const contrary = ts.isBinaryExpression(compared) && contraries.get(findName(compared) ?? '')
      if (contrary) {
        copy(node.pos, node.getStart(file))
        return call(contrary, compared.operatorToken.getStart(file), [
          () => writeTrimmed(compared.left),
          () => writeTrimmed(compared.right),
        ])
      }
    }
    if (isMinus(node) && !isPlainNumber(node.operand)) {
      copy(node.pos, node.getStart(file))
      return call('negate', node.getStart(file), [() => writeTrimmed(node.operand)])
    }
    let at = node.pos
    const children: ts.Node[] = []
    ts.forEachChild(node, (child) => void children.push(child))
    for (const child of children.sort((a, b) => a.pos - b.pos)) {
      if (child.pos < at) continue
      copy(at, child.pos)
      write(child)
      at = child.end
    }
    copy(at, node.end)
  }
  /** An operand whose leading space and comments are written already. */
  const writeTrimmed = (node: ts.Node) => {
    const [length, offsets] = [result.length, from.length]
    write(node)
    const leading = node.getStart(file) - node.pos
    result = result.slice(0, length) + result.slice(length + leading)
    from.splice(offsets, leading)
  }
  write(file)
  if (result === code) return unchanged
  return {
    code: result,
    toInput: (offset: number) => (offset < from.length ? from[offset] : code.length),
    mistakes,
  }
}

/**
 * Whether a test is a comparison alone, `attempt != 0`, which gives a promise when it asks SymAPI:
 * no operand of its own awaits it, so what takes only a boolean must wait for the whole.
 */
export function isComparison(code: string) {
  const file = ts.createSourceFile('x.tsx', `(${writeValues(code).code}\n)`, ts.ScriptTarget.Latest)
  const statement = file.statements[0]
  if (!statement || !ts.isExpressionStatement(statement)) return false
  return isComparisonCall(unwrap(statement.expression))
}

/** A step's code whose formulas are values already: its quantities (`writeQuantities`), then its operators (`writeOperators`). */
function writeComputed(code: string) {
  const quantities = writeQuantities(code)
  const operated = writeOperators(quantities.code)
  return {
    code: operated.code,
    toInput: (offset: number) => {
      const at = operated.toInput(offset)
      return at === undefined ? undefined : quantities.toInput(at)
    },
    mistakes: [
      ...quantities.mistakes,
      ...operated.mistakes.map(({ message, at }) => ({
        message,
        at: quantities.toInput(at) ?? 0,
      })),
    ],
  }
}

/** A step's code whose formulas are values already: its words signs (`writeWords`), then its quantities and operators theirs. */
export function writeWorded(code: string) {
  const worded = writeWords(code)
  const computed = writeComputed(worded.code)
  return {
    code: computed.code,
    toInput: (offset: number) => {
      const at = computed.toInput(offset)
      return at === undefined ? undefined : worded.toInput(at)
    },
    mistakes: [
      ...worded.mistakes,
      ...computed.mistakes.map(({ message, at }) => ({ message, at: worded.toInput(at) ?? 0 })),
    ],
  }
}

/** Code of a step as TypeScript: its formulas values (`writeFormulas`), then its words, quantities and operators theirs. */
export function writeValues(code: string) {
  const formulas = writeFormulas(code)
  const written = writeWorded(formulas.code)
  return {
    code: written.code,
    toInput: (offset: number) => {
      const at = written.toInput(offset)
      return at === undefined ? undefined : formulas.toInput(at)
    },
    mistakes: [
      ...formulas.mistakes,
      ...written.mistakes.map(({ message, at }) => ({ message, at: formulas.toInput(at) ?? 0 })),
    ],
  }
}
