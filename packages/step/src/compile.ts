import ts from 'typescript'
import { Builder } from './map'
import { clauseText, findHelpers, lastLine, type Line, parseLines, StepError } from './parse'
import { pythonTemplate, textTemplate } from './python'
import { readScope } from './scope'
import { checkProse, findTagEnd, ProseError, proseToJsx, readValue } from './text'

/**
 * What the generated code imports, each under a name of its own that no `.step` file can take:
 * one by one, as the scope check of a course's code asks (`scripts/content-safety.ts`).
 */
const imports = {
  '@learning/core': [
    'caseValues',
    'checkAlias',
    'checkModuleName',
    'checkRead',
    'createDerivedStep',
    'createStep',
    'feedback',
    'flatScope',
    'type Expanded',
    'type Fragment',
    'tex',
  ],
  '@learning/components': ['Attempt'],
}
const imported = Object.values(imports).flatMap((names) =>
  names.map((name) => `$${name.replace(/^type /, '')}`),
)

const chainKeywords = new Set([
  'say',
  'show',
  'ask',
  'again',
  'use',
  'move',
  'each',
  'if',
  'else',
  'choose',
])

/**
 * The operands of a condition joined by `&&` outside brackets and strings, each with its offset:
 * `if vertices === undefined && names` holds two, the second of which names a value.
 */
function splitConditions(text: string) {
  const parts: { text: string; start: number }[] = []
  let depth = 0
  let from = 0
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!
    if (char === '"' || char === "'" || char === '`') {
      for (i++; i < text.length && text[i] !== char; i++) if (text[i] === '\\') i++
    } else if ('([{'.includes(char)) depth++
    else if (')]}'.includes(char)) depth--
    else if (depth === 0 && text.startsWith('&&', i)) {
      parts.push({ text: text.slice(from, i), start: from })
      from = i + 2
      i++
    }
  }
  parts.push({ text: text.slice(from), start: from })
  return parts.map((part) => {
    const leading = part.text.length - part.text.trimStart().length
    return { text: part.text.trim(), start: part.start + leading }
  })
}

/** The blocks of a `.step` file that the compiler writes, its other lines being TypeScript as it is. */
const blocks = new Set(['step', 'fragment', 'exercise', 'text'])

/** What a feedback says of every answer, written above its cases. */
const feedbackHeader = new Set(['answer', 'accept', 'exampleData', 'ask'])
const feedbackCases = new Set(['mistake', 'guide', 'explain'])

/** The clauses that say which case of a feedback this is, written before what the coach does. */
const caseIdentity = new Set(['description', 'possible if', 'when', 'example'])

/** The clauses of a Python exercise (`PythonCode`) that give its checks, its mistakes and its code. */
const pythonKeywords = new Set([
  'if',
  'else',
  'initialCode',
  'given',
  'reference',
  'checker',
  'check',
  'each',
  'mistake',
  'solution',
])

/** What a check of a Python exercise holds besides what it checks. */
const checkKeywords = new Set(['mistake', 'given', 'reference', 'checker', 'within', 'points'])

/**
 * The checks of the code a Python exercise names in words, `code doesn't call sum`,
 * each `expect.code`'s method, as a check (`check`) or what makes a mistake (`mistake … when`).
 */
const codeVerbs: Record<string, string> = {
  match: 'toMatch',
  matches: 'toMatch',
  call: 'toCall',
  calls: 'toCall',
  import: 'toImport',
  imports: 'toImport',
  use: 'toUse',
  uses: 'toUse',
  define: 'toDefine',
  defines: 'toDefine',
}

/** Writes a prop of an exercise, `name`, for `line`, its value written by `value`. */
type Prop = (name: string, line: Line, value: () => void) => void

/** The parts of a list, `a, b`, apart by its commas outside brackets and strings, each with its offset. */
function splitTopLevel(text: string) {
  const parts: { text: string; start: number }[] = []
  let depth = 0
  let from = 0
  let quote: string | undefined
  for (let i = 0; i <= text.length; i++) {
    const c = text[i]
    if (quote) {
      if (c === '\\') i++
      else if (c === quote) quote = undefined
    } else if (c === '"' || c === "'" || c === '`') quote = c
    else if (c !== undefined && '([{'.includes(c)) depth++
    else if (c !== undefined && ')]}'.includes(c)) depth--
    else if (c === undefined || (c === ',' && depth === 0)) {
      const part = text.slice(from, i)
      const lead = part.length - part.trimStart().length
      parts.push({ text: part.trim(), start: from + lead })
      from = i + 1
    }
  }
  return parts
}

/**
 * A value a line defines; or, `shared`, the values a case shared by several steps adds (`caseValues`),
 * `text` being its helper's name, which `mistake name from helper` reads.
 */
type Definition = { line: Line; name: string; text: string; start: number; shared?: boolean }

/** The value a line defines, `expected = to.subtract(from).norm()`, if it defines one. */
function readDefinition(source: string, line: Line): Definition | undefined {
  const { text, start } = clauseText(source, { ...line, restStart: line.start })
  const match = /^([A-Za-z_]\w*)\s*=(?!=)\s*/.exec(text)
  if (!match) return undefined
  return {
    line,
    name: match[1]!,
    text: text.slice(match[0].length),
    start: start + match[0].length,
  }
}

/** A step's id of a skill, as `packages/skills` writes them, rather than a function that finds one. */
const skillId = /^[\w-]+(\/[\w-]+)*$/

/**
 * Compiles a `.step` file to the TypeScript module beside it, `.step.tsx`:
 * its TypeScript as it is, and each `step` and `fragment` block as the `createStep` or `fragment` it stands for.
 * The returned builder maps each offset of the code back to the file, to report TypeScript's errors there.
 * It throws a `StepError` at the file's first mistake;
 * given `report`, one that leaves the rest whole, such as a `#` with no value, goes there instead,
 * so that an editor still reads the file while it is being typed.
 * `lang` is its prose's language (`findLang`): French typography and inclusive writing are checked in French.
 */
