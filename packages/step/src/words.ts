import { scanCode } from './code'
import type { UnitMistake } from './quantities'

/** A name that `is` compares with, `common-factor` or `algebra/factoring/common-factor`, or the text between its quotes. */
const comparedName = String.raw`[A-Za-z][\w-]*(?:\/[\w-]+)*|'[^'\n]*'`
const isPhrase = new RegExp(String.raw`^is\s+(not\s+)?(${comparedName})(?![\w$])`)

/** Whether a word of the language, rather than a name, starts at `at`: `x.or` and `$or` hold none. */
const startsWord = (code: string, at: number) => !/[\w$.]/.test(code[at - 1] ?? '')

const endsOperand = (character: string) => /[\w$)\]}'"`]/.test(character)

type Token = { text: string; start: number; end: number }

/**
 * The words of a condition in place of JavaScript's signs, each outside strings, formulas and elements:
 * `a and b`, `a or b`, `not a`, which holds for the whole comparison after it, as in Python,
 * `technique is common-factor`, a name rather than a value, and `slope is missing`, neither null nor undefined.
 */
export function findWords(code: string) {
  const words: Token[] = []
  const add = (at: number, text: string) => {
    words.push({ text, start: at, end: at + text.length })
    return text.length
  }
  scanCode(code, (at, previous) => {
    // An element's text is prose: what follows it on its line is left as it is.
    if (code[at] === '<' && !endsOperand(previous) && /^<[A-Za-z>]/.test(code.slice(at)))
      return Math.max(code.lastIndexOf('>') + 1 - at, 1)
    if (!/[aion]/.test(code[at]!) || !startsWord(code, at)) return 0
    const rest = code.slice(at)
    const joined = /^(?:and|or)(?=[\s(])/.exec(rest)
    if (joined && endsOperand(previous)) return add(at, joined[0])
    const negated = /^not(?=\s*\(|\s+[\w$'"`!-])/.exec(rest)
    if (negated && !/^not\s+is\b/.test(rest)) return add(at, negated[0])
    if (/^not\s+is\b/.test(rest) && endsOperand(previous)) return add(at, 'not is')
    const compared = isPhrase.exec(rest)
    if (compared && endsOperand(previous)) return add(at, compared[0])
    return 0
  })
  return words
}

/** Whether brackets hold the whole code, `(a or b)`, unlike `(a) or (b)`. */
function isBracketed(code: string) {
  let depth = 0
  let closed: number | undefined
  scanCode(code, (at) => {
    if (code[at] === '(') depth++
    else if (code[at] === ')' && --depth === 0) closed ??= at
    return 0
  })
  return code.startsWith('(') && closed === code.length - 1
}

/** Where the operand of a `not` that starts at `from` ends: before the `and`, the `or` or the bracket that closes it. */
function findOperandEnd(code: string, from: number, words: Token[]) {
  const joints = words.filter((word) => word.text === 'and' || word.text === 'or')
  let depth = 0
  let end: number | undefined
  scanCode(`${' '.repeat(from)}${code.slice(from)}`, (at) => {
    if (end !== undefined || at < from) return 0
    const c = code[at]!
    if ('([{'.includes(c)) depth++
    else if (')]}'.includes(c) && --depth < 0) end = at
    else if (
      depth === 0 &&
      (',;:'.includes(c) ||
        code.startsWith('&&', at) ||
        code.startsWith('||', at) ||
        (c === '?' && code[at + 1] !== '.') ||
        joints.some((word) => word.start === at))
    )
      end = at
    return 0
  })
  return from + code.slice(from, end).trimEnd().length
}

/**
 * A condition whose words (`findWords`) are TypeScript's signs: `not a and technique is sum` becomes `!(a) && technique === 'sum'`.
 * `toInput` maps what a word becomes to where it is written, its first character, so that a mistake is reported there.
 */
export function writeWords(code: string) {
  const mistakes: UnitMistake[] = []
  const unchanged = { code, toInput: (offset: number) => offset as number | undefined, mistakes }
  if (!/\b(?:and|or|not|is)\b/.test(code)) return unchanged
  const words = findWords(code)
  if (words.length === 0) return unchanged
  const edits: { at: number; end: number; text: string }[] = []
  for (const { text, start, end } of words) {
    if (text === 'and') edits.push({ at: start, end, text: '&&' })
    else if (text === 'or') edits.push({ at: start, end, text: '||' })
    else if (text === 'not is')
      mistakes.push({ message: 'Write `is not`: `slope is not missing`', at: start })
    else if (text === 'not') {
      const operand = end + /^\s*/.exec(code.slice(end))![0].length
      const close = findOperandEnd(code, operand, words)
      // A name or a call needs no brackets.
      const alone =
        /^[\w$.?]+$/.test(code.slice(operand, close)) || isBracketed(code.slice(operand, close))
      edits.push({ at: start, end: operand, text: alone ? '!' : '!(' })
      if (!alone) edits.push({ at: close, end: close, text: ')' })
    } else {
      const [, negated, name] = isPhrase.exec(text) as unknown as [string, string?, string?]
      const following = /^\s*[.(]/.test(code.slice(end))
      if (following || name === 'not')
        mistakes.push({
          message:
            '`is` compares with a name, `technique is common-factor`: write `==` to compare with a value',
          at: start,
        })
      const written = name === 'missing' ? 'null' : name!.startsWith("'") ? name! : `'${name}'`
      const sign = name === 'missing' ? (negated ? '!=' : '==') : negated ? '!==' : '==='
      edits.push({ at: start, end, text: `${sign} ${written}` })
    }
  }
  // Two brackets that close at one place, `not (a and not b)`, stay in the order they were found.
  edits.sort((a, b) => a.at - b.at || a.end - b.end)
  let result = ''
  const from: (number | undefined)[] = []
  let last = 0
  const copy = (end: number) => {
    for (; last < end; last++) {
      from.push(last)
      result += code.charAt(last)
    }
  }
  for (const { at, end, text } of edits) {
    copy(at)
    for (let i = 0; i < text.length; i++) from.push(i === 0 && end > at ? at : undefined)
    result += text
    last = Math.max(last, end)
  }
  copy(code.length)
  return {
    code: result,
    toInput: (offset: number) => (offset < from.length ? from[offset] : code.length),
    mistakes,
  }
}

/**
 * The operands of a condition joined by `and` or `&&` outside brackets, strings and formulas, each with its offset:
 * `if vertices is missing and names` holds two, the second of which names a value.
 * One that an `or` or a `?` joins with others is a single operand, as they bind less.
 */
export function splitConditions(text: string) {
  // Of the same length, so that offsets are the text's.
  const code = text.replace(/\$[^$\n]+\$/g, (formula) => `'${'x'.repeat(formula.length - 2)}'`)
  const words = findWords(code)
  const joints: { start: number; end: number }[] = []
  let depth = 0
  const looser: number[] = []
  scanCode(code, (at) => {
    const c = code[at]!
    const word = words.find(({ start }) => start === at)?.text
    if ('([{'.includes(c)) depth++
    else if (')]}'.includes(c)) depth--
    if (depth > 0) return 0
    if (word === 'and') joints.push({ start: at, end: at + 3 })
    else if (code.startsWith('&&', at)) joints.push({ start: at, end: at + 2 })
    else if (word === 'or' || code.startsWith('||', at)) looser.push(at)
    else if (c === '?' && !'.?'.includes(code[at + 1] ?? '') && code[at - 1] !== '?')
      looser.push(at)
    return code.startsWith('&&', at) ? 2 : 0
  })
  const parts: { text: string; start: number }[] = []
  let from = 0
  for (const { start, end } of looser.length > 0 ? [] : joints) {
    parts.push({ text: text.slice(from, start), start: from })
    from = end
  }
  parts.push({ text: text.slice(from), start: from })
  return parts.map((part) => {
    const leading = part.text.length - part.text.trimStart().length
    return { text: part.text.trim(), start: part.start + leading }
  })
}
