import { type Case, type Given, readCases } from './branches'
import { type Definition, readDefinition, writeStringsAsWritten } from './code'
import type { Context } from './context'
import { lastLine, type Line, StepError } from './parse'
import type { ProseCompiler } from './prose'
import { listProperties, writeTyped } from './quantities'
import { readScope, readWrittenScope } from './scope'
import { proseToJsx } from './text'
import { splitConditions } from './words'

/** The statements of a chain: what the coach does, the branches it chooses between, and the commands that close it. */
const chainKeywords = new Set([
  'say',
  'show',
  'ask',
  'use',
  'each',
  'if',
  'else',
  'go',
  'move',
  'mistake',
])

/** `issue?.code is sign`: a value read through `?.`, equal to a constant, so neither `null` nor `undefined`. */
const existing =
  /^\s*([A-Za-z_]\w*)\?\.[\w.]+\s*(?:===?\s*(?:'[^']*'|"[^"]*"|\d+(?:\.\d+)?|true|false)|is\s+(?!not\s|missing\s*$)(?:[\w/-]+|'[^']*'))\s*$/

/** The commands that close a chain, each saying where the student goes next. */
const closingKeywords = new Set(['go', 'move', 'mistake'])

/** What the final question reads of a frequent mistake, below the `mistake` that ends its branch. */
const mistakeTexts = new Set(['description', 'tip'])

/** What a feedback says of every answer, written above what the coach does. */
const feedbackHeader = new Set(['answer', 'accept', 'exampleData', 'question', 'example'])

/** The clauses that say which branch this is, written before what the coach does. */
const branchIdentity = new Set(['possible if', 'example'])

/** What a branch's chain was written with before branches replaced them, and what to write instead. */
const formerKeywords: Record<string, string> = {
  guide: 'A guide is a branch now: `if [name] condition`, or `else [name]` for the last',
  explain: 'An explanation is what the feedback says first: `if condition`, then `say …` below it',
  scaffold: 'The scaffold is the branch of a student stuck: `if [stuck] mistake again`',
  when: 'Write the condition on the line of the `if`: `if [name] condition`',
  hint: 'A hint is what the coach says: `say …`, in its branch, `if [name] condition`',
  tell: 'What the coach says is `say …`, then `go back`',
  'tell again':
    'What the coach says when the same mistake comes back is a `say` below `if previous is name`',
  ask: 'The final question is `question …`',
}

/**
 * The final question, written from the answer's line when it has one field:
 * `attempt $AB =$ [attempt]` asks « Tu avais d'abord trouvé $AB = #attempt$. D'où venait cette réponse ? ».
 */
function askAboutFirstAnswer(attempt: string) {
  const fields = [...attempt.matchAll(/\[([A-Za-z_]\w*)\]/g)]
  if (fields.length !== 1) return undefined
  const field = fields[0]!
  // The formula just before the field, such as `$AB =$`, and not a display one, `$$…$$`.
  const formula = /(?:^|[^$])\$([^$]+)\$$/.exec(attempt.slice(0, field.index).trimEnd())
  const shown = formula ? `$${formula[1]!.trim()} #${field[1]}$` : `$#${field[1]}$`
  return `Tu avais d'abord trouvé ${shown}. D'où venait cette réponse\u202f?`
}

/** A branch's line, `if [name] condition`, `else if [name] condition` or `else [name]`, read. */
type BranchHeader = {
  line: Line
  name?: { text: string; start: number }
  /** The condition, as written, and where it starts; none for an `else`. */
  condition?: { text: string; start: number }
  /** The helper that makes the branch, a frequent mistake, or the diagnosis whose `case` it is. */
  from?: { text: string; start: number }
  diagnosis?: Case['case']['diagnosis']
}

/** Reads a branch's line: its name in brackets, then its condition, or the helper that makes it, `if [lengths] from distance.lengths`. */
function readBranch(line: Line, first: boolean): BranchHeader | undefined {
  if ('case' in line) return { line, ...(line as Case).case }
  let rest = line.rest
  let at = line.restStart
  if (!first) {
    const elseIf = /^if(\s+|$)/.exec(rest)
    if (elseIf) {
      at += elseIf[0].length
      rest = rest.slice(elseIf[0].length)
    } else {
      const named = /^\[([\w-]+)\]\s*$/.exec(rest)
      if (rest !== '' && !named) return undefined
      return { line, name: named ? { text: named[1]!, start: at + 1 } : undefined }
    }
  }
  const named = /^\[([\w-]*)\]\s*/.exec(rest)
  const name = named ? { text: named[1]!, start: at + 1 } : undefined
  const text = named ? rest.slice(named[0].length) : rest
  const start = at + (named ? named[0].length : 0)
  const helper = /^from\s+([A-Za-z_][\w.]*)\s*$/.exec(text)?.[1]
  if (name && helper)
    return { line, name, from: { text: helper, start: start + text.indexOf(helper, 4) } }
  return { line, name, condition: { text, start } }
}

/** The lines of a chain that are steps of it, those that say which branch it is left out. */
const listStatements = (lines: Line[]) => lines.filter((line) => !branchIdentity.has(line.keyword))

/**
 * Whether a chain closes on every path: it ends with a closing command,
 * or with branches, `if` to `else`, each of which closes.
 */
function closesAlways(lines: Line[]): boolean {
  const statements = listStatements(lines)
  const last = statements.at(-1)
  if (!last) return false
  if (closingKeywords.has(last.keyword)) return true
  if (last.keyword !== 'if' && last.keyword !== 'else') return false
  const group = findGroup(statements, statements.lastIndexOf(findGroupStart(statements)))
  return group.hasElse && group.lines.every((line) => closesAlways(line.children))
}

/** The `if` that starts the branches the last line of `lines` belongs to. */
function findGroupStart(lines: Line[]) {
  let i = lines.length - 1
  while (i > 0 && lines[i]!.keyword === 'else') i--
  return lines[i]!
}

/** Whether a branch has a condition, rather than being the last, `else`. */
const isConditional = (line: Line) => 'case' in line || /^if(\s|$)/.test(line.rest)

/** The branches that start at `lines[from]`, an `if`, up to its last `else`. */
function findGroup(lines: Line[], from: number) {
  const group = [lines[from]!]
  for (let i = from + 1; i < lines.length && lines[i]!.keyword === 'else'; i++) {
    group.push(lines[i]!)
    if (!isConditional(lines[i]!)) break
  }
  const last = group.at(-1)!
  return { lines: group, hasElse: group.length > 1 && !isConditional(last) }
}

