import { scanCode } from './code'
import type { UnitMistake } from './quantities'

/** A name that `is` compares with, `common-factor` or `algebra/factoring/common-factor`, or the text between its quotes. */
export const comparedName = String.raw`[A-Za-z][\w-]*(?:\/[\w-]+)*|'[^'\n]*'`
const isPhrase = new RegExp(String.raw`^is\s+(not\s+)?(${comparedName})(?![\w$])`)

/** Whether a word of the language, rather than a name, starts at `at`: `x.or` and `$or` hold none. */
const startsWord = (code: string, at: number) => !/[\w$.]/.test(code[at - 1] ?? '')

const endsOperand = (character: string) => /[\w$)\]}'"`]/.test(character)

type Token = { text: string; start: number; end: number }

/** A choice whose right option depends on the data, `attempt is zero if product == 0 else positive`, as Python writes it. */
type Pick = {
  /** What is compared, `attempt`, and the offset of its `is`. */
  subject: string
  start: number
  is: number
  /** Each option but the last, and the condition it is right under, between its `if` and its `else`. */
  cases: { option: Token; if: number; else: number }[]
  last: Token
}

const atIf = /^\s+if(?=[\s(])/

/** Where the `else` of an `if` whose condition starts at `from` is, outside brackets, or `undefined`. */
function findElse(code: string, from: number) {
  let depth = 0
  let found: number | undefined
  let ended = false
  scanCode(`${' '.repeat(from)}${code.slice(from)}`, (at) => {
    if (ended || at < from) return 0
    const c = code[at]!
    if ('([{'.includes(c)) depth++
    else if (')]}'.includes(c)) ended = --depth < 0
    else if (depth === 0 && /^else\b/.test(code.slice(at)) && startsWord(code, at)) {
      found = at
      ended = true
    }
    return 0
  })
  return found
}

/** The pick that an `is` followed by its option and `if` starts, or what it lacks, or `undefined` for another `is`. */
function readPick(code: string, { text, start, end }: Token): Pick | UnitMistake | undefined {
  if (!atIf.test(code.slice(end))) return undefined
  const [, negated, name] = isPhrase.exec(text) as unknown as [string, string?, string?]
  const subject = /[\w$][\w$.?]*(?=\s*$)/.exec(code.slice(0, start))
  if (subject && /\bnot\s*$/.test(code.slice(0, subject.index)))
    return { message: 'Write brackets after `not`: `not (… is … if … else …)`', at: start }
  if (negated || name === 'missing' || !subject)
    return {
      message:
        'Only an answer `is` an option `if` a condition: `attempt is dependent if ratio > 0 else independent`',
      at: start,
    }
  const cases: Pick['cases'] = []
  let option: Token = { text: name!, start: end - name!.length, end }
  while (true) {
    const following = atIf.exec(code.slice(option.end))
    if (!following) break
    const condition = option.end + following[0].length
    const otherwise = findElse(code, condition)
    const next =
      otherwise !== undefined &&
      new RegExp(String.raw`^else\s+(${comparedName})(?![\w$.(])`).exec(code.slice(otherwise))
    if (!next || code.slice(condition, otherwise).trim() === '')
      return {
        message: `Write the option that is right otherwise: \`${subject[0]} is ${name} if … else …\``,
        at: otherwise ?? condition - 2,
      }
    cases.push({ option, if: condition - 2, else: otherwise })
    const nextEnd = otherwise + next[0].length
    option = { text: next[1]!, start: nextEnd - next[1]!.length, end: nextEnd }
  }
  return { subject: subject[0], start: subject.index, is: start, cases, last: option }
}

const quote = (name: string) => (name.startsWith("'") ? name : `'${name}'`)

/**
 * The words of a condition in place of JavaScript's signs, each outside strings, formulas and elements:
 * `a and b`, `a or b`, `not a`, which holds for the whole comparison after it, as in Python,
 * `technique is common-factor`, a name rather than a value, and `slope is missing`, neither null nor undefined.
 * The `if` and `else` of an option right under a condition (`Pick`) are words too.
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
  for (const word of [...words]) {
    const pick = isPhrase.test(word.text) ? readPick(code, word) : undefined
    if (pick && 'cases' in pick)
      for (const found of pick.cases) {
        add(found.if, 'if')
        add(found.else, 'else')
      }
  }
  return words.sort((a, b) => a.start - b.start)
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

/** Where the operand of a `not` that starts at `from` ends: before the `and`, the `or`, the `else` or the bracket that closes it. */
function findOperandEnd(code: string, from: number, words: Token[]) {
  const joints = words.filter((word) => ['and', 'or', 'else'].includes(word.text))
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
  // `from` gives where each character it writes comes from, when it isn't where the first one is written.
  type Edit = { at: number; end: number; text: string; from?: (i: number) => number | undefined }
  const edits: Edit[] = []
  const afterIf = (at: number) => at + (code[at + 2] === '(' ? 2 : 3)
  /**
   * `(product == 0 ? attempt === 'zero' : attempt === 'positive')`: each option compared apart,
   * as TypeScript lets a wrong one pass beside a right one, `attempt === (… ? 'zero' : 'typo')`.
   */
  const writePick = ({ subject, start, is, cases, last }: Pick) => {
    const startAt = (offset: number) => (i: number) => (i === 0 ? offset : undefined)
    // Both ends of a comparison are its option's: TypeScript reports the whole of it there.
    const compare = (option: Token, at: number, end: number) => {
      const before = `${subject} === `
      const name = before.length + (option.text.startsWith("'") ? 0 : 1)
      edits.push({
        at,
        end,
        text: before + quote(option.text),
        from: (i) =>
          i === 0
            ? option.start
            : i >= name && i < name + option.text.length
              ? option.start + i - name
              : undefined,
      })
    }
    edits.push({ at: start, end: afterIf(cases[0]!.if), text: '(', from: startAt(is) })
    cases.forEach(({ option, else: at }, i) => {
      const next = cases[i + 1]
      edits.push({ at, end: at, text: '? ' })
      compare(option, at, at)
      edits.push({ at, end: next ? afterIf(next.if) : at, text: ' : ', from: startAt(option.end) })
    })
    compare(last, cases.at(-1)!.else, last.end)
    edits.push({ at: last.end, end: last.end, text: ')', from: startAt(last.end) })
  }
  for (const word of words) {
    const { text, start, end } = word
    // Written with the option they follow.
    if (text === 'if' || text === 'else') continue
    const pick = isPhrase.test(text) ? readPick(code, word) : undefined
    if (pick && 'cases' in pick) writePick(pick)
    else if (pick) mistakes.push(pick)
    else if (text === 'and') edits.push({ at: start, end, text: '&&' })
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
      const written = name === 'missing' ? 'null' : quote(name!)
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
  for (const { at, end, text, from: find } of edits) {
    copy(at)
    for (let i = 0; i < text.length; i++)
      from.push(find ? find(i) : i === 0 && end > at ? at : undefined)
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
 * One that an `or`, a `?` or an option's `if` joins with others is a single operand, as they bind less.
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
    else if (word === 'or' || word === 'if' || code.startsWith('||', at)) looser.push(at)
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
