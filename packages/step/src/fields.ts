import { splitTopLevel } from './code'
import type { Context } from './context'
import { lastLine, type Line } from './parse'
import { findStringEnd } from './text'

/** The words of `schemas` in `@learning/core`, which a field's kind names as they are. */
const words = new Set([
  'boolean',
  'expr',
  'polynomial',
  'exact',
  'vector',
  'vector2',
  'vector3',
  'point',
  'quantity',
  'formula',
  'reaction',
  'jsx',
  'string',
  'number',
])

/** A field of a `data` or `inputs` block, as it is written: `figure?: boolean = drawable(A)`. */
export type FieldLine = {
  line: Line
  unsaved: boolean
  name: string
  nameAt: number
  optional: boolean
  kind: { text: string; start: number }
  initial?: { text: string; start: number }
  doc?: { text: string; start: number }
}

/** Where a field's default starts: its first `=` outside brackets and strings, not part of `==`, `=>`, `<=`… */
function findDefault(text: string) {
  let depth = 0
  let i = 0
  while (i < text.length) {
    const char = text[i]!
    if (char === '"' || char === "'" || char === '`') i = findStringEnd(text, i)
    else if ('([{<'.includes(char)) depth++
    else if (')]}>'.includes(char) && text[i - 1] !== '=') depth--
    else if (
      char === '=' &&
      depth === 0 &&
      !'=>'.includes(text[i + 1] ?? '') &&
      !'=!<>'.includes(text[i - 1] ?? '')
    )
      return i
    i++
  }
  return -1
}

const fieldPattern = /^(unsaved\s+)?([A-Za-z_]\w*)(\?)?\s*:\s*/

/**
 * Writes the fields of a `data` or `inputs` block, each a line below it, as `@learning/core` writes them in TypeScript:
 * `A: point` as `A: 'point'`, `figure?: boolean` as `field('boolean', { optional: true })`,
 * `unit: 'degrees' | 'radians' = 'degrees'` as `field(picklist([…]), { default: 'degrees' })`,
 * `variable: variable of f` as `variableOf('f')`, `unsaved calculate: jsx` as `unsaved('jsx')`.
 * A `/** … *\/` comment above a field is copied above it, which the editor shows on hover.
 */
