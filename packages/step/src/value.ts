// Without `$`, which JavaScript allows in a name but ends a formula: `$#names$`.
const identifierStart = /[A-Za-z_]/
const identifierPart = /\w/

/** Where a bracket opened at `start` closes, strings and nested brackets skipped, or -1. */
export function findClosing(text: string, start: number, open = '{', close = '}') {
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
