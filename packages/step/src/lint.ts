import ts from 'typescript'
import { scanCode } from './code'
import type { Builder } from './map'
import { findHelpers, lastLine, type Line, parseLines } from './parse'
import { findMargins, hideQuantities, unitPattern } from './quantities'
import { comparedName, findWords } from './words'

type Edit = { start: number; end: number; text: string }

/** What a `.step` file writes in a way that reads less well than the language allows, and where. */
export type StepIssue = {
  rule: string
  message: string
  start: number
  end: number
  /** An `error` has an exact equivalent, which CI asks for; a `warning` is for a person to judge. */
  severity: 'error' | 'warning'
  /** What to change for the equivalent, when it is exact. */
  fix?: Edit[]
}

/** How tightly each kind of expression binds, from the loosest, to know where a rewritten one needs brackets. */
const binds = {
  loosest: 0,
  or: 1,
  and: 2,
  not: 3,
  comparison: 4,
  order: 5,
  sum: 6,
  product: 7,
  power: 8,
  unary: 9,
  call: 10,
} as const
const operatorBinds = new Map<ts.SyntaxKind, number>([
  [ts.SyntaxKind.BarBarToken, binds.or],
  [ts.SyntaxKind.QuestionQuestionToken, binds.or],
  [ts.SyntaxKind.AmpersandAmpersandToken, binds.and],
  [ts.SyntaxKind.EqualsEqualsToken, binds.comparison],
  [ts.SyntaxKind.EqualsEqualsEqualsToken, binds.comparison],
  [ts.SyntaxKind.ExclamationEqualsToken, binds.comparison],
  [ts.SyntaxKind.ExclamationEqualsEqualsToken, binds.comparison],
  [ts.SyntaxKind.LessThanToken, binds.order],
  [ts.SyntaxKind.LessThanEqualsToken, binds.order],
  [ts.SyntaxKind.GreaterThanToken, binds.order],
  [ts.SyntaxKind.GreaterThanEqualsToken, binds.order],
  [ts.SyntaxKind.PlusToken, binds.sum],
  [ts.SyntaxKind.MinusToken, binds.sum],
  [ts.SyntaxKind.AsteriskToken, binds.product],
  [ts.SyntaxKind.SlashToken, binds.product],
  [ts.SyntaxKind.PercentToken, binds.product],
  [ts.SyntaxKind.AsteriskAsteriskToken, binds.power],
])

/** The methods that an operator writes as it reads in mathematics. */
const methods = new Map<string, { sign: string; binds: number }>([
  ['isEqual', { sign: '==', binds: binds.comparison }],
  ['add', { sign: '+', binds: binds.sum }],
  ['subtract', { sign: '-', binds: binds.sum }],
  ['multiply', { sign: '*', binds: binds.product }],
  ['divide', { sign: '/', binds: binds.product }],
  ['dot', { sign: '@', binds: binds.product }],
  ['pow', { sign: '**', binds: binds.power }],
])

const equalities = new Map<ts.SyntaxKind, { strict: boolean; same: boolean }>([
  [ts.SyntaxKind.EqualsEqualsEqualsToken, { strict: true, same: true }],
  [ts.SyntaxKind.ExclamationEqualsEqualsToken, { strict: true, same: false }],
  [ts.SyntaxKind.EqualsEqualsToken, { strict: false, same: true }],
  [ts.SyntaxKind.ExclamationEqualsToken, { strict: false, same: false }],
])

