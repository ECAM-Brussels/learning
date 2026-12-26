import ts from 'typescript'
import { Builder } from './map'
import { clauseText, lastLine, type Line, parseLines, StepError } from './parse'
import { readScope } from './scope'
import { checkProse, findTagEnd, ProseError, proseToJsx, readValue } from './text'

/**
 * What the generated code imports, each under a name of its own that no `.step` file can take:
 * one by one, as the scope check of a course's code asks (`scripts/content-safety.ts`).
 */
const imports = {
  '@learning/core': [
    'checkModuleName',
    'checkRead',
    'createDerivedStep',
    'createStep',
    'feedback',
    'flatScope',
    'type Fragment',
    'tex',
  ],
  '@learning/components': ['Attempt'],
}
const imported = Object.values(imports).flatMap((names) =>
  names.map((name) => `$${name.replace(/^type /, '')}`),
)

const chainKeywords = new Set(['say', 'show', 'ask', 'again', 'use', 'move', 'each', 'choose'])

/** A line that defines a value, `name = expression`, which no keyword starts. */
type Definition = { line: Line; name: string; text: string; start: number }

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
 */
export function compileStep(
  source: string,
  file: string,
  report = (error: StepError): void => {
    throw error
  },
): Builder {
  const lines = parseLines(source)
  let out = new Builder()
  const verbatim = lines.filter((line) => line.keyword !== 'step' && line.keyword !== 'fragment')
  const known = findDeclarations(
    verbatim.map((line) => source.slice(line.start, lastLine(line).end)).join('\n'),
  )
  for (const line of lines)
    if (line.keyword === 'step' || line.keyword === 'fragment')
      known.add(/^\w+/.exec(line.rest)?.[0] ?? '')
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
      out.emit(`$checkModuleName<`)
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
            read.offset >= value.region[0] &&
            read.offset <= value.region[1],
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
    if (known.has(name))
      fail(
        `\`${name}\` names a value of the step and one of the module, which the step would read instead: rename one`,
        offset,
      )
  }

  /** An expression as it is written, its free names reading nothing: a schema, an example. */
  const raw = (text: string, start: number) => out.emit(text, start, true)

  /** An expression whose free names read `scope`. */
  const expression = (text: string, start: number, test = false) => {
    const awaited = test
      ? awaitOperands(text)
      : { code: text, toOriginal: (offset: number) => offset }
    const scoped = readScope(awaited.code, known)
    for (const read of scoped.reads)
      if (read.module) noteModuleRead(read.name, start + awaited.toOriginal(read.at))
      else scopeReads.push({ name: read.name, offset: start + awaited.toOriginal(read.at) })
    out.emitMapped(scoped.code, (offset) => {
      const input = scoped.toInput(offset)
      return input === undefined ? undefined : start + awaited.toOriginal(input)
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
  const prose = (text: string, start: number, as: 'fragment' | 'children' = 'fragment') => {
    let jsx: Builder
    try {
      jsx = proseToJsx(text, `$tex`, (error) =>
        report(new StepError(error.message, start + error.offset)),
      )
    } catch (error) {
      if (error instanceof ProseError) fail(error.message, start + error.offset)
      throw error
    }
    for (const issue of checkProse(text)) report(new StepError(issue.message, start + issue.offset))
    const scoped = readScope(`<>${jsx.code}</>`, known)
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
      out.emit(`)($flatScope({ `, value.line.start)
      valueName(value).emit(': ')
      expression(value.text, value.start)
      out.emit(' }, scope))')
    }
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

  /** What the coach says, a function of the scope: the clause's text, or the lines that `if` chooses below it. */
  const textFunction = (line: Line) => {
    if (line.rest !== '' || line.children[0]?.keyword !== 'if') {
      const { text, start } = clause(line)
      proseFunction(text, start)
      return
    }
    out.emit('(scope) => ', line.start)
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
   * The `given` of the feedback being compiled: the data of its examples that write none of their own,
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
  const chain = (lines: Line[], g: string, bindings: Line[] = []) => {
    out.emit(g)
    for (const line of bindings) bind(line)
    for (const line of lines) {
      if (!chainKeywords.has(line.keyword)) continue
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
        case 'use':
          if (currentStep) readers.push({ text, start })
          out.emit('.use(', line.start).emit(text, start, true).emit(')')
          break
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
        case 'choose':
          out.emit('.choose([', line.start)
          for (const branch of line.children) {
            if (branch.keyword !== 'branch') fail('A `choose` holds `branch` blocks', branch.start)
            out.emit(`{ name: '${branch.rest}', `, branch.start)
            whenClause(branch.children, true)
            bindingCase = branch
            out.emit('steps: (b) => ')
            chain(branch.children, 'b', findBindings(branch.children))
            out.emit(' }, ')
          }
          out.emit('])')
          break
      }
    }
  }

  /**
   * A `when` of a guide or a branch that names a value, which the case holds for when it exists (neither null nor false),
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

  /** The `when` lines of a guide or a branch that name a value (`readBinding`). */
  const findBindings = (lines: Line[]) =>
    lines.filter((line) => line.keyword === 'when' && readBinding(line))

  /**
   * The `possible if` and `when` of a case, as functions of the scope: its `when` lines must all hold.
   * In a guide or a branch (`binds`), those that name a value are steps of its chain instead (`findBindings`).
   */
  const whenClause = (lines: Line[], binds: boolean) => {
    for (const keyword of ['possible if', 'when']) {
      const found = lines.filter((l) => l.keyword === keyword && !(binds && readBinding(l)))
      if (keyword === 'when' && !binds)
        for (const line of found)
          if (/^[A-Za-z_]\w*\s*=(?!=)/.test(clause(line).text))
            fail('Only a guide or a branch names a value in its `when`', line.start)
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
        // Each line may be pending: `&&` would take a promise for true.
        if (several) out.emit('(await (')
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
   * A case of the feedback, its scaffold the chain its block holds:
   * what the case says itself (`keywords`, such as a mistake's `tell again`) is never a step of it.
   * `mistake from distanceMistakes(…)` adds the mistakes that several steps share, as they are written;
   * with clauses below it, `mistake from distance.lengths` is one of them, with those clauses added,
   * such as its examples for this step.
   */
  /** The values computed from the answer, by the step or its feedback, which a mistake's `when` can't read. */
  let answeredValues = new Set<string>()

  /**
   * Refuses a mistake's `possible if` or `when` that reads a value computed from the answer:
   * a mistake is also tried on the right answer, to leave out one that gives it, and such a value would be the student's.
   */
  const refuseAnsweredValues = (lines: Line[]) => {
    for (const line of lines) {
      if (line.keyword !== 'when' && line.keyword !== 'possible if') continue
      const { text, start } = clause(line)
      for (const read of readScope(text, known).reads)
        if (!read.module && answeredValues.has(read.name))
          fail(
            `A mistake's \`${line.keyword}\` can't read \`${read.name}\`, computed from the answer: the mistake is also tried on the right answer. Write its expression here`,
            start + read.at,
          )
    }
  }

  /** The `scaffold` of the feedback being compiled. */
  let scaffold: Line | undefined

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
    if (line.keyword === 'mistake') refuseAnsweredValues(line.children)
    whenClause(line.children, binds)
    const defined = line.children.flatMap((l) => readDefinition(source, l) ?? [])
    for (const value of defined) {
      declare(value.name, value.line.start)
      noteValue(value.name, value.line.start, line)
    }
    const values = named
      ? [
          { line, name: 'name', text: `'${named[1]}' as const`, start: line.restStart - 1 },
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
      // Only a chain's first step waits for a value: the case's name is read where each value is computed.
      caseValues = values.length > defined.length ? [values[0]!] : []
      for (const value of defined) {
        out.emit(`.on('${value.name}', `, value.line.start)
        out.emit(awaits(value.text) ? 'async (scope) => ' : '(scope) => ', value.start)
        withCaseValues(() => {
          out.emit('(')
          expression(value.text, value.start)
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

  const feedback = (block: Line) => {
    const lines = block.children
    scaffold = undefined
    const shared = lines.find((l) => l.keyword === 'given')
    if (shared && !inputNames)
      fail("A derived step's examples write their data: its inputs are its base's", shared.start)
    given = shared && readObject(shared)
    out.emit(`feedback: $feedback({\n`, block.start)
    const values = lines.flatMap((line) => readDefinition(source, line) ?? [])
    for (const value of values) {
      declare(value.name, value.line.start)
      noteValue(value.name, value.line.start, block)
      answeredValues.add(value.name)
    }
    if (values.length > 0) {
      out.emit('compute: (v) => v')
      for (const value of values) computed(value, 'answered')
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
        (/^(?:[\w-]+\s+)?from\s/.test(l.rest) || l.children.some((c) => c.keyword === 'choice')),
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
      ['mistake', 'mistakes', ['tell', 'tell again', 'hint', 'choice', 'tip']],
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
    for (const line of lines)
      if (
        !['answer', 'accept', 'given', 'ask', 'scaffold', 'explain', 'mistake', 'guide'].includes(
          line.keyword,
        ) &&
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

  const computed = (value: Definition, moment: 'asked' | 'answered') => {
    out.emit(`.${moment}('${value.name}', `, value.line.start)
    out.emit(
      awaits(value.text) ? 'async (scope) => {\nconst ' : '(scope) => {\nconst ',
      value.start,
    )
    valueName(value).emit(' = ')
    expression(value.text, value.start)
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
        prose(clause(line).text, clause(line).start, 'children')
        out.emit(`</$Attempt>\n`)
      } else if (line.keyword.startsWith('<')) {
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
          !lines[i + 1]!.keyword.startsWith('<') &&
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
    const lines = block.children
    const definitions = lines.flatMap((line) => readDefinition(source, line) ?? [])
    stepValues = definitions.map((value) => ({
      name: value.name,
      offset: value.line.start,
      region: [block.start, lastLine(block).end],
    }))
    const isDefinition = (line: Line) => definitions.some((d) => d.line === line)
    const own = base
      ? ['name', 'skill', 'data', 'feedback', 'migration']
      : ['name', 'skill', 'data', 'inputs', 'options', 'prompt', 'grade', 'feedback', 'migration']
    if (!base)
      for (const line of lines)
        if (!own.includes(line.keyword) && !isDefinition(line))
          fail(`A step doesn't know \`${line.keyword}\``, line.start)
    const find = (keyword: string) => lines.find((l) => l.keyword === keyword && !isDefinition(l))
    const data = find('data') ?? fail('A step has `data`', block.start)
    if (base) {
      inputNames = undefined
      out.emit(`export const ${name} = $createDerivedStep(`, block.start)
      out.emit(base, block.restStart + block.rest.lastIndexOf(base), true).emit(', {\n')
      out.emit('schema: ', data.start)
      raw(clause(data).text, clause(data).start)
      out.emit(',\n')
    } else {
      const inputs = find('inputs') ?? fail('A step has `inputs`', block.start)
      inputNames = new Set(listProperties(clause(inputs).text)?.map((p) => p.name))
      out.emit(`export const ${name} = $createStep({\n`, block.start)
      out.emit('schema: { data: ', data.start)
      raw(clause(data).text, clause(data).start)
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
          if (moment === 'answered') {
            answered.add(value.name)
            answeredValues.add(value.name)
          }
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
    if (feedbackBlock) feedback(feedbackBlock)
    attemptLine = undefined
    migrations(lines.filter((l) => l.keyword === 'migration'))
    if (grade) {
      // Last, once every name the step reads from its module is known, to check them against its whole scope.
      for (const read of readScope(clause(grade).text, known).reads)
        if (read.module) noteModuleRead(read.name, clause(grade).start + read.at)
      out.emit(
        `grade: ${awaits(awaitOperands(clause(grade).text).code) ? 'async ' : ''}(ctx) => {\nconst scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)\n`,
        grade.start,
      )
      checkModuleNames(() => out.emit('typeof scope'))
      // In parentheses: a grade written below its keyword would otherwise return nothing, after `return` and a line break.
      out.emit('return (')
      expression(clause(grade).text, clause(grade).start, true)
      out.emit('\n)\n},\n')
    }
    out.emit('})\n')
    refuseUnread()
    moduleReads = undefined
    currentStep = undefined
    answeredValues = new Set()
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
    withCaseValues(() => {
      out.emit('({\n')
      for (const line of props) {
        // The prop's name as it is written, so that the editor describes the base's prop on hover.
        out.emit(line.keyword, line.start, true).emit(': ')
        // Prose below the clause, unless it opens an expression there: `choices` then `{` on the next line.
        const below = line.children[0]
        if (
          line.rest === '' &&
          below &&
          !/^[[{(]/.test(source.slice(below.start, below.start + 1))
        ) {
          out.emit('<>\n')
          promptLines(line.children)
          out.emit('</>')
        } else expression(clause(line).text, clause(line).start)
        out.emit(',\n')
      }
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

  const fragment = (block: Line) => {
    const match = /^(\w+)\s*:\s*([\s\S]+)$/.exec(block.rest)
    if (!match) fail('Write `fragment name: { scope it reads }`', block.restStart)
    const scopeType = () =>
      raw(match![2]!, block.restStart + block.rest.indexOf(match![2]!, match![1]!.length))
    out.emit(`export const ${match![1]}: $Fragment<`, block.start)
    scopeType()
    out.emit('> = (g) => ')
    moduleReads = new Map()
    chain(block.children, 'g')
    out.emit('\n')
    checkModuleNames(scopeType)
    moduleReads = undefined
  }

  for (const line of lines) {
    if (line.keyword === 'step') step(line)
    else if (line.keyword === 'fragment') fragment(line)
    else out.emit(source.slice(line.start, lastLine(line).end), line.start, true).emit('\n')
  }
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
    inserts.push({ at: node.getStart(file) - 1, text: '(await ' }, { at: node.end - 1, text: ')' })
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
  inserts.sort((a, b) => a.at - b.at || (a.text === ')' ? -1 : 1))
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
          `${cycle.map((a) => a.from).join(' asks ')} asks ${ask.to}: ask it through a fragment, \`fragment name: { … }\`, or TypeScript loses its type`,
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
 * `attempt $AB =$ #fields.attempt` asks « Tu avais d'abord trouvé $AB = #attempt$. D'où venait cette réponse ? ».
 */
function askAboutFirstAnswer(attempt: string) {
  const fields = [...attempt.matchAll(/#fields\.(\w+)/g)]
  if (fields.length !== 1) return undefined
  const field = fields[0]!
  // The formula just before the field, such as `$AB =$`, and not a display one, `$$…$$`.
  const formula = /(?:^|[^$])\$([^$]+)\$$/.exec(attempt.slice(0, field.index).trimEnd())
  const shown = formula ? `$${formula[1]!.trim()} #${field[1]}$` : `$#${field[1]}$`
  return `Tu avais d'abord trouvé ${shown}. D'où venait cette réponse\u202f?`
}
