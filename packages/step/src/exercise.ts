import { nameSequence } from '@learning/mdx/fence'
import { readDefinition, skillId, splitTopLevel } from './code'
import type { Context } from './context'
import { lastLine, type Line, StepError } from './parse'
import type { PromptCompiler } from './prompt'
import { pythonTemplate, textTemplate } from './python'
import { checkProse } from './text'
/** The clauses of a Python exercise (`PythonCode`) that give its checks, its mistakes and its code. */
export const pythonKeywords = new Set([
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

/** The clauses that give the answers the tests try, in a step that leaves its feedback to its base, or has none. */
export const exampleKeywords = new Set(['exampleData', 'accept', 'refuse'])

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
export type Prop = (name: string, line: Line, value: () => void) => void

/** Writes an exercise of a page, `exercise Knapsack from PythonCode`, and the props of a Python exercise: its code, checks and mistakes. */
export function createExerciseCompiler(c: Context, promptCompiler: PromptCompiler) {
  const {
    source,
    lang,
    report,
    fail,
    locals,
    raw,
    expression,
    emitWritten,
    readObject,
    withCaseValues,
    clause,
    valueName,
  } = c
  const { propValue } = promptCompiler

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

  /** A function to plot given as one value, `#{f.taylor('x', 0, 2)}`, as it is: an expression, which the CAS may still be computing. */
  const lone = (text: string, start: number) => {
    const value = /^#\{((?:[^{}]|\{[^{}]*\})*)\}$/.exec(text)
    if (value) expression(value[1]!, start + 2)
    return value !== null
  }

  /** The function that a mistake plots, below it: Python, or one value. */
  const plotted = (line: Line) => {
    const first = line.children[0]!
    if (!lone(source.slice(first.start, lastLine(line).end), first.start)) python(line)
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
        c.out.emit('...(', line.start)
        for (;;) {
          const branch = lines[i]!
          const condition =
            branch === line ? branch.rest : /^if\s+(\S[\s\S]*)$/.exec(branch.rest)?.[1]
          if (branch.children.length === 0)
            fail('Write the clauses it chooses below it, indented', branch.start)
          if (condition) {
            c.out.emit('(')
            expression(
              condition,
              branch === line
                ? branch.restStart
                : branch.restStart + branch.rest.indexOf(condition),
            )
            c.out.emit(') ? ')
          }
          c.out.emit(`${open}\n`)
          entries(branch.children, one, as)
          c.out.emit(close)
          if (!condition) break
          c.out.emit(' : ')
          if (lines[i + 1]?.keyword !== 'else') {
            c.out.emit(`${open}${close}`)
            break
          }
          i++
        }
        c.out.emit('),\n')
        continue
      }
      if (line.keyword === 'each') {
        const { pattern, names, list } = c.readEach(line)
        c.out.emit(as === 'object' ? '...Object.fromEntries((' : '...(', line.start)
        expression(list.text, list.start)
        c.out.emit(`).flatMap((${pattern}) => `)
        if (!c.block.unscoped) c.out.emit('((scope) => ')
        c.out.emit('[\n')
        entries(line.children, one, 'tuples')
        c.out.emit(']')
        if (!c.block.unscoped) c.out.emit(`)($flatScope({ ${names.join(', ')} }, scope))`)
        c.out.emit(as === 'object' ? ')),\n' : '),\n')
        continue
      }
      const entry = one(line)
      if ('spread' in entry) {
        c.out.emit(as === 'object' ? '...' : '...Object.entries(', line.start)
        entry.spread()
        if (as === 'tuples') c.out.emit(')')
      } else {
        c.out.emit('[', line.start)
        entry.key()
        c.out.emit(as === 'object' ? ']: ' : ', ')
        entry.value()
        if (as === 'tuples') c.out.emit(']')
      }
      c.out.emit(',\n')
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
    const match = /^code\s+(?:(doesn't|does not)\s+)?(\w+)\s+(\S[\s\S]*)$/.exec(text)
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
    c.out.emit(`code${match[1] ? '.not' : ''}.${method}(`, start)
    if (method === 'toMatch') expression(argument, at)
    else sentence(argument, at)
    c.out.emit(')')
  }

  type Shared = { given?: Line; model?: Line; checker?: Line }

  /** The Python of a clause, or the name of the constant that holds it once when the exercise shares it. */
  const sharedPython = (line: Line, shared: Shared) => {
    const name = (['given', 'model', 'checker'] as const).find((key) => shared[key] === line)
    if (name) c.out.emit(`$${name}`, line.start)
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
      mistakesAs: 'python' | 'function' | 'value' | 'none',
      allows: { given?: boolean; error?: boolean; points?: boolean },
    ) => {
      const parts: (() => void)[] = []
      if (given && allows.given)
        parts.push(() => (c.out.emit('given: '), sharedPython(given, shared)))
      else if (sub('given'))
        fail("This check runs the student's code alone: it takes no `given`", sub('given')!.start)
      for (const [line, key, allowed] of [
        [within, 'error', allows.error],
        [points, 'points', allows.points],
      ] as const) {
        if (!line) continue
        if (!allowed) fail(`This check takes no \`${line.keyword}\``, line.start)
        parts.push(() => {
          c.out.emit(`${key}: `, line.start)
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
          c.out.emit('mistakes: {\n')
          entries(mistakes, (mistake) => {
            if (mistake.keyword !== 'mistake')
              fail(`A check knows \`mistake\`, not \`${mistake.keyword}\``, mistake.start)
            const helper = /^from\s+(\S[\s\S]*)$/.exec(mistake.rest)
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
                else if (mistakesAs === 'function') plotted(mistake)
                else {
                  const below = mistake.children[0]!
                  expression(source.slice(below.start, lastLine(mistake).end), below.start)
                }
              },
            }
          })
          c.out.emit('}')
        })
      }
      if (parts.length === 0) return
      c.out.emit(', { ')
      parts.forEach((part, i) => {
        if (i > 0) c.out.emit(', ')
        part()
      })
      c.out.emit(' }')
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
    if ((match = /^(shows|prints)\s+(\S[\s\S]*)$/.exec(text))) {
      only()
      c.out.emit(`expect.${match[1] === 'shows' ? 'toShow' : 'toPrint'}(`, first.start)
      expression(match[2]!, at(match[2]!))
      if (match[1] === 'shows') settings('value', { error: true })
      else settings('none', {})
      c.out.emit(')')
      return
    }
    if (
      (match = /^(output|result)(?:\s+of\s+(\S.*?)(?<=\S))?\s+equals(?:\s+(\S.*))?$/.exec(text))
    ) {
      only()
      c.out.emit('expect', first.start)
      if (match[2]) {
        c.out.emit('.with(')
        pythonText(match[2], at(match[2]))
        c.out.emit(')')
      }
      c.out.emit(`.${match[1]}().toEqualThatOf(`)
      model(match[3], match[3] ? first.start + text.lastIndexOf(match[3]) : 0)
      settings('python', { given: true, error: true })
      c.out.emit(')')
      return
    }
    if ((match = /^plots\s+(\S.*)(?<=\S)\s+on\s+\[(.+)\]$/.exec(text))) {
      only()
      const bounds = splitTopLevel(match[2]!)
      if (bounds.length !== 2) fail('Write the interval as `[a, b]`', at(match[2]!))
      c.out.emit('expect.matplotlib.plot(', first.start)
      if (!lone(match[1]!, at(match[1]!))) pythonText(match[1]!, at(match[1]!))
      const offset = at(match[2]!)
      for (const bound of bounds) {
        c.out.emit(', ')
        expression(bound.text, offset + bound.start)
      }
      settings('function', { error: true, points: true })
      c.out.emit(')')
      return
    }
    if ((match = /^axes\s+named(?:\s+(\S.*))?$/.exec(text))) {
      only()
      settings('none', {})
      c.out.emit('expect.matplotlib.axesNamed(', first.start)
      if (match[1]) expression(match[1], at(match[1]))
      c.out.emit(')')
      return
    }
    if ((match = /^([A-Za-z_]\w*)\s+exists$/.exec(text))) {
      only()
      settings('none', {})
      c.out.emit(`expect.function('${match[1]}').toExist()`, first.start)
      return
    }
    if ((match = /^(\S.*?)(?<=\S)\s+(returns|raises|equals)(?:\s+(\S.*))?$/.exec(text))) {
      only()
      const [, call, verb, rest] = match as unknown as [string, string, string, string | undefined]
      c.out.emit('expect.with(', first.start)
      pythonText(call, first.start)
      c.out.emit(')')
      if (verb === 'returns') {
        if (!rest) fail('Write what it returns: `f(2) returns 4`', first.start)
        c.out.emit('.toReturn(')
        expression(rest!, at(rest!))
        settings('value', { error: true })
      } else if (verb === 'raises') {
        c.out.emit('.toRaise(')
        if (rest) c.out.emit(JSON.stringify(rest), at(rest))
        settings('none', {})
      } else {
        c.out.emit('.toEqual(')
        model(rest, rest ? at(rest) : 0)
        settings('python', { error: true })
      }
      c.out.emit(')')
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
      c.out.emit(`expect.function('${name}').${model ? 'toBehaveLike' : 'toPass'}(`, first.start)
      sharedPython((model ?? checker)!, shared)
      c.out.emit(', [')
      for (const call of calls) {
        const values = call.match![2]
        if (values === undefined)
          pythonText(source.slice(call.line.start, call.line.end), call.line.start)
        else {
          c.out.emit('[')
          expression(values, call.line.start + call.match![0].length - values.length)
          c.out.emit(']')
        }
        c.out.emit(', ')
      }
      c.out.emit(']')
      if (model) settings('python', { given: true, error: true })
      else settings('none', {})
      c.out.emit(')')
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
    const helpers = /^from\s+(\S[\s\S]*)$/.exec(line.rest)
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
          c.out.emit('{ ')
          for (const name of names) {
            c.out.emit('...')
            raw(name.text, start + name.start)
            c.out.emit('(code), ')
          }
          c.out.emit('}')
        },
      }
    }
    if (line.rest === '') fail('Write what the coach says after `mistake`', line.start)
    const when = line.children.find((l) => l.keyword === 'when')
    if (!when)
      fail('Write `when`, the check of the code that passes when it makes the mistake', line.start)
    for (const child of line.children)
      if (child !== when && child.keyword !== 'example')
        fail(
          `A mistake of the code knows \`when\` and \`example\`, not \`${child.keyword}\``,
          child.start,
        )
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
        c.out.emit('(expect, code = expect.code) => {\n')
        locals.add('expect').add('code')
        for (const key of ['given', 'model', 'checker'] as const) {
          const line = shared[key]
          if (!line) continue
          c.out.emit(`const $${key} = `, line.start)
          python(line)
          c.out.emit('\n')
        }
        c.out.emit('return {\n')
        entries(checks, (line) => check(line, shared))
        locals.delete('expect')
        locals.delete('code')
        c.out.emit('}\n}')
      })
    else if (shared.model ?? shared.checker)
      fail(
        'A `reference` or a `checker` is what checks compare with: write the checks',
        (shared.model ?? shared.checker)!.start,
      )
    const mistakes = lines.filter(holds('mistake'))
    if (mistakes.length > 0)
      prop('mistakes', mistakes[0]!, () => {
        c.out.emit('(code) => ({\n')
        locals.add('code')
        entries(mistakes, codeMistake)
        locals.delete('code')
        c.out.emit('})')
      })
    const solution = find('solution')
    if (solution) {
      if (!exercise)
        fail(
          'A step is the same exercise on other data: write its model answer on the page, with its data',
          solution.start,
        )
      prop('solution', solution, () => {
        c.out.emit('{ code: ')
        python(solution)
        c.out.emit(' }')
      })
    }
  }

  /**
   * An answer the tests try: the fields it writes, data or inputs, `accept { x: $\\frac{3}{4}$, selection: ['true'] }`,
   * over those of `exampleData`, and the program below it, or after the keyword, the answer to a Python exercise.
   */
  const example = (line: Line, given: ReturnType<typeof readObject>) => {
    const written = line.rest.startsWith('{')
    const withProgram = written && line.children.length > 0 && line.rest.endsWith('}')
    const own = !written
      ? []
      : withProgram
        ? readObject(line, { text: line.rest, start: line.restStart })
        : readObject(line)
    const names = new Set(own.map((property) => property.name))
    c.out.emit('{ ', line.start)
    for (const property of [...given.filter(({ name }) => !names.has(name)), ...own]) {
      emitWritten(property.text, property.start)
      c.out.emit(', ')
    }
    if (!written || withProgram) {
      c.out.emit('code: ', line.start)
      const unscoped = c.block.unscoped
      // A program as a student types it: it reads nothing of the step.
      c.block.unscoped = true
      python(withProgram ? { ...line, rest: '' } : line)
      c.block.unscoped = unscoped
    }
    c.out.emit(' }')
  }

  /**
   * The answers the tests try (`examples`): right ones (`accept`), wrong ones (`refuse`),
   * and, below a mistake read in the code, programs that make it (`example`), with what the coach says of them,
   * one text for each value of the `each` around it.
   */
  const examples = (lines: Line[]) => {
    const shared = lines.find((line) => line.keyword === 'exampleData')
    const given = shared ? readObject(shared) : []
    const mistakes: { line: Line; mistake: Line; loops: Line[] }[] = []
    const collect = (among: Line[], loops: Line[]) => {
      for (const line of among) {
        if (['each', 'if', 'else'].includes(line.keyword))
          collect(line.children, line.keyword === 'each' ? [...loops, line] : loops)
        else if (line.keyword === 'mistake')
          for (const child of line.children)
            if (child.keyword === 'example') mistakes.push({ line: child, mistake: line, loops })
      }
    }
    collect(lines, [])
    const tried = lines.filter((line) => line.keyword === 'accept' || line.keyword === 'refuse')
    if (shared && tried.length + mistakes.length === 0)
      fail('No example takes this data: write `accept`, `refuse` or `example`', shared.start)
    if (tried.length + mistakes.length === 0) return
    c.out.emit('examples: {\n')
    for (const keyword of ['accept', 'refuse']) {
      const answers = tried.filter((line) => line.keyword === keyword)
      if (answers.length === 0) continue
      c.out.emit(`${keyword}: [`)
      for (const line of answers) {
        example(line, given)
        c.out.emit(', ')
      }
      c.out.emit('],\n')
    }
    if (mistakes.length > 0) {
      c.out.emit('mistakes: [')
      for (const { line, mistake, loops } of mistakes) {
        c.out.emit('{ example: ')
        example(line, given)
        c.out.emit(', names: (scope) => ')
        withCaseValues(() => {
          for (const loop of loops) {
            const { pattern, list } = c.readEach(loop)
            c.out.emit('(')
            expression(list.text, list.start)
            c.out.emit(`).flatMap((${pattern}) => ((scope) => `)
          }
          c.out.emit('[')
          sentence(mistake.rest, mistake.restStart)
          c.out.emit(']')
          for (const loop of loops.toReversed())
            c.out.emit(`)($flatScope({ ${c.readEach(loop).names.join(', ')} }, scope)))`)
        })
        c.out.emit(' }, ')
      }
      c.out.emit('],\n')
    }
    c.out.emit('},\n')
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
    // A page's `exercise` block takes the id the page gives it (`readFence`), unless it names its own.
    const fenced = block.indent === -1 && !block.children.some((line) => line.keyword === 'id')
    component(block, block.children, name, base, block.restStart + block.rest.lastIndexOf(base), {
      exported: true,
      fenced,
    })
  }

  /**
   * A prop named as a clause of Python exercises, `prop check`, as the clause of that name that gives it:
   * `check` alone would start a check.
   */
  const namedProp = (line: Line): Line => {
    if (line.keyword !== 'prop') return line
    const match = /^([A-Za-z_]\w*)(\s*)/.exec(line.rest)
    if (!match) fail('Write the name of the prop, `prop check`, then its value', line.restStart)
    const [whole, prop] = match as unknown as [string, string]
    return {
      ...line,
      keyword: prop,
      rest: line.rest.slice(whole.length),
      start: line.restStart,
      restStart: line.restStart + whole.length,
    }
  }

  /**
   * The component of an exercise, `name`, that gives the step `base` with the props its clauses write,
   * at `baseAt` in the source: `fenced`, it takes the id its page gives it.
   */
  const component = (
    at: Line,
    clauses: Line[],
    name: string,
    base: string,
    baseAt: number,
    { exported, fenced }: { exported: boolean; fenced: boolean },
  ) => {
    c.block.unscoped = true
    c.out.emit(
      `${exported ? 'export ' : ''}const ${name} = ${fenced ? '(props: { id?: string })' : '()'} => {\n`,
      at.start,
    )
    const named = new Set<Line>()
    const lines = clauses.map((line) => {
      const prop = namedProp(line)
      if (prop !== line) named.add(prop)
      return prop
    })
    const isClause = (line: Line) => pythonKeywords.has(line.keyword) && !named.has(line)
    const definitions = lines.flatMap((line) => readDefinition(source, line) ?? [])
    for (const value of definitions) {
      c.out.emit('const ', value.line.start)
      valueName(value).emit(' = ')
      expression(value.text, value.start)
      c.out.emit('\n')
    }
    c.out
      .emit('return (\n<')
      .emit(base, baseAt, true)
      .emit(fenced ? '\nid={props.id}\n' : '\n')
    const prop: Prop = (prop, line, value) => {
      c.out.emit(prop, line.start, prop === line.keyword).emit('={')
      value()
      c.out.emit('}\n')
    }
    const props = lines.filter((line) => !definitions.some((d) => d.line === line))
    for (const line of props.filter((l) => !isClause(l))) {
      if (line.keyword === 'id' || line.keyword === 'skill') {
        if (!skillId.test(line.rest))
          fail(
            `Write the ${line.keyword === 'id' ? "exercise's id, as its page saves it" : "skill's id"} as it is, \`${line.keyword} geometry/distance\``,
            line.restStart,
          )
        prop(line.keyword, line, () => c.out.emit(JSON.stringify(line.rest), line.restStart))
      } else prop(line.keyword, line, () => propValue(line, true))
    }
    for (const line of props)
      if (exampleKeywords.has(line.keyword) && !named.has(line))
        fail(
          "An exercise written once gives its model answer, `solution`: a step's examples are those of its data",
          line.start,
        )
    pythonProps(props.filter(isClause), prop, true)
    c.out.emit('/>\n)\n}\n')
    c.block.unscoped = false
  }

  /**
   * A page's sequence, ```` ```sequence python-as-calculator ````, as the component its page shows (`nameSequence`):
   * its `options`, then its exercises in order, each from the first column,
   * the step it is and its props below it, `Calculator`, or an exercise the page imports, `Square`, alone on its line.
   * Its exercises have no name: the sequence saves them by position, and the page shows them only there.
   * Its exercises save their answers under its id, by position.
   */
  const sequence = (block: Line) => {
    const id = block.rest
    const name = nameSequence(id)
    const options = block.children.filter((line) => /^[a-z]/.test(line.keyword))
    const entries = block.children.filter((line) => !options.includes(line))
    for (const line of options) {
      if (line.keyword !== 'options')
        fail(
          `A sequence takes \`options\` and its exercises, each from the step it is, \`Calculator\`: not \`${line.keyword}\``,
          line.start,
        )
      if (entries[0] && entries[0].start < line.start)
        fail('Write the options of the sequence above its first exercise', line.start)
    }
    if (entries.length === 0)
      fail(
        'Write the exercises of the sequence below it, each from the first column, `Calculator` and its props indented below',
        block.start,
      )
    const shown = entries.map((entry, index) => {
      if (/^from\s/.test(entry.rest))
        fail(
          `An exercise of a sequence has no name, which it would never use: write \`${entry.rest.replace(/^from\s+/, '')}\` alone`,
          entry.start,
        )
      if (!/^[A-Z][\w.]*$/.test(entry.keyword) || entry.rest !== '')
        fail(
          'Write each exercise of the sequence as the step it is, `Calculator`, its props indented below',
          entry.start,
        )
      // An exercise the page imports, `Square`, is shown as it is.
      if (entry.children.length === 0) return { tag: entry.keyword, at: entry.start }
      const own = entry.children.find((line) => line.keyword === 'id')
      if (own)
        fail(
          "A sequence saves the answers of its exercises under its own id, by position: remove the exercise's",
          own.start,
        )
      const entryName = `$${name}${index + 1}`
      c.startBlock()
      component(entry, entry.children, entryName, entry.keyword, entry.start, {
        exported: false,
        fenced: false,
      })
      return { tag: entryName, at: undefined }
    })
    c.startBlock()
    c.block.unscoped = true
    c.out
      .emit(`export const ${name} = () => (\n<$Sequence id=`, block.start)
      .emit(JSON.stringify(id), block.restStart)
    for (const line of options) {
      c.out.emit(' options={', line.start)
      propValue(line)
      c.out.emit('}')
    }
    c.out.emit('>\n')
    for (const { tag, at } of shown) {
      c.out.emit('<')
      if (at === undefined) c.out.emit(tag)
      else c.out.emit(tag, at, true)
      c.out.emit(' />\n')
    }
    c.out.emit('</$Sequence>\n)\n')
    c.block.unscoped = false
  }

  return { exercise, sequence, pythonProps, examples }
}

export type ExerciseCompiler = ReturnType<typeof createExerciseCompiler>
