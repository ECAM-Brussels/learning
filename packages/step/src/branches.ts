import type { Definition } from './code'
import { type Line } from './parse'

/**
 * A `case trig-sign` below a `with`, read as a branch of the feedback's chain, `if`, `else if`:
 * the name its diagnosis gives it, the value that holds the diagnosis, and what the file names of its data.
 */
export type Case = Line & {
  case: { name: Name; diagnosis: { value: string; given?: Given } }
}

type Name = { text: string; start: number }

/** The data of a case, named whole, `with total from …`, or by field, `with { part, factor: times } from …`. */
export type Given = { name: Name } | { fields: { field: Name; name: Name }[]; start: number }

type Fail = (message: string, offset: number) => never

/** Reads what a `with` names of its cases' data, `total` or `{ part, factor: times }`, written at `start`. */
function readGiven(text: string, start: number, fail: Fail): Given {
  if (!text.startsWith('{')) return { name: { text, start } }
  const inside = text.slice(1, -1)
  const fields = [...inside.matchAll(/[^,]+/g)].flatMap((written) => {
    if (written[0].trim() === '') return []
    const at = start + 1 + written.index
    const parts = /^(\s*)([A-Za-z_]\w*)(?:(\s*:\s*)([A-Za-z_]\w*))?\s*$/.exec(written[0])
    if (!parts)
      return fail(
        'Between the braces, write fields of the data, `{ part }`, or `{ part: place }` to name one otherwise',
        at + /^\s*/.exec(written[0])![0].length,
      )
    const [, lead = '', field = '', colon = '', name] = parts
    const fieldAt = at + lead.length
    return [
      {
        field: { text: field, start: fieldAt },
        name: {
          text: name ?? field,
          start: name ? fieldAt + field.length + colon.length : fieldAt,
        },
      },
    ]
  })
  if (fields.length === 0) fail('Name a field of the data between the braces, `{ part }`', start)
  return { fields, start }
}

/**
 * The cases below `with { part } from diagnose(…)`, each `case name`, a mistake which the diagnosis lists (`Diagnosis` in `@learning/core`)
 * with its data, for what the coach says; `with total from diagnose(…)`, which names the data whole; or `with diagnose(…)`, which names none.
 */
function readWith(line: Line, value: string, fail: Fail) {
  const [named = '', data] = /^(\{[^}]*\}|[A-Za-z_]\w*)\s+from(?:\s+|$)/.exec(line.rest) ?? []
  const text = line.rest.slice(named.length)
  if (text === '' || /^(?:\w+\s+\w|\w+\s*,|\{)/.test(text))
    fail(
      'Write `with diagnose(…)`, or `with { part } from diagnose(…)` to read its data, then each `case name` below it',
      line.restStart,
    )
  if (line.children.length === 0)
    fail('Write each case below it, indented: `case name`, then its lines', line.start)
  const given = data === undefined ? undefined : readGiven(data, line.restStart, fail)
  const cases = line.children.map((child) => {
    if (child.keyword !== 'case' || !/^[\w-]+$/.test(child.rest))
      fail(
        '`with` holds cases only, each `case name`, a mistake of the diagnosis, its lines below it',
        child.start,
      )
    return {
      line: child,
      case: { name: { text: child.rest, start: child.restStart }, diagnosis: { value, given } },
    }
  })
  return { cases, definition: { line, name: value, text, start: line.restStart + named.length } }
}

const closing = new Set(['again', 'move', 'mistake'])

/** Whether branches all close, so that what follows them is what is left when none holds. */
const close = (lines: Line[]): boolean =>
  lines.every((line) => {
    const last = line.children.at(-1)
    if (!last) return false
    if (closing.has(last.keyword)) return true
    if (last.keyword !== 'if' && last.keyword !== 'else') return false
    const from = line.children.findLastIndex((child) => child.keyword === 'if')
    return last.keyword === 'else' && last.rest === '' && close(line.children.slice(from))
  })

/**
 * The lines of a feedback, the cases below each `with` as branches of its chain, `if`, `else if`,
 * which go on with the branches above it when each of those closes.
 * The diagnosis of each `with` is added to `diagnoses`, a value that the feedback computes once for its cases.
 */
export function readCases(lines: Line[], fail: Fail, diagnoses: Definition[]): Line[] {
  const result: Line[] = []
  for (const line of lines) {
    if (
      /^mistake\s/.test(line.keyword === 'else' ? line.rest : `${line.keyword} ${line.rest}`) &&
      line.rest !== ''
    )
      fail(
        'A frequent mistake is a branch that ends with `mistake`: write `if [name] condition`, and last below it `mistake`, with its `description` and its `tip`',
        line.start,
      )
    if (line.keyword === 'case') fail('A `case` goes below `with diagnose(…)`', line.start)
    if (line.keyword === 'with') {
      const from = result.findLastIndex((before) => before.keyword === 'if')
      const last = result.at(-1)
      const open = last?.keyword === 'if' || last?.keyword === 'else'
      const ended = last?.keyword === 'else' && !('case' in last) && !/^if(\s|$)/.test(last.rest)
      const follows = open && !ended && close(result.slice(from))
      const { cases, definition } = readWith(line, `$diagnosis${diagnoses.length || ''}`, fail)
      diagnoses.push(definition)
      cases.forEach(({ line: child, case: read }, i) => {
        const branch: Case = {
          ...child,
          keyword: follows || i > 0 ? 'else' : 'if',
          children: readCases(child.children, fail, diagnoses),
          case: read,
        }
        result.push(branch)
      })
    } else if (['if', 'else', 'each'].includes(line.keyword))
      result.push({ ...line, children: readCases(line.children, fail, diagnoses) })
    else result.push(line)
  }
  return result
}
