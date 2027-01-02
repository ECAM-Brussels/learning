import { type Definition, readDefinition, readInputNames, skillId } from './code'
import type { Context } from './context'
import type { DataCompiler } from './data'
import { exampleKeywords, type ExerciseCompiler, type Prop, pythonKeywords } from './exercise'
import type { FeedbackCompiler } from './feedback'
import type { InputsCompiler } from './inputs'
import { Builder } from './map'
import { lastLine, type Line, StepError } from './parse'
import type { PromptCompiler } from './prompt'
import { listProperties } from './quantities'
import { readWrittenScope } from './scope'
import { readValue } from './value'

/** Writes a step, `createStep` or `createDerivedStep`: its schema, values, prompt, help, grade, feedback and migrations. */
export function createStepCompiler(
  c: Context,
  promptCompiler: PromptCompiler,
  feedbackCompiler: FeedbackCompiler,
  exerciseCompiler: ExerciseCompiler,
  dataCompiler: DataCompiler,
  inputsCompiler: InputsCompiler,
) {
  const {
    source,
    known,
    report,
    fail,
    noteModuleRead,
    checkModuleNames,
    refuseUnread,
    declare,
    raw,
    expression,
    scopeFunction,
    withCaseValues,
    listNeeded,
    clause,
    computed,
  } = c
  const { prompt, promptLines, propValue } = promptCompiler
  const { feedback, help } = feedbackCompiler
  const { pythonProps, examples } = exerciseCompiler

  /**
   * The branches of a grade written with `if`, `else if` and `else`, each its verdict below it:
   * their conditions and verdicts, in order, the last `else`'s verdict without a condition.
   */
  const readGradeBranches = (lines: Line[]) => {
    const read: {
      condition?: { text: string; start: number }
      verdict: { text: string; start: number }
    }[] = []
    for (const [i, line] of lines.entries()) {
      if (i > 0 && line.keyword !== 'else')
        fail('Only `else if …` or `else` follows the verdict of an `if`', line.start)
      const condition = i === 0 ? line.rest : /^if\s+(\S[\s\S]*)$/.exec(line.rest)?.[1]
      if (i > 0 && condition === undefined && line.rest !== '')
        fail('Write `else if …`, or `else` alone', line.restStart)
      if (i === 0 && !condition) fail('Write the condition: `if …`', line.start)
      if (line.children.length === 0) fail('Write its verdict below it, indented', line.start)
      const first = line.children[0]!
      const verdict = {
        text: source.slice(first.start, lastLine(line.children.at(-1)!).end),
        start: first.start,
      }
      read.push({
        condition: condition
          ? { text: condition, start: line.restStart + line.rest.indexOf(condition) }
          : undefined,
        verdict,
      })
      if (!condition) {
        if (i < lines.length - 1) fail('Nothing follows `else`', lines[i + 1]!.start)
        return read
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
        c.out.emit('(await Promise.resolve(')
        expression(branch.condition.text, branch.condition.start, true)
        c.out.emit(')) ? (')
      } else c.out.emit('(')
      expression(branch.verdict.text, branch.verdict.start, true)
      c.out.emit(branch.condition ? ') : ' : ')')
    }
  }

  /** A step's `data` line: its own fields below it, or a type, and the name it may read it under (`as`). */
  const readData = (dataLine: Line) => {
    const name = c.block.currentStep
    // A data of its own, its fields below it: written before the step, exported as `FactorData`.
    const ownData = dataLine.rest === '' || /^as\s/.test(dataLine.rest)
    // Written with the file's other data (`ownData`).
    if (ownData && dataLine.children.length === 0)
      fail(
        "Write the data's fields below it, or leave `data` out for a step without data",
        dataLine.start,
      )
    // `data PythagorasData as triangle`: the step reads its scope as `triangle`, where it passes it whole.
    const aliased = ownData
      ? /^()as\s+([a-z_]\w*)\s*$/.exec(dataLine.rest)
      : /(?<=\s)(as)\s+([a-z_]\w*)\s*$/.exec(clause(dataLine).text)
    c.block.alias = aliased && aliased[2] !== 'const' ? aliased[2] : undefined
    const aliasStart = c.block.alias
      ? clause(dataLine).start + aliased!.index + aliased![0].indexOf(c.block.alias, 2)
      : 0
    c.block.aliasAt = aliasStart
    if (c.block.alias) {
      declare(c.block.alias, aliasStart)
      // TypeScript refuses it where the scope holds a field, an input or a value of that name.
      noteModuleRead(c.block.alias, aliasStart)
    }
    return ownData
      ? { own: true, text: `${name}Data`, start: dataLine.start }
      : {
          own: false,
          text: c.block.alias
            ? clause(dataLine).text.slice(0, aliased!.index).trimEnd()
            : clause(dataLine).text,
          start: clause(dataLine).start,
        }
  }

  const emitData = (data: ReturnType<typeof readData>) => {
    if (data.own) c.out.emit(data.text, data.start)
    else raw(data.text, data.start)
  }

  const step = (block: Line) => {
    const match = /^(\w+)(?:\s+from\s+(\w+))?$/.exec(block.rest)
    if (!match)
      fail('Name the step: `step Factor`, or `step Theorem from MultipleChoice`', block.restStart)
    const [, name, base] = match!
    c.block.moduleReads = new Map()
    c.block.currentStep = name
    const lines = block.children
    // A page's step block, its fence a line of its own.
    if (block.indent === -1)
      for (const line of lines)
        if (line.indent === 0 && line.keyword === 'import')
          fail(
            "A page's `step` block reads the page's imports: write this one at the top of the page",
            line.start,
          )
    const definitions = lines.flatMap((line) => readDefinition(source, line) ?? [])
    c.block.stepValues = definitions.map((value) => ({
      name: value.name,
      offset: value.line.start,
      region: [block.start, lastLine(block).end],
    }))
    const isDefinition = (line: Line) =>
      definitions.some((d) => d.line === line) || line.keyword.startsWith('/**')
    const own = base
      ? ['name', 'skill', 'data', 'feedback', 'migration', 'next', ...exampleKeywords]
      : [
          'name',
          'skill',
          'data',
          'inputs',
          'options',
          'prompt',
          'help',
          'grade',
          'feedback',
          'migration',
          'next',
          ...exampleKeywords,
        ]
    if (!base)
      for (const line of lines)
        if (!own.includes(line.keyword) && !isDefinition(line))
          fail(`A step doesn't know \`${line.keyword}\``, line.start)
    const find = (keyword: string) => lines.find((l) => l.keyword === keyword && !isDefinition(l))
    const dataLine = find('data')
    // A step without `data` asks the same question every time: its data is `{}`.
    // A derived step's data is what it gives its base, which it must say.
    if (!dataLine && base) fail('A derived step has `data`', block.start)
    c.block.alias = undefined
    c.block.aliasAt = 0
    const read = dataLine ? readData(dataLine) : undefined
    const listInputNames = () => {
      const inputs = find('inputs')
      if (!inputs) return ['attempt']
      return inputsCompiler.isBlock(inputs)
        ? inputsCompiler.listNames(inputs)
        : (listProperties(clause(inputs).text)?.map((p) => p.name) ?? [])
    }
    if (base) {
      c.out.emit(`export const ${name} = $createDerivedStep(`, block.start)
      c.out.emit(base, block.restStart + block.rest.lastIndexOf(base), true).emit(', {\n')
      c.out.emit('schema: ', dataLine!.start)
      emitData(read!)
      c.out.emit(',\n')
    } else {
      c.block.inputNames = new Set(listInputNames())
      c.out.emit(`export const ${name} = $createStep({\n`, block.start)
      c.out.emit('schema: { data: ', dataLine?.start ?? block.start)
      if (read) emitData(read)
      else c.out.emit('{}')
      const inputs = find('inputs')
      // A step without `inputs` asks for one expression, `attempt: expr`, as most do.
      // It is saved with every answer: this default never changes.
      c.out.emit(', inputs: ', inputs?.start ?? block.start)
      if (!inputs) c.out.emit(`{ attempt: 'expr' }`)
      else if (inputsCompiler.isBlock(inputs)) inputsCompiler.block(inputs)
      else raw(clause(inputs).text, clause(inputs).start)
      c.out.emit(' },\n')
    }
    const named = find('name')
    if (named) c.out.emit('name: ').emit(JSON.stringify(named.rest), named.restStart).emit(',\n')
    const skill = find('skill')
    if (skill) {
      c.out.emit('skill: ', skill.start)
      // An id as it is written, or, as in prose, a value that finds it: `#technique`, `#(…)`.
      const value = skill.rest.startsWith('#') ? readValue(skill.rest, 0) : undefined
      if (value?.end === skill.rest.length)
        scopeFunction(skill.rest.slice(value.start), skill.restStart + value.start)
      else if (skillId.test(skill.rest)) c.out.emit(JSON.stringify(skill.rest), skill.restStart)
      else
        fail(
          "Write a skill's id, `skill geometry/distance`, or the value that finds it, `skill #technique` or `skill #(…)`",
          skill.restStart,
        )
      c.out.emit(',\n')
    }
    /** What the answer gives: the inputs, and the values that read them, which the help comes before. */
    const answered = new Set<string>()
    if (base)
      derivedData(
        lines.filter((line) => !own.includes(line.keyword) && !isDefinition(line)),
        definitions,
      )
    else {
      if (definitions.length > 0) {
        // A value that reads the answer, or a value that does, is computed once it is given.
        const inputs = find('inputs')
        const inputNames = !inputs
          ? ['attempt']
          : inputsCompiler.isBlock(inputs)
            ? inputsCompiler.listNames(inputs)
            : readInputNames(clause(inputs).text, clause(inputs).start, fail)
        for (const input of inputNames) answered.add(input)
        c.out.emit('compute: (v) => v')
        for (const value of definitions) {
          declare(value.name, value.line.start)
          const read = readWrittenScope(value.text, known).names
          const moment = read.some((name) => answered.has(name)) ? 'answered' : 'asked'
          if (moment === 'answered') answered.add(value.name)
          computed(value, moment)
        }
        c.out.emit(',\n')
      }
      const options = find('options')
      if (options) {
        c.out.emit('options: ', options.start)
        raw(clause(options).text, clause(options).start)
        c.out.emit(',\n')
      }
      const inputs = find('inputs')
      if (inputs) inputsCompiler.initialState(inputs)
      const gradeLine = find('grade')
      c.block.marksEach = gradeLine !== undefined && clause(gradeLine).text.startsWith('{')
      // A step's only input has its answer line, unless the prompt places it: of several, the prompt says where each goes.
      const names = !inputs
        ? ['attempt']
        : inputsCompiler.isBlock(inputs)
          ? inputsCompiler.listNames(inputs)
          : []
      prompt(
        find('prompt') ?? fail('A step has a `prompt`', block.start),
        names.length === 1 ? names[0] : undefined,
      )
      const helpBlock = find('help')
      if (helpBlock) help(helpBlock, new Set([...listInputNames(), ...answered]))
    }
    const grade = base ? undefined : (find('grade') ?? fail('A step has `grade`', block.start))
    const feedbackBlock = find('feedback')
    c.block.attemptLine = find('prompt')?.children.find((line) => line.keyword === 'attempt')
    if (feedbackBlock) {
      for (const line of lines)
        if (exampleKeywords.has(line.keyword))
          fail(`Write \`${line.keyword}\` under \`feedback\`, with its other examples`, line.start)
      feedback(feedbackBlock, base ? definitions : [])
    } else {
      c.block.caseValues = base ? definitions : []
      examples(lines)
      c.block.caseValues = []
    }
    c.block.attemptLine = undefined
    migrations(lines.filter((l) => l.keyword === 'migration'))
    const children = find('next')
    if (children) {
      // What the exercise shows once answered, which reads its data.
      const text = source.slice(children.start, lastLine(children).end)
      c.block.caseValues = base ? listNeeded(definitions, text) : []
      c.out.emit(
        `children: (ctx) => {\nconst scope = ${base ? 'ctx.data' : '$flatScope(ctx.data, ctx.inputs, ctx.computed)'}\nreturn `,
        children.start,
      )
      withCaseValues(() => {
        c.out.emit('(<>\n')
        promptLines(children.children)
        c.out.emit('</>)')
      })
      c.out.emit('\n},\n')
      c.block.caseValues = []
    }
    if (grade) {
      const chosen = grade.rest === '' && grade.children[0]?.keyword === 'if'
      const parts = chosen ? listGradeParts(grade.children) : [clause(grade)]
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
        for (const read of readWrittenScope(part.text, known).reads)
          if (read.module) noteModuleRead(read.name, part.start + read.at)
      }
      const async = chosen || parts.some((part) => c.isAsync(part.text, true))
      c.out.emit(
        `grade: ${async ? 'async ' : ''}(ctx) => {\nconst scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)\n`,
        grade.start,
      )
      checkModuleNames(() => c.out.emit('typeof scope'))
      // In parentheses: a grade written below its keyword would otherwise return nothing, after `return` and a line break.
      c.out.emit('return (')
      if (chosen) gradeBranches(grade.children)
      else expression(clause(grade).text, clause(grade).start, true)
      c.out.emit('\n)\n},\n')
    }
    c.out.emit('})\n')
    refuseUnread()
  }

  /**
   * The data a derived step gives its base, a function of its own data:
   * each clause one of the base's props, an expression, or prose below it, as a prompt is,
   * after the step's values, which only these clauses read.
   * The names it reads from the module are checked against its data before it, once all are known.
   */
  const derivedData = (props: Line[], values: Definition[]) => {
    const outer = c.out
    c.out = new Builder()
    for (const value of values) declare(value.name, value.line.start)
    c.block.caseValues = values
    const prop: Prop = (name, line, value) => {
      // The prop's name as it is written, so that the editor describes the base's prop on hover.
      c.out.emit(name, line.start, name === line.keyword).emit(': ')
      value()
      c.out.emit(',\n')
    }
    withCaseValues(() => {
      c.out.emit('({\n')
      for (const line of props.filter((l) => !pythonKeywords.has(l.keyword)))
        prop(line.keyword, line, () => propValue(line))
      pythonProps(
        props.filter((l) => pythonKeywords.has(l.keyword)),
        prop,
        false,
      )
      c.out.emit('})')
    })
    c.block.caseValues = []
    const body = c.out
    c.out = outer
    c.out.emit('data: (scope) => {\n')
    checkModuleNames(() => c.out.emit('typeof scope'))
    c.out.emit('return ').append(body).emit('\n},\n')
  }

  /**
   * The migrations of a step's saved answers: a function, or `rename length to attempt, x to attemptX`,
   * inputs renamed in what the previous version saved.
   */
  const migrations = (lines: Line[]) => {
    if (lines.length === 0) return
    c.out.emit('migrations: [')
    for (const line of lines) {
      const { text, start } = clause(line)
      const rename = /^rename\s+(\S[\s\S]*)$/.exec(text)
      if (rename) {
        const pairs = rename[1]!.split(',').map((pair) => {
          const names = /^\s*(\w+)\s+to\s+(\w+)\s*$/.exec(pair)
          if (!names) fail('Write `rename length to attempt`, pairs apart by commas', start)
          return [names![1]!, names![2]!] as const
        })
        c.out.emit(
          `({ data, state: { ${pairs.map(([from]) => from).join(', ')}, ...state } }) => ({ data, state: { ...state, ${pairs.map(([from, to]) => `${to}: ${from}`).join(', ')} } })`,
          line.start,
        )
      } else raw(text, start)
      c.out.emit(', ')
    }
    c.out.emit('],\n')
  }

  /** A step's own data, `data` and its fields below it, written before the file's steps as `FactorData`. */
  const ownData = (block: Line) => {
    const name = /^\w+/.exec(block.rest)?.[0]
    const lines = block.children
    const dataLine = lines.find((l) => l.keyword === 'data')
    if (!name || !dataLine || !(dataLine.rest === '' || /^as\s/.test(dataLine.rest))) return
    if (dataLine.children.length === 0) return
    const before = lines[lines.indexOf(dataLine) - 1]
    dataCompiler.block(
      dataLine,
      `${name}Data`,
      undefined,
      before?.keyword.startsWith('/**') ? before : undefined,
      false,
    )
  }

  return { step, ownData }
}
