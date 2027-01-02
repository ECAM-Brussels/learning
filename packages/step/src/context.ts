import { awaitOperands, awaits, type Definition, writeStringsAsWritten } from './code'
import { Builder } from './map'
import { writeValues } from './operators'
import { clauseText, lastLine, type Line, StepError } from './parse'
import { listProperties, type UnitMistake, writeTyped } from './quantities'
import { readScope, readWrittenScope } from './scope'

/** What the compiler knows of the block it compiles, a step, a fragment or an exercise: each starts with its own. */
function createBlockState() {
  return {
    /** The names the block reads from its module, and where first: each is checked against its scope. */
    moduleReads: undefined as Map<string, number> | undefined,
    /** What the step reads of its scope, and where. */
    scopeReads: [] as { name: string; offset: number }[],
    /** The values the step defines, each with the lines that may read it. */
    stepValues: [] as { name: string; offset: number; region: [number, number] }[],
    /** The helpers that make a mistake, which read their scope as their types say (`checkRead`), each called with `call` when the compiler adds a call. */
    readers: [] as { text: string; start: number; call?: string }[],
    /** Where the texts the step copies are written: what they read, the step reads. */
    copiedRegions: [] as [number, number][],
    /** The name the step gives its data, `data PythagorasData as triangle`, which reads its whole scope, and where. */
    alias: undefined as string | undefined,
    aliasAt: -1,
    /**
     * Whether expressions and prose read the module only, as in an `exercise`, which has no scope:
     * its names are the module's and its own values', which TypeScript checks.
     */
    unscoped: false,
    /** The values of the case being compiled, such as a mistake's `target = at('…')`, which its texts read too. */
    caseValues: [] as Definition[],
    /** The answer's line of the step, from which its final question is written. */
    attemptLine: undefined as Line | undefined,
    /** The step's name, which its feedback may ask about other data. */
    currentStep: undefined as string | undefined,
    /** The names of the step's inputs, which tell an example's answer from its data. */
    inputNames: undefined as Set<string> | undefined,
    /**
     * The `exampleData` of the feedback: the data of its examples that write none of their own,
     * only the student's answer; one that writes some writes them all.
     */
    given: undefined as { name: string; text: string; start: number }[] | undefined,
    /** The branch whose condition's values are being bound, which may read the names they bind. */
    bindingCase: undefined as Line | undefined,
    /** Whether the grade gives a verdict for each input, `grade { alpha: …, beta: … }`, which each answer's line marks. */
    marksEach: false,
  }
}

/**
 * The compilation of a `.step` file: the code written so far (`out`), what each block reads and defines (`block`),
 * and what every part of the compiler writes with: expressions that read the scope, values, checks of names.
 */
