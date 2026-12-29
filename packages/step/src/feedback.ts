import {
  awaitOperands,
  awaits,
  type Definition,
  listProperties,
  readDefinition,
  splitConditions,
  writeFormulas,
  writeStringsAsWritten,
} from './code'
import type { Context } from './context'
import { lastLine, type Line, StepError } from './parse'
import type { ProseCompiler } from './prose'
import { readScope, readWrittenScope } from './scope'
import { proseToJsx } from './text'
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

/** What a feedback says of every answer, written above its cases. */
const feedbackHeader = new Set(['answer', 'accept', 'exampleData', 'ask'])
const feedbackCases = new Set(['mistake', 'guide', 'explain'])

/** The clauses that say which case of a feedback this is, written before what the coach does. */
const caseIdentity = new Set(['description', 'possible if', 'when', 'example'])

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

/** Writes a step's feedback, its cases and the chains of steps they hold, and the fragments that share such chains. */
export function createFeedbackCompiler(c: Context, proseCompiler: ProseCompiler) {
  const {
    source,
    known,
    report,
    fail,
    asks,
    noteModuleRead,
    checkModuleNames,
    noteValue,
    declare,
    raw,
    expression,
    scopeFunction,
    withCaseValues,
    sharedValues,
    clause,
    computed,
  } = c
  const { textFunction } = proseCompiler

  /** Code whose strings hold LaTeX as a page writes it, their backslashes doubled. */
  const emitWritten = (text: string, start: number) => {
    const formulas = writeFormulas(text, true)
    const written = writeStringsAsWritten(formulas.code)
    c.out.emitMapped(written.code, (offset) => {
      const input = written.toInput(offset)
      const at = input === undefined ? undefined : formulas.toInput(input)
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
  const examples = (lines: Line[], keyword = 'example') => {
    c.out.emit('[')
    for (const line of lines.filter((l) => l.keyword === keyword)) {
      const example = c.block.given && readObject(line)
      if (c.block.given && example?.every((p) => c.block.inputNames?.has(p.name))) {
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
    c.block.copiedRegions.push([fragment.start, lastLine(fragment).end])
    c.out.emit('.use((', line.start).emit(name, fragment.restStart, true).emit(') => ')
    chain(fragment.children, name)
    c.out.emit(')')
    copying.pop()
  }

  /** The steps of a chain, from `g`: what the coach says, the steps asked… */
  const chain = (lines: Line[], g: string, bindings: Line[] = []) => {
    c.out.emit(g)
    for (const line of bindings) bind(line)
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!
      if (!chainKeywords.has(line.keyword)) continue
      if (line.keyword === 'if') {
        i += branches(lines.slice(i)) - 1
        continue
      }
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
          if (!match)
            fail('Write the step and its data: `ask Root { expr }`, or `… as root`', start)
          const [, step, rest] = match as unknown as [string, string, string]
          const alias = /(?<=\s)as\s+(\w+)$/.exec(rest)
          const data = alias ? rest.slice(0, alias.index).trimEnd() : rest
          const name = alias?.[1]
          if (name) declare(name, start + text.lastIndexOf(name))
          if (c.block.currentStep) asks.push({ from: c.block.currentStep, to: step, offset: start })
          c.out.emit('.ask(', line.start).emit(step, start, true).emit(', ')
          scopeFunction(
            data,
            start +
              step.length +
              (text.length - step.length - text.slice(step.length).trimStart().length),
          )
          if (name) c.out.emit(`, '${name}'`, start + text.lastIndexOf(name))
          c.out.emit(')')
          break
        }
        case 'again':
          if (!text.trim().startsWith('{'))
            fail(
              'Write `again { … }`, the question on other data, or `tell again`, what the coach says when a mistake comes back',
              line.start,
            )
          c.out.emit('.again(', line.start)
          scopeFunction(text, start)
          c.out.emit(')')
          break
        case 'use': {
          const copied = copiedFragments.get(text)
          if (copied) {
            copyFragment(copied, line)
            break
          }
          if (c.block.currentStep) c.block.readers.push({ text, start })
          c.out.emit('.use(', line.start).emit(text, start, true).emit(')')
          break
        }
        case 'move':
          if (line.rest !== 'on') fail('Write `move on`', line.start)
          c.out.emit('.moveOn()', line.start)
          break
        case 'each': {
          const match = /^(\w+)\s+in\s+(\S[\s\S]*)$/.exec(line.rest)
          if (!match) fail('Write `each term in terms`, then its steps below it', line.restStart)
          declare(match![1]!, line.restStart)
          const listStart = line.restStart + line.rest.indexOf(match![2]!, match![1]!.length)
          c.out.emit(`.each('${match![1]}', `, line.start)
          scopeFunction(match![2]!, listStart)
          c.out.emit(', (b) => ')
          chain(line.children, 'b')
          c.out.emit(')')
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
  const branches = (lines: Line[]) => {
    c.out.emit('.choose([', lines[0]!.start)
    let read = 0
    for (;;) {
      const line = lines[read]!
      const condition = read === 0 ? line.rest : /^if\s+(\S[\s\S]*)$/.exec(line.rest)?.[1]?.trim()
      if (read > 0 && condition === undefined && line.rest !== '')
        fail('Write `else if …`, or `else` alone', line.restStart)
      if (read === 0 && condition === '') fail('Write the condition: `if …`', line.start)
      if (line.children.length === 0)
        fail('Write the steps it chooses below it, indented', line.start)
      for (const child of line.children)
        if (child.keyword === 'when')
          fail('Write the condition on the line of the `if`', child.start)
      c.out.emit('{ ', line.start)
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
      c.block.bindingCase = line
      c.out.emit('steps: (b) => ')
      chain(line.children, 'b', findBindings(parts))
      c.out.emit(' }, ')
      read++
      if (!condition || lines[read]?.keyword !== 'else') break
    }
    c.out.emit('])')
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

  const bind = (line: Line) => {
    const { text, start } = clause(line)
    const match = /^([A-Za-z_]\w*)(\s*=\s*)?/.exec(text)!
    if (match[2]) {
      declare(match[1]!, start)
      if (c.block.bindingCase) noteValue(match[1]!, start, c.block.bindingCase)
    }
    c.out.emit(`.when('${match[1]}'`, line.start)
    if (match[2]) {
      c.out.emit(', ')
      scopeFunction(text.slice(match[0].length), start + match[0].length)
    }
    c.out.emit(')')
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
      c.out.emit(`${keyword === 'possible if' ? 'possible' : keyword}: `, found[0]!.start)
      const several = found.length > 1
      c.out.emit(
        several || found.some((line) => awaits(awaitOperands(clause(line).text).code))
          ? 'async (scope) => ('
          : '(scope) => (',
      )
      found.forEach((line, i) => {
        if (i > 0) c.out.emit(' && ')
        // Each line may be pending: `&&` would take a promise for true. Through Promise.resolve, as in awaitOperands.
        if (several) c.out.emit('(await Promise.resolve(')
        expression(clause(line).text, clause(line).start, true)
        if (several) c.out.emit('))')
      })
      c.out.emit(')')
      c.out.emit(', ')
    }
  }

  /** What the coach says in a case, each a function of the scope. */
  const texts = (lines: Line[], keywords: string[]) => {
    for (const line of lines.filter((l) => keywords.includes(l.keyword))) {
      c.out.emit(`${line.keyword === 'tell again' ? 'tellAgain' : line.keyword}: `, line.start)
      textFunction(line)
      c.out.emit(', ')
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
  /** The names after `gives`, each where the file writes it. */
  const listGiven = (line: Line, written: string | undefined) => {
    if (written === undefined) return []
    const at = line.restStart + line.rest.lastIndexOf(written)
    return [...written.matchAll(/\w+/g)].map((name) => ({ name: name[0], start: at + name.index }))
  }

  const feedbackCase = (line: Line, keywords: string[]) => {
    // `mistake trig-sign from comesFrom`: the helper makes the case its name names, which its values read as `name`;
    // `gives part` names the values it adds, which its texts and steps read.
    const named =
      /^([\w-]+)\s+from\s+([A-Za-z_][\w.]*)(?:\s+gives\s+([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)*))?$/.exec(
        line.rest,
      )
    if (!named && /^[\w-]+\s+from\s+[A-Za-z_][\w.]*\s+\S/.test(line.rest))
      fail(
        'Name the values the helper gives after `gives`: `mistake trig-sign from diagnosis gives part`',
        line.restStart,
      )
    if (named) {
      const [, caseName, helper] = named as unknown as [string, string, string]
      const helperAt = line.restStart + line.rest.lastIndexOf(helper)
      c.block.readers.push({ text: helper, start: helperAt, call: `('${caseName}')` })
      c.out.emit('{ ...', line.start)
      raw(helper, helperAt)
      c.out.emit(`('${caseName}'), `)
    }
    const from = named ? null : /^from\s+(\S[\s\S]*)$/.exec(line.rest)
    if (from)
      c.block.readers.push({ text: from[1]!, start: line.restStart + line.rest.indexOf(from[1]!) })
    if (from && line.children.length === 0) {
      c.out.emit('...', line.start)
      raw(from[1]!, line.restStart + line.rest.indexOf(from[1]!))
      c.out.emit(', ')
      return
    }
    if (from) {
      c.out.emit('{ ...', line.start)
      raw(from[1]!, line.restStart + line.rest.indexOf(from[1]!))
      c.out.emit(', ')
    } else if (!named) c.out.emit(`{ name: '${line.rest}', `, line.start)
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
          {
            line,
            name: 'name',
            text: `'${named[1]}' as const`,
            start: line.restStart,
            written: true,
          },
          {
            line,
            name: named[1]!,
            text: named[2]!,
            start: helperStart,
            shared: true,
            given: listGiven(line, named[3]),
          },
          ...defined,
        ]
      : defined
    if (defined.length > 0 && line.keyword !== 'mistake')
      fail(
        'Write `when name = …`: a guide applies only when its value exists',
        defined[0]!.line.start,
      )
    c.block.caseValues = values
    texts(line.children, keywords)
    c.block.caseValues = []
    const own = line.children.filter(
      (l) => chainKeywords.has(l.keyword) && !keywords.includes(l.keyword),
    )
    const told = line.children.some((l) => l.keyword === 'tell')
    const steps =
      own.length === 0 && line.keyword === 'mistake' && !told && c.block.scaffold
        ? c.block.scaffold.children
        : own
    const bindings = binds ? findBindings(line.children) : []
    c.block.bindingCase = line
    // In a mistake, `target = at('…')` is a value its steps read; in a guide, one that must exist is a `when`.
    // Without steps, a mistake has no chain of its own: its scaffold is the first guide that holds.
    if (steps.length > 0 || bindings.length > 0) {
      c.out.emit('steps: (g) => g')
      const shared = values.find((value) => value.shared)
      if (shared) {
        c.out.emit('.withValues((scope) => ', shared.line.start)
        sharedValues(shared)
        c.out.emit(')')
      }
      // Only a chain's first step waits for a value: the case's name is read where each value is computed.
      c.block.caseValues = named ? [values[0]!] : []
      for (const value of defined) {
        c.out.emit(`.when('${value.name}', `, value.line.start)
        c.out.emit(
          awaits(awaitOperands(value.text).code) ? 'async (scope) => ' : '(scope) => ',
          value.start,
        )
        withCaseValues(() => {
          c.out.emit('(')
          expression(value.text, value.start, true)
          c.out.emit(')')
        })
        c.out.emit(')')
      }
      c.block.caseValues = []
      chain(steps, '', bindings)
      c.out.emit(', ')
    }
    if ((!from && !named) || line.children.some((l) => l.keyword === 'example')) {
      c.out.emit('examples: ')
      examples(line.children)
    }
    c.out.emit(' }, ')
  }

  /**
   * The feedback of a step: its cases, and the values only they read.
   * A derived step's own values, which its base never sees, are computed again for it, those it reads
   * and those they read: it reads them as the prompt does.
   */
  const feedback = (block: Line, inherited: Definition[] = []) => {
    const lines = block.children
    c.block.scaffold = undefined
    refuseLateHeader(lines)
    const shared = lines.find((l) => l.keyword === 'exampleData')
    if (shared && !c.block.inputNames)
      fail("A derived step's examples write their data: its inputs are its base's", shared.start)
    c.block.given = shared && readObject(shared)
    c.out.emit(`feedback: $feedback({\n`, block.start)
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
      for (const read of readWrittenScope(value.text, known).names) need(read)
    }
    for (const value of inherited)
      if (new RegExp(`\\b${value.name}\\b`).test(text)) need(value.name)
    const passed = inherited.filter((value) => needed.has(value.name))
    if (values.length > 0 || passed.length > 0) {
      c.out.emit('compute: (v) => v')
      for (const value of [...passed, ...values]) computed(value, 'answered')
      c.out.emit(',\n')
    }
    const answer = lines.find((l) => l.keyword === 'answer')
    const firstMistake = lines.find((l) => l.keyword === 'mistake')
    if (firstMistake && !answer)
      fail(
        'Mistakes need the right answer, which rules out one that gives it: write `answer { attempt: … }` under `feedback`',
        firstMistake.start,
      )
    if (answer) {
      c.out.emit('answer: ', answer.start)
      scopeFunction(clause(answer).text, clause(answer).start)
      c.out.emit(',\n')
    }
    if (lines.some((l) => l.keyword === 'accept')) {
      c.out.emit('accept: ')
      examples(lines, 'accept')
      c.out.emit(',\n')
    }
    texts(lines, ['ask'])
    const offers = lines.some(
      (l) =>
        l.keyword === 'mistake' &&
        (/^(?:[\w-]+\s+)?from\s/.test(l.rest) ||
          l.children.some((c) => c.keyword === 'description')),
    )
    const question = c.block.attemptLine && askAboutFirstAnswer(clause(c.block.attemptLine).text)
    if (offers && question && !lines.some((l) => l.keyword === 'ask')) {
      // Written by the compiler: what TypeScript finds in it, it reports on the answer's line.
      const jsx = proseToJsx(question, `$tex`)
      c.out.emit(
        `ask: (scope) => ${readScope(`<>${jsx.code}</>`, known).code}, `,
        c.block.attemptLine!.start,
      )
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
    c.block.scaffold = lines.find((l) => l.keyword === 'scaffold')
    if (c.block.scaffold) {
      if (!lines.some((l) => l.keyword === 'mistake'))
        fail(
          'A scaffold is that of the mistakes without steps of their own: write mistakes',
          c.block.scaffold.start,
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
      c.out.emit(`${field}: [\n`)
      for (const line of cases) {
        feedbackCase(line, [...says])
        c.out.emit('\n')
      }
      c.out.emit('],\n')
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
      c.out.emit('correct: { ', correct.start)
      whenClause(correct.children, false)
      texts(correct.children, ['say'])
      c.out.emit('},\n')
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
    c.out.emit('}),\n')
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
    const match = /^(\w+)\s*:\s*(\S[\s\S]*)$/.exec(block.rest)
    if (!match)
      fail(
        'Write `fragment name`, or `fragment name: Scope` when another file uses it',
        block.restStart,
      )
    const [, name, typeText] = match as unknown as [string, string, string]
    const typeStart = block.restStart + block.rest.indexOf(typeText, name.length)
    const aliased = /(?<=\s)as\s+([a-z_]\w*)\s*$/.exec(typeText)
    const type = aliased ? typeText.slice(0, aliased.index).trimEnd() : typeText
    const scopeType = () => raw(type, typeStart)
    c.out.emit(`export const ${name}: $Fragment<$Expanded<`, block.start)
    scopeType()
    c.out.emit('>> = (').emit(name, block.restStart, true).emit(') => ')
    c.block.moduleReads = new Map()
    c.block.alias = aliased?.[1]
    c.block.aliasAt = aliased ? typeStart + aliased.index + aliased[0].indexOf(aliased[1]!, 2) : -1
    if (c.block.alias) noteModuleRead(c.block.alias, c.block.aliasAt)
    chain(block.children, name)
    c.out.emit('\n')
    checkModuleNames(scopeType)
  }

  /** Reads the fragments without a type, which each use copies, before the steps that use them. */
  const readFragments = (lines: Line[]) => {
    for (const line of lines)
      if (line.keyword === 'fragment' && /^\w+$/.test(line.rest))
        copiedFragments.set(line.rest, line)
  }

  /** Reports the fragments that nothing uses. */
  const refuseUnused = () => {
    for (const [name, fragment] of copiedFragments)
      if (!usedFragments.has(name))
        report(new StepError(`\`${name}\` is used by nothing: remove it`, fragment.restStart))
  }

  return { feedback, fragment, readFragments, refuseUnused }
}

export type FeedbackCompiler = ReturnType<typeof createFeedbackCompiler>