/** Code of a step, as long, that TypeScript parses: its formulas and quantities names, its words signs. */
function hideSyntax(text: string) {
  let code = text
  const replace = (at: number, hidden: string) => {
    code = code.slice(0, at) + hidden + code.slice(at + hidden.length)
  }
  scanCode(text, (at) => {
    if (text[at] !== '$' || /[\w$]/.test(text[at - 1] ?? '')) return 0
    const formula = /^\$[^\s`$][^$`\n]*\$/.exec(text.slice(at))?.[0]
    if (formula) replace(at, '$'.padEnd(formula.length, '_'))
    return formula?.length ?? 0
  })
  for (const { text: word, start } of findWords(code)) {
    const sign = { and: '&&', or: '||', not: '!', if: '?', else: ':' }[word]
    replace(start, sign ? sign.padEnd(word.length) : '== '.padEnd(word.length, '_'))
  }
  code = findMargins(hideQuantities(code)).hide(hideQuantities(code))
  scanCode(code, (at, previous) => {
    if (code[at] === '@' && /[\w$)\]}`]/.test(previous)) replace(at, '%')
    return 0
  })
  return code
}

/**
 * What one expression writes, `text`, whose place in the file is `offset`.
 * `inFormula`: a value of a formula, which can't hold another one.
 */
function lintExpression(text: string, offset: number, inFormula: boolean, condition: boolean) {
  const issues: StepIssue[] = []
  const file = ts.createSourceFile(
    'x.tsx',
    `(${hideSyntax(text)}\n)`,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  // What the compiler lets through but this can't read is left alone.
  if ((file as unknown as { parseDiagnostics: unknown[] }).parseDiagnostics.length > 0) return []

  // Offsets of the parsed file, whose first character is a bracket.
  const startOf = (node: ts.Node) => node.getStart(file) - 1
  const endOf = (node: ts.Node) => node.end - 1
  const read = (node: ts.Node) => text.slice(startOf(node), endOf(node))
  const isWord = (node: ts.PrefixUnaryExpression) => text[startOf(node)] !== '!'

  const bindingOf = (node: ts.Expression): number => {
    if (ts.isBinaryExpression(node))
      return operatorBinds.get(node.operatorToken.kind) ?? binds.loosest
    if (ts.isConditionalExpression(node) || ts.isArrowFunction(node)) return binds.loosest
    if (ts.isPrefixUnaryExpression(node))
      return node.operator === ts.SyntaxKind.ExclamationToken && isWord(node)
        ? binds.not
        : binds.unary
    return binds.call
  }
  /** How tightly an expression must bind where it stands, to do without brackets. */
  const neededBy = (node: ts.Node): number => {
    const { parent } = node
    if (ts.isBinaryExpression(parent))
      return (
        (operatorBinds.get(parent.operatorToken.kind) ?? binds.loosest) +
        (parent.right === node ? 0.5 : 0)
      )
    if (ts.isConditionalExpression(parent))
      return parent.condition === node ? binds.or : binds.loosest
    if (ts.isPrefixUnaryExpression(parent)) return bindingOf(parent)
    const isObject =
      (ts.isPropertyAccessExpression(parent) ||
        ts.isElementAccessExpression(parent) ||
        ts.isCallExpression(parent)) &&
      parent.expression === node
    return isObject || ts.isNonNullExpression(parent) || ts.isAsExpression(parent)
      ? binds.call
      : binds.loosest
  }
  const report = (
    node: ts.Node,
    rule: string,
    severity: StepIssue['severity'],
    message: string,
    fix?: Edit[],
  ) =>
    issues.push({
      rule,
      message,
      severity,
      start: offset + startOf(node),
      end: offset + endOf(node),
      ...(fix && {
        fix: fix.map((edit) => ({
          ...edit,
          start: offset + edit.start,
          end: offset + edit.end,
        })),
      }),
    })
  /** The edits that keep `node` whole where something binds more than `binding`. */
  const bracket = (node: ts.Node, binding: number, edits: Edit[]): Edit[] =>
    binding < neededBy(node)
      ? [
          { start: startOf(node), end: startOf(node), text: '(' },
          ...edits,
          { start: endOf(node), end: endOf(node), text: ')' },
        ]
      : edits

  const lintCall = (node: ts.CallExpression) => {
    const { expression, arguments: given } = node
    const [first, second] = given
    if (ts.isIdentifier(expression) && first && ts.isStringLiteralLike(first)) {
      const latex = first.text
      if (
        expression.text === 'expr' &&
        !second &&
        !inFormula &&
        /^[^\s$`#][^$`#\n]*$/.test(latex) &&
        !/\s$/.test(latex) &&
        !/[\w$]/.test(text[startOf(node) - 1] ?? '')
      )
        report(
          node,
          'formula',
          'error',
          `Write a formula as it is, \`$${latex}$\`, rather than \`${read(node)}\``,
          [{ start: startOf(node), end: endOf(node), text: `$${latex}$` }],
        )
      if (
        expression.text === 'quantity' &&
        second &&
        given.length === 2 &&
        ts.isStringLiteralLike(second) &&
        /^\d+(?:\.\d+)?$/.test(latex) &&
        unitPattern.test(second.text)
      ) {
        const written = `${latex} ${second.text}`
        report(
          node,
          'quantity',
          'error',
          `Write a quantity as it is, \`${written}\`, rather than \`${read(node)}\``,
          [
            {
              start: startOf(node),
              end: endOf(node),
              text: neededBy(node) >= binds.call ? `(${written})` : written,
            },
          ],
        )
      }
    }
    if (!ts.isPropertyAccessExpression(expression) || expression.questionDotToken || !first) return
    const method = methods.get(expression.name.text)
    // Text is read as LaTeX by a method, not by an operator, unless it is compared.
    const compares = expression.name.text === 'isEqual'
    if (!method || given.some(ts.isSpreadElement)) return
    if (!compares && (second || ts.isStringLiteralLike(first))) return
    let margin = ''
    if (second) {
      const [only, ...others] = ts.isObjectLiteralExpression(second) ? second.properties : []
      if (
        !only ||
        others.length > 0 ||
        !ts.isPropertyAssignment(only) ||
        only.name.getText(file) !== 'tolerance'
      )
        return
      const { initializer } = only
      if (ts.isStringLiteralLike(initializer)) {
        if (!/^\d+(?:\.\d+)?%$/.test(initializer.text)) return
        margin = ` ± ${initializer.text}`
      } else
        margin =
          bindingOf(initializer) >= binds.call
            ? ` ± ${read(initializer)}`
            : ` ± (${read(initializer)})`
    }
    const left = expression.expression
    const grouped = bindingOf(first) <= method.binds
    const edits: Edit[] = [
      {
        start: endOf(left),
        end: startOf(first),
        text: ` ${method.sign} ${grouped ? '(' : ''}`,
      },
      { start: endOf(first), end: endOf(node), text: `${grouped ? ')' : ''}${margin}` },
    ]
    report(
      node,
      margin ? 'tolerance' : 'operator',
      'error',
      `Write \`a ${method.sign} b${margin && ' ± tolerance'}\` rather than \`a.${expression.name.text}(b${margin && ', { tolerance }'})\``,
      bracket(node, method.binds, edits),
    )
  }

  const isNothing = (node: ts.Expression) =>
    node.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(node) && node.text === 'undefined')

  /** A call of a method without arguments, `x.N()`, or `undefined`. */
  const isCallOf = (node: ts.Expression, name: string): node is ts.CallExpression =>
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    node.expression.name.text === name

  const lintBinary = (node: ts.BinaryExpression) => {
    const { left, right, operatorToken } = node
    const [at, end] = [startOf(operatorToken), endOf(operatorToken)]
    const written = text.slice(at, end)
    if (written === '&&' || written === '||') {
      const word = written === '&&' ? 'and' : 'or'
      const space = (character: string | undefined) => (/\s/.test(character ?? ' ') ? '' : ' ')
      report(node, 'words', 'error', `Write \`${word}\` rather than \`${written}\``, [
        { start: at, end, text: `${space(text[at - 1])}${word}${space(text[end])}` },
      ])
    }
    const equality = equalities.get(operatorToken.kind)
    // A word, `is missing`, is a sign here too, but not in the file.
    if (equality && /^[!=]==?$/.test(written) && !ts.isTypeOfExpression(left)) {
      const is = equality.same ? 'is' : 'is not'
      if (isNothing(right))
        report(
          node,
          'missing',
          'error',
          `Write \`${is} missing\` rather than \`${written} ${read(right)}\``,
          [{ start: at, end: endOf(right), text: `${is} missing` }],
        )
      else if (equality.strict && ts.isStringLiteral(right)) {
        const name =
          new RegExp(`^(?:${comparedName})$`).test(right.text) &&
          !['missing', 'not'].includes(right.text)
            ? right.text
            : read(right)
        if (name.startsWith('"')) return
        report(
          node,
          'name',
          'error',
          `Write \`${is} ${name}\` rather than \`${written} ${read(right)}\``,
          [{ start: at, end: endOf(right), text: `${is} ${name}` }],
        )
      } else if (equality.strict && !isNothing(left)) {
        const sign = equality.same ? '==' : '!='
        report(node, 'equality', 'error', `Write \`${sign}\` rather than \`${written}\``, [
          { start: at, end, text: sign },
        ])
      }
      if (isCallOf(left, 'N') && ts.isNumericLiteral(right))
        report(
          node,
          'number',
          'warning',
          `\`==\` compares a value with a number by itself: \`${read((left.expression as ts.PropertyAccessExpression).expression)} ${equality.same ? '==' : '!='} ${read(right)}\`, without \`.N()\``,
        )
    }
    if (
      (operatorToken.kind === ts.SyntaxKind.LessThanToken ||
        operatorToken.kind === ts.SyntaxKind.LessThanEqualsToken) &&
      ts.isCallExpression(left) &&
      isCallOf(left, 'abs')
    ) {
      const { expression: object } = left.expression as ts.PropertyAccessExpression
      const [argument] = left.arguments
      const inner =
        argument ?? (ts.isParenthesizedExpression(object) ? object.expression : undefined)
      if (
        inner &&
        ts.isBinaryExpression(inner) &&
        inner.operatorToken.kind === ts.SyntaxKind.MinusToken
      )
        report(
          node,
          'tolerance',
          'warning',
          `Write a tolerance with \`±\`: \`${read(inner.left)} == ${read(inner.right)} ± ${read(right)}\``,
        )
    }
  }

  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) lintCall(node)
    if (ts.isBinaryExpression(node)) lintBinary(node)
    if (
      ts.isPrefixUnaryExpression(node) &&
      node.operator === ts.SyntaxKind.ExclamationToken &&
      !isWord(node)
    ) {
      const doubled = (other: ts.Node) =>
        ts.isPrefixUnaryExpression(other) && other.operator === ts.SyntaxKind.ExclamationToken
      if (
        !doubled(node.operand) &&
        !doubled(node.parent) &&
        /[\w$'"`(-]/.test(text[startOf(node.operand)] ?? '')
      )
        report(
          node,
          'words',
          'error',
          'Write `not` rather than `!`',
          bracket(node, binds.not, [
            { start: startOf(node), end: startOf(node.operand), text: 'not ' },
          ]),
        )
    }
    if (condition && ts.isArrowFunction(node) && !ts.findAncestor(node.parent, ts.isArrowFunction))
      report(
        node,
        'function',
        'warning',
        'A condition reads better with a function that has a name: write it below `helpers`, with what it checks above it',
      )
    ts.forEachChild(node, visit)
  }
  visit(file)
  return issues
}

