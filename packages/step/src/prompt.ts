import type { Context } from './context'
import { lastLine, type Line } from './parse'
import type { ProseCompiler } from './prose'
import { findTagEnd } from './text'

/** Writes a prompt, its paragraphs, blocks of JSX and answer's line, and a prop's value as a clause writes it. */
/** Whether a line starts with an element that closes on it, followed by text: `<em>Note</em> : …`. */
function isParagraph(line: string) {
  const tag = /^<([\w.]+)/.exec(line)?.[1]
  const close = tag === undefined ? -1 : line.indexOf(`</${tag}>`)
  return close >= 0 && line.slice(close + tag!.length + 3).trim() !== ''
}

export function createPromptCompiler(c: Context, proseCompiler: ProseCompiler) {
  const { source, fail, expression, raw, clause } = c
  const { prose, conditional } = proseCompiler

  /**
   * A step's prompt; `answer`, the name of its only input,
   * ends it with the answer's line, `attempt [attempt]`, unless it places that field itself.
   */
  const prompt = (block: Line, answer?: string) => {
    c.out.emit(
      `prompt: (ctx) => {\nconst scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft, bind: ctx.bind })\nreturn (<>\n`,
      block.start,
    )
    promptLines(block.children)
    const text = source.slice(block.start, lastLine(block).end)
    // Placed as `[attempt]`, or by a component, `{...bind('attempt')}`, `{fields.attempt}`.
    if (
      answer &&
      !new RegExp(`\\[${answer}\\]|["'{]${answer}\\b|\\b(bind|fields)\\.${answer}\\b`).test(text)
    )
      c.out.emit(`<$Attempt>{scope.fields.${answer}}</$Attempt>\n`, block.start)
    c.out.emit('</>)\n},\n')
  }

  /** Whether a line starts a block of JSX, rather than a paragraph that starts with a tag, `<em>Note</em> : …`. */
  const opensBlock = (line: Line) =>
    line.keyword.startsWith('<') && !isParagraph(source.slice(line.start, line.end).split('\n')[0]!)

  /** The lines of a prompt: paragraphs, blocks of JSX, the answer's line, and lines chosen by `if`. */
  const promptLines = (lines: Line[]) => {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!
      if (line.keyword === 'else') fail('`else` follows the lines of an `if`', line.start)
      if (line.keyword === 'if') {
        i += conditional(lines.slice(i), promptLines) - 1
        c.out.emit('\n')
      } else if (line.keyword === 'attempt') {
        c.out.emit(`<$Attempt>`, line.start)
        prose(clause(line).text, clause(line).start, 'children', true)
        c.out.emit(`</$Attempt>\n`)
      } else if (opensBlock(line)) {
        // A block of JSX, to the line that closes its tag, which its own indentation leaves out of it.
        let last = line
        const tag = /^<([\w.]+)/.exec(line.keyword)?.[1]
        const text = () => source.slice(line.start, lastLine(last).end)
        const opened = findTagEnd(source, line.start)
        if (opened < 0) fail(`This <${tag ?? ''} is never closed`, line.start)
        // The opening tag, its `/>` or `>` on a line of its own included.
        while (lastLine(last).end <= opened && lines[i + 1]) last = lines[++i]!
        if (tag && source[opened - 1] !== '/' && !text().includes(`</${tag}>`)) {
          while (lines[i + 1] && !lines[i + 1]!.keyword.startsWith(`</${tag}`)) last = lines[++i]!
          if (!lines[i + 1]) fail(`This <${tag}> is never closed`, line.start)
          last = lines[++i]!
        }
        prose(text(), line.start, 'children')
        c.out.emit('\n')
      } else {
        // A paragraph: the lines up to an empty one, an answer or a block of JSX.
        let last = line
        while (
          lines[i + 1] &&
          lines[i + 1]!.keyword !== 'attempt' &&
          lines[i + 1]!.keyword !== 'if' &&
          lines[i + 1]!.keyword !== 'else' &&
          !opensBlock(lines[i + 1]!) &&
          !source.slice(lastLine(last).end, lines[i + 1]!.start).includes('\n\n')
        )
          last = lines[++i]!
        c.out.emit('<p>', line.start)
        prose(source.slice(line.start, lastLine(last).end), line.start, 'children')
        c.out.emit('</p>\n')
      }
    }
  }

  /**
   * A prop's value as a clause writes it: prose below it, unless it opens an expression there
   * (`choices` then `{` on the next line), `true` when it holds nothing (`math`), or else an expression.
   * In an exercise's prop, `asTyped`, a formula is its LaTeX as typed, `$\sqrt{67}$`,
   * which a text prop takes as it is and an `'expr'` field reads.
   */
  const propValue = (line: Line, asTyped = false) => {
    const below = line.children[0]
    if (line.rest === '' && below && !/^[[{(]/.test(source.slice(below.start, below.start + 1))) {
      c.out.emit('<>\n')
      promptLines(line.children)
      c.out.emit('</>')
    } else if (line.rest === '' && !below) c.out.emit('true', line.start)
    else {
      if (asTyped) raw(clause(line).text, clause(line).start)
      else expression(clause(line).text, clause(line).start)
      // A string keeps its literal type, as `'manual'` for a prop that takes `'automatic' | 'manual'`.
      if (/^(['"])[^'"]*\1$/.test(clause(line).text.trim())) c.out.emit(' as const')
    }
  }

  return { prompt, promptLines, propValue }
}

export type PromptCompiler = ReturnType<typeof createPromptCompiler>
