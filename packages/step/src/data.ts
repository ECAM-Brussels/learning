import type { Context } from './context'
import type { FieldCompiler } from './fields'
import { lastLine, type Line, StepError } from './parse'
import { joinLines } from './text'

/**
 * Writes a `data` block, a step's own or one that steps share (`data Triangle` at the top of a file),
 * as `data` from `@learning/core` writes it in TypeScript, exported under `name` with its type:
 * its fields, then `.default` for each default that reads other fields,
 * and its `require` and `complete` lines in order.
 * `...Triangle`, first, extends a shared block, its checks included.
 */
export function createDataCompiler(c: Context, fieldCompiler: FieldCompiler) {
  const { source, fail, report, declare, scopeFunction, clause } = c
  const { readFields, field } = fieldCompiler

  /** Whether an expression reads the data, rather than the module only. */
  const readsData = (text: string) => c.readScopeOf(text).names.length > 0

  /**
   * `shared` is a top-level `data Name`, which other code reads or nothing does:
   * a step's own data is exported for whatever needs it, marked public so that knip doesn't report it.
   */
  const block = (line: Line, name: string, nameAt?: number, doc?: Line, shared = true) => {
    const lines = line.children
    const spread = lines[0]?.keyword.startsWith('...') ? lines[0] : undefined
    for (const other of lines.slice(1))
      if (other.keyword.startsWith('...'))
        fail('A data extends one other data, on its first line', other.start)
    const { fields, others } = readFields(spread ? lines.slice(1) : lines)
    if (fields.length === 0 && !spread)
      fail("Write the data's fields below it, one a line: `A: point`", line.start)
    for (const f of fields) declare(f.name, f.nameAt)
    const moduleReads = c.block.moduleReads
    c.block.moduleReads = undefined

    if (doc) {
      const text = source.slice(doc.start, lastLine(doc).end)
      if (shared) c.out.emit(text, doc.start, true)
      else
        c.out.emit(text.replace(/\*\/$/, '').trimEnd(), doc.start, true).emit('\n * @public\n */')
      c.out.emit('\n')
    } else if (!shared) c.out.emit('/** @public */\n')
    c.out.emit('export const ', line.start)
    if (nameAt === undefined) c.out.emit(name)
    else c.out.emit(name, nameAt, true)
    c.out.emit(' = ')
    if (spread) {
      const base = spread.keyword.slice(3)
      if (!/^[A-Za-z_]\w*$/.test(base))
        fail('Write `...Name`, the data this one extends', spread.start)
      c.out.emit(base, spread.start + 3, true).emit('.extend({\n')
    } else c.out.emit('$data({\n')
    for (const f of fields) {
      field(f, (one) => !readsData(one.initial!.text))
      c.out.emit(',\n')
    }
    c.out.emit('})')
    for (const f of fields)
      if (f.initial && readsData(f.initial.text)) {
        c.out.emit(`\n.default('${f.name}', `, f.initial.start)
        scopeFunction(f.initial.text, f.initial.start)
        c.out.emit(')')
      }
    // A default of a field the data extends, which reads the others: `default figure = [A, B].every(drawable)`.
    for (const other of others.filter((o) => o.keyword === 'default')) {
      const match = /^([A-Za-z_]\w*)\s*=(?!=)\s*/.exec(other.rest)
      if (!match) fail('Write `default figure = …`, a field the data extends', other.start)
      if (fields.some((f) => f.name === match![1]))
        fail(
          `Write the default of \`${match![1]}\` on its field: \`${match![1]}: kind = …\``,
          other.start,
        )
      const at = other.restStart + match![0].length
      c.out
        .emit(`\n.default(`, other.start)
        .emit(`'${match![1]}'`, other.restStart, true)
        .emit(', ')
      scopeFunction(other.rest.slice(match![0].length), at)
      c.out.emit(')')
    }
    for (const other of others) {
      if (other.keyword === 'default') continue
      if (other.keyword === 'require') {
        if (other.rest === '') fail('Write what the data must hold: `require A !== B`', other.start)
        const message = other.children
        if (message.length === 0)
          fail('Write below it, indented, what the teacher is told when it fails', other.start)
        c.out.emit('\n.require(', other.start)
        scopeFunction(other.rest, other.restStart)
        const text = source.slice(message[0]!.start, lastLine(message.at(-1)!).end)
        c.out.emit(', ').emit(JSON.stringify(joinLines(text)), message[0]!.start)
        c.out.emit(')')
      } else if (other.keyword === 'complete') {
        const { text, start } = clause(other)
        if (text === '')
          fail(
            'Write the function that completes the data: `complete nameSides(vertices)`',
            other.start,
          )
        c.out.emit('\n.complete(', other.start)
        // `complete nameSides` gives the whole data to a helper; `complete nameSides(vertices)` reads it.
        if (/^[A-Za-z_]\w*$/.test(text)) c.out.emit(text, start, true)
        else scopeFunction(text, start)
        c.out.emit(')')
      } else
        report(
          new StepError(
            "A data's line is a field, `A: point`, `default …`, `require …` or `complete …`",
            other.start,
          ),
        )
    }
    c.out.emit(`\nexport type ${name} = $DataOf<typeof ${name}>\n`)
    c.block.moduleReads = moduleReads
  }

  return { block }
}

export type DataCompiler = ReturnType<typeof createDataCompiler>