/**
 * Rewrites what a condition says of the answer before, which TypeScript can't read as written:
 * `previous is mistake` to `previous.mistake`, `previous is ratio` to `previous.is('ratio')`,
 * `mistake is ratio` to `mistake?.name === 'ratio'`, each name checked against those of the feedback, `is not` their contrary,
 * `mistake again`, a frequent mistake after another, to `previous.mistake && !!mistake`,
 * and `rule needed help`, of a step asked `as rule`, to `rule.neededHelp`.
 */
function rewriteHistory(
  text: string,
  names: { all: Set<string>; mistakes: Set<string> },
  askedNames: Set<string>,
  fail: (message: string, offset: number) => never,
  start: number,
) {
  const pieces: { code: string; at: number }[] = []
  let from = 0
  for (const match of text.matchAll(
    /(?<![.\w$])(?:(mistake)\s+again\b|(previous|mistake)\s+is\s+(not\s+)?([\w-]+)|(\w+)\s+needed\s+help\b)/g,
  )) {
    const [whole, again, subject, negated, name = '', asked] = match
    const not = negated ? '!' : ''
    pieces.push({ code: text.slice(from, match.index), at: from })
    let code: string
    if (asked) {
      if (!askedNames.has(asked))
        fail(
          `No exercise is asked as ${asked}: \`needed help\` follows the name of one asked above, \`ask Root { expr } as ${asked}\``,
          start + match.index,
        )
      code = `${asked}.neededHelp`
    } else if (again) code = '(previous.mistake && !!mistake)'
    else if (subject === 'previous' && name === 'mistake') code = `${not}previous.mistake`
    else if (subject === 'previous') {
      if (!names.all.has(name))
        fail(
          `No branch is named ${name}: \`previous is\` names one of this feedback`,
          start + match.index,
        )
      code = `${not}previous.is('${name}')`
    } else {
      if (!names.mistakes.has(name))
        fail(
          `No mistake is named ${name}: \`mistake is\` names a branch of this feedback that ends with \`mistake\``,
          start + match.index,
        )
      code = `mistake?.name ${negated ? '!==' : '==='} '${name}'`
    }
    pieces.push({ code, at: match.index })
    from = match.index + whole.length
  }
  pieces.push({ code: text.slice(from), at: from })
  const code = pieces.map((piece) => piece.code).join('')
  // An offset of the code to the text's: within what was copied, the same place;
  // within what was written, the subject it starts with, `previous` or `mistake`, so that the editor gives its type,
  // and nothing for the rest.
  const toText = (offset: number) => {
    let at = 0
    for (const [i, piece] of pieces.entries()) {
      if (offset < at + piece.code.length || i === pieces.length - 1) {
        const copied = i % 2 === 0
        if (copied) return piece.at + (offset - at)
        // `mistake again`, `!previous.is(…)`: what is written starts with another word.
        const subject = /^\w*/.exec(piece.code)![0].length
        return offset - at < subject ? piece.at + (offset - at) : undefined
      }
      at += piece.code.length
    }
    return offset
  }
  return { code, toText }
}

type Name = { text: string; start: number }

/**
 * A fragment: `fragment compareSides { side }` lists what `use` gives it.
 * One of an exercise's feedback (`own`) reads the exercise's values too; one that other files use has the `type` of what it reads.
 */
type Fragment = { line: Line; name: string; names: Name[]; own: boolean; type?: Name }

/** Reads a fragment's line, `fragment name`, `fragment name { side }` or `fragment name { side }: Scope`. */
function readFragment(line: Line, own: boolean, fail: (message: string, offset: number) => never) {
  const match = /^(\w+)(\s*\{([^}]*)\})?(\s*:\s*(\S.*))?$/.exec(line.rest)
  if (!match)
    return fail(
      'Write `fragment name`, with what `use` gives it between braces: `fragment name { side }`',
      line.restStart,
    )
  const [, name = '', braces = '', inside = '', typed, type = ''] = match
  if (typed && own)
    fail(
      "A fragment of the exercise needs no type: TypeScript reads the exercise's",
      line.restStart,
    )
  if (typed && !braces)
    fail(
      `List what the fragment reads before its type: \`fragment ${name} { side }: ${type}\``,
      line.restStart,
    )
  const insideStart = line.restStart + name.length + braces.indexOf('{') + 1
  const names = [...inside.matchAll(/[^,\s][^,]*/g)].map((written) => {
    const text = written[0].trimEnd()
    if (!/^[A-Za-z_]\w*$/.test(text))
      fail(
        'Between its braces, a fragment lists names: `use` says what each is, `use name { side: opposite }`',
        insideStart + written.index,
      )
    return { text, start: insideStart + written.index }
  })
  for (const child of line.children)
    if (!chainKeywords.has(child.keyword))
      fail(`A fragment holds steps, not \`${child.keyword}\``, child.start)
  if (line.children.length === 0)
    fail('Write the steps of the fragment below it, indented', line.start)
  return {
    line,
    name,
    names,
    own,
    ...(typed
      ? { type: { text: type, start: line.restStart + line.rest.length - type.length } }
      : {}),
  }
}

/** The names that a `with` gives its mistakes' data. */
const listGiven = (given: Given | undefined) => {
  if (!given) return []
  return 'name' in given ? [given.name.text] : given.fields.map(({ name }) => name.text)
}

