import { readValue } from './text'

/**
 * A text as a TypeScript template literal, and where each of its characters comes from in the text:
 * `undefined` for those the conversion writes, such as the backticks around it.
 */
export type Template = { code: string; toText: (offset: number) => number | undefined }

/** Where a `{` at `start` closes, strings and nested braces skipped, or -1. */
function findBrace(text: string, start: number) {
  let depth = 0
  for (let i = start; i < text.length; i++) {
    const c = text[i]!
    if (c === '"' || c === "'" || c === '`') {
      const end = text.indexOf(c, i + 1)
      if (end < 0) return -1
      i = end
    } else if (c === '{') depth++
    else if (c === '}' && --depth === 0) return i
  }
  return -1
}

class TemplateBuilder {
  code = '`'
  private readonly origins: (number | undefined)[] = [undefined]

  /** A character of the text, escaped as a template literal needs: `\`, `` ` `` and `${`. */
  text(c: string, at: number, next?: string) {
    const escaped = c === '\\' || c === '`' || (c === '$' && next === '{') ? `\\${c}` : c
    for (const _ of escaped) this.origins.push(at)
    this.code += escaped
  }

  /** An expression of the text, inserted as `${…}`, copied as it is. */
  value(text: string, start: number, end: number) {
    this.code += '${'
    this.origins.push(undefined, undefined)
    this.code += text.slice(start, end)
    for (let i = start; i < end; i++) this.origins.push(i)
    this.code += '}'
    this.origins.push(undefined)
  }

  done(): Template {
    this.code += '`'
    this.origins.push(undefined)
    const origins = this.origins
    return { code: this.code, toText: (offset) => origins[offset] }
  }
}

/**
 * Python as it is written in a `.step` file, below its clause or after it on its line,
 * as a template literal: the indentation its lines share left out, and `#{expression}` the value of an expression,
 * since `#` alone starts a comment in Python. `\#{` writes `#{`.
 */
export function pythonTemplate(text: string, fail: (message: string, at: number) => never) {
  const lines = text.split('\n')
  const indent = Math.min(
    ...lines.filter((line) => line.trim() !== '').map((line) => /^ */.exec(line)![0].length),
  )
  while (lines.length > 0 && lines.at(-1)!.trim() === '') lines.pop()
  const out = new TemplateBuilder()
  let offset = 0
  lines.forEach((line, index) => {
    if (index > 0) out.text('\n', offset - 1)
    const start = offset + Math.min(indent, line.length)
    const end = offset + line.trimEnd().length
    for (let i = start; i < end; i++) {
      const c = text[i]!
      if (c === '\\' && text[i + 1] === '#' && text[i + 2] === '{') {
        out.text('#', i + 1)
        i++
      } else if (c === '#' && text[i + 1] === '{') {
        const close = findBrace(text, i + 1)
        if (close < 0 || close >= end) fail('This #{ is never closed on its line', i)
        out.value(text, i + 2, close)
        i = close
      } else out.text(c, i, text[i + 1])
    }
    offset += line.length + 1
  })
  return out.done()
}

/**
 * A text of the coach's or a check's description as a template literal: `#value` a value, as in prose (`readValue`),
 * and `\#` the sign itself. Its backticks are kept, which the site shows as code.
 */
export function textTemplate(text: string, fail: (message: string, at: number) => never) {
  const out = new TemplateBuilder()
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (c === '\\' && text[i + 1] === '#') {
      out.text('#', i + 1)
      i++
      continue
    }
    const value = c === '#' ? readValue(text, i) : undefined
    if (value) {
      const [start, end] =
        text[value.start] === '(' ? [value.start + 1, value.end - 1] : [value.start, value.end]
      out.value(text, start, end)
      i = value.end - 1
    } else if (c === '#')
      fail('A # starts a value, such as #name: write \\# for the sign itself', i)
    else out.text(c, i, text[i + 1])
  }
  return out.done()
}