/** Whether what follows `line` is in a formula that it opens, `$…` or `$$…`, past the values of others. */
const isInFormula = (line: string) => {
  const marks = line.replace(/\\\$/g, '').match(/\${1,2}/g) ?? []
  return marks.length % 2 === 1
}

const conditions = new Set(['grade', 'if', 'else', 'possible', 'require', 'when'])
const blocks = new Set(['step', 'fragment', 'exercise', 'text'])
/** From how many characters a text written twice is worth a name. */
const LONG_TEXT = 80

/**
 * What a `.step` file could write more simply, in the code of its blocks, never below `helpers`, which is TypeScript:
 * `compiled` is the file as `compileStep` read it, which knows what is code.
 * `page`: a page's `step` blocks, which have no `helpers`.
 */
export function lintStep(source: string, compiled: Builder, page = false): StepIssue[] {
  const lines = parseLines(source.slice(0, findHelpers(source)?.marker ?? source.length))
  const findPath = (siblings: Line[], offset: number): Line[] => {
    const line = siblings.find((l) => l.start <= offset && offset <= lastLine(l).end)
    return line ? [line, ...findPath(line.children, offset)] : []
  }
  const issues: StepIssue[] = []
  for (const { text, start } of compiled.expressions) {
    const before = source.slice(source.lastIndexOf('\n', start - 1) + 1, start)
    const inProse = before.endsWith('#')
    const path = findPath(lines, start)
    const keyword = path.at(-1)?.keyword ?? ''
    issues.push(
      ...lintExpression(
        text,
        start,
        inProse && isInFormula(before),
        !page &&
          !inProse &&
          (conditions.has(keyword) || path.some((line) => line.keyword === 'grade')),
      ),
    )
  }

  const texts = new Map<string, Line>()
  const visit = (line: Line, parent?: Line) => {
    if (line.keyword === 'grade') lintGrade(line)
    if (line.keyword === 'step') lintSpacing(line)
    // Inside an element, an empty line separates nothing.
    if (source.slice(line.start, line.end).startsWith('<p>') && !parent?.keyword.startsWith('<'))
      issues.push({
        rule: 'paragraph',
        severity: 'warning',
        message: 'An empty line separates two paragraphs: `<p>` is not needed',
        start: line.start,
        end: line.start + '<p>'.length,
      })
    if (['say', 'show', 'tip'].includes(line.keyword)) {
      const text = source.slice(line.restStart, lastLine(line).end).trim().replace(/\s+/g, ' ')
      if (text.length >= LONG_TEXT && texts.has(text))
        issues.push({
          rule: 'repeated',
          severity: 'warning',
          message:
            'This text is written above too: name it once, `text solution`, and write `#solution` in both places',
          start: line.start,
          end: line.end,
        })
      else texts.set(text, line)
    }
    for (const child of line.children) visit(child, line)
  }
  /**
   * The values a step computes, in a paragraph of their own: an empty line apart from its clauses, not from each other.
   * Those of a feedback stay beside the branch that reads them.
   */
  const lintSpacing = (step: Line) => {
    const isValue = (line: Line) =>
      /^[A-Za-z_]\w*\s*=(?!=)/.test(source.slice(line.start, line.end))
    for (const [i, line] of step.children.entries()) {
      const previous = step.children[i - 1]
      if (!previous || isValue(previous) === isValue(line)) continue
      const { end } = lastLine(previous)
      // The comments between the two are about what follows them: the empty line goes above.
      if (/\n[ \t]*\n/.test(source.slice(end, line.start))) continue
      const at = source.indexOf('\n', end)
      issues.push({
        rule: 'spacing',
        severity: 'error',
        message: isValue(line)
          ? 'Leave an empty line above the values that a step computes'
          : 'Leave an empty line below the values that a step computes',
        start: line.start,
        end: line.start + Math.max(line.keyword.length, 1),
        fix: [{ start: at, end: at, text: '\n' }],
      })
    }
  }
  /** An `if` block that only picks the option that is right. */
  const lintGrade = (line: Line) => {
    if (line.rest !== '' || line.children.length < 2) return
    const picks = line.children.map((branch, i) => {
      const condition =
        branch.keyword === 'if'
          ? branch.rest
          : branch.keyword === 'else'
            ? /^if\s+(\S.*)$/.exec(branch.rest)?.[1]
            : undefined
      const [verdict, ...others] = branch.children
      const match =
        verdict && others.length === 0 && verdict.children.length === 0
          ? new RegExp(String.raw`^([\w$.]+) is (?!not\b|missing\b)(${comparedName})$`).exec(
              source.slice(verdict.start, verdict.end).trim(),
            )
          : null
      const isLast = i === line.children.length - 1
      const isRead = isLast
        ? branch.keyword === 'else' && branch.rest === ''
        : condition !== undefined && !/\?|\bif\b/.test(condition)
      return match && isRead ? { subject: match[1]!, option: match[2]!, condition } : undefined
    })
    const [first] = picks
    if (!first || picks.some((pick) => pick?.subject !== first.subject)) return
    const options = picks
      .map((pick) => pick!.option + (pick!.condition ? ` if ${pick!.condition}` : ''))
      .join(' else ')
    const written = `grade ${first.subject} is ${options}`
    issues.push({
      rule: 'pick',
      severity: 'warning',
      message: `An \`if\` that only picks an option fits on one line: \`${written}\``,
      start: line.start,
      end: line.start + line.keyword.length,
      fix: [{ start: line.start, end: lastLine(line).end, text: written }],
    })
  }
  for (const line of lines) if (line.indent === -1 || blocks.has(line.keyword)) visit(line)
  return issues.sort((a, b) => a.start - b.start)
}

