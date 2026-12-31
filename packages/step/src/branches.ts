import type { Definition } from './code'
import { type Line, lastLine } from './parse'

/**
 * A frequent mistake of a feedback, read as the branch it is, `if [name] …`, closed by `mistake`:
 * its name, and its condition, the helper that finds it or the diagnosis that lists it.
 */
export type NamedMistake = Line & {
  mistake: {
    name: { text: string; start: number }
    condition?: { text: string; start: number }
    from?: { text: string; start: number }
    /** Below a `with`, the value that holds its diagnosis, and what the file names of a mistake's data. */
    diagnosis?: { value: string; given?: Given }
  }
}

type Name = { text: string; start: number }

/** The data of a mistake, named whole, `with total from …`, or by field, `with { part, factor: times } from …`. */
export type Given = { name: Name } | { fields: { field: Name; name: Name }[]; start: number }

type Fail = (message: string, offset: number) => never

const helperName = /^[A-Za-z_][\w.]*$/
const mistakeName = /^[\w-]+/

/** The clauses of a mistake that the final question reads, last below it. */
const texts = new Set(['description', 'tip'])

/** The lines below a mistake, its texts below a closing `mistake` as a branch's chain ends with. */
function closeWithMistake(line: Line, children: Line[], fail: Fail): Line[] {
  const said = children.filter((child) => texts.has(child.keyword))
  const steps = children.filter((child) => !texts.has(child.keyword))
  const late = steps.find((step) => said.some((text) => text.start < step.start))
  if (late)
    fail(
      '`description` and `tip` go last below a mistake, after what the coach does: the final question reads them',
      late.start,
    )
  const { end } = lastLine(line)
  return [
    ...steps,
    {
      indent: line.indent + 2,
      keyword: 'mistake',
      rest: '',
      start: said[0]?.start ?? end,
      restStart: said[0]?.start ?? end,
      end,
      children: said,
    },
  ]
}

/** Reads `mistake name if condition` or `mistake name from helper`, `rest` being what follows `mistake`, at `start`. */
function readMistake(line: Line, rest: string, start: number, fail: Fail) {
  const name = mistakeName.exec(rest)?.[0]
  const after = /^\s+(if|from)\s+(\S[\s\S]*)$/.exec(rest.slice(name?.length ?? 0))
  if (!name || !after)
    return fail(
      'Write `mistake name if condition`, such as `mistake reversed if attempt == -expected`, or `mistake name from helper`',
      start,
    )
  const [, keyword, text] = after as unknown as [string, string, string]
  const found = {
    text: text.trimEnd(),
    start: start + name.length + after[0].indexOf(text, after[0].indexOf(keyword) + keyword.length),
  }
  if (keyword === 'from' && !helperName.test(found.text))
    fail(
      'After `from`, name the helper that finds the mistake: `mistake name from helper`',
      found.start,
    )
  return {
    name: { text: name, start },
    ...(keyword === 'if' ? { condition: found } : { from: found }),
  }
}

/** Reads what a `with` names of its mistakes' data, `total` or `{ part, factor: times }`, written at `start`. */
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
 * The mistakes below `with { part } from diagnose(…)`, each `mistake name`, which the diagnosis lists (`Diagnosis` in `@learning/core`)
 * with its data, for what the coach says; `with total from diagnose(…)`, which names the data whole; or `with diagnose(…)`, which names none.
 */
