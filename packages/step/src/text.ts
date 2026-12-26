import { Builder } from './map'

/** Spaces that Solid's compiler turns into normal ones in JSX text, written as expressions instead. */
const spaces: Record<string, string> = { '\u00a0': "{'\\u00a0'}", '\u202f': "{'\\u202f'}" }

/** Where a bracket opened at `start` closes, strings and nested brackets skipped, or -1. */
function findClosing(text: string, start: number, open = '{', close = '}') {
  let depth = 0
  for (let i = start; i < text.length; i++) {
    const c = text[i]!
    if (c === '"' || c === "'" || c === '`') {
      const end = text.indexOf(c, i + 1)
      if (end < 0) return -1
      i = end
    } else if (c === open) depth++
    else if (c === close && --depth === 0) return i
  }
  return -1
}

/**
 * Prose as JSX children: its text as it is, `$…$` a formula (`$$…$$` on a line of its own),
 * `${…}` a value inside a formula, `{…}` a value in the text, and `<Component …>` JSX.
 * Its characters map back to `text`, from 0.
 */
export function proseToJsx(text: string, tex: string): Builder {
  const out = new Builder()
  let i = 0
  let math: 'inline' | 'display' | undefined
  while (i < text.length) {
    const c = text[i]!
    const next = text[i + 1]
    if (c === '$' && next === '{') {
      if (!math) throw new ProseError('${…} reads a value inside a formula: write {…} in text', i)
      const end = findClosing(text, i + 1)
      if (end < 0) throw new ProseError('This ${ is never closed', i)
      out
        .emit('${', i)
        .emit(text.slice(i + 2, end), i + 2, true)
        .emit('}', end)
      i = end + 1
    } else if (c === '$') {
      const display = next === '$' && text[i + 2] !== '{'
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
    } else if (c === '{') {
      const end = findClosing(text, i)
      if (end < 0) throw new ProseError('This { is never closed', i)
      out.emit(text.slice(i, end + 1), i, true)
      i = end + 1
    } else if (c === '<' && next !== undefined && /[A-Za-z/>]/.test(next)) {
      const end = findTagEnd(text, i)
      if (end < 0) throw new ProseError('This tag is never closed', i)
      out.emit(text.slice(i, end + 1), i, true)
      i = end + 1
    } else if (spaces[c]) {
      out.emit(spaces[c], i)
      i++
    } else if (c === '}' || c === '>') {
      out.emit(`{'${c}'}`, i)
      i++
    } else {
      out.emit(c, i, true)
      i++
    }
  }
  if (math) throw new ProseError('This formula is never closed', text.length)
  return out
}

/** Where a JSX tag that opens at `start` ends, its attributes' braces and strings skipped. */
function findTagEnd(text: string, start: number) {
  for (let i = start; i < text.length; i++) {
    const c = text[i]!
    if (c === '{') {
      i = findClosing(text, i)
      if (i < 0) return -1
    } else if (c === '"' || c === "'") {
      i = text.indexOf(c, i + 1)
      if (i < 0) return -1
    } else if (c === '>') return i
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