/**
 * The file with the fixes of its issues, each as its rule writes it, as long as `compile` reads the result; the others stay.
 * `readPage` gives the `step` blocks of a page (`readPageSteps`), each at its place in it.
 */
export function fixStep(
  source: string,
  compile: (steps: string) => Builder,
  readPage?: (page: string) => string,
) {
  const readSteps = readPage ?? ((text: string) => text)
  let fixed = source
  // A fix inside another waits for the next round, which sees what the first one wrote.
  for (let round = 0; round < 20; round++) {
    const applied: StepIssue[] = []
    for (const issue of lintStep(readSteps(fixed), compile(readSteps(fixed)), !!readPage))
      if (issue.fix && !applied.some((o) => issue.start < o.end && o.start < issue.end))
        applied.push(issue)
    if (applied.length === 0) return fixed
    const apply = (issues: StepIssue[]) =>
      issues
        .flatMap(({ fix }) => fix!)
        .map((edit, i) => ({ ...edit, i }))
        .sort((a, b) => b.start - a.start || b.end - a.end || b.i - a.i)
        .reduce(
          (text, { start, end, text: by }) => text.slice(0, start) + by + text.slice(end),
          fixed,
        )
    const compiles = (text: string) => {
      try {
        compile(readSteps(text))
        return true
      } catch {
        return false
      }
    }
    const next = compiles(apply(applied))
      ? apply(applied)
      : applied.map((issue) => apply([issue])).find(compiles)
    if (next === undefined) return fixed
    fixed = next
  }
  return fixed
}