export function createContext(
  source: string,
  out: Builder,
  known: Set<string>,
  report: (error: StepError) => void,
  lang: string,
) {
  const c = {
    out,
    block: createBlockState(),
    /** The names that the code the compiler writes binds, such as the `expect` of a Python exercise's checks. */
    locals: new Set<string>(),
    /** Starts a block, a step, a fragment or an exercise, with nothing of the one before. */
    startBlock: () => {
      c.block = createBlockState()
    },
  }

  const fail = (message: string, offset: number): never => {
    throw new StepError(message, offset)
  }

  const noteModuleRead = (name: string, offset: number) => {
    if (c.block.moduleReads && !name.startsWith('$') && !c.block.moduleReads.has(name))
      c.block.moduleReads.set(name, offset)
  }
  /** Emits the check that no name read from the module is also one of `scope`'s (`checkModuleName`). */
  const checkModuleNames = (scopeType: () => void) => {
    for (const [name, offset] of c.block.moduleReads ?? []) {
      c.out.emit(name === c.block.alias ? '$checkAlias<' : `$checkModuleName<`)
      scopeType()
      c.out.emit('>()(').emit(`'${name}'`, offset).emit(')\n')
    }
  }

  const noteValue = (name: string, offset: number, region: Line) =>
    c.block.stepValues.push({ name, offset, region: [region.start, lastLine(region).end] })

  /**
   * Refuses the values of the step that nothing reads: when it uses mistakes that helpers make,
   * TypeScript checks that one of them reads it, after the step.
   */
  const refuseUnread = () => {
    const unread = c.block.stepValues.filter(
      (value) =>
        !c.block.scopeReads.some(
          (read) =>
            read.name === value.name &&
            read.offset !== value.offset &&
            ((read.offset >= value.region[0] && read.offset <= value.region[1]) ||
              c.block.copiedRegions.some(([from, to]) => read.offset >= from && read.offset <= to)),
        ),
    )
    if (unread.length === 0) return
    if (c.block.readers.length === 0) {
      for (const value of unread)
        report(new StepError(`\`${value.name}\` is read by nothing: remove it`, value.offset))
      return
    }
    c.out.emit(`void (() => {\nconst read = $checkRead([`)
    const distinct = c.block.readers.filter(
      (r, i) => c.block.readers.findIndex((o) => o.text === r.text && o.call === r.call) === i,
    )
    for (const reader of distinct) {
      raw(reader.text, reader.start).emit(`${reader.call ?? ''}, `)
    }
    c.out.emit('])\n')
    for (const value of unread)
      c.out.emit('read(').emit(`'${value.name}'`, value.offset).emit(')\n')
    c.out.emit('})\n')
  }

  /** The names that every step defines or binds, which mustn't be the module's: it would read them instead. */
  const declare = (name: string, offset: number) => {
    if (name === c.block.alias && offset !== c.block.aliasAt)
      fail(`\`${name}\` is the name the step gives its data: rename this value`, offset)
    if (known.has(name))
      fail(
        `\`${name}\` names a value of the step and one of the module, which the step would read instead: rename one`,
        offset,
      )
  }

  /** Reports the units that no quantity can be in, `3 kms`, each where the file writes it. */
  const reportUnits = (mistakes: UnitMistake[], toSource: (at: number) => number | undefined) => {
    for (const { message, at } of mistakes) report(new StepError(message, toSource(at) ?? 0))
  }

  /**
   * An expression as it is written, its free names reading nothing: a schema, an example.
   * Its formulas and quantities are values as a student types them, their LaTeX.
   */
  const raw = (text: string, start: number) => {
    const typed = writeTyped(text)
    if (typed.code === text) return c.out.emit(text, start, true)
    reportUnits(typed.mistakes, (at) => start + at)
    return c.out.emitMapped(typed.code, (offset) => {
      const at = typed.toInput(offset)
      return at === undefined ? undefined : start + at
    })
  }

  /** Keeps an expression of the file for `lintStep`, once, though a shared text is compiled wherever it is said. */
  const noteExpression = (text: string, start: number) => {
    if (!out.expressions.some((other) => other.start === start))
      out.expressions.push({ text, start })
  }

  const readScopeOf = (code: string) =>
    readScope(
      code,
      c.locals.size === 0 ? known : new Set([...known, ...c.locals]),
      'scope',
      c.block.alias,
    )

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
    // One that the compiler writes itself, as Python's, isn't the file's.
    if (text === source.slice(start, start + text.length)) noteExpression(text, start)
    const values = writeValues(text)
    reportUnits(values.mistakes, (at) => start + (toText(at) ?? 0))
    const awaited = test
      ? awaitOperands(values.code)
      : { code: values.code, toOriginal: (offset: number) => offset }
    const toSource = (offset: number) => {
      const written = values.toInput(awaited.toOriginal(offset))
      const at = written === undefined ? undefined : toText(written)
      return at === undefined ? undefined : start + at
    }
    if (c.block.unscoped) {
      c.out.emitMapped(awaited.code, toSource)
      return
    }
    const scoped = readScopeOf(awaited.code)
    for (const read of scoped.reads) {
      const at = toSource(read.at)
      if (at === undefined || c.locals.has(read.name)) continue
      if (read.module) noteModuleRead(read.name, at)
      else c.block.scopeReads.push({ name: read.name, offset: at })
    }
    c.out.emitMapped(scoped.code, (offset) => {
      const input = scoped.toInput(offset)
      return input === undefined ? undefined : toSource(input)
    })
  }

  /** Whether an expression awaits, or a test does for its operands: its function is then `async`. */
  const isAsync = (text: string, test = false) => {
    const { code } = writeValues(text)
    return awaits(test ? awaitOperands(code).code : code)
  }

  /** A function of the scope that gives an expression, or decides a test, which awaits its operands. */
  const scopeFunction = (text: string, start: number, test = false) => {
    c.out.emit(isAsync(text, test) ? 'async (scope) => (' : '(scope) => (', start)
    expression(text, start, test)
    // Mapped as the bracket that opens it: TypeScript reports a field missing about the whole, `({ f })`.
    c.out.emit(')', start + Math.max(0, text.length - 1))
  }

  /** Writes `body`, a function's of the scope, with the case's values added to its scope, each reading those before it. */
  const withCaseValues = (body: () => void) => {
    for (const _ of c.block.caseValues) c.out.emit('((scope) => ')
    body()
    for (const value of c.block.caseValues.toReversed()) {
      c.out.emit(')($flatScope(', value.line.start)
      if (value.write) value.write()
      else {
        c.out.emit('{ ')
        valueName(value).emit(': ')
        expression(value.text, value.start)
        c.out.emit(' }')
      }
      c.out.emit(', scope))')
    }
  }

  /** The values a text reads, and those they read in turn, in the order the step computes them. */
  const listNeeded = (values: Definition[], text: string) => {
    const needed = new Set<string>()
    const need = (name: string) => {
      const value = values.find((d) => d.name === name)
      if (!value || needed.has(name)) return
      needed.add(name)
      for (const read of readWrittenScope(value.text, known).names) need(read)
    }
    for (const value of values) if (new RegExp(`\\b${value.name}\\b`).test(text)) need(value.name)
    return values.filter((value) => needed.has(value.name))
  }

  const clause = (line: Line) => clauseText(source, line)

  /** `each x in list`, or `each [name, value] in Object.entries(vars)`: what it names, and its list. */
  const readEach = (line: Line) => {
    const match = /^(\w+|\[\s*\w+(?:\s*,\s*\w+)*\s*\])\s+in\s+(\S[\s\S]*)$/.exec(line.rest)
    if (!match) fail('Write `each x in list`, then its lines below it', line.restStart)
    const [, pattern, list] = match as unknown as [string, string, string]
    const names = pattern.match(/\w+/g)!
    for (const name of names) declare(name, line.restStart + line.rest.indexOf(name))
    const start = line.restStart + line.rest.indexOf(list, pattern.length)
    return { pattern, names, list: { text: list, start } }
  }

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

  /** The properties of the object a clause gives, `{ a: 1, b: 4 }`, each where it is written. */
  const readObject = (line: Line, { text, start } = clause(line)) => {
    const properties = listProperties(text)
    if (!properties) return fail(`Write \`${line.keyword} { … }\`, an object`, start)
    return properties.map((property) => ({ ...property, start: start + property.start }))
  }

  /** A value's name as the file writes it, so that the editor gives its type on hover. */
  const valueName = (value: Definition) =>
    source.startsWith(value.name, value.line.start)
      ? c.out.emit(value.name, value.line.start, true)
      : c.out.emit(value.name)

  /**
   * A value of the step, computed before the answer or once it is given.
   * Its checks are awaited as a test's are, so that `right = a.isEqual(b) && c.isEqual(d)` waits for both.
   */
  const computed = (value: Definition, moment: 'asked' | 'answered') => {
    c.out.emit(`.${moment}('${value.name}', `, value.line.start)
    c.out.emit(
      isAsync(value.text, true) ? 'async (scope) => {\nconst ' : '(scope) => {\nconst ',
      value.start,
    )
    valueName(value).emit(' = ')
    expression(value.text, value.start, true)
    c.out.emit(`\nreturn ${value.name}\n})`)
  }

  return Object.assign(c, {
    source,
    known,
    report,
    lang,
    fail,
    noteModuleRead,
    checkModuleNames,
    noteValue,
    refuseUnread,
    declare,
    raw,
    reportUnits,
    readScopeOf,
    expression,
    noteExpression,
    isAsync,
    scopeFunction,
    withCaseValues,
    listNeeded,
    clause,
    readEach,
    emitWritten,
    readObject,
    valueName,
    computed,
  })
}

export type Context = ReturnType<typeof createContext>
