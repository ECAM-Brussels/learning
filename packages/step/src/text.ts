import {
  describeSpace,
  expectedSpace,
  findMasculine,
  frenchSpace,
  spaceNames,
} from '@learning/playground/prose'
import type { Nodes, Parent } from 'mdast'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmStrikethroughFromMarkdown } from 'mdast-util-gfm-strikethrough'
import { mathFromMarkdown } from 'mdast-util-math'
import { gfmStrikethrough } from 'micromark-extension-gfm-strikethrough'
import { math } from 'micromark-extension-math'
import { Builder } from './map'

/** Spaces that Solid's compiler turns into normal ones in JSX text, written as expressions instead. */
export const spaces: Record<string, string> = { '\u00a0': "{'\\u00a0'}", '\u202f': "{'\\u202f'}" }

/** Characters that JSX text can't hold as they are. */
export const reserved: Record<string, string> = { '{': "{'{'}", '}': "{'}'}", '>': "{'>'}" }

// Without `$`, which JavaScript allows in a name but ends a formula: `$#names$`.
const identifierStart = /[A-Za-z_]/
const identifierPart = /\w/

/** Where a bracket opened at `start` closes, strings and nested brackets skipped, or -1. */
function findClosing(text: string, start: number, open = '{', close = '}') {
  let depth = 0
  for (let i = start; i < text.length; i++) {
    const c = text[i]!
    if (c === '"' || c === "'" || c === '`') {
      const end = text.indexOf(c, i + 1)
      if (end < 0) return -1
      i = end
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
 * Markdown's inline syntax, as pages read it, with formulas, and nothing else:
 * `prompt.ts` makes paragraphs and blocks of JSX, and a tag is JSX, read before Markdown, not HTML.
 */
const inlineMarkdown = {
  extensions: [
    math(),
    gfmStrikethrough({ singleTilde: false }),
    {
      disable: {
        null: [
          'autolink',
          'blockQuote',
          'codeFenced',
          'codeIndented',
          'definition',
          'headingAtx',
          'htmlFlow',
          'htmlText',
          'labelStartImage',
          'list',
          'mathFlow',
          'setextUnderline',
          'thematicBreak',
        ],
      },
    },
  ],
  mdastExtensions: [mathFromMarkdown(), gfmStrikethroughFromMarkdown()],
}

/** What stands for a value, a tag or a field while Markdown reads the text, so that it reads none of their signs. */
const hidden = '\uE000'

/**
 * The text that Markdown reads: values, tags and the answer's fields hidden by as many characters,
 * so that offsets stay those of the text, and `#(a * b)` or `when={a * b}` hold no emphasis.
 */
function hideFromMarkdown(text: string, fields: boolean) {
  let shown = ''
  let i = 0
  let code: number | undefined
  let math: string | undefined
  const hide = (end: number) => {
    shown += hidden.repeat(end - i)
    i = end
  }
  const keep = (length = 1) => {
    shown += text.slice(i, i + length)
    i += length
  }
  while (i < text.length) {
    const c = text[i]!
    const value = c === '#' && text[i - 1] !== '\\' ? readValue(text, i) : undefined
    const run = /^`+/.exec(text.slice(i))?.[0].length ?? 0
    if (value) hide(value.end)
    else if (code !== undefined) {
      if (run === code) code = undefined
      keep(Math.max(run, 1))
    } else if (math !== undefined) {
      if (text.startsWith(math, i)) {
        keep(math.length)
        math = undefined
      } else keep()
    } else if (c === '\\') keep(2)
    else if (run > 0) {
      code = run
      keep(run)
    } else if (c === '$') {
      math = text[i + 1] === '$' ? '$$' : '$'
      keep(math.length)
    } else if (c === '<' && /[A-Za-z/>]/.test(text[i + 1] ?? '') && findTagEnd(text, i) >= 0)
      hide(findTagEnd(text, i) + 1)
    else if (fields && /^\[[A-Za-z_]\w*\]/.test(text.slice(i)))
      hide(i + /^\[[A-Za-z_]\w*\]/.exec(text.slice(i))![0].length)
    else keep()
  }
  return shown
}

/** Markdown's escapes: a backslash before ASCII punctuation writes it as it is. */
const escapable = /[!-/:-@[-`{-~]/

const tags = { strong: 'strong', emphasis: 'em', delete: 's' } as const

/**
 * Prose as JSX children, its inline syntax Markdown's, as on a page: `*…*` italics, `**…**` bold,
 * `` `code` `` code, in which only `#value` is read, `[text](address)` a link and `~~…~~` struck out,
 * and a backslash before a sign writes it as it is (`\*`, `\#`).
 * `$…$` is a formula (`$$…$$` centred), whose braces are LaTeX's: `$\frac{#a}{2}$`,
 * `#value` a value, in the text as in a formula (`readValue`), and `<Component …>` JSX.
 * Elsewhere, braces are text. Its characters map back to `text`, from 0.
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
  return proseParser.toJsx(text, tex, report, fields)
}

/** Which parser reads prose: `prose.compare.test.ts` swaps in the hand-written one, while both exist. */
export const proseParser = { toJsx: markdownToJsx }

function markdownToJsx(
  text: string,
  tex: string,
  report: (error: ProseError) => void,
  fields: boolean,
): Builder {
  const out = new Builder()
  const tree = fromMarkdown(hideFromMarkdown(text, fields), inlineMarkdown)
  const at = (node: Nodes) => [node.position!.start.offset!, node.position!.end.offset!] as const
  // How far the text is written: joining lines skips the next one's indentation, which Markdown leaves out of a node.
  let written = 0

  /** Text outside Markdown's syntax: values, fields, tags, escapes, and lines joined by a space. */
  const plain = (from: number, to: number) => {
    let i = from
    while (i < to) {
      const c = text[i]!
      const next = text[i + 1]
      const value = c === '#' ? readValue(text, i) : undefined
      const field = fields && c === '[' ? /^\[([A-Za-z_]\w*)\]/.exec(text.slice(i)) : null
      if (field) {
        out
          .emit('{fields.', i)
          .emit(field[1]!, i + 1, true)
          .emit('}', i + field[0].length - 1)
        i += field[0].length
      } else if (value) {
        out
          .emit('{', i)
          .emit(text.slice(value.start, value.end), value.start, true)
          .emit('}', value.end - 1)
        i = value.end
      } else if (c === '#') {
        report(
          new ProseError('A # starts a value, such as #names: write \\# for the sign itself', i),
        )
        out.emit(c, i, true)
        i++
      } else if (c === '\\' && next !== undefined && escapable.test(next)) {
        const sign = spaces[next] ?? reserved[next] ?? (next === '<' ? "{'<'}" : undefined)
        if (sign) out.emit(sign, i + 1)
        else out.emit(next, i + 1, true)
        i += 2
      } else if (c === '$') throw new ProseError('This formula is never closed', i)
      else if (c === '`') throw new ProseError('This ` is never closed', i)
      else if (c === '<' && next !== undefined && /[A-Za-z/>]/.test(next)) {
        const end = findTagEnd(text, i)
        if (end < 0) throw new ProseError('This tag is never closed', i)
        // `bind="attempt"` gives a field of the prompt's own an input's value, how to change it and whether it can.
        let start = i
        for (const bound of text.slice(i, end + 1).matchAll(/(?<=\s)bind="([A-Za-z_]\w*)"/g)) {
          const offset = i + bound.index
          out.emit(text.slice(start, offset), start, true)
          out
            .emit('{...bind(', offset)
            .emit(`'${bound[1]}'`, offset + 5, true)
            .emit(')}', offset + bound[0].length - 1)
          start = offset + bound[0].length
        }
        out.emit(text.slice(start, end + 1), start, true)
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
    written = i
  }

  /** Code, in which only `#value` is read: everything else is written as it is. */
  const code = (from: number, to: number) => {
    for (let i = from; i < to;) {
      const c = text[i]!
      const value = c === '#' ? readValue(text, i) : undefined
      if (value) {
        out
          .emit('{', i)
          .emit(text.slice(value.start, value.end), value.start, true)
          .emit('}', value.end - 1)
        i = value.end
      } else if (c === '\\' && text[i + 1] === '#') {
        out.emit('#', i)
        i += 2
      } else {
        const sign = spaces[c] ?? reserved[c] ?? (c === '<' ? "{'<'}" : undefined)
        if (sign) out.emit(sign, i)
        else out.emit(c, i, true)
        i++
      }
    }
  }

  /** A formula, LaTeX in a template, its values inserted. */
  const formula = (from: number, to: number) => {
    for (let i = from; i < to;) {
      const c = text[i]!
      const value = c === '#' ? readValue(text, i) : undefined
      if (value) {
        out
          .emit('${', i)
          .emit(text.slice(value.start, value.end), value.start, true)
          .emit('}', value.end - 1)
        i = value.end
      } else if (c === '\\' && text[i + 1] === '#') {
        // LaTeX writes `\#` too.
        out.emit('\\#', i)
        i += 2
      } else {
        // A backtick would end the template.
        out.emit(c === '`' ? '\\`' : c, i, true)
        i++
      }
    }
  }

  /** The children of a node, and the text between them, from `from` to `to`. */
  const children = (node: Parent, from: number, to: number) => {
    let i = from
    for (const child of node.children) {
      const [start, end] = at(child)
      if (start > i) plain(i, start)
      if (written > start) {
        // Only text starts in an indentation, which joining lines skipped.
        if (end > written) plain(written, end)
        i = Math.max(end, written)
        continue
      }
      write(child)
      i = Math.max(end, written)
    }
    if (to > i) plain(i, to)
  }

  const write = (node: Nodes): void => {
    const [start, end] = at(node)
    if (node.type === 'inlineCode') {
      const fence = /^`+/.exec(text.slice(start))![0].length
      out.emit('<code>', start)
      code(start + fence, end - fence)
      out.emit('</code>', end - fence)
    } else if (node.type === 'inlineMath') {
      const display = text[start + 1] === '$'
      const fence = display ? 2 : 1
      out.emit(display ? `{${tex}.display\`` : `{${tex}\``, start)
      formula(start + fence, end - fence)
      out.emit('`}', end - fence)
    } else if (node.type === 'strong' || node.type === 'emphasis' || node.type === 'delete') {
      const fence = node.type === 'emphasis' ? 1 : 2
      out.emit(`<${tags[node.type]}>`, start)
      children(node, start + fence, end - fence)
      out.emit(`</${tags[node.type]}>`, end - fence)
    } else if (node.type === 'link') {
      const label = node.children.length > 0 ? at(node.children.at(-1)!)[1] : start + 1
      const address = text
        .slice(label + 2, end - 1)
        .trim()
        .split(/\s/)[0]!
      out.emit(`<a href=${JSON.stringify(address)}>`, start)
      children(node, start + 1, label)
      out.emit('</a>', end - 1)
    } else if ('children' in node) children(node, start, end)
    else plain(start, end)
  }

  children(tree, 0, text.length)
  return out
}

/** Where a JSX tag that opens at `start` ends, its attributes' braces and strings skipped. */
/** Where the JSX element opening at `start` ends, its children and closing tag included. */
function findElementEnd(text: string, start: number) {
  let depth = 0
  for (let i = start; i < text.length; i++) {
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
  }
  return -1
}

export function findTagEnd(text: string, start: number) {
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
    } else if (c === ']' && text[i + 1] === '(' && text.indexOf(')', i) > 0) {
      // A link's address: `[le cours](/MN1M?vue=1)`.
      end = text.indexOf(')', i) + 1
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
export function* checkProse(text: string): Generator<{ offset: number; message: string }> {
  const prose = maskProse(text)
  for (const match of prose.matchAll(frenchSpace())) {
    const [, before, space, mark] = match as unknown as [string, string, string, string]
    const expected = expectedSpace(mark)
    if (space === expected || (!before && match.index === 0)) continue
    yield {
      offset: match.index + before.length,
      message: `Put a ${spaceNames[expected]} before “${mark}” in French text, not ${describeSpace(space)}`,
    }
  }
  for (const { index, found, inclusive } of findMasculine(prose))
    yield {
      offset: index,
      message: `Write “${inclusive}” rather than “${found}”: French text names everyone`,
    }
}
