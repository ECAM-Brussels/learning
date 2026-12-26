/**
 * A line of a `.step` file and those indented below it:
 * `keyword` its first word, `rest` what follows it, at `restStart` in the file,
 * and `block` the text of its rest and of the lines below it, for a clause that continues on them.
 */
export type Line = {
  indent: number
  keyword: string
  rest: string
  start: number
  restStart: number
  end: number
  children: Line[]
}

/** The lines of a file, each with those indented below it, blank lines and `//` comments left out. */
export function parseLines(source: string): Line[] {
  const roots: Line[] = []
  const stack: Line[] = []
  let offset = 0
  for (const raw of source.split('\n')) {
    const start = offset
    offset += raw.length + 1
    const text = raw.trimEnd()
    const trimmed = text.trimStart()
    if (trimmed === '' || trimmed.startsWith('//')) continue
    const indent = text.length - trimmed.length
    // `tell again` and `possible if` are one keyword each, apart from a chain's `again` and prose's `if`.
    const keyword = /^(?:tell again(?=\s|$)|possible if(?=\s|$)|\S+)/.exec(trimmed)![0]
    const afterKeyword = trimmed.slice(keyword.length)
    const rest = afterKeyword.trimStart()
    const line: Line = {
      indent,
      keyword,
      rest,
      start: start + indent,
      restStart: start + indent + keyword.length + (afterKeyword.length - rest.length),
      end: start + text.length,
      children: [],
    }
    while (stack.length > 0 && stack.at(-1)!.indent >= indent) stack.pop()
    const parent = stack.at(-1)
    if (parent) parent.children.push(line)
    else roots.push(line)
    stack.push(line)
  }
  return roots
}

/** The last line of a line's block, itself or the last of those below it. */
export function lastLine(line: Line): Line {
  const last = line.children.at(-1)
  return last ? lastLine(last) : line
}

/** The text of a clause that continues on the lines below it, as it is written, and where it starts. */
export function clauseText(source: string, line: Line) {
  return { text: source.slice(line.restStart, lastLine(line).end), start: line.restStart }
}

/** A mistake in a `.step` file, at an offset of it. */
export class StepError extends Error {
  constructor(
    message: string,
    readonly offset: number,
  ) {
    super(message)
  }
}

/**
 * The TypeScript below a `helpers` line, which a file's steps call, copied as it is written,
 * and where the line is: `undefined` when the file has none.
 */
export function findHelpers(source: string) {
  const marker = /^helpers[ \t]*$/m.exec(source)
  if (!marker) return undefined
  const start = marker.index + marker[0].length + 1
  return { marker: marker.index, start, code: source.slice(start).trimEnd() }
}
