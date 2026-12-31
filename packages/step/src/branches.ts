import { type Line, lastLine } from './parse'

/**
 * A frequent mistake of a feedback, read as the branch it is, `if [name] …`, closed by `mistake`:
 * its name, and its condition or the helper that finds it, with the values the helper gives.
 */
export type NamedMistake = Line & {
  mistake: {
    name: { text: string; start: number }
    condition?: { text: string; start: number }
    from?: {
      text: string
      start: number
      /** Each where the file names it, or for a mistake after the first below a `with`, where that mistake is. */
      given: { name: string; start: number; written: boolean }[]
    }
  }
}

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
    ...(keyword === 'if' ? { condition: found } : { from: { ...found, given: [] } }),
  }
}

/**
 * The mistakes below `with part from diagnosis`, each `mistake name`, which `diagnosis('name')` finds
 * and gives `part`, for what the coach says; or `with diagnosis`, which gives nothing.
 */
function readWith(line: Line, fail: Fail) {
  const match = /^(?:([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)*)\s+from\s+)?([A-Za-z_][\w.]*)$/.exec(
    line.rest,
  )
  if (!match)
    return fail(
      'Write `with diagnosis`, or `with part from diagnosis` when it gives values, then each `mistake name` below it',
      line.restStart,
    )
  const [, given = '', helper] = match as unknown as [string, string | undefined, string]
  if (line.children.length === 0)
    fail('Write each mistake below it, indented: `mistake name`, then its lines', line.start)
  return line.children.map((child, i) => {
    if (child.keyword !== 'mistake' || !/^[\w-]+$/.test(child.rest))
      fail('`with` holds mistakes only, each `mistake name`, its lines below it', child.start)
    if (child.children.length === 0)
      fail('Write what the coach does below the mistake, indented', child.start)
    const from = {
      text: helper,
      start: line.restStart + line.rest.length - helper.length,
      given: [...given.matchAll(/\w+/g)].map((name) => ({
        name: name[0],
        start: i === 0 ? line.restStart + name.index : child.restStart,
        written: i === 0,
      })),
    }
    return { line: child, mistake: { name: { text: child.rest, start: child.restStart }, from } }
  })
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
 */
export function listMistakes(lines: Line[], fail: Fail): Line[] {
  const result: Line[] = []
  const open = () => {
    const last = result.at(-1)
    return last?.keyword === 'if' || last?.keyword === 'else'
  }
  const add = (line: Line, mistake: NamedMistake['mistake'], follows: boolean) => {
    const children = closeWithMistake(line, listMistakes(line.children, fail), fail)
    const branch: NamedMistake = { ...line, keyword: follows ? 'else' : 'if', children, mistake }
    result.push(branch)
  }
  for (const line of lines) {
    if (/^\[[\w-]+\]\s+from\s+[\w.]+(?:\s+gives\s[\w\s,]+)?$/.test(line.rest.replace(/^if\s+/, '')))
      fail(
        'A mistake that a helper finds is written `mistake name from helper`, or, for several, `with part from diagnosis` and each `mistake name` below it',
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
      readWith(line, fail).forEach(({ line: child, mistake }, i) => {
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
      result.push({ ...line, children: listMistakes(line.children, fail) })
    else result.push(line)
  }
  return result
}