export function compileStep(
  source: string,
  file: string,
  report = (error: StepError): void => {
    throw error
  },
  lang = 'fr',
): Builder {
  const helpers = findHelpers(source)
  const lines = parseLines(source.slice(0, helpers?.marker ?? source.length))
  let out = new Builder()
  const verbatim = lines.filter((line) => !blocks.has(line.keyword))
  const known = findDeclarations(
    [
      ...verbatim.map((line) => source.slice(line.start, lastLine(line).end)),
      helpers?.code ?? '',
    ].join('\n'),
  )
  for (const line of lines)
    if (blocks.has(line.keyword)) known.add(/^\w+/.exec(line.rest)?.[0] ?? '')
  for (const name of imported) known.add(name)

  out.emit(
    `// Generated from ${file} by @learning/step: edit that file, then run \`bun run steps\`.\n` +
      Object.entries(imports)
        .map(
          ([module, names]) =>
            `import { ${names.map((name) => `${name} as $${name.replace(/^type /, '')}`).join(', ')} } from '${module}'\n`,
        )
        .join(''),
  )
  // First, as a step reads its data's schema, or any constant, as soon as the module loads.
  // Between marks, the only code of the file that ESLint reports on (`eslint/step-helpers.js`).
  if (helpers)
    out
      .emit('// helpers: copied from the .step file\n')
      .emit(helpers.code, helpers.start, true)
      .emit('\n// end of helpers\n')

  const fail = (message: string, offset: number): never => {
    throw new StepError(message, offset)
  }

  /** The names a step or a fragment reads from its module, and where first: each is checked against its scope. */
  let moduleReads: Map<string, number> | undefined
  const noteModuleRead = (name: string, offset: number) => {
    if (moduleReads && !name.startsWith('$') && !moduleReads.has(name))
      moduleReads.set(name, offset)
  }
  /** Emits the check that no name read from the module is also one of `scope`'s (`checkModuleName`). */
  const checkModuleNames = (scopeType: () => void) => {
    for (const [name, offset] of moduleReads ?? []) {
      out.emit(name === alias ? '$checkAlias<' : `$checkModuleName<`)
      scopeType()
      out.emit('>()(').emit(`'${name}'`, offset).emit(')\n')
    }
  }

  /**
   * What the step being compiled reads of its scope, and where; the values it defines, each with the lines that may read it;
   * and the fragments and shared cases it uses, which read their scope as their types say (`checkRead`).
   */
  let scopeReads: { name: string; offset: number }[] = []
  let stepValues: { name: string; offset: number; region: [number, number] }[] = []
  let readers: { text: string; start: number }[] = []
  /** Where the fragments the step copies are written: what they read, the step reads. */
  let copiedRegions: [number, number][] = []
  const noteValue = (name: string, offset: number, region: Line) =>
    stepValues.push({ name, offset, region: [region.start, lastLine(region).end] })

  /**
   * Refuses the values of the step that nothing reads: when it uses fragments or shared cases,
   * TypeScript checks that one of them reads it, after the step.
   */
  const refuseUnread = () => {
    const unread = stepValues.filter(
      (value) =>
        !scopeReads.some(
          (read) =>
            read.name === value.name &&
            read.offset !== value.offset &&
            ((read.offset >= value.region[0] && read.offset <= value.region[1]) ||
              copiedRegions.some(([from, to]) => read.offset >= from && read.offset <= to)),
        ),
    )
    if (unread.length === 0) return
    if (readers.length === 0) {
      for (const value of unread)
        report(new StepError(`\`${value.name}\` is read by nothing: remove it`, value.offset))
      return
    }
    out.emit(`void (() => {\nconst read = $checkRead([`)
    const distinct = readers.filter((r, i) => readers.findIndex((o) => o.text === r.text) === i)
    for (const reader of distinct) raw(reader.text, reader.start).emit(', ')
    out.emit('])\n')
    for (const value of unread) out.emit('read(').emit(`'${value.name}'`, value.offset).emit(')\n')
    out.emit('})\n')
  }

  /** The names that every step defines or binds, which mustn't be the module's: it would read them instead. */
  const declare = (name: string, offset: number) => {
    if (name === alias && offset !== aliasAt)
      fail(`\`${name}\` is the name the step gives its data: rename this value`, offset)
    if (known.has(name))
      fail(
        `\`${name}\` names a value of the step and one of the module, which the step would read instead: rename one`,
        offset,
      )
  }

  /** An expression as it is written, its free names reading nothing: a schema, an example. */
  const raw = (text: string, start: number) => out.emit(text, start, true)

  /**
   * Whether expressions and prose read the module only, as in an `exercise`, which has no scope:
   * its names are the module's and its own values', which TypeScript checks.
   */
  let unscoped = false
  /** The names that the code the compiler writes binds, such as the `expect` of a Python exercise's checks. */
  const locals = new Set<string>()
  /** The name the step being compiled gives its data, `data PythagorasData as triangle`, which reads its whole scope. */
  let alias: string | undefined
  let aliasAt = -1
  const readScopeOf = (code: string) =>
    readScope(code, locals.size === 0 ? known : new Set([...known, ...locals]), 'scope', alias)

  /**
   * An expression whose free names read `scope`.
   * `toText` maps an offset of `text` to the source's, from `start`, when the compiler wrote `text` from it,
   * such as a template literal from Python (`pythonTemplate`); `undefined` for what it wrote itself.
   */
  const expression = (
    text: string,
    start: number,
    test = false,
    toText: (offset: number) => number | undefined = (offset) => offset,
  ) => {
    const awaited = test
      ? awaitOperands(text)
      : { code: text, toOriginal: (offset: number) => offset }
    const toSource = (offset: number) => {
      const at = toText(awaited.toOriginal(offset))
      return at === undefined ? undefined : start + at
    }
    if (unscoped) {
      out.emitMapped(awaited.code, toSource)
      return
    }
    const scoped = readScopeOf(awaited.code)
    for (const read of scoped.reads) {
      const at = toSource(read.at)
      if (at === undefined || locals.has(read.name)) continue
      if (read.module) noteModuleRead(read.name, at)
      else scopeReads.push({ name: read.name, offset: at })
    }
    out.emitMapped(scoped.code, (offset) => {
      const input = scoped.toInput(offset)
      return input === undefined ? undefined : toSource(input)
    })
  }

  /** A function of the scope that gives an expression, or decides a test, which awaits its operands. */
  const scopeFunction = (text: string, start: number, test = false) => {
    out.emit(
      awaits(test ? awaitOperands(text).code : text) ? 'async (scope) => (' : '(scope) => (',
      start,
    )
    expression(text, start, test)
    out.emit(')')
  }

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
        report(new StepError(issue.message, start + issue.offset))
    const scoped = unscoped
      ? { code: `<>${jsx.code}</>`, reads: [], toInput: (offset: number) => offset }
      : readScopeOf(`<>${jsx.code}</>`)
    for (const read of scoped.reads) {
      const copied = jsx.findCopied(read.at - 2)
      if (copied === undefined) continue
      if (read.module) noteModuleRead(read.name, start + copied)
      else scopeReads.push({ name: read.name, offset: start + copied })
    }
    const [from, to] = as === 'fragment' ? [0, scoped.code.length] : [2, scoped.code.length - 3]
    out.emitMapped(scoped.code.slice(from, to), (offset) => {
      // Past the `<>` that wraps the JSX, then to the prose, unless the compiler wrote it.
      const input = scoped.toInput(offset + from)
      const copied = input === undefined ? undefined : jsx.findCopied(input - 2)
      return copied === undefined ? undefined : start + copied
    })
  }

  /** The values of the case being compiled, such as a mistake's `target = at('…')`, which its texts read too. */
  let caseValues: Definition[] = []

  /** Writes `body`, a function's of the scope, with the case's values added to its scope, each reading those before it. */
  const withCaseValues = (body: () => void) => {
    for (const _ of caseValues) out.emit('((scope) => ')
    body()
    for (const value of caseValues.toReversed()) {
      if (value.shared) {
        out.emit(`)($flatScope(`, value.line.start)
        sharedValues(value)
        out.emit(', scope))')
        continue
      }
      out.emit(`)($flatScope({ `, value.line.start)
      valueName(value).emit(': ')
      expression(value.text, value.start)
      out.emit(' }, scope))')
    }
  }

  /** The values a shared case adds, `$caseValues(helper('name'), scope)`, the case's name its `caseName`. */
  const sharedValues = (value: Definition) => {
    out.emit('$caseValues(')
    raw(value.text, value.start)
    out.emit(`('${value.name}'), scope)`)
  }

  /** A function of the scope that gives prose. */
  const proseFunction = (text: string, start: number) => {
    out.emit('(scope) => ', start)
    withCaseValues(() => prose(text, start))
  }

  const clause = (line: Line) => clauseText(source, line)

  /** The answer's line of the step being compiled, from which its final question is written. */
  let attemptLine: Line | undefined

  /** The step being compiled, and the steps each step of the file asks in its feedback, directly. */
  let currentStep: string | undefined
  const asks: Ask[] = []

  /**
   * Lines chosen by conditions, `if`, then any `else if`, then an optional `else`, each holding its lines,
   * as a JavaScript conditional, through which TypeScript narrows what each condition tests:
   * under `if components`, `#components.coordinates()` reads a vector, not `undefined`.
   * `body` writes the lines of a branch. Returns how many of `lines` it read.
   */
  const conditional = (lines: Line[], body: (lines: Line[]) => void) => {
    let i = 0
    out.emit('{')
    for (;;) {
      const line = lines[i]!
      const condition = i === 0 ? line.rest : /^if\s+([\s\S]+)$/.exec(line.rest)?.[1]
      const start = i === 0 ? line.restStart : line.restStart + line.rest.indexOf(condition ?? '')
      if (line.children.length === 0)
        fail('Write the lines it chooses below it, indented', line.start)
      if (condition) {
        out.emit('(', line.start)
        expression(condition, start)
        out.emit(') ? <>')
      } else out.emit('<>', line.start)
      body(line.children)
      out.emit('</>')
      i++
      if (!condition) break
      out.emit(' : ')
      if (lines[i]?.keyword !== 'else') {
        out.emit('null')
        break
      }
    }
    out.emit('}')
    return i
  }

  /** Lines of prose as JSX children, or the lines that `if` chooses among them. */
  const branch = (lines: Line[]): void => {
    if (lines[0]?.keyword === 'if') {
      const read = conditional(lines, branch)
      if (read < lines.length)
        fail('Only `else` follows the lines that `if` chooses', lines[read]!.start)
      return
    }
    const last = lines.at(-1)!
    prose(source.slice(lines[0]!.start, lastLine(last).end), lines[0]!.start, 'children')
  }

  /**
   * The branches of a grade written with `if`, `else if` and `else`, each its verdict below it:
   * their conditions and verdicts, in order, the last `else`'s verdict without a condition.
   */
  const readGradeBranches = (lines: Line[]) => {
    const branches: {
      condition?: { text: string; start: number }
      verdict: { text: string; start: number }
    }[] = []
    for (const [i, line] of lines.entries()) {
      if (i > 0 && line.keyword !== 'else')
        fail('Only `else if …` or `else` follows the verdict of an `if`', line.start)
      const condition = i === 0 ? line.rest : /^if\s+([\s\S]+)$/.exec(line.rest)?.[1]
      if (i > 0 && condition === undefined && line.rest !== '')
        fail('Write `else if …`, or `else` alone', line.restStart)
      if (i === 0 && !condition) fail('Write the condition: `if …`', line.start)
      if (line.children.length === 0) fail('Write its verdict below it, indented', line.start)
      const first = line.children[0]!
      const verdict = {
        text: source.slice(first.start, lastLine(line.children.at(-1)!).end),
        start: first.start,
      }
      branches.push({
        condition: condition
          ? { text: condition, start: line.restStart + line.rest.indexOf(condition) }
          : undefined,
        verdict,
      })
      if (!condition) {
        if (i < lines.length - 1) fail('Nothing follows `else`', lines[i + 1]!.start)
        return branches
      }
    }
    return fail(
      'End with `else` and its verdict: a grade decides every answer',
      lines.at(-1)!.start,
    )
  }

  /** The conditions and verdicts of a grade written with `if`, for what the compiler checks of each. */
  const listGradeParts = (lines: Line[]) =>
    readGradeBranches(lines).flatMap((branch) => [
      ...(branch.condition ? [branch.condition] : []),
      branch.verdict,
    ])

  /**
   * A grade written with `if`, `else if` and `else`, as conditions in turn: each awaited, as it may ask SymAPI.
   * `if exact` then `attempt.isExact() && attempt.isEqual(expected)` below it.
   */
  const gradeBranches = (lines: Line[]) => {
    for (const branch of readGradeBranches(lines)) {
      if (branch.condition) {
        out.emit('(await Promise.resolve(')
        expression(branch.condition.text, branch.condition.start, true)
        out.emit(')) ? (')
      } else out.emit('(')
      expression(branch.verdict.text, branch.verdict.start, true)
      out.emit(branch.condition ? ') : ' : ')')
    }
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
    copiedRegions.push([shared.line.start, lastLine(shared.line).end])
    out.emit('(scope) => ', line.start)
    withCaseValues(() => {
      out.emit('((scope) => <>')
      branch(shared.line.children)
      out.emit('</>)(')
      if (args.length === 0) out.emit('scope')
      else {
        out.emit('$flatScope({ ')
        const argumentsStart = start + text.indexOf('(') + 1
        args.forEach((argument, i) => {
          out.emit(`${shared.params[i]}: `)
          expression(argument.text, argumentsStart + argument.start)
          out.emit(', ')
        })
        out.emit('}, scope)')
      }
      out.emit(')')
    })
    return true
  }

  /** What the coach says, a function of the scope: the clause's text, or the lines that `if` chooses below it. */
  const textFunction = (line: Line) => {
    if (sharedText(line)) return
    if (line.rest !== '' || line.children[0]?.keyword !== 'if') {
      const { text, start } = clause(line)
      proseFunction(text, start)
      return
    }
    out.emit('(scope) => ', line.start)
    withCaseValues(() => {
      out.emit('<>')
      branch(line.children)
      out.emit('</>')
    })
  }

  /**
   * The examples of a case, `example` lines, as they are written,
   * their strings LaTeX as a page writes it, each backslash one: `'\\frac{1}{x}'`.
   */
  /** Code whose strings hold LaTeX as a page writes it, their backslashes doubled. */
  const emitWritten = (text: string, start: number) => {
    const written = writeStringsAsWritten(text)
    out.emitMapped(written.code, (offset) => {
      const input = written.toInput(offset)
      return input === undefined ? undefined : start + input
    })
  }

  /**
   * The `exampleData` of the feedback being compiled: the data of its examples that write none of their own,
   * only the student's answer; one that writes some writes them all.
   */
  let given: Property[] | undefined
  /** The names of the inputs of the step being compiled, which tell an example's answer from its data. */
  let inputNames: Set<string> | undefined

  const readObject = (line: Line) => {
    const { text, start } = clause(line)
    const properties = listProperties(text)
    if (!properties) return fail(`Write \`${line.keyword} { … }\`, an object`, start)
    return properties.map((property) => ({ ...property, start: start + property.start }))
  }

  const examples = (lines: Line[], keyword = 'example') => {
    out.emit('[')
    for (const line of lines.filter((l) => l.keyword === keyword)) {
      const example = given && readObject(line)
      if (given && example?.every((p) => inputNames?.has(p.name))) {
        // Each property where it is written: TypeScript checks the whole, a field missing or unknown.
        out.emit('{ ', line.start)
        for (const property of [...given, ...example]) {
          emitWritten(property.text, property.start)
          out.emit(', ')
        }
        out.emit('}')
      } else {
        const { text, start } = clause(line)
        emitWritten(text, start)
      }
      out.emit(', ')
    }
    out.emit(']')
  }

  /** The steps of a chain, from `g`: what the coach says, the steps asked… */
  /** The fragments without `data`, by name, which each step of the file that uses them copies. */
  const copiedFragments = new Map<string, Line>()
  const copying: string[] = []
  const usedFragments = new Set<string>()

  /**
   * A fragment without `data`, written where `use` stands: TypeScript reads its names in the scope there.
   * The chain it receives bears its name, so that its name, hovered, shows what it can read.
   */
  const copyFragment = (fragment: Line, line: Line) => {
    const name = fragment.rest
    if (copying.includes(name))
      fail(`\`${name}\` uses itself, through ${[...copying, name].join(' → ')}`, line.start)
    copying.push(name)
    usedFragments.add(name)
    copiedRegions.push([fragment.start, lastLine(fragment).end])
    out.emit('.use((', line.start).emit(name, fragment.restStart, true).emit(') => ')
    chain(fragment.children, name)
    out.emit(')')
    copying.pop()
  }

  const chain = (lines: Line[], g: string, bindings: Line[] = []) => {
    out.emit(g)
    for (const line of bindings) bind(line)
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!
      if (!chainKeywords.has(line.keyword)) continue
      if (line.keyword === 'if') {
        i += choice(lines.slice(i)) - 1
        continue
      }
      const { text, start } = clause(line)
      switch (line.keyword) {
        case 'say':
        case 'show':
          out.emit(`.${line.keyword}(`, line.start)
          textFunction(line)
          out.emit(')')
          break
        case 'ask': {
          const match = /^(\w+)\s+([\s\S]*?)(?:\s+as\s+(\w+))?$/.exec(text)
          if (!match)
            fail('Write the step and its data: `ask Root { expr }`, or `… as root`', start)
          const [, step, data, name] = match!
          if (name) declare(name, start + text.lastIndexOf(name))
          if (currentStep) asks.push({ from: currentStep, to: step!, offset: start })
          out.emit('.ask(', line.start).emit(step!, start, true).emit(', ')
          scopeFunction(
            data!,
            start +
              step!.length +
              (text.length - step!.length - text.slice(step!.length).trimStart().length),
          )
          if (name) out.emit(`, '${name}'`, start + text.lastIndexOf(name))
          out.emit(')')
          break
        }
        case 'again':
          if (!text.trim().startsWith('{'))
            fail(
              'Write `again { … }`, the question on other data, or `tell again`, what the coach says when a mistake comes back',
              line.start,
            )
          out.emit('.again(', line.start)
          scopeFunction(text, start)
          out.emit(')')
          break
        case 'use': {
          const copied = copiedFragments.get(text)
          if (copied) {
            copyFragment(copied, line)
            break
          }
          if (currentStep) readers.push({ text, start })
          out.emit('.use(', line.start).emit(text, start, true).emit(')')
          break
        }
        case 'move':
          if (line.rest !== 'on') fail('Write `move on`', line.start)
          out.emit('.moveOn()', line.start)
          break
        case 'each': {
          const match = /^(\w+)\s+in\s+([\s\S]+)$/.exec(line.rest)
          if (!match) fail('Write `each term in terms`, then its steps below it', line.restStart)
          declare(match![1]!, line.restStart)
          const listStart = line.restStart + line.rest.indexOf(match![2]!, match![1]!.length)
          out.emit(`.each('${match![1]}', `, line.start)
          scopeFunction(match![2]!, listStart)
          out.emit(', (b) => ')
          chain(line.children, 'b')
          out.emit(')')
          break
        }
        case 'else':
          fail('`else` follows the steps of an `if`', line.start)
          break
        case 'choose':
          fail('Write `if …` above the steps it chooses, then `else if …` or `else`', line.start)
      }
    }
  }

  /**
   * Steps chosen by conditions, `if`, then any `else if` and an optional `else`: the first that holds,
   * whose steps run, then what follows. An operand of the condition that names a value,
   * `if arrow = arrowToDraw(…)` or `if names`, holds when it exists, and the steps read it narrowed.
   * Returns how many of `lines` it read.
   */
  const choice = (lines: Line[]) => {
    out.emit('.choose([', lines[0]!.start)
    let read = 0
    for (;;) {
      const line = lines[read]!
      const condition = read === 0 ? line.rest : /^if\s+([\s\S]+)$/.exec(line.rest)?.[1]?.trim()
      if (read > 0 && condition === undefined && line.rest !== '')
        fail('Write `else if …`, or `else` alone', line.restStart)
      if (read === 0 && condition === '') fail('Write the condition: `if …`', line.start)
      if (line.children.length === 0)
        fail('Write the steps it chooses below it, indented', line.start)
      for (const child of line.children)
        if (child.keyword === 'when')
          fail('Write the condition on the line of the `if`', child.start)
      out.emit('{ ', line.start)
      const restStart = line.restStart + line.rest.indexOf(condition ?? '')
      const parts = condition
        ? splitConditions(condition).map((part) => {
            const start = restStart + part.start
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
        : []
      whenClause(parts, true)
      bindingCase = line
      out.emit('steps: (b) => ')
      chain(line.children, 'b', findBindings(parts))
      out.emit(' }, ')
      read++
      if (!condition || lines[read]?.keyword !== 'else') break
    }
    out.emit('])')
    return read
  }

  /**
   * A `when` of a guide, or an operand of a chain's `if`, that names a value, which the case holds for when it exists (neither null nor false),
   * and what follows reads narrowed: `when arrow = components && !figure ? components : null`,
   * or a name alone, `when names`, of the data or of the feedback's values.
   */
  const readBinding = (line: Line) => {
    const { text } = clause(line)
    return /^[A-Za-z_]\w*\s*(=(?!=)|$)/.test(text.trim())
  }

  /** The case whose `when name = …` lines are being bound, which may read the names they bind. */
  let bindingCase: Line | undefined
  const bind = (line: Line) => {
    const { text, start } = clause(line)
    const match = /^([A-Za-z_]\w*)(\s*=\s*)?/.exec(text)!
    if (match[2]) {
      declare(match[1]!, start)
      if (bindingCase) noteValue(match[1]!, start, bindingCase)
    }
    out.emit(`.on('${match[1]}'`, line.start)
    if (match[2]) {
      out.emit(', ')
      scopeFunction(text.slice(match[0].length), start + match[0].length)
    }
    out.emit(')')
  }

  /** The `when` lines of a guide, or the operands of an `if`, that name a value (`readBinding`). */
  const findBindings = (lines: Line[]) =>
    lines.filter((line) => line.keyword === 'when' && readBinding(line))

  /**
   * The `possible if` and `when` of a case, as functions of the scope: its `when` lines must all hold.
   * In a guide or a chain's `if` (`binds`), those that name a value are steps of its chain instead (`findBindings`).
   */
  const whenClause = (lines: Line[], binds: boolean) => {
    for (const keyword of ['possible if', 'when']) {
      const found = lines.filter((l) => l.keyword === keyword && !(binds && readBinding(l)))
      if (keyword === 'when' && !binds)
        for (const line of found)
          if (/^[A-Za-z_]\w*\s*=(?!=)/.test(clause(line).text))
            fail('Only a guide names a value in its `when`', line.start)
      if (found.length === 0) continue
      out.emit(`${keyword === 'possible if' ? 'possible' : keyword}: `, found[0]!.start)
      const several = found.length > 1
      out.emit(
        several || found.some((line) => awaits(awaitOperands(clause(line).text).code))
          ? 'async (scope) => ('
          : '(scope) => (',
      )
      found.forEach((line, i) => {
        if (i > 0) out.emit(' && ')
        // Each line may be pending: `&&` would take a promise for true. Through Promise.resolve, as in awaitOperands.
        if (several) out.emit('(await Promise.resolve(')
        expression(clause(line).text, clause(line).start, true)
        if (several) out.emit('))')
      })
      out.emit(')')
      out.emit(', ')
    }
  }

  /** What the coach says in a case, each a function of the scope. */
  const texts = (lines: Line[], keywords: string[]) => {
    for (const line of lines.filter((l) => keywords.includes(l.keyword))) {
      out.emit(`${line.keyword === 'tell again' ? 'tellAgain' : line.keyword}: `, line.start)
      textFunction(line)
      out.emit(', ')
    }
  }

  /**
   * Reports what the whole feedback says, its answer, the answers it accepts, its examples' data, its values and its final question,
   * written below its first case: a reader learns what is right before the cases of what is wrong.
   */
  const refuseLateHeader = (lines: Line[]) => {
    const first = lines.find((line) => feedbackCases.has(line.keyword))
    if (!first) return
    for (const line of lines.slice(lines.indexOf(first)))
      if (feedbackHeader.has(line.keyword) || readDefinition(source, line))
        report(
          new StepError(
            `Write \`${readDefinition(source, line) ? `${line.keyword} = …` : line.keyword}\` above \`${first.keyword} ${first.rest}\`: what the feedback says of every answer comes before its cases`,
            line.start,
          ),
        )
  }

  /** The `scaffold` of the feedback being compiled. */
  let scaffold: Line | undefined

  /**
   * Reports what says which case this is, `description`, `possible if`, `when` and `example`,
   * written below what the coach does: a reader learns what the case is before what follows it.
   */
  const refuseLateIdentity = (children: Line[]) => {
    let coach: Line | undefined
    for (const child of children) {
      if (readDefinition(source, child)) continue
      if (!caseIdentity.has(child.keyword)) coach ??= child
      else if (coach)
        report(
          new StepError(
            `Write \`${child.keyword}\` above \`${coach.keyword}\`: \`description\`, \`possible if\`, \`when\` and \`example\` say which case this is, before what the coach does`,
            child.start,
          ),
        )
    }
  }

  /**
   * A case of the feedback, its scaffold the chain its block holds:
   * what the case says itself (`keywords`, such as a mistake's `tell again`) is never a step of it.
   * `mistake from distanceMistakes(…)` adds the mistakes that several steps share, as they are written;
   * with clauses below it, `mistake from distanceMistakes.lengthsAdded` is one of them, with those clauses added,
   * such as its examples for this step.
   */
  const feedbackCase = (line: Line, keywords: string[]) => {
    // `mistake trig-sign from comesFrom`: the helper makes the case its name names, which its values read as `name`.
    const named = /^([\w-]+)\s+from\s+([A-Za-z_][\w.]*)$/.exec(line.rest)
    if (named) {
      const [, caseName, helper] = named as unknown as [string, string, string]
      readers.push({ text: `${helper}('${caseName}')`, start: line.restStart })
      out.emit('{ ...', line.start)
      raw(helper, line.restStart + line.rest.lastIndexOf(helper))
      out.emit(`('${caseName}'), `)
    }
    const from = named ? null : /^from\s+([\s\S]+)$/.exec(line.rest)
    if (from) readers.push({ text: from[1]!, start: line.restStart + line.rest.indexOf(from[1]!) })
    if (from && line.children.length === 0) {
      out.emit('...', line.start)
      raw(from[1]!, line.restStart + line.rest.indexOf(from[1]!))
      out.emit(', ')
      return
    }
    if (from) {
      out.emit('{ ...', line.start)
      raw(from[1]!, line.restStart + line.rest.indexOf(from[1]!))
      out.emit(', ')
    } else if (!named) out.emit(`{ name: '${line.rest}', `, line.start)
    const binds = line.keyword === 'guide'
    const allowed = new Set([
      'when',
      'example',
      ...keywords,
      ...(line.keyword === 'explain' ? [] : chainKeywords),
    ])
    if (line.keyword === 'mistake') allowed.add('possible if')
    for (const child of line.children)
      if (!allowed.has(child.keyword) && !readDefinition(source, child))
        fail(
          child.keyword === 'possible' && line.keyword === 'mistake'
            ? 'Write `possible if …`'
            : `A ${line.keyword} doesn't know \`${child.keyword}\``,
          child.start,
        )
    refuseLateIdentity(line.children)
    whenClause(line.children, binds)
    const defined = line.children.flatMap((l) => readDefinition(source, l) ?? [])
    for (const value of defined) {
      declare(value.name, value.line.start)
      noteValue(value.name, value.line.start, line)
    }
    // A shared case gives its name, then what its helper adds, such as where the mistake is.
    const helperStart = named ? line.restStart + line.rest.lastIndexOf(named[2]!) : 0
    const values: Definition[] = named
      ? [
          { line, name: 'name', text: `'${named[1]}' as const`, start: line.restStart - 1 },
          { line, name: named[1]!, text: named[2]!, start: helperStart, shared: true },
          ...defined,
        ]
      : defined
    if (defined.length > 0 && line.keyword !== 'mistake')
      fail(
        'Write `when name = …`: a guide applies only when its value exists',
        defined[0]!.line.start,
      )
    caseValues = values
    texts(line.children, keywords)
    caseValues = []
    const own = line.children.filter(
      (l) => chainKeywords.has(l.keyword) && !keywords.includes(l.keyword),
    )
    const told = line.children.some((l) => l.keyword === 'tell')
    const steps =
      own.length === 0 && line.keyword === 'mistake' && !told && scaffold ? scaffold.children : own
    const bindings = binds ? findBindings(line.children) : []
    bindingCase = line
    // In a mistake, `target = at('…')` is a value its steps read; in a guide, one that must exist is a `when`.
    // Without steps, a mistake has no chain of its own: its scaffold is the first guide that holds.
    if (steps.length > 0 || bindings.length > 0) {
      out.emit('steps: (g) => g')
      const shared = values.find((value) => value.shared)
      if (shared) {
        out.emit('.withValues((scope) => ', shared.line.start)
        sharedValues(shared)
        out.emit(')')
      }
      // Only a chain's first step waits for a value: the case's name is read where each value is computed.
      caseValues = named ? [values[0]!] : []
      for (const value of defined) {
        out.emit(`.on('${value.name}', `, value.line.start)
        out.emit(
          awaits(awaitOperands(value.text).code) ? 'async (scope) => ' : '(scope) => ',
          value.start,
        )
        withCaseValues(() => {
          out.emit('(')
          expression(value.text, value.start, true)
          out.emit(')')
        })
        out.emit(')')
      }
      caseValues = []
      chain(steps, '', bindings)
      out.emit(', ')
    }
    if ((!from && !named) || line.children.some((l) => l.keyword === 'example')) {
      out.emit('examples: ')
      examples(line.children)
    }
    out.emit(' }, ')
  }

  /**
   * The feedback of a step: its cases, and the values only they read.
   * A derived step's own values, which its base never sees, are computed again for it, those it reads
   * and those they read: it reads them as the prompt does.
   */
  const feedback = (block: Line, inherited: Definition[] = []) => {
    const lines = block.children
    scaffold = undefined
    refuseLateHeader(lines)
    const shared = lines.find((l) => l.keyword === 'exampleData')
    if (shared && !inputNames)
      fail("A derived step's examples write their data: its inputs are its base's", shared.start)
    given = shared && readObject(shared)
    out.emit(`feedback: $feedback({\n`, block.start)
    const values = lines.flatMap((line) => readDefinition(source, line) ?? [])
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
      for (const read of readScope(value.text, known).names) need(read)
    }
    for (const value of inherited)
      if (new RegExp(`\\b${value.name}\\b`).test(text)) need(value.name)
    const passed = inherited.filter((value) => needed.has(value.name))
    if (values.length > 0 || passed.length > 0) {
      out.emit('compute: (v) => v')
      for (const value of [...passed, ...values]) computed(value, 'answered')
      out.emit(',\n')
    }
    const answer = lines.find((l) => l.keyword === 'answer')
    if (answer) {
      out.emit('answer: ', answer.start)
      scopeFunction(clause(answer).text, clause(answer).start)
      out.emit(',\n')
    }
    if (lines.some((l) => l.keyword === 'accept')) {
      out.emit('correctExamples: ')
      examples(lines, 'accept')
      out.emit(',\n')
    }
    texts(lines, ['ask'])
    const offers = lines.some(
      (l) =>
        l.keyword === 'mistake' &&
        (/^(?:[\w-]+\s+)?from\s/.test(l.rest) ||
          l.children.some((c) => c.keyword === 'description')),
    )
    const question = attemptLine && askAboutFirstAnswer(clause(attemptLine).text)
    if (offers && question && !lines.some((l) => l.keyword === 'ask')) {
      // Written by the compiler: what TypeScript finds in it, it reports on the answer's line.
      const jsx = proseToJsx(question, `$tex`)
      out.emit(`ask: (scope) => ${readScope(`<>${jsx.code}</>`, known).code}, `, attemptLine!.start)
    }
    if (!lines.some((l) => l.keyword === 'mistake'))
      for (const line of lines)
        if (line.keyword === 'answer' || line.keyword === 'ask')
          fail(
            line.keyword === 'answer'
              ? 'The right answer rules out a mistake that gives it: without mistakes, leave it out'
              : 'The final question offers the mistakes: without mistakes, leave it out',
            line.start,
          )
    // The steps of each mistake without its own, `tell` aside, which they read with its values, as `target`.
    scaffold = lines.find((l) => l.keyword === 'scaffold')
    if (scaffold) {
      if (!lines.some((l) => l.keyword === 'mistake'))
        fail(
          'A scaffold is that of the mistakes without steps of their own: write mistakes',
          scaffold.start,
        )
      const shared = lines.find(
        (l) => l.keyword === 'mistake' && /^from\s/.test(l.rest) && l.children.length === 0,
      )
      if (shared)
        fail(
          'A scaffold is written in the mistakes of this file: write these mistakes one by one, `mistake name from helper`',
          shared.start,
        )
    }
    for (const [keyword, field, says] of [
      ['explain', 'explain', ['say']],
      ['mistake', 'mistakes', ['tell', 'tell again', 'hint', 'description', 'tip']],
      ['guide', 'guides', []],
    ] as const) {
      const cases = lines.filter((l) => l.keyword === keyword)
      if (cases.length === 0) continue
      out.emit(`${field}: [\n`)
      for (const line of cases) {
        feedbackCase(line, [...says])
        out.emit('\n')
      }
      out.emit('],\n')
    }
    const correct = lines.find((l) => l.keyword === 'correct')
    if (correct) {
      // Its values are computed after a wrong answer only: a correct one reads the step's.
      const text = source.slice(correct.start, lastLine(correct).end)
      for (const value of values)
        if (new RegExp(`\\b${value.name}\\b`).test(text))
          fail(
            `\`${value.name}\` is computed after a wrong answer only: make it a value of the step`,
            correct.start,
          )
      for (const child of correct.children)
        if (!['when', 'say'].includes(child.keyword))
          fail(`What a correct answer gets is a \`say\`, and a \`when\``, child.start)
      if (!correct.children.some((child) => child.keyword === 'say'))
        fail('Write what the coach says after a correct answer: `say …`', correct.start)
      out.emit('correct: { ', correct.start)
      whenClause(correct.children, false)
      texts(correct.children, ['say'])
      out.emit('},\n')
    }
    for (const line of lines)
      if (
        ![
          'answer',
          'accept',
          'exampleData',
          'ask',
          'scaffold',
          'explain',
          'mistake',
          'guide',
          'correct',
        ].includes(line.keyword) &&
        !values.some((value) => value.line === line)
      )
        fail(`A feedback doesn't know \`${line.keyword}\``, line.start)
    out.emit('}),\n')
  }

  /** A value's name as the file writes it, so that the editor gives its type on hover. */
  const valueName = (value: Definition) =>
    source.startsWith(value.name, value.line.start)
      ? out.emit(value.name, value.line.start, true)
      : out.emit(value.name)

  /**
   * A value of the step, computed before the answer or once it is given.
   * Its checks are awaited as a test's are, so that `right = a.isEqual(b) && c.isEqual(d)` waits for both.
   */
  const computed = (value: Definition, moment: 'asked' | 'answered') => {
    out.emit(`.${moment}('${value.name}', `, value.line.start)
    out.emit(
      awaits(awaitOperands(value.text).code)
        ? 'async (scope) => {\nconst '
        : '(scope) => {\nconst ',
      value.start,
    )
    valueName(value).emit(' = ')
    expression(value.text, value.start, true)
    out.emit(`\nreturn ${value.name}\n})`)
  }

  const prompt = (block: Line) => {
    out.emit(
      `prompt: (ctx) => {\nconst scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })\nreturn (<>\n`,
      block.start,
    )
    promptLines(block.children)
    out.emit('</>)\n},\n')
  }

  /** Whether a line starts a block of JSX, rather than a paragraph that starts with a tag, `<em>Note</em> : …`. */
  const opensBlock = (line: Line) =>
    line.keyword.startsWith('<') &&
    !/^<([\w.]+)[^>]*>.*?<\/\1>\s*\S/.test(source.slice(line.start, line.end).split('\n')[0]!)

  /** The lines of a prompt: paragraphs, blocks of JSX, the answer's line, and lines chosen by `if`. */
  const promptLines = (lines: Line[]) => {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!
      if (line.keyword === 'else') fail('`else` follows the lines of an `if`', line.start)
      if (line.keyword === 'if') {
        i += conditional(lines.slice(i), promptLines) - 1
        out.emit('\n')
      } else if (line.keyword === 'attempt') {
        out.emit(`<$Attempt>`, line.start)
        prose(clause(line).text, clause(line).start, 'children', true)
        out.emit(`</$Attempt>\n`)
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
        out.emit('\n')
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
        out.emit('<p>', line.start)
        prose(source.slice(line.start, lastLine(last).end), line.start, 'children')
        out.emit('</p>\n')
      }
    }
  }

  const step = (block: Line) => {
    const match = /^(\w+)(?:\s+from\s+(\w+))?$/.exec(block.rest)
    if (!match)
      fail('Name the step: `step Factor`, or `step Theorem from MultipleChoice`', block.restStart)
    const [, name, base] = match!
    moduleReads = new Map()
    currentStep = name
    scopeReads = []
    readers = []
    copiedRegions = []
    const lines = block.children
    const definitions = lines.flatMap((line) => readDefinition(source, line) ?? [])
    stepValues = definitions.map((value) => ({
      name: value.name,
      offset: value.line.start,
      region: [block.start, lastLine(block).end],
    }))
    const isDefinition = (line: Line) => definitions.some((d) => d.line === line)
    const own = base
      ? ['name', 'skill', 'data', 'feedback', 'migration', 'then']
      : ['name', 'skill', 'data', 'inputs', 'options', 'prompt', 'grade', 'feedback', 'migration']
    if (!base)
      for (const line of lines)
        if (!own.includes(line.keyword) && !isDefinition(line))
          fail(`A step doesn't know \`${line.keyword}\``, line.start)
    const find = (keyword: string) => lines.find((l) => l.keyword === keyword && !isDefinition(l))
    const dataLine = find('data') ?? fail('A step has `data`', block.start)
    // `data PythagorasData as triangle`: the step reads its scope as `triangle`, where it passes it whole.
    const aliased = /\s+as\s+([a-z_]\w*)\s*$/.exec(clause(dataLine).text)
    alias = aliased && aliased[1] !== 'const' ? aliased[1] : undefined
    const aliasStart = alias
      ? clause(dataLine).start + aliased!.index + aliased![0].indexOf(alias, 2)
      : 0
    aliasAt = aliasStart
    if (alias) {
      declare(alias, aliasStart)
      // TypeScript refuses it where the scope holds a field, an input or a value of that name.
      noteModuleRead(alias, aliasStart)
    }
    const data = {
      text: alias ? clause(dataLine).text.slice(0, aliased!.index) : clause(dataLine).text,
      start: clause(dataLine).start,
      line: dataLine,
    }
    if (base) {
      inputNames = undefined
      out.emit(`export const ${name} = $createDerivedStep(`, block.start)
      out.emit(base, block.restStart + block.rest.lastIndexOf(base), true).emit(', {\n')
      out.emit('schema: ', data.line.start)
      raw(data.text, data.start)
      out.emit(',\n')
    } else {
      const inputs = find('inputs') ?? fail('A step has `inputs`', block.start)
      inputNames = new Set(listProperties(clause(inputs).text)?.map((p) => p.name))
      out.emit(`export const ${name} = $createStep({\n`, block.start)
      out.emit('schema: { data: ', data.line.start)
      raw(data.text, data.start)
      out.emit(', inputs: ', inputs.start)
      raw(clause(inputs).text, clause(inputs).start)
      out.emit(' },\n')
    }
    const named = find('name')
    if (named) out.emit('name: ').emit(JSON.stringify(named.rest), named.restStart).emit(',\n')
    const skill = find('skill')
    if (skill) {
      out.emit('skill: ', skill.start)
      // An id as it is written, or, as in prose, a value that finds it: `#technique`, `#(…)`.
      const value = skill.rest.startsWith('#') ? readValue(skill.rest, 0) : undefined
      if (value?.end === skill.rest.length)
        scopeFunction(skill.rest.slice(value.start), skill.restStart + value.start)
      else if (skillId.test(skill.rest)) out.emit(JSON.stringify(skill.rest), skill.restStart)
      else
        fail(
          "Write a skill's id, `skill geometry/distance`, or the value that finds it, `skill #technique` or `skill #(…)`",
          skill.restStart,
        )
      out.emit(',\n')
    }
    if (base)
      derivedData(
        lines.filter((line) => !own.includes(line.keyword) && !isDefinition(line)),
        definitions,
      )
    else {
      if (definitions.length > 0) {
        // A value that reads the answer, or a value that does, is computed once it is given.
        const inputs = find('inputs')!
        const answered = new Set(readInputNames(clause(inputs).text, clause(inputs).start, fail))
        out.emit('compute: (v) => v')
        for (const value of definitions) {
          declare(value.name, value.line.start)
          const read = readScope(value.text, known).names
          const moment = read.some((name) => answered.has(name)) ? 'answered' : 'asked'
          if (moment === 'answered') answered.add(value.name)
          computed(value, moment)
        }
        out.emit(',\n')
      }
      const options = find('options')
      if (options) {
        out.emit('options: ', options.start)
        raw(clause(options).text, clause(options).start)
        out.emit(',\n')
      }
      prompt(find('prompt') ?? fail('A step has a `prompt`', block.start))
    }
    const grade = base ? undefined : (find('grade') ?? fail('A step has `grade`', block.start))
    const feedbackBlock = find('feedback')
    attemptLine = find('prompt')?.children.find((line) => line.keyword === 'attempt')
    if (feedbackBlock) feedback(feedbackBlock, base ? definitions : [])
    attemptLine = undefined
    migrations(lines.filter((l) => l.keyword === 'migration'))
    const children = base ? find('then') : undefined
    if (children) {
      // What the exercise shows once answered, which reads its data.
      out.emit('children: (ctx) => {\nconst scope = ctx.data\nreturn (<>\n', children.start)
      promptLines(children.children)
      out.emit('</>)\n},\n')
    }
    if (grade) {
      const branches = grade.rest === '' && grade.children[0]?.keyword === 'if'
      const parts = branches ? listGradeParts(grade.children) : [clause(grade)]
      for (const part of parts) {
        // A list holds when all its checks do, which `&&` says in words a teacher reads, and waits for each as well.
        if (part.text.trimStart().startsWith('['))
          report(
            new StepError(
              'Write `a && b`: a grade holds when all its checks do',
              part.start + part.text.indexOf('['),
            ),
          )
        // Last, once every name the step reads from its module is known, to check them against its whole scope.
        for (const read of readScope(part.text, known).reads)
          if (read.module) noteModuleRead(read.name, part.start + read.at)
      }
      const async = branches || parts.some((part) => awaits(awaitOperands(part.text).code))
      out.emit(
        `grade: ${async ? 'async ' : ''}(ctx) => {\nconst scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)\n`,
        grade.start,
      )
      checkModuleNames(() => out.emit('typeof scope'))
      // In parentheses: a grade written below its keyword would otherwise return nothing, after `return` and a line break.
      out.emit('return (')
      if (branches) gradeBranches(grade.children)
      else expression(clause(grade).text, clause(grade).start, true)
      out.emit('\n)\n},\n')
    }
    out.emit('})\n')
    refuseUnread()
    moduleReads = undefined
    currentStep = undefined
    alias = undefined
  }

  /**
   * A prop's value as a clause writes it: prose below it, unless it opens an expression there
   * (`choices` then `{` on the next line), `true` when it holds nothing (`math`), or else an expression.
   */
  const propValue = (line: Line) => {
    const below = line.children[0]
    if (line.rest === '' && below && !/^[[{(]/.test(source.slice(below.start, below.start + 1))) {
      out.emit('<>\n')
      promptLines(line.children)
      out.emit('</>')
    } else if (line.rest === '' && !below) out.emit('true', line.start)
    else {
      expression(clause(line).text, clause(line).start)
      // A string keeps its literal type, as `'manual'` for a prop that takes `'automatic' | 'manual'`.
      if (/^(['"])[^'"]*\1$/.test(clause(line).text.trim())) out.emit(' as const')
    }
  }

  /** The Python a clause holds: the lines below it, or else the rest of its line. */
  const python = (line: Line) => {
    if (line.children.length > 0) {
      if (line.rest !== '' && line.keyword !== 'mistake')
        fail('Write the Python on the line of its clause or below it, not both', line.restStart)
      const first = line.children[0]!
      const begin = first.start - first.indent
      const template = pythonTemplate(source.slice(begin, lastLine(line).end), (message, at) =>
        fail(message, begin + at),
      )
      expression(template.code, begin, false, template.toText)
    } else if (line.rest !== '' && line.keyword !== 'mistake') pythonText(line.rest, line.restStart)
    else fail('Write its Python below it, indented', line.start)
  }

  /** Python of a line, or of a part of it, at `start`. */
  const pythonText = (text: string, start: number) => {
    const template = pythonTemplate(text, (message, at) => fail(message, start + at))
    expression(template.code, start, false, template.toText)
  }

  /** What a check or the coach says, as a string: `#value` a value, backticks code. */
  const sentence = (text: string, start: number) => {
    if (lang === 'fr')
      for (const issue of checkProse(text))
        report(new StepError(issue.message, start + issue.offset))
    const template = textTemplate(text, (message, at) => fail(message, start + at))
    expression(template.code, start, false, template.toText)
  }

  /**
   * Entries of an object, each a clause, `each x in list` the entries of its clauses for each `x` of the list,
   * and `if`, then any `else if` and an optional `else`, those of the clauses below the condition that holds:
   * `one` writes a clause's key and value, or what to spread, an object of entries.
   * As `tuples`, they are written as the pairs `Object.fromEntries` reads, inside an `each`.
   */
  const entries = (
    lines: Line[],
    one: (line: Line) => { key: () => void; value: () => void } | { spread: () => void },
    as: 'object' | 'tuples' = 'object',
  ) => {
    const [open, close] = as === 'object' ? ['{', '}'] : ['[', ']']
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!
      if (line.keyword === 'else') fail('`else` follows the clauses of an `if`', line.start)
      if (line.keyword === 'if') {
        out.emit('...(', line.start)
        for (;;) {
          const branch = lines[i]!
          const condition =
            branch === line ? branch.rest : /^if\s+([\s\S]+)$/.exec(branch.rest)?.[1]
          if (branch.children.length === 0)
            fail('Write the clauses it chooses below it, indented', branch.start)
          if (condition) {
            out.emit('(')
            expression(
              condition,
              branch === line
                ? branch.restStart
                : branch.restStart + branch.rest.indexOf(condition),
            )
            out.emit(') ? ')
          }
          out.emit(`${open}\n`)
          entries(branch.children, one, as)
          out.emit(close)
          if (!condition) break
          out.emit(' : ')
          if (lines[i + 1]?.keyword !== 'else') {
            out.emit(`${open}${close}`)
            break
          }
          i++
        }
        out.emit('),\n')
        continue
      }
      if (line.keyword === 'each') {
        // `each x in list`, or `each [name, value] in Object.entries(vars)`.
        const match = /^(\w+|\[\s*\w+(?:\s*,\s*\w+)*\s*\])\s+in\s+([\s\S]+)$/.exec(line.rest)
        if (!match) fail('Write `each x in list`, then its clauses below it', line.restStart)
        const [, pattern, list] = match as unknown as [string, string, string]
        const names = pattern.match(/\w+/g)!
        for (const name of names) declare(name, line.restStart + line.rest.indexOf(name))
        out.emit(as === 'object' ? '...Object.fromEntries((' : '...(', line.start)
        expression(list, line.restStart + line.rest.indexOf(list, pattern.length))
        out.emit(`).flatMap((${pattern}) => `)
        if (!unscoped) out.emit('((scope) => ')
        out.emit('[\n')
        entries(line.children, one, 'tuples')
        out.emit(']')
        if (!unscoped) out.emit(`)($flatScope({ ${names.join(', ')} }, scope))`)
        out.emit(as === 'object' ? ')),\n' : '),\n')
        continue
      }
      const entry = one(line)
      if ('spread' in entry) {
        out.emit(as === 'object' ? '...' : '...Object.entries(', line.start)
        entry.spread()
        if (as === 'tuples') out.emit(')')
      } else {
        out.emit('[', line.start)
        entry.key()
        out.emit(as === 'object' ? ']: ' : ', ')
        entry.value()
        if (as === 'tuples') out.emit(']')
      }
      out.emit(',\n')
    }
  }

  /** Whether a clause is `keyword`, or a group of clauses that holds some: `each`, `if`, `else`. */
  const holds =
    (keyword: string) =>
    (line: Line): boolean =>
      line.keyword === keyword ||
      (['each', 'if', 'else'].includes(line.keyword) && line.children.some(holds(keyword)))

  /**
   * A check of the code in words, `code doesn't call sum` (`codeVerbs`), on `code`, or else an expression,
   * such as `code.toSatisfy(…)`. A name may be a value, `code calls #name`; what `matches` takes is a regular expression.
   */
  const codeCheck = (text: string, start: number) => {
    const match = /^code\s+(?:(doesn't|does not)\s+)?(\w+)\s+([\s\S]+)$/.exec(text)
    const method = match && codeVerbs[match[2]!]
    if (!match || !method) {
      if (/^code\b(?!\.)/.test(text))
        fail(
          "Write `code matches /…/`, `code calls name`, `code imports name`, `code uses for`, `code defines name`, or `code doesn't …`",
          start,
        )
      expression(text, start)
      return
    }
    const argument = match[3]!
    const at = start + text.lastIndexOf(argument)
    out.emit(`code${match[1] ? '.not' : ''}.${method}(`, start)
    if (method === 'toMatch') expression(argument, at)
    else sentence(argument, at)
    out.emit(')')
  }

  type Shared = { given?: Line; model?: Line; checker?: Line }

  /** The Python of a clause, or the name of the constant that holds it once when the exercise shares it. */
  const sharedPython = (line: Line, shared: Shared) => {
    const name = (['given', 'model', 'checker'] as const).find((key) => shared[key] === line)
    if (name) out.emit(`$${name}`, line.start)
    else python(line)
  }

  /** A check of a Python exercise: what it checks, in words or as an expression, and what it knows. */
  const check = (line: Line, shared: Shared) => {
    if (line.rest === '')
      fail('Write what the check tells the student: `check The example`', line.start)
    return { key: () => sentence(line.rest, line.restStart), value: () => assertion(line, shared) }
  }

  const assertion = (line: Line, shared: Shared) => {
    const isMistakes = holds('mistake')
    const body = line.children.filter((l) => !checkKeywords.has(l.keyword) && !isMistakes(l))
    const subs = line.children.filter((l) => checkKeywords.has(l.keyword) || isMistakes(l))
    const first = body[0] ?? fail('Write what the check checks below it, indented', line.start)
    const sub = (keyword: string) => subs.find((l) => l.keyword === keyword)
    const given = sub('given') ?? shared.given
    const mistakes = subs.filter(isMistakes)
    const within = sub('within')
    const points = sub('points')
    const text = source.slice(first.start, first.end)
    const at = (part: string) => first.start + text.indexOf(part)
    const only = () => {
      if (body.length > 1) fail('A check checks one thing: write another `check`', body[1]!.start)
    }
    /** The settings of the check, those it can't take refused: mistakes written as Python, or as values. */
    const settings = (
      mistakesAs: 'python' | 'value' | 'none',
      allows: { given?: boolean; error?: boolean; points?: boolean },
    ) => {
      const parts: (() => void)[] = []
      if (given && allows.given)
        parts.push(() => (out.emit('given: '), sharedPython(given, shared)))
      else if (sub('given'))
        fail("This check runs the student's code alone: it takes no `given`", sub('given')!.start)
      for (const [line, key, allowed] of [
        [within, 'error', allows.error],
        [points, 'points', allows.points],
      ] as const) {
        if (!line) continue
        if (!allowed) fail(`This check takes no \`${line.keyword}\``, line.start)
        parts.push(() => {
          out.emit(`${key}: `, line.start)
          expression(clause(line).text, clause(line).start)
        })
      }
      if (mistakes.length > 0) {
        if (mistakesAs === 'none')
          fail(
            'This check knows no mistakes: write them as mistakes of the exercise, `mistake … when code …`',
            mistakes[0]!.start,
          )
        parts.push(() => {
          out.emit('mistakes: {\n')
          entries(mistakes, (mistake) => {
            if (mistake.keyword !== 'mistake')
              fail(`A check knows \`mistake\`, not \`${mistake.keyword}\``, mistake.start)
            const helper = /^from\s+([\s\S]+)$/.exec(mistake.rest)
            if (helper && mistake.children.length === 0)
              return {
                spread: () =>
                  expression(helper[1]!, mistake.restStart + mistake.rest.indexOf(helper[1]!)),
              }
            if (mistake.rest === '')
              fail(
                'Write what the coach says after `mistake`, then the wrong answer below it',
                mistake.start,
              )
            if (mistake.children.length === 0)
              fail('Write the wrong answer below it, as the right one is written', mistake.start)
            return {
              key: () => sentence(mistake.rest, mistake.restStart),
              value: () => {
                if (mistakesAs === 'python') python(mistake)
                else {
                  const below = mistake.children[0]!
                  expression(source.slice(below.start, lastLine(mistake).end), below.start)
                }
              },
            }
          })
          out.emit('}')
        })
      }
      if (parts.length === 0) return
      out.emit(', { ')
      parts.forEach((part, i) => {
        if (i > 0) out.emit(', ')
        part()
      })
      out.emit(' }')
    }
    /** The Python a comparison reads: after its words, below them, or else the exercise's `reference`. */
    const model = (inline: string | undefined, inlineAt: number) => {
      if (inline) pythonText(inline, inlineAt)
      else if (first.children.length > 0) {
        const begin = first.children[0]!.start - first.children[0]!.indent
        const template = pythonTemplate(
          source.slice(begin, lastLine(first).end),
          (message, offset) => fail(message, begin + offset),
        )
        expression(template.code, begin, false, template.toText)
      } else {
        const own = sub('reference') ?? shared.model
        if (!own)
          fail(
            'Write the Python it equals, after `equals` or below it, or the `reference` of the exercise',
            first.start,
          )
        sharedPython(own!, shared)
      }
    }

    if (/^(expect|code)\./.test(text)) {
      if (subs.length > 0)
        fail('A check written in TypeScript writes its settings itself', subs[0]!.start)
      const end = lastLine(body.at(-1)!).end
      expression(source.slice(first.start, end), first.start)
      return
    }
    if (/^code\s/.test(text)) {
      only()
      settings('none', {})
      codeCheck(source.slice(first.start, lastLine(first).end), first.start)
      return
    }
    let match: RegExpExecArray | null
    if ((match = /^(shows|prints)\s+([\s\S]+)$/.exec(text))) {
      only()
      out.emit(`expect.${match[1] === 'shows' ? 'toShow' : 'toPrint'}(`, first.start)
      expression(match[2]!, at(match[2]!))
      if (match[1] === 'shows') settings('value', { error: true })
      else settings('none', {})
      out.emit(')')
      return
    }
    if ((match = /^(output|result)(?:\s+of\s+(.+?))?\s+equals(?:\s+(.+))?$/.exec(text))) {
      only()
      out.emit('expect', first.start)
      if (match[2]) {
        out.emit('.with(')
        pythonText(match[2], at(match[2]))
        out.emit(')')
      }
      out.emit(`.${match[1]}().toEqualThatOf(`)
      model(match[3], match[3] ? first.start + text.lastIndexOf(match[3]) : 0)
      settings('python', { given: true, error: true })
      out.emit(')')
      return
    }
    if ((match = /^plots\s+(.+)\s+on\s+\[(.+)\]$/.exec(text))) {
      only()
      const bounds = splitTopLevel(match[2]!)
      if (bounds.length !== 2) fail('Write the interval as `[a, b]`', at(match[2]!))
      out.emit('expect.matplotlib.plot(', first.start)
      pythonText(match[1]!, at(match[1]!))
      const offset = at(match[2]!)
      for (const bound of bounds) {
        out.emit(', ')
        expression(bound.text, offset + bound.start)
      }
      settings('python', { error: true, points: true })
      out.emit(')')
      return
    }
    if ((match = /^axes\s+named(?:\s+(.+))?$/.exec(text))) {
      only()
      settings('none', {})
      out.emit('expect.matplotlib.axesNamed(', first.start)
      if (match[1]) expression(match[1], at(match[1]))
      out.emit(')')
      return
    }
    if ((match = /^([A-Za-z_]\w*)\s+exists$/.exec(text))) {
      only()
      settings('none', {})
      out.emit(`expect.function('${match[1]}').toExist()`, first.start)
      return
    }
    if ((match = /^(.+?)\s+(returns|raises|equals)(?:\s+(.+))?$/.exec(text))) {
      only()
      const [, call, verb, rest] = match as unknown as [string, string, string, string | undefined]
      out.emit('expect.with(', first.start)
      pythonText(call, first.start)
      out.emit(')')
      if (verb === 'returns') {
        if (!rest) fail('Write what it returns: `f(2) returns 4`', first.start)
        out.emit('.toReturn(')
        expression(rest!, at(rest!))
        settings('value', { error: true })
      } else if (verb === 'raises') {
        out.emit('.toRaise(')
        if (rest) out.emit(JSON.stringify(rest), at(rest))
        settings('none', {})
      } else {
        out.emit('.toEqual(')
        model(rest, rest ? at(rest) : 0)
        settings('python', { error: true })
      }
      out.emit(')')
      return
    }
    // Calls of a function, compared with the model's, or judged by the checker.
    // `prim(…)` is written in Python; `prim with NETWORK, 'A'` takes its arguments from values of the page.
    const calls = body.map((l) => ({
      line: l,
      match:
        /^([A-Za-z_]\w*)\(.*\)$/.exec(source.slice(l.start, l.end)) ??
        /^([A-Za-z_]\w*) with (.+)$/.exec(source.slice(l.start, l.end)),
    }))
    const name = calls[0]!.match?.[1]
    if (
      name &&
      calls.every((call) => call.match?.[1] === name && call.line.children.length === 0)
    ) {
      const model = sub('reference') ?? (sub('checker') ? undefined : shared.model)
      const checker = sub('checker') ?? (sub('reference') ? undefined : shared.checker)
      if (model && checker)
        fail(
          'The exercise has a `reference` and a `checker`: write in the check which one judges these calls',
          line.start,
        )
      if (!model && !checker)
        fail(
          'Write the `reference` these calls are compared with, or the `checker` that judges them',
          line.start,
        )
      out.emit(`expect.function('${name}').${model ? 'toBehaveLike' : 'toPass'}(`, first.start)
      sharedPython((model ?? checker)!, shared)
      out.emit(', [')
      for (const call of calls) {
        const values = call.match![2]
        if (values === undefined)
          pythonText(source.slice(call.line.start, call.line.end), call.line.start)
        else {
          out.emit('[')
          expression(values, call.line.start + call.match![0].length - values.length)
          out.emit(']')
        }
        out.emit(', ')
      }
      out.emit(']')
      if (model) settings('python', { given: true, error: true })
      else settings('none', {})
      out.emit(')')
      return
    }
    fail(
      'A check is calls of one function, `knapsack([1, 3], [1, 4], 3)` one per line or `knapsack with weights, values, 3` from values of the page, or `shows …`, `prints …`, `output equals …`, `result of f(2) equals …`, `f(2) returns …`, `f(0) raises ValueError`, `plots … on [a, b]`, `axes named`, `f exists`, `code calls …`, or TypeScript, `expect.…`',
      first.start,
    )
  }

  /** A frequent mistake read in the code of a Python exercise, or those of a helper, `mistake from dualMistakes`. */
  const codeMistake = (line: Line) => {
    if (line.keyword !== 'mistake')
      fail(`A Python exercise doesn't know \`${line.keyword}\` here`, line.start)
    const helpers = /^from\s+([\s\S]+)$/.exec(line.rest)
    if (helpers) {
      if (line.children.length > 0)
        fail(
          'Write the mistakes of a helper on their own: `mistake from dualMistakes`',
          line.children[0]!.start,
        )
      const names = splitTopLevel(helpers[1]!)
      const start = line.restStart + line.rest.indexOf(helpers[1]!)
      return {
        spread: () => {
          out.emit('{ ')
          for (const name of names) {
            out.emit('...')
            raw(name.text, start + name.start)
            out.emit('(code), ')
          }
          out.emit('}')
        },
      }
    }
    if (line.rest === '') fail('Write what the coach says after `mistake`', line.start)
    const when = line.children.find((l) => l.keyword === 'when')
    if (!when)
      fail('Write `when`, the check of the code that passes when it makes the mistake', line.start)
    for (const child of line.children)
      if (child !== when)
        fail(`A mistake of the code knows only \`when\`, not \`${child.keyword}\``, child.start)
    return {
      key: () => sentence(line.rest, line.restStart),
      value: () => codeCheck(clause(when!).text, clause(when!).start),
    }
  }

  /**
   * The props of a Python exercise (`PythonCode`): its code, written as Python,
   * its checks (`tests`), from `check` clauses and the `reference`, `checker` and `given` they share,
   * its frequent mistakes read in the code (`mistakes`), and, for an exercise of a page, its model answer.
   */
  const pythonProps = (lines: Line[], prop: Prop, exercise: boolean) => {
    const find = (keyword: string) => lines.find((l) => l.keyword === keyword)
    const shared = { given: find('given'), model: find('reference'), checker: find('checker') }
    const initial = find('initialCode')
    if (initial) prop('initialCode', initial, () => python(initial))
    for (const line of lines)
      if (holds('check')(line) && holds('mistake')(line))
        fail(`An \`${line.keyword}\` holds checks, or mistakes of the code, not both`, line.start)
    const checks = lines.filter(holds('check'))
    if (checks.length > 0)
      prop('tests', checks[0]!, () => {
        out.emit('(expect, code = expect.code) => {\n')
        locals.add('expect').add('code')
        for (const key of ['given', 'model', 'checker'] as const) {
          const line = shared[key]
          if (!line) continue
          out.emit(`const $${key} = `, line.start)
          python(line)
          out.emit('\n')
        }
        out.emit('return {\n')
        entries(checks, (line) => check(line, shared))
        locals.delete('expect')
        locals.delete('code')
        out.emit('}\n}')
      })
    else if (shared.model ?? shared.checker)
      fail(
        'A `reference` or a `checker` is what checks compare with: write the checks',
        (shared.model ?? shared.checker)!.start,
      )
    const mistakes = lines.filter(holds('mistake'))
    if (mistakes.length > 0)
      prop('mistakes', mistakes[0]!, () => {
        out.emit('(code) => ({\n')
        locals.add('code')
        entries(mistakes, codeMistake)
        locals.delete('code')
        out.emit('})')
      })
    const solution = find('solution')
    if (solution) {
      if (!exercise)
        fail(
          'A step is the same exercise on other data: write its model answer on the page, with its data',
          solution.start,
        )
      prop('solution', solution, () => {
        out.emit('{ code: ')
        python(solution)
        out.emit(' }')
      })
    }
  }

  /**
   * An exercise of a page, `exercise Knapsack from PythonCode`, written once with its props:
   * a component without props that gives the step, as a page writes it (`<Knapsack />`), which saves the same answers.
   * Its clauses are those of a derived step's data, without scope: they read the module and its own values.
   */
  const exercise = (block: Line) => {
    const match = /^(\w+)\s+from\s+([\w.]+)$/.exec(block.rest)
    if (!match)
      fail(
        'Write `exercise Knapsack from PythonCode`: its name, and the step it is',
        block.restStart,
      )
    const [, name, base] = match as unknown as [string, string, string]
    unscoped = true
    out.emit(`export const ${name} = () => {\n`, block.start)
    const definitions = block.children.flatMap((line) => readDefinition(source, line) ?? [])
    for (const value of definitions) {
      out.emit('const ', value.line.start)
      valueName(value).emit(' = ')
      expression(value.text, value.start)
      out.emit('\n')
    }
    out
      .emit('return (\n<')
      .emit(base, block.restStart + block.rest.lastIndexOf(base), true)
      .emit('\n')
    const prop: Prop = (prop, line, value) => {
      out.emit(prop, line.start, prop === line.keyword).emit('={')
      value()
      out.emit('}\n')
    }
    const props = block.children.filter((line) => !definitions.some((d) => d.line === line))
    for (const line of props.filter((l) => !pythonKeywords.has(l.keyword))) {
      if (line.keyword === 'id' || line.keyword === 'skill') {
        if (!skillId.test(line.rest))
          fail(
            `Write the ${line.keyword === 'id' ? "exercise's id, as its page saves it" : "skill's id"} as it is, \`${line.keyword} geometry/distance\``,
            line.restStart,
          )
        prop(line.keyword, line, () => out.emit(JSON.stringify(line.rest), line.restStart))
      } else prop(line.keyword, line, () => propValue(line))
    }
    pythonProps(
      props.filter((l) => pythonKeywords.has(l.keyword)),
      prop,
      true,
    )
    out.emit('/>\n)\n}\n')
    unscoped = false
  }

  /**
   * The data a derived step gives its base, a function of its own data:
   * each clause one of the base's props, an expression, or prose below it, as a prompt is,
   * after the step's values, which only these clauses read.
   * The names it reads from the module are checked against its data before it, once all are known.
   */
  const derivedData = (props: Line[], values: Definition[]) => {
    const outer = out
    out = new Builder()
    for (const value of values) declare(value.name, value.line.start)
    caseValues = values
    const prop: Prop = (name, line, value) => {
      // The prop's name as it is written, so that the editor describes the base's prop on hover.
      out.emit(name, line.start, name === line.keyword).emit(': ')
      value()
      out.emit(',\n')
    }
    withCaseValues(() => {
      out.emit('({\n')
      for (const line of props.filter((l) => !pythonKeywords.has(l.keyword)))
        prop(line.keyword, line, () => propValue(line))
      pythonProps(
        props.filter((l) => pythonKeywords.has(l.keyword)),
        prop,
        false,
      )
      out.emit('})')
    })
    caseValues = []
    const body = out
    out = outer
    out.emit('data: (scope) => {\n')
    checkModuleNames(() => out.emit('typeof scope'))
    out.emit('return ').append(body).emit('\n},\n')
  }

  /**
   * The migrations of a step's saved answers: a function, or `rename length to attempt, x to attemptX`,
   * inputs renamed in what the previous version saved.
   */
  const migrations = (lines: Line[]) => {
    if (lines.length === 0) return
    out.emit('migrations: [')
    for (const line of lines) {
      const { text, start } = clause(line)
      const rename = /^rename\s+([\s\S]+)$/.exec(text)
      if (rename) {
        const pairs = rename[1]!.split(',').map((pair) => {
          const names = /^\s*(\w+)\s+to\s+(\w+)\s*$/.exec(pair)
          if (!names) fail('Write `rename length to attempt`, pairs apart by commas', start)
          return [names![1]!, names![2]!] as const
        })
        out.emit(
          `({ data, state: { ${pairs.map(([from]) => from).join(', ')}, ...state } }) => ({ data, state: { ...state, ${pairs.map(([from, to]) => `${to}: ${from}`).join(', ')} } })`,
          line.start,
        )
      } else raw(text, start)
      out.emit(', ')
    }
    out.emit('],\n')
  }

  /**
   * A fragment that declares the scope it reads, `fragment backToTheorem: Triangle`:
   * one that other files use, or that asks a step which uses it, as TypeScript can't type a step that reads itself.
   * `as triangle` names its scope whole, as a step its data. A fragment without a type is copied where it is used instead.
   * The chain it receives bears its name, so that its name, hovered, shows what it can read.
   */
  const fragment = (block: Line) => {
    for (const child of block.children)
      if (!chainKeywords.has(child.keyword))
        fail(`A fragment holds steps, not \`${child.keyword}\``, child.start)
    if (copiedFragments.has(block.rest)) return
    const match = /^(\w+)\s*:\s*([\s\S]+)$/.exec(block.rest)
    if (!match)
      fail(
        'Write `fragment name`, or `fragment name: Scope` when another file uses it',
        block.restStart,
      )
    const [, name, typeText] = match as unknown as [string, string, string]
    const typeStart = block.restStart + block.rest.indexOf(typeText, name.length)
    const aliased = /\s+as\s+([a-z_]\w*)\s*$/.exec(typeText)
    const type = aliased ? typeText.slice(0, aliased.index) : typeText
    const scopeType = () => raw(type, typeStart)
    out.emit(`export const ${name}: $Fragment<$Expanded<`, block.start)
    scopeType()
    out.emit('>> = (').emit(name, block.restStart, true).emit(') => ')
    moduleReads = new Map()
    alias = aliased?.[1]
    aliasAt = aliased ? typeStart + aliased.index + aliased[0].indexOf(aliased[1]!, 2) : -1
    if (alias) noteModuleRead(alias, aliasAt)
    chain(block.children, name)
    out.emit('\n')
    checkModuleNames(scopeType)
    alias = undefined
    moduleReads = undefined
  }

  for (const line of lines)
    if (line.keyword === 'fragment' && /^\w+$/.test(line.rest)) copiedFragments.set(line.rest, line)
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

  for (const line of lines) {
    if (line.keyword === 'step') step(line)
    else if (line.keyword === 'fragment') fragment(line)
    else if (line.keyword === 'exercise') exercise(line)
    else if (line.keyword !== 'text')
      out.emit(source.slice(line.start, lastLine(line).end), line.start, true).emit('\n')
  }
  for (const [name, fragment] of copiedFragments)
    if (!usedFragments.has(name))
      report(new StepError(`\`${name}\` is used by nothing: remove it`, fragment.restStart))
  for (const [name, text] of sharedTexts)
    if (!usedTexts.has(name))
      report(new StepError(`\`${name}\` is said by nothing: remove it`, text.line.restStart))
  refuseCycles(asks, fail)
  return out
}

/** The names of a step's inputs, from `inputs { length: 'exact' }`, which values read to be computed once it is answered. */
function readInputNames(
  code: string,
  start: number,
  fail: (message: string, offset: number) => never,
) {
  const file = ts.createSourceFile('x.ts', `(${code}\n)`, ts.ScriptTarget.Latest, true)
  const statement = file.statements[0]
  const literal =
    statement &&
    ts.isExpressionStatement(statement) &&
    ts.isParenthesizedExpression(statement.expression)
      ? statement.expression.expression
      : undefined
  if (!literal || !ts.isObjectLiteralExpression(literal))
    fail(
      'Write the inputs as `{ name: schema }`, which tells the values that read the answer',
      start,
    )
  return literal.properties.flatMap((property) =>
    property.name && (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))
      ? [property.name.text]
      : [],
  )
}

/** The operators whose operands a test decides on: a promise there would read as true, or never equal. */
const testOperators = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken,
  ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsEqualsToken,
  ts.SyntaxKind.EqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsToken,
  ts.SyntaxKind.LessThanToken,
  ts.SyntaxKind.LessThanEqualsToken,
  ts.SyntaxKind.GreaterThanToken,
  ts.SyntaxKind.GreaterThanEqualsToken,
])

/**
 * A test with `await` before each call it decides on, as the operand of `!`, `&&`, `===`, `?:`…,
 * so that a teacher writes `when !atLow.isEqual(0) && attempt.isEqual(atHigh)`: a check may ask SymAPI.
 * Awaiting a value already there changes nothing; a pending value used otherwise, TypeScript reports.
 */
function awaitOperands(code: string) {
  const file = ts.createSourceFile('x.ts', `(${code}\n)`, ts.ScriptTarget.Latest, true)
  const inserts: { at: number; text: string }[] = []
  const wrap = (node: ts.Expression) => {
    let inner: ts.Expression = node
    while (ts.isParenthesizedExpression(inner)) inner = inner.expression
    if (!ts.isCallExpression(inner)) return
    // Through Promise.resolve: `await` on a value already there makes TypeScript suggest it has no effect.
    inserts.push(
      { at: node.getStart(file) - 1, text: '(await Promise.resolve(' },
      { at: node.end - 1, text: '))' },
    )
  }
  const visit = (node: ts.Node): void => {
    if (ts.isFunctionLike(node)) return
    if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken)
      wrap(node.operand)
    if (ts.isBinaryExpression(node) && testOperators.has(node.operatorToken.kind)) {
      wrap(node.left)
      wrap(node.right)
    }
    if (ts.isConditionalExpression(node)) wrap(node.condition)
    ts.forEachChild(node, visit)
  }
  visit(file)
  inserts.sort((a, b) => a.at - b.at || (a.text === '))' ? -1 : 1))
  let result = ''
  const original: number[] = []
  let from = 0
  for (const insert of [...inserts, { at: code.length, text: '' }]) {
    for (let k = from; k < insert.at; k++) {
      original.push(k)
      result += code.charAt(k)
    }
    for (const _ of insert.text) original.push(insert.at)
    result += insert.text
    from = insert.at
  }
  original.push(code.length)
  return {
    code: result,
    /** An offset in the test as written, from one in the test with its awaits. */
    toOriginal: (offset: number) => original[offset] ?? code.length,
  }
}

/** Whether an expression awaits, outside any function of its own: its function is then `async`. */
function awaits(code: string) {
  const file = ts.createSourceFile('x.ts', `(${code}\n)`, ts.ScriptTarget.Latest, true)
  const visit = (node: ts.Node): boolean =>
    ts.isAwaitExpression(node) ||
    (!ts.isFunctionLike(node) && (ts.forEachChild(node, visit) ?? false))
  return visit(file)
}

/** The names a module declares or imports, which its expressions read as they are rather than from the scope. */
function findDeclarations(code: string) {
  const names = new Set<string>()
  const file = ts.createSourceFile('x.tsx', code, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX)
  const bind = (name: ts.BindingName) => {
    if (ts.isIdentifier(name)) names.add(name.text)
    else
      for (const element of name.elements) if (!ts.isOmittedExpression(element)) bind(element.name)
  }
  for (const statement of file.statements) {
    if (ts.isImportDeclaration(statement)) {
      const clause = statement.importClause
      if (clause?.name) names.add(clause.name.text)
      const bindings = clause?.namedBindings
      if (bindings && ts.isNamespaceImport(bindings)) names.add(bindings.name.text)
      if (bindings && ts.isNamedImports(bindings))
        for (const element of bindings.elements) names.add(element.name.text)
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) bind(declaration.name)
    } else if (
      (ts.isFunctionDeclaration(statement) ||
        ts.isClassDeclaration(statement) ||
        ts.isEnumDeclaration(statement)) &&
      statement.name
    )
      names.add(statement.name.text)
  }
  return names
}

type Ask = { from: string; to: string; offset: number }

/**
 * Refuses a step that asks itself in its feedback, directly or through other steps of the file:
 * TypeScript would lose its type, which its initializer would read.
 * A fragment, whose scope is declared, breaks the cycle.
 */
function refuseCycles(asks: Ask[], fail: (message: string, offset: number) => never) {
  const steps = new Set(asks.map((ask) => ask.from))
  const visit = (step: string, path: Ask[]): void => {
    for (const ask of asks.filter((a) => a.from === step && steps.has(a.to))) {
      const cycle = [...path, ask]
      if (cycle[0]!.from === ask.to)
        fail(
          `${cycle.map((a) => a.from).join(' asks ')} asks ${ask.to}: ask it through a fragment that names its scope's type, \`fragment name: Scope\`, or TypeScript loses its type`,
          cycle[0]!.offset,
        )
      if (!path.some((a) => a.from === ask.to)) visit(ask.to, cycle)
    }
  }
  for (const step of steps) visit(step, [])
}

/**
 * An expression whose string literals hold their text as it is written, a backslash a backslash,
 * as JavaScript writes them: `'\\frac{1}{x}'` becomes `'\\\\frac{1}{x}'`.
 */
type Property = { name: string; text: string; start: number }

/** The properties of an object literal, `{ names: 'AC', attempt: '5' }`, each at its offset in `code`, or `undefined`. */
function listProperties(code: string): Property[] | undefined {
  const file = ts.createSourceFile('object.ts', `(${code})`, ts.ScriptTarget.Latest, true)
  const statement = file.statements[0]
  const expression =
    statement &&
    ts.isExpressionStatement(statement) &&
    ts.isParenthesizedExpression(statement.expression)
      ? statement.expression.expression
      : undefined
  if (!expression || !ts.isObjectLiteralExpression(expression)) return undefined
  return expression.properties.map((property) => {
    const start = property.getStart(file) - 1
    const name =
      property.name && !ts.isComputedPropertyName(property.name) ? property.name.getText(file) : ''
    return { name, text: code.slice(start, property.end - 1), start }
  })
}

function writeStringsAsWritten(code: string) {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, code)
  const doubled: number[] = []
  for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
    if (token !== ts.SyntaxKind.StringLiteral) continue
    const from = scanner.getTokenStart()
    const literal = code.slice(from, scanner.getTokenEnd())
    for (let i = 1; i < literal.length - 1; i++) if (literal[i] === '\\') doubled.push(from + i)
  }
  let result = ''
  const inserted: number[] = []
  let last = 0
  for (const at of doubled) {
    result += code.slice(last, at)
    inserted.push(result.length)
    result += '\\'
    last = at
  }
  result += code.slice(last)
  const toInput = (offset: number) => {
    let before = 0
    for (const at of inserted) {
      if (offset === at) return undefined
      if (offset > at) before++
    }
    return offset - before
  }
  return { code: result, toInput }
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
