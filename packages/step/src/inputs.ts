import type { Context } from './context'
import type { FieldCompiler, FieldLine } from './fields'
import { isComparison } from './operators'
import { lastLine, type Line, StepError } from './parse'
import type { ProseCompiler } from './prose'
import { checkProse, joinLines } from './text'

/**
 * Writes an `inputs` block, one field a line, as a step's inputs are written in TypeScript:
 * each a word of `schemas` or a `field`, `.require`d by the checks that read it,
 * which the student sees as they type, the answer not submitted until they hold;
 * `technique: choice` with its options below it, `key: label`, as `choice({ … })`;
 * and the starting value of an input, `code: string = initialCode`, as the step's `initialState`.
 */
export function createInputsCompiler(
  c: Context,
  fieldCompiler: FieldCompiler,
  proseCompiler: ProseCompiler,
) {
  const { source, fail, report, lang, expression } = c
  const { readFields, field } = fieldCompiler

  /** Whether a line holds an `inputs` block rather than an object of TypeScript. */
  const isBlock = (line: Line) => line.rest === '' && line.children.length > 0

  const read = (line: Line) => {
    const { fields, others } = readFields(line.children)
    if (fields.length === 0)
      fail('Write the inputs below it, one a line: `attempt: expr`', line.start)
    const names = new Set(fields.map((f) => f.name))
    const checks = others.map((other) => {
      if (other.keyword !== 'require')
        fail("An input's line is a field, `attempt: expr`, or `require …`", other.start)
      if (other.rest === '')
        fail('Write what the answer must hold: `require attempt.isEquation()`', other.start)
      if (other.children.length === 0)
        fail('Write below it, indented, what the student is told while it fails', other.start)
      const read = c.readScopeOf(other.rest).names
      const inputs = [...new Set(read.filter((name) => names.has(name)))]
      const others = read.filter((name) => !names.has(name))
      if (others.length > 0)
        fail(
          `A check of the answer reads its inputs only, not \`${others[0]}\`: a saved answer is read again without the rest; check the data in \`grade\``,
          other.restStart + other.rest.indexOf(others[0]!),
        )
      if (inputs.length !== 1)
        fail(
          'A check reads one input, which the student is told to change: write one for each',
          other.restStart,
        )
      const message = other.children
      const text = joinLines(source.slice(message[0]!.start, lastLine(message.at(-1)!).end))
      if (lang === 'fr')
        for (const issue of checkProse(text))
          report(new StepError(issue.message, message[0]!.start + issue.offset))
      return { line: other, input: inputs[0]!, message: { text, start: message[0]!.start } }
    })
    return { fields, checks }
  }

  /** The options of a choice, each `key: label` below it, its label prose, as a page's. */
  const choice = (f: FieldLine) => {
    const options = f.line.children
    if (options.length === 0)
      fail('List the options below it, one a line: `table: La table et la linéarité`', f.line.start)
    c.out.emit('$choice({\n', f.line.start)
    for (const option of options) {
      const text = source.slice(option.start, lastLine(option).end)
      const match = /^('[^']*'|"[^"]*"|[A-Za-z_][\w-]*)\s*:\s*/.exec(text)
      if (!match)
        fail('Write an option as its key, then its label: `parts: Par parties`', option.start)
      const key = match![1]!
      // A key that isn't a name, such as `cyclic-parts`, is quoted as TypeScript writes it.
      if (!/^['"]/.test(key) && key.includes('-')) c.out.emit(`'${key}'`, option.start)
      else c.out.emit(key, option.start, true)
      c.out.emit(': ')
      const label = text.slice(match![0].length)
      const at = option.start + match![0].length
      if (/[$#<*`]/.test(label)) {
        // Prose of its own, which reads the module only: the options are the same for every data.
        const unscoped = c.block.unscoped
        c.block.unscoped = true
        c.out.emit('() => ', at)
        proseCompiler.prose(label, at)
        c.block.unscoped = unscoped
      } else {
        if (lang === 'fr')
          for (const issue of checkProse(label))
            report(new StepError(issue.message, at + issue.offset))
        c.out.emit(JSON.stringify(label), at)
      }
      c.out.emit(',\n')
    }
    c.out.emit('})')
  }

  /** The inputs as a step's schema writes them, each with its checks. */
  const block = (line: Line) => {
    const { fields, checks } = read(line)
    c.out.emit('{\n', line.start)
    for (const f of fields) {
      const own = checks.filter((check) => check.input === f.name)
      field(f, () => false, { checked: own.length > 0, choice })
      for (const check of own) {
        const async = c.isAsync(check.line.rest, true) || isComparison(check.line.rest)
        c.out.emit(async ? '\n.requireAsync(async ' : '\n.require(', check.line.start)
        // Written for the line, where TypeScript's mistakes about the whole check show.
        c.out.emit(`(${f.name}) => {\nconst scope = { ${f.name} }\nreturn (`, check.line.start)
        expression(check.line.rest, check.line.restStart, true)
        c.out.emit(')\n}, ')
        c.out.emit(JSON.stringify(check.message.text), check.message.start)
        c.out.emit(')')
      }
      c.out.emit(',\n')
    }
    c.out.emit('}')
  }

  /** The step's `initialState`, from the starting value of its inputs, read from its data. */
  const initialState = (line: Line) => {
    if (!isBlock(line)) return
    const { fields } = read(line)
    const starting = fields.filter((f) => f.initial)
    if (starting.length === 0) return
    c.out.emit('initialState: (scope) => ({ ', starting[0]!.initial!.start)
    for (const f of starting) {
      c.out.emit(f.name, f.nameAt, true).emit(': ')
      expression(f.initial!.text, f.initial!.start)
      c.out.emit(', ')
    }
    c.out.emit('}),\n')
  }

  const listNames = (line: Line) => read(line).fields.map((f) => f.name)

  return { isBlock, block, initialState, listNames }
}

export type InputsCompiler = ReturnType<typeof createInputsCompiler>