export function createFieldCompiler(c: Context) {
  const { source, fail, raw } = c

  /** A field's kind: a word of `schemas`, a type of TypeScript's that valibot reads (`'a' | 'b'`, `T[]`, tuples, `Record<string, T>`), or a schema of the module. */
  const kind = (text: string, start: number, nested = false): void => {
    const alternatives = splitOn(text, '|')
    if (alternatives.length > 1) {
      if (alternatives.every((part) => /^(['"]).*\1$/.test(part.text))) {
        c.out.emit('$picklist([', start)
        for (const part of alternatives) raw(part.text, start + part.start).emit(', ')
        c.out.emit('])')
        return
      }
      c.out.emit('$union([', start)
      for (const part of alternatives) {
        kind(part.text, start + part.start, true)
        c.out.emit(', ')
      }
      c.out.emit('])')
      return
    }
    if (text.endsWith('[]')) {
      c.out.emit('$array(', start)
      kind(text.slice(0, -2).trim(), start, true)
      c.out.emit(')')
      return
    }
    if (text.startsWith('[') && text.endsWith(']')) {
      c.out.emit('$tuple([', start)
      for (const part of splitTopLevel(text.slice(1, -1))) {
        if (part.text === '') continue
        kind(part.text, start + 1 + part.start, true)
        c.out.emit(', ')
      }
      c.out.emit('])')
      return
    }
    const record = /^Record<\s*string\s*,\s*(\S[\s\S]*)>$/.exec(text)
    if (record) {
      c.out.emit('$record($string(), ', start)
      kind(record[1]!.trim(), start + text.indexOf(record[1]!), true)
      c.out.emit(')')
      return
    }
    if (/^(['"]).*\1$/.test(text) || /^-?\d+(\.\d+)?$/.test(text) || /^(true|false)$/.test(text)) {
      c.out.emit('$literal(', start)
      raw(text, start).emit(')')
      return
    }
    if (words.has(text)) {
      // A word as a field's whole kind, as TypeScript steps write it; inside a type, the schema it names.
      if (nested) c.out.emit('$schemas.').emit(text, start, true)
      else c.out.emit(`'${text}'`, start, true)
      return
    }
    if (/^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)*$/.test(text)) {
      // A schema of the module, `equationInput`, or of `schemas`, `schemas.point`.
      raw(text, start)
      return
    }
    fail(
      `Write a field's kind as a word (expr, point, number…), a type such as \`'a' | 'b'\`, \`T[]\` or \`[number, number]\`, or a schema's name`,
      start,
    )
  }

  /** The fields below a block, and the lines among them that aren't fields, such as `require`, in order. */
  const readFields = (lines: Line[]) => {
    const fields: FieldLine[] = []
    const others: Line[] = []
    let doc: FieldLine['doc']
    for (const line of lines) {
      const text = source.slice(line.start, lastLine(line).end)
      if (text.startsWith('/**')) {
        doc = { text, start: line.start }
        continue
      }
      // A field is its line, the lines below it being the options of a choice.
      const own = source.slice(line.start, line.end)
      const match = fieldPattern.exec(own)
      if (!match || line.keyword === 'require' || line.keyword === 'complete') {
        if (doc) fail('A comment `/** … */` describes the field below it', doc.start)
        others.push(line)
        continue
      }
      const after = own.slice(match[0].length)
      const at = findDefault(after)
      const kindText = (at === -1 ? after : after.slice(0, at)).trimEnd()
      const initial = at === -1 ? undefined : after.slice(at + 1).trimStart()
      fields.push({
        line,
        unsaved: match[1] !== undefined,
        name: match[2]!,
        nameAt: line.start + match[0].indexOf(match[2]!),
        optional: match[3] !== undefined,
        kind: { text: kindText, start: line.start + match[0].length },
        initial: initial
          ? { text: initial, start: line.start + match[0].length + after.indexOf(initial, at) }
          : undefined,
        doc,
      })
      doc = undefined
    }
    if (doc) fail('A comment `/** … */` describes the field below it', doc.start)
    return { fields, others }
  }

  /**
   * One field: its kind, and whether it may be left out, with or without a value that fills it in.
   * `fixed` tells whether a field's default reads nothing of the others, written in place;
   * one that does is filled in by `default` (`data`) or `initialState` (`inputs`).
   */
  const field = (
    f: FieldLine,
    fixed: (f: FieldLine) => boolean,
    input?: { checked: boolean; choice: (f: FieldLine) => void },
  ) => {
    if (f.doc) c.out.emit(f.doc.text, f.doc.start, true).emit('\n')
    c.out.emit(f.name, f.nameAt, true).emit(': ')
    const variable = /^variable\s+of\s+([A-Za-z_]\w*)$/.exec(f.kind.text)
    if (variable) {
      if (f.initial)
        fail('A variable is the one the page gives, or found: it takes no default', f.initial.start)
      c.out.emit('$variableOf(', f.kind.start)
      c.out.emit(`'${variable[1]}'`, f.kind.start + f.kind.text.indexOf(variable[1]!, 8), true)
      c.out.emit(f.optional ? ', { optional: true })' : ')')
      return
    }
    if (f.unsaved) {
      if (input) fail('Every input is saved', f.line.start)
      if (f.initial)
        fail(
          'An unsaved field has no default: mark it `?`, and give its value where it is read',
          f.initial.start,
        )
      c.out.emit(f.optional ? '$unsaved($field(' : '$unsaved(', f.line.start)
      kind(f.kind.text, f.kind.start)
      c.out.emit(f.optional ? ', { optional: true }))' : ')')
      return
    }
    if (input) {
      // An input's starting value is the draft's (`initialState`), not a default: a field left empty stays so.
      if (f.kind.text === 'choice') {
        if (f.optional) fail('A choice is answered by picking an option', f.line.start)
        input.choice(f)
        return
      }
      if (!f.optional && !input.checked) {
        kind(f.kind.text, f.kind.start)
        return
      }
      c.out.emit('$field(', f.line.start)
      kind(f.kind.text, f.kind.start)
      c.out.emit(f.optional ? ', { optional: true })' : ')')
      return
    }
    const inPlace = f.initial && fixed(f)
    if (f.optional && f.initial)
      fail('A field with a default may be left out already: remove `?`', f.line.start)
    if (!f.optional && !f.initial) {
      kind(f.kind.text, f.kind.start)
      return
    }
    c.out.emit('$field(', f.line.start)
    kind(f.kind.text, f.kind.start)
    if (inPlace) {
      c.out.emit(', { default: ')
      raw(f.initial!.text, f.initial!.start)
      c.out.emit(' })')
    } else c.out.emit(', { optional: true })')
  }

  return { readFields, field, kind }
}

/** The parts of a text apart by `separator` outside brackets and strings, each with its offset. */
function splitOn(text: string, separator: string) {
  const parts: { text: string; start: number }[] = []
  let depth = 0
  let from = 0
  let i = 0
  while (i <= text.length) {
    const char = text[i]
    if (char === '"' || char === "'" || char === '`') i = findStringEnd(text, i)
    else if (char !== undefined && '([{<'.includes(char)) depth++
    else if (char !== undefined && ')]}>'.includes(char)) depth--
    else if (char === undefined || (char === separator && depth === 0)) {
      const part = text.slice(from, i)
      const lead = part.length - part.trimStart().length
      parts.push({ text: part.trim(), start: from + lead })
      from = i + 1
    }
    i++
  }
  return parts
}

export type FieldCompiler = ReturnType<typeof createFieldCompiler>
