import {
  describeSpace,
  expectedSpace,
  findMasculine,
  frenchSpace,
  spaceNames,
} from '@learning/playground/prose'
import { Builder } from './map'
import { writeWorded } from './operators'

/** Spaces that Solid's compiler turns into normal ones in JSX text, written as expressions instead. */
const spaces: Record<string, string> = { '\u00a0': "{'\\u00a0'}", '\u202f': "{'\\u202f'}" }

/** Characters that JSX text can't hold as they are. */
const reserved: Record<string, string> = { '{': "{'{'}", '}': "{'}'}", '>': "{'>'}" }

/** Where the string whose quote is at `start` closes, its escapes skipped, or the text's length. */
export function findStringEnd(text: string, start: number) {
  let i = start + 1
  while (i < text.length && text[i] !== text[start]) i += text[i] === '\\' ? 2 : 1
  return i
}

/** A message written over several lines, as one: its lines trimmed, joined by a space. */
export function joinLines(text: string) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join(' ')
}

// Without `$`, which JavaScript allows in a name but ends a formula: `$#names$`.
const identifierStart = /[A-Za-z_]/
const identifierPart = /\w/

/** Where a bracket opened at `start` closes, strings and nested brackets skipped, or -1. */
function findClosing(text: string, start: number, open = '{', close = '}') {
  let depth = 0
  let i = start
  while (i < text.length) {
    const c = text[i]!
    if (c === '"' || c === "'" || c === '`') {
      i = text.indexOf(c, i + 1)
      if (i < 0) return -1
    } else if (
      c === '<' &&
      /[A-Za-z>]/.test(text[i + 1] ?? '') &&
      /(^|[({[,=:?&|!>]|return)\s*$/.test(text.slice(start + 1, i))
    ) {
      // JSX inside an expression, whose text may hold an apostrophe: `{<>when it isn't a wall</>}`.
      i = findElementEnd(text, i)
      if (i < 0) return -1
    } else if (c === open) depth++
    else if (c === close && --depth === 0) return i
    i++
  }
  return -1
}

/**
 * The value that a `#` at `at` inserts, as Typst reads one: `#(…)`, any expression,
 * or a name followed by what reads from it, `.name`, `?.name`, `[…]` and `(…)`, with no space between,
 * so that a sentence ends after it: `#names.`, `#P.coordinates()`, `#axes[axis].coordinate`.
 * `undefined` when `#` is followed by none.
 */
export function readValue(text: string, at: number): { start: number; end: number } | undefined {
  let i = at + 1
  if (text[i] === '(') {
    const end = findClosing(text, i, '(', ')')
    if (end < 0) throw new ProseError('This #( is never closed', at)
    return { start: i, end: end + 1 }
  }
  if (!identifierStart.test(text[i] ?? '')) return undefined
  while (identifierPart.test(text[i] ?? '')) i++
  for (;;) {
    const c = text[i]
    if (c === '.' && identifierStart.test(text[i + 1] ?? '')) i += 2
    else if (c === '?' && text[i + 1] === '.' && identifierStart.test(text[i + 2] ?? '')) i += 3
    else if (c === '[' || c === '(') {
      const end = findClosing(text, i, c, c === '[' ? ']' : ')')
      if (end < 0) throw new ProseError(`This ${c} is never closed`, i)
      i = end + 1
      continue
    } else break
    while (identifierPart.test(text[i] ?? '')) i++
  }
  return { start: at + 1, end: i }
}

/**
 * Prose as JSX children: its text as it is, `$…$` a formula (`$$…$$` on a line of its own),
 * `#value` a value, in the text as in a formula (`readValue`), and `<Component …>` JSX,
 * as Markdown writes them, `` `code` `` code, in which only `#value` is read, and `**…**` bold.
 * Braces are text, and LaTeX's in a formula: `$\frac{#a}{2}$`. `\#`, `` \` `` and `\*` write the sign itself.
 * Its characters map back to `text`, from 0.
 * A `#` followed by no value is a mistake that leaves the rest whole: given `report`, it is reported there,
 * and the `#` written as it is, so that an editor still reads the file while the value is being typed.
 * With `fields`, on the answer's line, `[attempt]` is the box where the student types the input `attempt`.
 */
export function proseToJsx(
  text: string,
  tex: string,
  report = (error: ProseError): void => {
    throw error
  },
  fields = false,
): Builder {
  const out = new Builder()
  let i = 0
  let math: 'inline' | 'display' | undefined
  let code: number | undefined
  let bold: number | undefined
  const emitExpression = (start: number, end: number) => {
    const written = writeWorded(text.slice(start, end))
    for (const { message, at } of written.mistakes) report(new ProseError(message, start + at))
    out.emitMapped(written.code, (offset) => {
      const at = written.toInput(offset)
      return at === undefined ? undefined : start + at
    })
  }
  /** A piece of a tag as it is written, the code of its attributes, `{…}`, read as a value is. */
  const emitTag = (start: number, end: number) => {
    let from = start
    for (let at = start; at < end; at++) {
      if (text[at] === '"' || text[at] === "'") at = findStringEnd(text, at)
      else if (text[at] === '{') {
        const close = findClosing(text, at)
        out.emit(text.slice(from, at + 1), from, true)
        emitExpression(at + 1, close)
        from = close
        at = close
      }
    }
    out.emit(text.slice(from, end), from, true)
  }
  while (i < text.length) {
    const c = text[i]!
    const next = text[i + 1]
    const value = c === '#' ? readValue(text, i) : undefined
    const field =
      fields && !math && code === undefined && c === '['
        ? /^\[([A-Za-z_]\w*)\]/.exec(text.slice(i))
        : null
    if (field) {
      out
        .emit('{fields.', i)
        .emit(field[1]!, i + 1, true)
        .emit('}', i + field[0].length - 1)
      i += field[0].length
    } else if (
      code !== undefined &&
      !value &&
      c !== '`' &&
      !(c === '\\' && (next === '#' || next === '`'))
    ) {
      out.emit(
        spaces[c] ?? reserved[c] ?? (c === '<' ? "{'<'}" : c),
        i,
        !(spaces[c] ?? reserved[c]) && c !== '<',
      )
      i++
    } else if (!math && c === '`') {
      out.emit(code === undefined ? '<code>' : '</code>', i)
      code = code === undefined ? i : undefined
      i++
    } else if (!math && code === undefined && c === '*' && next === '*') {
      out.emit(bold === undefined ? '<strong>' : '</strong>', i)
      bold = bold === undefined ? i : undefined
      i += 2
    } else if (c === '\\' && (next === '`' || next === '*') && !math) {
      out.emit(next, i + 1, true)
      i += 2
    } else if (value) {
      out.emit(math ? '${' : '{', i)
      emitExpression(value.start, value.end)
      out.emit('}', value.end - 1)
      i = value.end
    } else if (c === '#') {
      report(new ProseError('A # starts a value, such as #names: write \\# for the sign itself', i))
      out.emit(c, i, true)
      i++
    } else if (c === '\\' && next === '#') {
      // LaTeX writes `\#` too.
      out.emit(math ? '\\#' : '#', i)
      i += 2
    } else if (c === '$') {
      const display = next === '$'
      if (math) {
        out.emit('`}', i)
        math = undefined
      } else {
        math = display ? 'display' : 'inline'
        out.emit(display ? `{${tex}.display\`` : `{${tex}\``, i)
      }
      i += display ? 2 : 1
    } else if (math) {
      // A backtick would end the template.
      out.emit(c === '`' ? '\\`' : c, i, true)
      i++
    } else if (c === '<' && next !== undefined && /[A-Za-z/>]/.test(next)) {
      const end = findTagEnd(text, i)
      if (end < 0) throw new ProseError('This tag is never closed', i)
      // `bind="attempt"` gives a field of the prompt's own an input's value, how to change it and whether it can.
      let from = i
      for (const bound of text.slice(i, end + 1).matchAll(/(?<=\s)bind="([A-Za-z_]\w*)"/g)) {
        const at = i + bound.index
        emitTag(from, at)
        out
          .emit('{...bind(', at)
          .emit(`'${bound[1]}'`, at + 5, true)
          .emit(')}', at + bound[0].length - 1)
        from = at + bound[0].length
      }
      emitTag(from, end + 1)
      i = end + 1
    } else if (
      c === '\n' &&
      /\S/.test(text.slice(0, i)) &&
      text.slice(0, i).trimEnd().at(-1) !== '>' &&
      /^[ \t]*[^\s<]/.test(text.slice(i + 1))
    ) {
      // Lines of prose join with a space, as in Markdown: JSX would drop a line break next to code or a value.
      // Next to a tag, the line break stays, which JSX drops, as between blocks.
      out.emit(' ', i)
      i++
      while (text[i] === ' ' || text[i] === '\t') i++
    } else if (spaces[c] ?? reserved[c]) {
      out.emit((spaces[c] ?? reserved[c])!, i)
      i++
    } else {
      out.emit(c, i, true)
      i++
    }
  }
  if (math) throw new ProseError('This formula is never closed', text.length)
  if (code !== undefined) throw new ProseError('This ` is never closed', code)
  if (bold !== undefined) throw new ProseError('This ** is never closed', bold)
  return out
}

/** Where the JSX element opening at `start` ends, its children and closing tag included. */
function findElementEnd(text: string, start: number) {
  let depth = 0
  let i = start
  while (i < text.length) {
    const c = text[i]!
    if (c === '{') {
      i = findClosing(text, i)
      if (i < 0) return -1
    } else if (c === '<' && text[i + 1] === '/') {
      i = text.indexOf('>', i)
      if (i < 0) return -1
      if (--depth === 0) return i
    } else if (c === '<' && /[A-Za-z>]/.test(text[i + 1] ?? '')) {
      i = findTagEnd(text, i)
      if (i < 0) return -1
      if (text[i - 1] !== '/') depth++
      else if (depth === 0) return i
    }
    i++
  }
  return -1
}

/** Where a JSX tag that opens at `start` ends, its attributes' braces and strings skipped. */
export function findTagEnd(text: string, start: number) {
  let i = start
  while (i < text.length) {
    const c = text[i]!
    if (c === '{') {
      i = findClosing(text, i)
      if (i < 0) return -1
    } else if (c === '"' || c === "'") {
      i = text.indexOf(c, i + 1)
      if (i < 0) return -1
    } else if (c === '>') return i
    i++
  }
  return -1
}

/** A mistake in prose, at an offset of it. */
export class ProseError extends Error {
  constructor(
    message: string,
    readonly offset: number,
  ) {
    super(message)
  }
}

/**
 * The prose of a text, what isn't French masked by as many letters, so that offsets stay those of the text:
 * a formula, a value or a tag reads as a word, which a `?` after it needs a narrow no-break space from.
 */
function maskProse(text: string) {
  let masked = ''
  let i = 0
  while (i < text.length) {
    const c = text[i]!
    const value = c === '#' ? readValue(text, i) : undefined
    let end: number
    if (value) end = value.end
    else if (c === '\\' && /[#`*]/.test(text[i + 1] ?? '')) end = i + 2
    else if (c === '`') {
      const close = text.indexOf('`', i + 1)
      end = close < 0 ? text.length : close + 1
    } else if (c === '$') {
      const display = text[i + 1] === '$'
      const close = text.indexOf(display ? '$$' : '$', i + (display ? 2 : 1))
      end = close < 0 ? text.length : close + (display ? 2 : 1)
    } else if (c === '<' && /[A-Za-z/>]/.test(text[i + 1] ?? '')) {
      const tag = findTagEnd(text, i)
      end = tag < 0 ? text.length : tag + 1
    } else {
      masked += c
      i++
      continue
    }
    masked += 'x'.repeat(end - i)
    i = end
  }
  return masked
}

/**
 * What the site's French typography and inclusive writing refuse in prose (`eslint/french-typography.js`,
 * `eslint/inclusive-writing.js`), which ESLint can't read in a `.step` file: each at an offset of the text.
 */
export function* checkProse(text: string): Generator<{
  offset: number
  message: string
  rewrite: { start: number; end: number; text: string }
}> {
  const prose = maskProse(text)
  for (const match of prose.matchAll(frenchSpace())) {
    const [, before, space, mark] = match as unknown as [string, string, string, string]
    const expected = expectedSpace(mark)
    if (space === expected || (!before && match.index === 0)) continue
    const offset = match.index + before.length
    yield {
      offset,
      rewrite: { start: offset, end: offset + space.length, text: expected },
      message: `Put a ${spaceNames[expected]} before “${mark}” in French text, not ${describeSpace(space)}`,
    }
  }
  for (const { index, found, inclusive } of findMasculine(prose))
    yield {
      offset: index,
      rewrite: { start: index, end: index + found.length, text: inclusive },
      message: `Write “${inclusive}” rather than “${found}”: French text names everyone`,
    }
}