/** Writes a step's feedback, its cases and the chains of steps they hold, and the fragments that share such chains. */
export function createFeedbackCompiler(c: Context, proseCompiler: ProseCompiler) {
  const {
    source,
    known,
    report,
    fail,
    checkModuleNames,
    noteValue,
    declare,
    raw,
    reportUnits,
    expression,
    scopeFunction,
    clause,
    computed,
  } = c
  const { textFunction } = proseCompiler

  /** Code whose strings hold LaTeX as a page writes it, their backslashes doubled. */
  const emitWritten = (text: string, start: number) => {
    const typed = writeTyped(text)
    reportUnits(typed.mistakes, (at) => start + at)
    const written = writeStringsAsWritten(typed.code)
    c.out.emitMapped(written.code, (offset) => {
      const input = written.toInput(offset)
      const at = input === undefined ? undefined : typed.toInput(input)
      return at === undefined ? undefined : start + at
    })
  }

  const readObject = (line: Line) => {
    const { text, start } = clause(line)
    const properties = listProperties(text)
    if (!properties) return fail(`Write \`${line.keyword} { … }\`, an object`, start)
    return properties.map((property) => ({ ...property, start: start + property.start }))
  }

  /**
   * The examples of a case, `example` lines, as they are written,
   * their strings LaTeX as a page writes it, each backslash one: `'\\frac{1}{x}'`.
   */
  const emitExamples = (lines: Line[], keyword = 'example') => {
    c.out.emit('[')
    for (const line of lines.filter((l) => l.keyword === keyword)) {
      const example = c.block.given && readObject(line)
      if (
        c.block.given &&
        example?.every((p) => c.block.inputNames?.has(p.name) || p.name === 'previous')
      ) {
        // Each property where it is written: TypeScript checks the whole, a field missing or unknown.
        c.out.emit('{ ', line.start)
        for (const property of [...c.block.given, ...example]) {
          emitWritten(property.text, property.start)
          c.out.emit(', ')
        }
        c.out.emit('}')
      } else {
        const { text, start } = clause(line)
        emitWritten(text, start)
      }
      c.out.emit(', ')
    }
    c.out.emit(']')
  }

  /** The fragments written outside the exercises, which read only what `use` gives them, and those of the feedback being written. */
  const sharedFragments = new Map<string, Fragment>()
  let ownFragments = new Map<string, Fragment>()
  const copying: Fragment[] = []
  const usedFragments = new Set<Fragment>()

  /** The names that the branches around what is being written give values, and every one given since each fragment being copied began. */
  let branchNames: string[] = []
  const givenInside: Set<string>[] = []
  const nameValue = (name: string) => {
    branchNames.push(name)
    for (const names of givenInside) names.add(name)
  }

  /** Reports a mistake of a fragment once, however many times it is copied. */
  const reported = new Set<number>()
  const reportOnce = (message: string, offset: number) => {
    if (reported.has(offset)) return
    reported.add(offset)
    report(new StepError(message, offset))
  }

  /**
   * Writes a fragment's steps by `write`, then checks the names it lists: each is read,
   * and it reads no other, but for a fragment of the exercise, which reads the exercise's own values.
   */
  const checkReads = (fragment: Fragment, write: () => void) => {
    const { line, name, names: listed, own } = fragment
    const around = branchNames
    const from = c.block.scopeReads.length
    const inside = new Set<string>()
    givenInside.push(inside)
    for (const { text, start } of listed) declare(text, start)
    branchNames = [...(own ? around : []), ...listed.map(({ text }) => text)]
    write()
    branchNames = around
    givenInside.pop()
    const end = lastLine(line).end
    const reads = c.block.scopeReads
      .slice(from)
      .filter(({ offset }) => offset >= line.start && offset <= end)
    for (const { text, start } of listed)
      if (!reads.some((read) => read.name === text))
        reportOnce(`\`${name}\` lists \`${text}\`, which it doesn't read: remove it`, start)
    for (const read of reads) {
      if (inside.has(read.name) || listed.some(({ text }) => text === read.name)) continue
      const example = `\`fragment ${name} { ${read.name} }\``
      if (!own)
        reportOnce(
          `A fragment outside the exercises reads only what it lists: add \`${read.name}\`, ${example}`,
          read.offset,
        )
      else if (around.includes(read.name))
        reportOnce(
          `\`${read.name}\` is the value of a branch: list it, ${example}, and give it, \`use ${name} { ${read.name} }\``,
          read.offset,
        )
    }
  }

  /** Refuses a `use` that doesn't give a fragment of the file the names it lists, and only those. */
  const checkGiven = ({ name, names: listed }: Fragment, data: string, start: number) => {
    const given = data === '' ? [] : listProperties(data)
    const example =
      listed.length > 0
        ? `\`use ${name} { ${listed.map(({ text }) => text).join(', ')} }\``
        : `\`use ${name}\``
    if (!given) return fail(`Give what \`${name}\` reads between braces: ${example}`, start)
    const missing = listed.filter(({ text }) => !given.some((property) => property.name === text))
    if (missing.length > 0)
      fail(
        `\`${name}\` also reads ${missing.map(({ text }) => `\`${text}\``).join(', ')}: ${example}`,
        start,
      )
    const unknown = given.find((property) => !listed.some(({ text }) => text === property.name))
    if (unknown)
      fail(`\`${name}\` doesn't list \`${unknown.name}\`: ${example}`, start + unknown.start)
  }

  /**
   * A fragment without a type, written where `use` stands: TypeScript reads its names in the scope there.
   * The chain it receives bears its name, so that its name, hovered, shows what it can read.
   */
  const copyFragment = (fragment: Fragment, line: Line, data: string, dataStart: number) => {
    const { name, line: block, own } = fragment
    if (copying.includes(fragment))
      fail(
        `\`${name}\` uses itself, through ${[...copying, fragment].map((used) => used.name).join(' → ')}`,
        line.start,
      )
    checkGiven(fragment, data, data === '' ? line.restStart : dataStart)
    copying.push(fragment)
    usedFragments.add(fragment)
    const alone = own && data === ''
    c.out.emit(alone ? '.use(' : '.useWith((scope) => (', line.start)
    if (!alone) {
      // One of the exercise reads its values too.
      if (own) c.out.emit('{ ...scope, ...')
      if (data === '') c.out.emit('{}')
      else expression(data, dataStart)
      c.out.emit(own ? ' }), ' : '), ')
    }
    c.out.emit('(').emit(name, block.restStart, true).emit(') => ')
    const { alias } = c.block
    if (!own) c.block.alias = undefined
    checkReads(fragment, () => chain(block.children, name, { closes: false }))
    c.block.alias = alias
    c.out.emit(')')
    copying.pop()
  }

  /**
   * The data of a step asked. A word, `technique: 'parts'`, keeps its type, `as const`,
   * which TypeScript would widen to any string there, and refuse where the step takes one of a few words.
   */
  const askedData = (data: string, start: number) => {
    const words = (listProperties(data) ?? []).flatMap((property) =>
      /:\s*(?:'[^'\\]*'|"[^"\\]*")$/.test(property.text)
        ? [property.start + property.text.length]
        : [],
    )
    if (words.length === 0) {
      scopeFunction(data, start)
      return
    }
    const written = ' as const'
    const ends = words.map((end, i) => end + i * written.length)
    let code = data
    for (const end of ends) code = code.slice(0, end) + written + code.slice(end)
    c.out.emit(c.isAsync(data) ? 'async (scope) => (' : '(scope) => (', start)
    expression(code, start, false, (offset) => {
      const before = ends.filter((end) => end <= offset)
      const last = before.at(-1)
      if (last !== undefined && offset < last + written.length) return undefined
      return offset - before.length * written.length
    })
    c.out.emit(')', start + Math.max(0, data.length - 1))
  }

  /** The names of the feedback's branches, and of those that close with `mistake`, which conditions read. */
  let names = { all: new Set<string>(), mistakes: new Set<string>() }
  /** The names given by `as` to the exercises asked so far, whose `needed help` conditions read. */
  let askedNames = new Set<string>()

  /**
   * The steps of a chain, from `g`: what the coach says, the steps asked, the branches chosen,
   * until a closing command, which nothing follows. `branch` is the branch whose chain it is, which `mistake` closes.
   * In a fragment or an item of a list, nothing closes: what follows is the step's own.
   * `given` are the names that what holds the chain gives values, as `each` and `with` do.
   * Returns whether it closes on every path.
   */
  const chain = (
    lines: Line[],
    g: string,
    {
      closes,
      branch,
      bindings = [],
      given = [],
    }: { closes: boolean; branch?: Line; bindings?: Line[]; given?: string[] },
  ) => {
    const around = branchNames
    branchNames = [...around]
    for (const name of given) nameValue(name)
    c.out.emit(g)
    for (const line of bindings) bind(line)
    const statements = listStatements(lines)
    let closed: Line | undefined
    for (let i = 0; i < statements.length; i++) {
      const line = statements[i]!
      if (closed)
        fail(
          `Nothing follows \`${`${closed.keyword} ${closed.rest}`.trim()}\`, which says where the student goes next`,
          line.start,
        )
      if (line.keyword === 'again')
        fail(
          line.rest === ''
            ? '`again` is written `go back`'
            : `Ask about the other data, then go back: \`ask ${c.block.currentStep ?? 'Factor'} ${line.rest}\`, and \`go back\` on the line below`,
          line.start,
        )
      if (line.keyword in formerKeywords && !chainKeywords.has(line.keyword))
        fail(formerKeywords[line.keyword]!, line.start)
      if (closingKeywords.has(line.keyword) && !closes)
        fail(
          'A fragment, or an item of a list, never closes: the chain that uses it says where the student goes next',
          line.start,
        )
      if (line.keyword === 'if') {
        const group = findGroup(statements, i)
        branches(group.lines, group.hasElse && group.lines.every((l) => closesAlways(l.children)))
        i += group.lines.length - 1
        const allClose = group.lines.every((l) => closesAlways(l.children))
        if (allClose && group.hasElse) closed = line
        else if (allClose && statements[i + 1])
          fail(
            'Every branch above closes: write what follows as their last, `else [name]`',
            statements[i + 1]!.start,
          )
        continue
      }
      const value = readDefinition(source, line)
      if (value) {
        if (!branch || statements.slice(0, i).some((before) => !readDefinition(source, before)))
          fail(
            'A value of a branch comes first in it, `part = f`; one that every branch reads, above them, under `feedback`',
            line.start,
          )
        declare(value.name, value.line.start)
        noteValue(value.name, value.line.start, branch!)
        nameValue(value.name)
        c.out.emit(`.withValues((scope) => ({ `, line.start)
        c.out.emit(value.name, line.start, true).emit(': ')
        expression(value.text, value.start)
        c.out.emit(' }))')
        continue
      }
      if (line.keyword === 'possible')
        fail('Write `possible if …`, first below the branch', line.start)
      checkMistakeText(line)
      if (!chainKeywords.has(line.keyword))
        fail(`A chain of steps doesn't know \`${line.keyword}\``, line.start)
      const { text, start } = clause(line)
      switch (line.keyword) {
        case 'say':
        case 'show':
          c.out.emit(`.${line.keyword}(`, line.start)
          textFunction(line)
          c.out.emit(')')
          break
        case 'ask': {
          const match = /^(\w+)\s+(\S[\s\S]*)$/.exec(text)
          // `ask D'où venait …` was the final question.
          if (match && !/^[A-Z]\w*\s+[{\w]/.test(text)) fail(formerKeywords.ask!, line.start)
          if (!match)
            fail('Write the step and its data: `ask Root { expr }`, or `… as root`', start)
          const [, step, rest] = match as unknown as [string, string, string]
          const alias = /(?<=\s)as\s+(\w+)$/.exec(rest)
          const data = alias ? rest.slice(0, alias.index).trimEnd() : rest
          const name = alias?.[1]
          if (name) declare(name, start + text.lastIndexOf(name))
          const itself = step === c.block.currentStep && !name
          if (itself) c.out.emit('.askSelf(', line.start)
          else c.out.emit('.ask(', line.start).emit(step, start, true).emit(', ')
          askedData(
            data,
            start +
              step.length +
              (text.length - step.length - text.slice(step.length).trimStart().length),
          )
          if (name) {
            c.out.emit(`, '${name}'`, start + text.lastIndexOf(name))
            nameValue(name)
            askedNames.add(name)
          }
          c.out.emit(')')
          break
        }
        case 'go':
          if (line.rest !== 'back')
            fail('Write `go back` alone: what to ask first goes above it, `ask …`', line.start)
          if (line.children[0])
            fail(
              'Nothing goes below `go back`: write what to do first above it',
              line.children[0].start,
            )
          c.out.emit('.goBack()', line.start)
          closed = line
          break
        case 'use': {
          const [, name = '', gap = ''] = /^(\w+)(\s*)/.exec(text) ?? []
          if (name === '')
            fail('Write the fragment to play: `use name`, or `use name { side }`', start)
          const data = text.slice(name.length + gap.length)
          const dataStart = start + name.length + gap.length
          // Outside the exercises, a fragment uses the others there only.
          const own = copying.some((used) => !used.own) ? undefined : ownFragments.get(name)
          const found = own ?? sharedFragments.get(name)
          if (found && !found.type) {
            copyFragment(found, line, data, dataStart)
            break
          }
          // A whole object, `use sidesOfAngle triangle`, is TypeScript's to check.
          if (found && /^(\{|$)/.test(data)) checkGiven(found, data, dataStart)
          c.out.emit('.use(', line.start).emit(name, start, true).emit(', ')
          if (data === '') c.out.emit('() => ({})', start)
          else scopeFunction(data, dataStart)
          c.out.emit(')')
          break
        }
        case 'move':
          if (line.rest !== 'on') fail('Write `move on`', line.start)
          c.out.emit('.moveOn()', line.start)
          closed = line
          break
        case 'mistake':
          if (!branch || !names.mistakes.has(readBranchName(branch) ?? ''))
            fail(
              'A branch that ends with `mistake` has a name and a condition: `if [name] condition`',
              line.start,
            )
          c.out.emit('.mistake()', line.start)
          closed = line
          break
        case 'each': {
          const match = /^(\w+)\s+in\s+(\S[\s\S]*)$/.exec(line.rest)
          if (!match) fail('Write `each term in terms`, then its steps below it', line.restStart)
          declare(match![1]!, line.restStart)
          const listStart = line.restStart + line.rest.indexOf(match![2]!, match![1]!.length)
          c.out.emit(`.each('${match![1]}', `, line.start)
          scopeFunction(match![2]!, listStart)
          c.out.emit(', (b) => ')
          chain(line.children, 'b', { closes: false, given: [match![1]!] })
          c.out.emit(')')
          break
        }
        case 'else':
          fail('`else` follows the steps of an `if`', line.start)
      }
    }
    branchNames = around
    return closed !== undefined
  }

  /** The name of a branch's line, `if [name] …`, if it has one. */
  const readBranchName = (line: Line) => readBranch(line, line.keyword === 'if')?.name?.text

  /** The names that a `with` gives a mistake's data, each with its value; `mistake` is the diagnosis and the mistake's name. */
  const writeGiven = (given: Given, mistake: string) => {
    if ('name' in given) {
      const { text, start } = given.name
      c.out.emit('{ ').emit(text, start, true).emit(`: $findMistake(${mistake})!.data }`)
      return
    }
    c.out.emit(`$pickData(${mistake}, { `, given.start)
    for (const { field, name } of given.fields)
      c.out.emit(name.text, name.start).emit(`: '`).emit(field.text, field.start).emit(`', `)
    c.out.emit('})')
  }

  const checkMistakeText = (line: Line) => {
    if (mistakeTexts.has(line.keyword))
      fail(
        `\`${line.keyword}\` goes below \`mistake\`, which ends the branch of a frequent mistake`,
        line.start,
      )
  }

  /**
   * Branches chosen by conditions, `if`, then any `else if` and an optional `else`: the first that holds,
   * whose steps run, then what follows, unless they close. When each closes and the last is an `else` (`closes`),
   * the branches close the chain (`cases`). An operand of the condition that names a value,
   * `if arrow = arrowToDraw(…)` or `if names`, holds when it exists, and the steps read it narrowed.
   * `if [name] from helper` is a branch that a helper shared by several steps makes,
   * and `case name`, below a `with`, a mistake its diagnosis lists.
   */
  const branches = (lines: Line[], closes: boolean) => {
    c.out.emit(closes ? '.cases([' : '.choose([', lines[0]!.start)
    for (const [i, line] of lines.entries()) {
      const header = readBranch(line, i === 0)
      if (!header) fail('Write `else if [name] …`, or `else [name]`', line.restStart)
      const { name, condition, from, diagnosis } = header!
      if (name?.text === '')
        fail('Write the name between the brackets: `if [ratio] …`', line.restStart)
      if (condition && /^from\s/.test(condition.text))
        fail(
          'A mistake that a helper finds is written `if [name] from helper`, and those of a diagnosis go below `with { part } from diagnose(…)`, each `case name`',
          condition.start,
        )
      if (condition?.text === '') fail('Write the condition: `if [name] condition`', line.start)
      if (line.children.length === 0)
        fail('Write the steps of the branch below it, indented', line.start)
      c.out.emit('{ ', line.start)
      // After the helper's branch, whose own name this one replaces.
      const emitName = () => {
        if (name) c.out.emit(`name: '`).emit(name.text, name.start, true).emit(`', `)
      }
      let values: Definition[] = []
      let parts: Line[] = []
      if (!from) emitName()
      if (from) {
        const { text: helper, start: helperAt } = from
        c.block.readers.push({
          text: helper,
          start: helperAt,
        })
        c.out.emit('...')
        raw(helper, helperAt)
        c.out.emit(', ')
        emitName()
      } else if (diagnosis) {
        const mistake = `scope.${diagnosis.value}, '${name!.text}'`
        // The final question offers it when the diagnosis lists it, made or not.
        if (names.mistakes.has(name!.text))
          c.out.emit(`possible: (scope) => !!$findMistake(${mistake}), `)
        c.out
          .emit(`when: (scope) => !!$findMistake(scope.${diagnosis.value}, '`)
          .emit(name!.text, name!.start, true)
          .emit(`')?.made, `)
        const { given } = diagnosis
        if (given)
          values = [
            {
              line,
              name: 'data',
              text: '',
              start: line.start,
              write: () => {
                writeGiven(given, mistake)
              },
            },
          ]
      } else if (condition) {
        parts = splitConditions(condition.text).map((part) => {
          const start = condition.start + part.start
          return {
            ...line,
            keyword: 'when',
            rest: part.text,
            start,
            restStart: start,
            end: start + part.text.length,
            children: [],
          }
        })
        whenClause(parts)
      }
      refuseLateIdentity(line.children)
      const binding = parts.find((part) => readBinding(part))
      if (binding && names.mistakes.has(name?.text ?? ''))
        fail(
          `A branch that ends with \`mistake\` tests the answer, as the right answer is tested too: compute \`${/\w+/.exec(clause(binding).text)![0]}\` under \`feedback\`, above the branches, and test it here`,
          binding.start,
        )
      const possible = line.children.filter((child) => child.keyword === 'possible if')
      if (possible.length > 0) {
        if (!names.mistakes.has(name?.text ?? ''))
          fail(
            '`possible if` says whether a frequent mistake can happen: its branch ends with `mistake`',
            possible[0]!.start,
          )
        if (diagnosis)
          fail('The diagnosis says already whether the mistake can happen', possible[0]!.start)
        possibleClause(possible)
      }
      const statements = listStatements(line.children)
      const closing = statements.at(-1)
      if (closing?.keyword === 'mistake') {
        statements.forEach(checkMistakeText)
        const other = closing.children.find((child) => !mistakeTexts.has(child.keyword))
        if (other)
          fail(
            'Below `mistake` go its `description` and its `tip` only: write what the coach does above it',
            other.start,
          )
        // Its texts read the values its diagnosis gives and those it computes first, for every mistake the final question offers.
        const leading: Definition[] = []
        for (const statement of statements) {
          const value = readDefinition(source, statement)
          if (!value) break
          leading.push(value)
        }
        c.block.caseValues = [...values, ...leading]
        texts(closing.children, ['description', 'tip'])
        c.block.caseValues = []
        if (!from && !closing.children.some((child) => child.keyword === 'description'))
          fail(
            "Write what the student did, as they would say it: `description J'ai oublié …` below `mistake`",
            line.start,
          )
      }
      c.block.bindingCase = line
      c.out.emit('steps: (b) => ')
      if (values.length > 0) {
        c.out.emit('b.withValues((scope) => (', line.start)
        for (const value of values) value.write?.()
        c.out.emit('))')
      }
      chain(line.children, values.length > 0 ? '' : 'b', {
        closes: true,
        branch: line,
        bindings: findBindings(parts, names.mistakes.has(name?.text ?? '')),
        given: listGiven(diagnosis?.given),
      })
      c.out.emit(', ')
      const examples = line.children.filter((child) => child.keyword === 'example')
      if (examples.length > 0) {
        if (!name) fail('Name the branch its examples take: `if [name] …`', examples[0]!.start)
        c.out.emit('examples: ')
        emitExamples(line.children)
      }
      c.out.emit(' }, ')
    }
    c.out.emit('])')
  }

  /**
   * An operand of a branch's condition that names a value, which the branch holds for when it exists (neither null nor false),
   * and what follows reads narrowed: `if [arrow] arrow = components && !figure ? components : null`,
   * or a name alone, `if [named] names`, of the data or of the feedback's values.
   */
  const readBinding = (line: Line) => {
    const { text } = clause(line)
    return /^[A-Za-z_]\w*\s*(=(?!=)|$)/.test(text.trim())
  }

  const bind = (line: Line) => {
    const { text, start } = clause(line)
    const match = /^([A-Za-z_]\w*)(\s*=\s*)?/.exec(text)!
    if (match[2]) {
      declare(match[1]!, start)
      if (c.block.bindingCase) noteValue(match[1]!, start, c.block.bindingCase)
      nameValue(match[1]!)
    }
    c.out.emit(`.when('${match[1]}'`, line.start)
    c.out.emit(', ')
    // A name alone is read from the scope, `(scope) => scope.names`, so that the editor gives its type.
    if (match[2]) scopeFunction(text.slice(match[0].length), start + match[0].length)
    else scopeFunction(match[1]!, start)
    c.out.emit(')')
  }

  /**
   * The value an operand reads through `?.` and finds equal to something, which then exists:
   * `issue` in `issue?.code is sign or issue?.code is factor`, and `mistake` in `mistake again`.
   */
  const findExisting = (line: Line): Line | undefined => {
    const { text, start } = clause(line)
    if (/^mistake\s+again$/.test(text)) return { ...line, rest: 'mistake', end: start + 7 }
    const names = text.split(/\|\||\sor\s/).map((alternative) => existing.exec(alternative)?.[1])
    const [name] = names
    if (!name || names.some((other) => other !== name)) return undefined
    const at = start + text.indexOf(name)
    return { ...line, rest: name, start: at, restStart: at, end: at + name.length }
  }

  /**
   * The operands of a condition that name a value (`readBinding`), and the values that others find (`findExisting`),
   * which the steps then read narrowed: `#issue.description` below `if [sign] issue?.code is sign`.
   * `mistake` branches have none of these: they test the right answer too.
   */
  const findBindings = (lines: Line[], isMistake: boolean) => {
    const named = lines.filter(readBinding)
    const names = new Set(named.map((line) => /^\w+/.exec(clause(line).text)![0]))
    if (isMistake) return named
    return lines.flatMap((line) => {
      if (readBinding(line)) return [line]
      const found = findExisting(line)
      if (!found || names.has(found.rest)) return []
      names.add(found.rest)
      return [found]
    })
  }

  /** A condition's test, its operands that name no value, which must all hold, as a function of the scope. */
  const writeTest = (keyword: string, lines: Line[]) => {
    if (lines.length === 0) return
    c.out.emit(`${keyword}: `, lines[0]!.start)
    const several = lines.length > 1
    const read = lines.map((line) => {
      const { text, start } = clause(line)
      return { ...rewriteHistory(text, names, askedNames, fail, start), start }
    })
    c.out.emit(
      several || read.some(({ code }) => c.isAsync(code, true))
        ? 'async (scope) => ('
        : '(scope) => (',
    )
    read.forEach(({ code, toText, start }, i) => {
      if (i > 0) c.out.emit(' && ')
      // Each operand may be pending: `&&` would take a promise for true. Through Promise.resolve, as in awaitOperands.
      if (several) c.out.emit('(await Promise.resolve(')
      expression(code, start, true, toText)
      if (several) c.out.emit('))')
    })
    c.out.emit('), ')
  }

  /** The test of a branch's condition: its operands that name no value. */
  const whenClause = (parts: Line[]) =>
    writeTest(
      'when',
      parts.filter((part) => !readBinding(part)),
    )

  /** Whether a frequent mistake can happen with these data, its `possible if` lines. */
  const possibleClause = (lines: Line[]) => writeTest('possible', lines)

  /** What the coach says of a mistake, each a function of the scope. */
  const texts = (lines: Line[], keywords: string[]) => {
    for (const line of lines.filter((l) => keywords.includes(l.keyword))) {
      c.out.emit(`${line.keyword}: `, line.start)
      textFunction(line)
      c.out.emit(', ')
    }
  }

  /**
   * Reports what the whole feedback says, its answer, the answers it accepts, its examples, its values and its final question,
   * written below what the coach does: a reader learns what is right before what follows what is wrong.
   */
  const refuseLateHeader = (lines: Line[]) => {
    const first = lines.find((line) => chainKeywords.has(line.keyword))
    if (!first) return
    for (const line of lines.slice(lines.indexOf(first)))
      if (feedbackHeader.has(line.keyword))
        report(
          new StepError(
            `Write \`${line.keyword}\` above \`${first.keyword}\`: what the feedback says of every answer comes before what the coach does`,
            line.start,
          ),
        )
  }

  /**
   * Reports what says which branch this is, `possible if` and `example`,
   * written below what the coach does: a reader learns what the branch is before what follows it.
   */
  const refuseLateIdentity = (children: Line[]) => {
    let coach: Line | undefined
    for (const child of children) {
      if (!branchIdentity.has(child.keyword)) coach ??= child
      else if (coach)
        report(
          new StepError(
            `Write \`${child.keyword}\` above \`${coach.keyword}\`: \`possible if\` and \`example\` say which branch this is, before what the coach does`,
            child.start,
          ),
        )
    }
  }

  /** The names of the branches of a feedback's lines, at every depth, each once, and those that close with `mistake`. */
  const listNames = (lines: Line[]) => {
    const all = new Set<string>()
    const mistakes = new Set<string>()
    const visit = (children: Line[]) => {
      const statements = listStatements(children)
      for (const line of statements) {
        if (line.keyword === 'if' || line.keyword === 'else') {
          const header = readBranch(line, line.keyword === 'if')
          const name = header?.name?.text
          if (name) {
            if (all.has(name))
              fail(`Two branches are named ${name}: name each its own way`, header.name!.start)
            if (name === 'mistake')
              fail(
                '`mistake` is what `previous is mistake` reads: name the branch otherwise',
                header.name!.start,
              )
            all.add(name)
            const ends = listStatements(line.children).at(-1)?.keyword === 'mistake'
            if (ends && (line.keyword === 'if' || isConditional(line))) mistakes.add(name)
          }
          visit(line.children)
        } else if (line.keyword === 'each') visit(line.children)
      }
    }
    visit(lines)
    return { all, mistakes }
  }

  /**
   * The feedback of a step: the values only it reads, what it says of every answer,
   * then what the coach does after a wrong one, every path of which closes.
   * A derived step's own values, which its base never sees, are computed again for it, those it reads
   * and those they read: it reads them as the prompt does.
   */
  const feedback = (block: Line, inherited: Definition[] = []) => {
    const diagnoses: Definition[] = []
    ownFragments = readFragments(
      block.children.filter((line) => line.keyword === 'fragment'),
      true,
    )
    const late = block.children.findLast(
      (line, i) =>
        chainKeywords.has(line.keyword) &&
        block.children.slice(0, i).some((before) => before.keyword === 'fragment'),
    )
    if (late)
      report(
        new StepError(
          'Write the fragments last in the feedback: what the coach does after a wrong answer comes first',
          late.start,
        ),
      )
    const lines = readCases(
      block.children.filter((line) => line.keyword !== 'fragment'),
      fail,
      diagnoses,
    )
    for (const line of lines)
      if (line.keyword in formerKeywords && !chainKeywords.has(line.keyword))
        fail(formerKeywords[line.keyword]!, line.start)
    names = listNames(lines)
    askedNames = new Set()
    refuseLateHeader(lines)
    const shared = lines.find((l) => l.keyword === 'exampleData')
    if (shared && !c.block.inputNames)
      fail("A derived step's examples write their data: its inputs are its base's", shared.start)
    c.block.given = shared && readObject(shared)
    c.out.emit(`feedback: $feedback({\n`, block.start)
    const firstStatement = lines.findIndex((line) => chainKeywords.has(line.keyword))
    const header = firstStatement === -1 ? lines : lines.slice(0, firstStatement)
    const values = header.flatMap((line) => readDefinition(source, line) ?? [])
    for (const value of values) {
      declare(value.name, value.line.start)
      noteValue(value.name, value.line.start, block)
    }
    const text = source.slice(block.start, lastLine(block).end)
    const needed = new Set<string>()
    const need = (name: string) => {
      const value = inherited.find((d) => d.name === name)
      if (!value || needed.has(name)) return
      needed.add(name)
      for (const read of readWrittenScope(value.text, known).names) need(read)
    }
    for (const value of inherited)
      if (new RegExp(`\\b${value.name}\\b`).test(text)) need(value.name)
    const passed = inherited.filter((value) => needed.has(value.name))
    if (values.length + passed.length + diagnoses.length > 0) {
      c.out.emit('compute: (v) => v')
      for (const value of [...passed, ...values, ...diagnoses]) computed(value, 'answered')
      c.out.emit(',\n')
    }
    const answer = lines.find((l) => l.keyword === 'answer')
    const offers = names.mistakes.size > 0
    if (offers && !answer)
      fail(
        'Mistakes need the right answer, which rules out one that gives it: write `answer { attempt: … }` under `feedback`',
        block.start,
      )
    if (answer) {
      if (!offers)
        fail(
          'The right answer rules out a mistake that gives it: without mistakes, leave it out',
          answer.start,
        )
      c.out.emit('answer: ', answer.start)
      scopeFunction(clause(answer).text, clause(answer).start)
      c.out.emit(',\n')
    }
    if (lines.some((l) => l.keyword === 'accept')) {
      c.out.emit('accept: ')
      emitExamples(lines, 'accept')
      c.out.emit(',\n')
    }
    if (header.some((l) => l.keyword === 'example')) {
      c.out.emit('examples: ')
      emitExamples(header)
      c.out.emit(',\n')
    }
    const asked = lines.find((l) => l.keyword === 'question')
    if (asked && !offers)
      fail('The final question offers the mistakes: without mistakes, leave it out', asked.start)
    texts(lines, ['question'])
    const question = c.block.attemptLine && askAboutFirstAnswer(clause(c.block.attemptLine).text)
    if (offers && question && !asked) {
      // Written by the compiler: what TypeScript finds in it, it reports on the answer's line.
      const jsx = proseToJsx(question, `$tex`)
      c.out.emit(
        `question: (scope) => ${readScope(`<>${jsx.code}</>`, known).code}, `,
        c.block.attemptLine!.start,
      )
    }
    const correct = lines.find((l) => l.keyword === 'correct')
    if (correct) {
      // Its values are computed after a wrong answer only: a correct one reads the step's.
      const said = source.slice(correct.start, lastLine(correct).end)
      for (const value of values)
        if (new RegExp(`\\b${value.name}\\b`).test(said))
          fail(
            `\`${value.name}\` is computed after a wrong answer only: make it a value of the step`,
            correct.start,
          )
      const [first, ...others] = correct.children
      const say = first?.keyword === 'if' ? first.children : correct.children
      if (
        others.length > 0 ||
        say.length !== 1 ||
        say[0]!.keyword !== 'say' ||
        (first?.keyword === 'if' && first.rest === '')
      )
        fail(
          'What a correct answer gets is one `say`, or `if condition` and its `say` below it',
          correct.start,
        )
      c.out.emit('correct: { ', correct.start)
      if (first!.keyword === 'if') {
        const { text, start } = clause({ ...first!, children: [] })
        c.out.emit('when: ', first!.start)
        scopeFunction(text, start, true)
        c.out.emit(', ')
      }
      texts(say, ['say'])
      c.out.emit('},\n')
    }
    for (const line of lines)
      if (
        ![...feedbackHeader, 'correct', ...chainKeywords].includes(line.keyword) &&
        !values.some((value) => value.line === line)
      )
        fail(
          readDefinition(source, line)
            ? 'Write the values the feedback reads above what the coach does'
            : `A feedback doesn't know \`${line.keyword}\``,
          line.start,
        )
    const statements = lines.filter((line) => chainKeywords.has(line.keyword))
    // Its type is written, so that TypeScript types the step without reading the steps it asks, which may ask it.
    c.out.emit('steps: (f): $FeedbackEnd => ', statements[0]?.start ?? block.start)
    if (!chain(statements, 'f', { closes: true }))
      fail(
        'Say where the student goes next on every path: end with `go back` or `move on`, or with branches up to `else [name]` that each end so',
        (statements.at(-1) ?? block).start,
      )
    refuseUnused(ownFragments)
    c.out.emit(',\n')
    c.out.emit('}),\n')
  }

  /** Refuses what only a wrong answer has a use for, in a help's steps, at every depth, those of its fragments included. */
  const refuseInHelp = (lines: Line[], visited: Fragment[] = []) => {
    for (const line of lines) {
      if (closingKeywords.has(line.keyword))
        fail(
          `A help never ends with \`${`${line.keyword} ${line.rest}`.trim()}\`: the question still waits for an answer above it`,
          line.start,
        )
      if (branchIdentity.has(line.keyword))
        fail(
          `\`${line.keyword}\` is about an answer, which a help comes before: the tests open it with the data of the feedback's examples`,
          line.start,
        )
      if (line.keyword === 'if' || line.keyword === 'else') {
        const name = readBranch(line, line.keyword === 'if')?.name
        if (name) fail("A help's branch has no name: nothing reads it", name.start)
      }
      if (line.keyword === 'ask' && /^\w+/.exec(clause(line).text)?.[0] === c.block.currentStep)
        fail('The help of an exercise asks another one, never itself', line.start)
      const used =
        line.keyword === 'use' ? sharedFragments.get(/^\w+/.exec(line.rest)?.[0] ?? '') : undefined
      if (used && !visited.includes(used)) refuseInHelp(used.line.children, [...visited, used])
      if (['if', 'else', 'each'].includes(line.keyword)) refuseInHelp(line.children, visited)
    }
  }

  /**
   * A step's help, what the button « Aide » shows before any answer: steps as a feedback's, which never close.
   * It reads the data and the values computed from them; `answered` are the names it can't, which the answer gives.
   */
  const help = (block: Line, answered: Set<string>) => {
    const lines = block.children
    if (block.rest !== '') fail('Write what the help does below it, indented', block.restStart)
    if (lines.length === 0) fail('Write the steps of the help below it, indented', block.start)
    const value = lines.find((line) => readDefinition(source, line))
    if (value) fail('Write it as a value of the step, above `prompt`', value.start)
    refuseInHelp(lines)
    names = { all: new Set(), mistakes: new Set() }
    ownFragments = new Map()
    askedNames = new Set()
    const from = c.block.scopeReads.length
    // Its type is written, as a feedback's is.
    c.out.emit('help: $help((h): $HelpSteps => ', block.start)
    chain(lines, 'h', { closes: false })
    c.out.emit('),\n')
    for (const read of c.block.scopeReads.slice(from))
      if (answered.has(read.name) || read.name === 'previous' || read.name === 'mistake')
        reportOnce(
          `A help is shown before the student answers: it can't read \`${read.name}\``,
          read.offset,
        )
  }

  /**
   * A fragment with a type, `fragment techniqueScaffold { expr, variable }: Integrand`, which gives those of the names it lists:
   * one that other files use, which a page or a step imports.
   * One without is copied where it is used instead.
   * The chain it receives bears its name, so that its name, hovered, shows what it can read.
   */
  const fragment = (block: Line) => {
    const read = sharedFragments.get(/^\w+/.exec(block.rest)?.[0] ?? '')!
    const { name, names: listed, type } = read
    if (!type) return
    ownFragments = new Map()
    askedNames = new Set()
    const scopeType = () => {
      c.out.emit('Pick<')
      raw(type.text, type.start).emit(', ')
      if (listed.length === 0) c.out.emit('never')
      listed.forEach(({ text, start }, i) =>
        c.out
          .emit(i > 0 ? ` | '` : `'`, start)
          .emit(text, start)
          .emit(`'`, start + text.length - 1),
      )
      c.out.emit('>')
    }
    c.out.emit(`export const ${name}: $Fragment<$Expanded<`, block.start)
    scopeType()
    c.out.emit('>> = (').emit(name, block.restStart, true).emit(') => ')
    c.block.moduleReads = new Map()
    checkReads(read, () => chain(block.children, name, { closes: false }))
    c.out.emit('\n')
    checkModuleNames(scopeType)
  }

  const readFragments = (lines: Line[], own: boolean) => {
    const fragments = new Map<string, Fragment>()
    for (const line of lines) {
      const read = readFragment(line, own, fail)
      if (fragments.has(read.name))
        fail(`Two fragments are named ${read.name}: name each its own way`, line.restStart)
      fragments.set(read.name, read)
    }
    return fragments
  }

  /** Reads the fragments outside the exercises, before the steps that use them. */
  const readSharedFragments = (lines: Line[]) => {
    const written = lines.filter((line) => line.keyword === 'fragment')
    for (const [name, read] of readFragments(written, false)) sharedFragments.set(name, read)
  }

  /** Reports the fragments without a type that nothing uses. */
  const refuseUnused = (fragments = sharedFragments) => {
    for (const [name, read] of fragments)
      if (!read.type && !usedFragments.has(read))
        report(new StepError(`\`${name}\` is used by nothing: remove it`, read.line.restStart))
  }

  return { feedback, help, fragment, readSharedFragments, refuseUnused }
}

export type FeedbackCompiler = ReturnType<typeof createFeedbackCompiler>
