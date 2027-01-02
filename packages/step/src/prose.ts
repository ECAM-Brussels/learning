import { splitTopLevel } from './code'
import type { Context } from './context'
import type { Builder } from './map'
import { lastLine, type Line, StepError } from './parse'
import { checkProse, proseToJsx } from './text'
import { ProseError, readValue } from './value'

/** Writes prose as JSX: what the coach says, lines that `if` chooses, and the texts several cases share. */
export function createProseCompiler(c: Context) {
  const {
    source,
    lang,
    report,
    fail,
    noteModuleRead,
    readScopeOf,
    expression,
    withCaseValues,
    clause,
    noteExpression,
  } = c

  /**
   * Prose as JSX, its free names reading `scope`: a fragment where it stands alone,
   * or children, inside an element, where Solid's compiler refuses one.
   */
  const prose = (
    text: string,
    start: number,
    as: 'fragment' | 'children' = 'fragment',
    fields = false,
  ) => {
    let jsx: Builder
    try {
      jsx = proseToJsx(
        text,
        `$tex`,
        (error) => report(new StepError(error.message, start + error.offset)),
        fields,
      )
    } catch (error) {
      if (error instanceof ProseError) fail(error.message, start + error.offset)
      throw error
    }
    for (const { index } of text.matchAll(/(?<!\\)#(?=\()/g)) {
      const value = readValue(text, index)
      if (value) noteExpression(text.slice(value.start, value.end), start + value.start)
    }
    for (const use of text.matchAll(/#(\w+)/g))
      if (sharedTexts.has(use[1]!))
        report(
          new StepError(
            `Write \`#${use[1]}\` alone on the line of what the coach says, \`tip #${use[1]}\`: a text stands for all of it`,
            start + use.index,
          ),
        )
    if (lang === 'fr')
      for (const issue of checkProse(text))
        report(
          new StepError(issue.message, start + issue.offset, {
            ...issue.rewrite,
            start: start + issue.rewrite.start,
            end: start + issue.rewrite.end,
          }),
        )
    const scoped = c.block.unscoped
      ? { code: `<>${jsx.code}</>`, reads: [], toInput: (offset: number) => offset }
      : readScopeOf(`<>${jsx.code}</>`)
    for (const read of scoped.reads) {
      const copied = jsx.findCopied(read.at - 2)
      if (copied === undefined) continue
      if (read.module) noteModuleRead(read.name, start + copied)
      else c.block.scopeReads.push({ name: read.name, offset: start + copied })
    }
    const [from, to] = as === 'fragment' ? [0, scoped.code.length] : [2, scoped.code.length - 3]
    c.out.emitMapped(scoped.code.slice(from, to), (offset) => {
      // Past the `<>` that wraps the JSX, then to the prose, unless the compiler wrote it.
      const input = scoped.toInput(offset + from)
      const copied = input === undefined ? undefined : jsx.findCopied(input - 2)
      return copied === undefined ? undefined : start + copied
    })
  }

  /** A function of the scope that gives prose. */
  const proseFunction = (text: string, start: number) => {
    c.out.emit('(scope) => ', start)
    withCaseValues(() => prose(text, start))
  }

  /**
   * Lines chosen by conditions, `if`, then any `else if`, then an optional `else`, each holding its lines,
   * as a JavaScript conditional, through which TypeScript narrows what each condition tests:
   * under `if components`, `#components.coordinates()` reads a vector, not `undefined`.
   * `body` writes the lines of a branch. Returns how many of `lines` it read.
   */
  const conditional = (lines: Line[], body: (lines: Line[]) => void) => {
    let i = 0
    c.out.emit('{')
    for (;;) {
      const line = lines[i]!
      const condition = i === 0 ? line.rest : /^if\s+(\S[\s\S]*)$/.exec(line.rest)?.[1]
      const start = i === 0 ? line.restStart : line.restStart + line.rest.indexOf(condition ?? '')
      if (line.children.length === 0)
        fail('Write the lines it chooses below it, indented', line.start)
      if (condition) {
        c.out.emit('(', line.start)
        expression(condition, start)
        c.out.emit(') ? <>')
      } else c.out.emit('<>', line.start)
      body(line.children)
      c.out.emit('</>')
      i++
      if (!condition) break
      c.out.emit(' : ')
      if (lines[i]?.keyword !== 'else') {
        c.out.emit('null')
        break
      }
    }
    c.out.emit('}')
    return i
  }

  /** Writes lines as a question's are, in paragraphs, which the prompt's compiler gives. */
  let paragraphs: ((lines: Line[]) => void) | undefined
  const writeParagraphsWith = (write: (lines: Line[]) => void) => {
    paragraphs = write
  }

  /** Whether lines are more than one paragraph: an empty line parts them, or `if` chooses only some of them. */
  const isSeveral = (lines: Line[]) => {
    const chosen = (line: Line) => line.keyword === 'if' || line.keyword === 'else'
    return (
      lines.some(
        (line, i) =>
          i > 0 &&
          !chosen(line) &&
          source.slice(lastLine(lines[i - 1]!).end, line.start).includes('\n\n'),
      ) || new Set(lines.map(chosen)).size > 1
    )
  }

  /** Lines of prose as JSX children, or the lines that `if` chooses among them. */
  const branch = (lines: Line[]): void => {
    if (paragraphs && isSeveral(lines)) return paragraphs(lines)
    if (lines[0]?.keyword === 'if') {
      const read = conditional(lines, branch)
      if (read < lines.length)
        fail('Only `else` follows the lines that `if` chooses', lines[read]!.start)
      return
    }
    const last = lines.at(-1)!
    prose(source.slice(lines[0]!.start, lastLine(last).end), lines[0]!.start, 'children')
  }

  /** The texts that several cases share, `text sizeCheck` or `text squareHint(side)`, by name. */
  const sharedTexts = new Map<string, { line: Line; params: string[] }>()
  const usedTexts = new Set<string>()

  /**
   * A shared text where `#sizeCheck` or `#squareHint(missingSide)` stands alone in a clause:
   * its lines, written there, read the scope there, with its parameters as values of the arguments.
   */
  const sharedText = (line: Line) => {
    const { text, start } = clause(line)
    const use = /^#(\w+)(?:\(([\s\S]*)\))?\s*$/.exec(text)
    const shared = use && sharedTexts.get(use[1]!)
    if (!use || !shared) return false
    const [, name, argumentText] = use as unknown as [string, string, string | undefined]
    const args = argumentText?.trim() ? splitTopLevel(argumentText) : []
    if (args.length !== shared.params.length)
      fail(
        `\`${name}\` takes ${shared.params.length === 0 ? 'nothing' : shared.params.join(', ')}: write \`#${name}${shared.params.length === 0 ? '' : `(${shared.params.join(', ')})`}\``,
        start,
      )
    usedTexts.add(name)
    c.block.copiedRegions.push([shared.line.start, lastLine(shared.line).end])
    c.out.emit('(scope) => ', line.start)
    withCaseValues(() => {
      if (args.length === 0) {
        c.out.emit('<>')
        branch(shared.line.children)
        c.out.emit('</>')
        return
      }
      c.out.emit('((scope) => <>')
      branch(shared.line.children)
      c.out.emit('</>)($flatScope({ ')
      const argumentsStart = start + text.indexOf('(') + 1
      args.forEach((argument, i) => {
        c.out.emit(`${shared.params[i]}: `)
        expression(argument.text, argumentsStart + argument.start)
        c.out.emit(', ')
      })
      c.out.emit('}, scope))')
    })
    return true
  }

  /** What the coach says, a function of the scope: the clause's text, or the lines that `if` chooses below it. */
  const textFunction = (line: Line) => {
    if (sharedText(line)) return
    if (line.rest !== '' || !(line.children[0]?.keyword === 'if' || isSeveral(line.children))) {
      const { text, start } = clause(line)
      proseFunction(text, start)
      return
    }
    c.out.emit('(scope) => ', line.start)
    withCaseValues(() => {
      c.out.emit('<>')
      branch(line.children)
      c.out.emit('</>')
    })
  }

  /** Reads the texts the file shares, `text name(param, …)`, before the steps that say them. */
  const readTexts = (lines: Line[]) => {
    for (const line of lines.filter((l) => l.keyword === 'text')) {
      const match = /^(\w+)(?:\(([^)]*)\))?$/.exec(line.rest)
      if (!match)
        fail('Write `text name`, or `text name(value, …)`, then its lines below it', line.restStart)
      if (line.children.length === 0) fail('Write its lines below it, indented', line.start)
      const params = match![2]?.split(',').map((param) => param.trim()) ?? []
      for (const param of params)
        if (!/^[A-Za-z_]\w*$/.test(param))
          fail(`Name each value it takes: \`${param}\``, line.restStart)
      sharedTexts.set(match![1]!, { line, params })
    }
  }

  /** Code followed by the shared texts it says, whose lines read its scope as its own do. */
  const withSharedTexts = (code: string) =>
    [...code.matchAll(/#(\w+)/g)].reduce((all, [, name]) => {
      const shared = sharedTexts.get(name!)
      return shared ? `${all}\n${source.slice(shared.line.start, lastLine(shared.line).end)}` : all
    }, code)

  /** Reports the texts that nothing says. */
  const refuseUnsaid = () => {
    for (const [name, text] of sharedTexts)
      if (!usedTexts.has(name))
        report(new StepError(`\`${name}\` is said by nothing: remove it`, text.line.restStart))
  }

  return {
    withSharedTexts,
    writeParagraphsWith,
    prose,
    proseFunction,
    conditional,
    branch,
    textFunction,
    readTexts,
    refuseUnsaid,
  }
}

export type ProseCompiler = ReturnType<typeof createProseCompiler>
