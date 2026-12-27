import { Builder } from './map'
import { findTagEnd, ProseError, readValue, reserved, spaces } from './text'

/**
 * The hand-written parser that `proseToJsx` replaces with Markdown's,
 * kept while `prose.compare.test.ts` compares what every `.step` file compiles to with each.
 * Prose as JSX children: its text as it is, `$…$` a formula (`$$…$$` on a line of its own),
 * `#value` a value, in the text as in a formula (`readValue`), and `<Component …>` JSX,
 * as Markdown writes them, `` `code` `` code, in which only `#value` is read, and `**…**` bold.
 * Braces are text, and LaTeX's in a formula: `$\frac{#a}{2}$`. `\#`, `` \` `` and `\*` write the sign itself.
 * Its characters map back to `text`, from 0.
 * A `#` followed by no value is a mistake that leaves the rest whole: given `report`, it is reported there,
 * and the `#` written as it is, so that an editor still reads the file while the value is being typed.
 * With `fields`, on the answer's line, `[attempt]` is the box where the student types the input `attempt`.
 */
export function legacyProseToJsx(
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
      out
        .emit(math ? '${' : '{', i)
        .emit(text.slice(value.start, value.end), value.start, true)
        .emit('}', value.end - 1)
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
        out.emit(text.slice(from, at), from, true)
        out
          .emit('{...bind(', at)
          .emit(`'${bound[1]}'`, at + 5, true)
          .emit(')}', at + bound[0].length - 1)
        from = at + bound[0].length
      }
      out.emit(text.slice(from, end + 1), from, true)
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
