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

/**
 * The opening line of a page's `step` block, ```` ```step SineDerivative ````, which names the step its lines make
 * (`readPageSteps`): its `name`, with the step it derives from, ```` ```step Quadruple from Double ````;
 * or of an `exercise` block, ```` ```exercise ZeroToTen from PythonCode ````, an exercise written once with its props;
 * or of a `sequence` block, ```` ```sequence python-as-calculator ````, its id, its exercises the lines below from the first column.
 */
export const stepFence =
  /^(?<fence>`{3,}|~{3,})(?<lang>step|exercise|sequence)(?<space>[ \t]+)(?<name>[A-Za-z_\d][\w/-]*(?:[ \t]+from[ \t]+[A-Za-z_][\w.]*)?)/

/**
 * The lines of a file, each with those indented below it, blank lines and `//` comments left out.
 * In a page's `step` block, the fence line stands for `step <name>`, and the block's lines, from column 0, are its clauses,
 * as in an `exercise` block, whose fence line stands for `exercise <name> from <base>`,
 * which the steps, fragments and texts it declares, each a `step`, `fragment` or `text` line from column 0, may follow.
 */
export function parseLines(source: string): Line[] {
  const declarations = new Set(['step', 'fragment', 'text'])
  const roots: Line[] = []
  const stack: Line[] = []
  let offset = 0
  let fence: { line: Line; marker: string } | undefined
  let openImport: Line | undefined
  for (const raw of source.split('\n')) {
    const start = offset
    offset += raw.length + 1
    const text = raw.trimEnd()
    const trimmed = text.trimStart()
    if (trimmed === '' || trimmed.startsWith('//')) continue
    const opening = stepFence.exec(text)
    if (opening) {
      const { fence: marker = '', lang = 'step', space = '', name = '' } = opening.groups!
      const keywordStart = start + marker.length
      const line: Line = {
        indent: -1,
        keyword: lang,
        rest: name,
        start: keywordStart,
        restStart: keywordStart + lang.length + space.length,
        end: keywordStart + lang.length + space.length + name.length,
        children: [],
      }
      roots.push(line)
      stack.length = 0
      stack.push(line)
      fence = { line, marker }
      continue
    }
    if (fence && trimmed.startsWith(fence.marker) && /^[`~]+$/.test(trimmed)) {
      fence = undefined
      stack.length = 0
      continue
    }
    const indent = text.length - trimmed.length
    // `possible if` is one keyword, apart from a chain's `if`; `tell again`, which branches replaced, too, to say so.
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
    // An import outside a page's step blocks, one written on several lines up to its `} from …`, is the module's (`readPageSteps`).
    if (!fence && indent === 0 && keyword === 'import') {
      roots.push(line)
      openImport = /\bfrom\b|^import\s+['"]/.test(trimmed) ? undefined : line
      stack.length = 0
      continue
    }
    if (openImport) {
      openImport.children.push(line)
      if (indent === 0) openImport = undefined
      continue
    }
    // Below its clauses, a block declares the steps, fragments and texts its step uses, as a `.step` file does:
    // each from the first column, its own clauses indented below it.
    if (fence && indent === 0) {
      stack.length = 0
      if (declarations.has(keyword)) {
        roots.push(line)
        stack.push(line)
        continue
      }
      // A clause of the block's step: after a declaration, the compiler says it comes too late (`compileStep`).
      stack.push(fence.line)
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
    /** For a rule of French prose, which leaves the exercise working: what to write instead, where. */
    readonly rewrite?: { start: number; end: number; text: string },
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