function readWith(line: Line, value: string, fail: Fail) {
  const [named = '', data] = /^(\{[^}]*\}|[A-Za-z_]\w*)\s+from(?:\s+|$)/.exec(line.rest) ?? []
  const text = line.rest.slice(named.length)
  if (text === '' || /^(?:\w+\s+\w|\w+\s*,|\{)/.test(text))
    fail(
      'Write `with diagnose(…)`, or `with { part } from diagnose(…)` to read its data, then each `mistake name` below it',
      line.restStart,
    )
  if (line.children.length === 0)
    fail('Write each mistake below it, indented: `mistake name`, then its lines', line.start)
  const given = data === undefined ? undefined : readGiven(data, line.restStart, fail)
  const mistakes = line.children.map((child) => {
    if (child.keyword !== 'mistake' || !/^[\w-]+$/.test(child.rest))
      fail('`with` holds mistakes only, each `mistake name`, its lines below it', child.start)
    if (child.children.length === 0)
      fail('Write what the coach does below the mistake, indented', child.start)
    return {
      line: child,
      mistake: {
        name: { text: child.rest, start: child.restStart },
        diagnosis: { value, given },
      },
    }
  })
  return { mistakes, definition: { line, name: value, text, start: line.restStart + named.length } }
}

const closing = new Set(['again', 'move'])

/** Whether branches all close, so that what follows them is what is left when none holds. */
const close = (lines: Line[]): boolean =>
  lines.every((line) => {
    if ('mistake' in line) return true
    const last = line.children.at(-1)
    if (!last) return false
    if (closing.has(last.keyword)) return true
    if (last.keyword !== 'if' && last.keyword !== 'else') return false
    const from = line.children.findLastIndex((child) => child.keyword === 'if')
    return last.keyword === 'else' && last.rest === '' && close(line.children.slice(from))
  })

/**
 * The lines of a feedback whose mistakes are branches of its chain, `if`, `else if`:
 * `mistake name if condition`, `else mistake name …`, and those below a `with`,
 * which go on with the branches above it, as each of those closes.
 * The diagnosis of each `with` is added to `diagnoses`, a value that the feedback computes once for its mistakes.
 */
export function listMistakes(lines: Line[], fail: Fail, diagnoses: Definition[]): Line[] {
  const result: Line[] = []
  const open = () => {
    const last = result.at(-1)
    return last?.keyword === 'if' || last?.keyword === 'else'
  }
  const add = (line: Line, mistake: NamedMistake['mistake'], follows: boolean) => {
    const children = closeWithMistake(line, listMistakes(line.children, fail, diagnoses), fail)
    const branch: NamedMistake = { ...line, keyword: follows ? 'else' : 'if', children, mistake }
    result.push(branch)
  }
  for (const line of lines) {
    if (/^\[[\w-]+\]\s+from\s+[\w.]+(?:\s+gives\s[\w\s,]+)?$/.test(line.rest.replace(/^if\s+/, '')))
      fail(
        'A mistake that a helper finds is written `mistake name from helper`, or, for those of a diagnosis, `with { part } from diagnose(…)` and each `mistake name` below it',
        line.start,
      )
    if (line.keyword === 'mistake' && line.rest === '')
      fail(
        'Name the mistake where its branch starts, `mistake name if condition`, with its `description` and its `tip` last below it',
        line.start,
      )
    if (line.keyword === 'with') {
      const from = result.findLastIndex((before) => before.keyword === 'if')
      const last = result.at(-1)
      const ended = last?.keyword === 'else' && !('mistake' in last) && !/^if(\s|$)/.test(last.rest)
      const follows = open() && !ended && close(result.slice(from))
      const value = `$diagnosis${diagnoses.length || ''}`
      const { mistakes, definition } = readWith(line, value, fail)
      diagnoses.push(definition)
      mistakes.forEach(({ line: child, mistake }, i) => {
        add(child, mistake, follows || i > 0)
      })
      continue
    }
    if (line.keyword === 'mistake' && line.rest !== '') {
      if (open()) fail('After other branches, write `else mistake name …`', line.start)
      add(line, readMistake(line, line.rest, line.restStart, fail), false)
      continue
    }
    const following = line.keyword === 'else' ? /^mistake\s+/.exec(line.rest) : null
    if (following) {
      const at = following[0].length
      add(line, readMistake(line, line.rest.slice(at), line.restStart + at, fail), true)
      continue
    }
    if (line.keyword === 'if' || line.keyword === 'else' || line.keyword === 'each')
      result.push({ ...line, children: listMistakes(line.children, fail, diagnoses) })
    else result.push(line)
  }
  return result
}
