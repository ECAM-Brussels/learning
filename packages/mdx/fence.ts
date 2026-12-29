/** The fences of a framework's component, and the language `Code` takes for each. */
const jsLangs: Record<string, string> = {
  tsx: 'tsx',
  jsx: 'jsx',
  ts: 'typescript',
  typescript: 'typescript',
  js: 'javascript',
  javascript: 'javascript',
}

/**
 * The options a code block takes after its language, `true` for a word and `string` for `name="value"`.
 * `run` is the word that makes a Python block run; a JavaScript block runs with `framework`.
 */
const options: Record<
  'python' | 'js' | 'mdx' | 'step' | 'exercise' | 'sequence',
  Record<string, true | string>
> = {
  python: { run: true, math: true, highlight: '', manual: true, side: true },
  js: { framework: '', root: '', highlight: '', manual: true, side: true },
  // An example that the reader edits, and sees as a page beside it (`@learning/playground`).
  mdx: { playground: true },
  // An exercise, which the page shows where the block is (`listStepFences`), unless it is an `example` of the language.
  step: { example: true, id: '' },
  // An exercise written once with its props, ```` ```exercise ZeroToTen from PythonCode ````, shown where the block is.
  exercise: { id: '' },
  // A sequence, ```` ```sequence python-as-calculator ````, its id after the language, and its exercises below.
  sequence: {},
}

/**
 * The component a page's `sequence` block compiles to, named after its id (`python-as-calculator`, `PythonAsCalculatorSequence`):
 * the page imports it from itself, as it does its `exercise` blocks.
 */
export const nameSequence = (id: string) =>
  id
    .split(/[^A-Za-z\d]+/)
    .filter(Boolean)
    .map((word) => word[0]!.toUpperCase() + word.slice(1))
    .join('')
    .replace(/^(?=\d)/, 'S') + 'Sequence'

/** A sequence's id, as its `sequence` block writes it after the language. */
export const sequenceId = /^\s*([A-Za-z\d][\w/-]*)(?=\s|$)/

type Fence = {
  /** Whether the block is an editor that runs, rather than highlighted code. */
  runs: boolean
  /** Whether the block, in MDX, is a playground: an editor beside the page it writes. */
  playground?: boolean
  /**
   * The exercise a `step`, `exercise` or `sequence` block shows, and the id its answers are saved under:
   * a sequence's own, which its exercises are saved under by position.
   */
  step?: { name: string; id: string; sequence?: true }
  /** The props of `Code`, for a block that runs. */
  props: Record<string, unknown>
  /** What is wrong with its options, which the pipeline leaves out and `issues.ts` reports. */
  issues: string[]
}

/** What a code block's options (its `meta`, after the language) ask for, from its language and its code. */
export function readFence(
  lang: string | null | undefined,
  meta: string | null | undefined,
  value: string,
): Fence {
  const issues: string[] = []
  const given = new Map<string, string | true>()
  const pair = /\s*([A-Za-z][\w-]*)(?:="([^"]*)")?\s*/y
  // A `step` block names its step first, ```` ```step SineDerivative ````, with the one it derives from:
  // ```` ```step Quadruple from Double ````. A step's name starts with a capital.
  // An `exercise` block names its exercise and the step it is: ```` ```exercise ZeroToTen from PythonCode ````.
  const named =
    lang === 'step'
      ? /^\s*([A-Z]\w*)(?:\s+from\s+[A-Z]\w*)?(?=\s|$)/.exec(meta ?? '')
      : lang === 'exercise'
        ? /^\s*([A-Z]\w*)\s+from\s+[A-Z][\w.]*(?=\s|$)/.exec(meta ?? '')
        : lang === 'sequence'
          ? sequenceId.exec(meta ?? '')
          : null
  // An exercise's name without its step, which the issue below reports, is no option either.
  const unnamed = lang === 'exercise' && !named ? /^\s*[A-Z]\w*(?=\s|$)/.exec(meta ?? '') : null
  const source = (meta ?? '').slice((named ?? unnamed)?.[0].length ?? 0)
  while (pair.lastIndex < source.length) {
    const start = pair.lastIndex
    const match = pair.exec(source)
    if (!match) {
      issues.push(
        `Can't read \`${source.slice(start).trim()}\`: write words, such as \`run\`, or \`name="value"\``,
      )
      break
    }
    const [, name = '', value] = match
    if (given.has(name)) issues.push(`\`${name}\` is given twice`)
    given.set(name, value ?? true)
  }

  const kind =
    lang === 'python'
      ? 'python'
      : lang === 'mdx' || lang === 'step' || lang === 'exercise' || lang === 'sequence'
        ? lang
        : lang && lang in jsLangs
          ? 'js'
          : undefined
  const allowed: Record<string, true | string> = kind ? options[kind] : {}
  for (const [name, value] of given) {
    if (!(name in allowed)) {
      if (name === 'run' && kind === 'js') {
        issues.push(
          'A JavaScript block runs with `framework="solid"` or `framework="react"`, not `run`',
        )
      } else if (name === 'run' && (lang === 'py' || lang === 'python3')) {
        issues.push(`Write \`python run\`: only a \`python\` block runs`)
      } else {
        const names = Object.keys(allowed)
        issues.push(
          `\`${name}\` is not an option of a code block in ${lang ? `\`${lang}\`` : 'no language'}` +
            (names.length
              ? `: it takes ${names.map((n) => `\`${n}\``).join(', ')}`
              : ', which takes none'),
        )
      }
    } else if (allowed[name] === true && value !== true) {
      issues.push(`\`${name}\` is a word, without a value`)
    } else if (allowed[name] !== true && value === true) {
      issues.push(`\`${name}\` takes a value, \`${name}="…"\``)
    }
  }

  const flag = (name: string) => given.get(name) === true
  const text = (name: string) => {
    const value = given.get(name)
    return typeof value === 'string' ? value : undefined
  }
  const framework = text('framework')
  if (framework !== undefined && framework !== 'solid' && framework !== 'react') {
    issues.push('`framework` is "solid" or "react"')
  }
  const runs =
    kind === 'python'
      ? flag('run')
      : kind === 'js' && (framework === 'solid' || framework === 'react')
  if (kind === 'step') {
    if (flag('example')) return { runs: false, props: {}, issues }
    const name = named?.[1]
    if (!name)
      issues.push(
        'A `step` block names the step the page shows there, ```` ```step SineDerivative ````, its clauses below from the first column: write `step example` to show code instead',
      )
    // Below its clauses, the block may declare the steps it uses, as a `.step` file does: only a first line is one too many.
    else if (/^(?:step|exercise)\s/.test(value.replace(/^(?:[ \t]*(?:\/\/.*)?\n)+/, '')))
      issues.push(
        `The fence names the step: write its clauses from the first column, without a \`step ${name}\` line`,
      )
    const id = text('id') ?? name?.replaceAll(/(?<=[a-z\d])(?=[A-Z])/g, '-').toLowerCase()
    return { runs: false, ...(name ? { step: { name, id: id! } } : {}), props: {}, issues }
  }
  if (kind === 'exercise') {
    const name = named?.[1]
    if (!name)
      issues.push(
        'An `exercise` block names its exercise and the step it is, ```` ```exercise ZeroToTen from PythonCode ````, its props below from the first column',
      )
    else if (/^exercise\s/.test(value.replace(/^(?:[ \t]*(?:\/\/.*)?\n)+/, '')))
      issues.push(
        `The fence names the exercise: write its props from the first column, without an \`exercise ${name}\` line`,
      )
    const id = text('id') ?? name?.replaceAll(/(?<=[a-z\d])(?=[A-Z])/g, '-').toLowerCase()
    return { runs: false, ...(name ? { step: { name, id: id! } } : {}), props: {}, issues }
  }
  if (kind === 'sequence') {
    const id = named?.[1]
    if (!id)
      issues.push(
        'A `sequence` block gives its id after the language, ```` ```sequence python-as-calculator ````, its exercises below from the first column',
      )
    return {
      runs: false,
      ...(id ? { step: { name: nameSequence(id), id, sequence: true as const } } : {}),
      props: {},
      issues,
    }
  }
  if (kind && kind !== 'mdx' && !runs) {
    const needs = kind === 'python' ? '`run`' : '`framework="…"`'
    for (const name of ['math', 'root', 'highlight', 'manual', 'side'].filter((n) =>
      given.has(n),
    )) {
      if (name in allowed)
        issues.push(`\`${name}\` only applies to a block that runs, with ${needs}`)
    }
  }

  // Lines after `#| hidden` run after the student's code but aren't shown.
  const lines = value.split('\n')
  const marker = kind === 'python' ? lines.findIndex((line) => line.trim() === '#| hidden') : -1
  if (kind === 'python' && marker !== -1 && !runs) {
    issues.push('`#| hidden` only hides lines of a block that runs, `python run`: here it is shown')
  }
  const shown = marker === -1 ? value : lines.slice(0, marker).join('\n')
  const hidden = marker === -1 ? undefined : lines.slice(marker + 1).join('\n')

  const highlight = readLines(text('highlight') ?? '', shown.split('\n').length, issues)
  if (kind === 'mdx' && flag('playground'))
    return { runs: false, playground: true, props: {}, issues }
  if (!runs) return { runs: false, props: {}, issues }
  const root = text('root')
  const shared = {
    highlight,
    mode: flag('manual') ? 'manual' : 'automatic',
    ...(flag('side') ? { layout: 'side' } : {}),
  }
  return {
    runs: true,
    props:
      kind === 'js'
        ? {
            lang: jsLangs[lang ?? ''],
            children: value,
            run: true,
            framework,
            ...(root ? { root } : {}),
            ...shared,
          }
        : {
            lang,
            children: shown,
            ...(hidden ? { hidden } : {}),
            run: true,
            math: flag('math'),
            ...shared,
          },
    issues,
  }
}

/** The lines `highlight="1,4-6"` lists, each between 1 and `count`. */
function readLines(list: string, count: number, issues: string[]) {
  const lines: number[] = []
  if (!list.trim()) return lines
  for (const item of list.split(',')) {
    const [, from, to] = /^\s*(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(item) ?? []
    const start = Number(from)
    const end = to === undefined ? start : Number(to)
    if (!from || start < 1 || end < start || end > count) {
      issues.push(
        `\`highlight\` lists lines between 1 and ${count}, such as "2,4-6": \`${item.trim()}\` is not`,
      )
      continue
    }
    for (let line = start; line <= end; line++) lines.push(line)
  }
  return lines
}

/**
 * The fenced code blocks of a source, each from its opening fence to the end of its closing one,
 * or to the end of the source when it never closes.
 */
export function findFencedBlocks(source: string) {
  const blocks: { start: number; end: number }[] = []
  let open: { fence: string; start: number } | undefined
  let offset = 0
  for (const line of source.split('\n')) {
    const fence = /^[ \t]*(`{3,}|~{3,})/.exec(line)?.[1]
    if (!open) {
      if (fence) open = { fence, start: offset }
    } else if (line.trimStart().startsWith(open.fence)) {
      blocks.push({ start: open.start, end: offset + line.length })
      open = undefined
    }
    offset += line.length + 1
  }
  if (open) blocks.push({ start: open.start, end: source.length })
  return blocks
}

/**
 * The page's own imports, MDX's `import` statements, each from its first column to the end of its line of `from '…'`,
 * outside code blocks: what its `step` blocks read too (`readPageSteps`).
 */
export function listPageImports(source: string) {
  const code = findFencedBlocks(source)
  const imports: { start: number; end: number }[] = []
  const statement = /^import\b\s*(?:[^'"]*?\bfrom\s*)?(['"])[^'"\n]*\1[^\n]*/gm
  for (const match of source.matchAll(statement)) {
    const start = match.index
    if (code.some((block) => block.start <= start && start < block.end)) continue
    imports.push({ start, end: start + match[0].length })
  }
  return imports
}

/** The inline code of a text, `` `…` `` and ``` `` … `` ```, each closed on its line by as many backticks. */
export function findCodeSpans(text: string) {
  const spans: { start: number; end: number }[] = []
  let i = 0
  while (i < text.length) {
    if (text[i] !== '`') {
      i++
      continue
    }
    let length = 0
    while (text[i + length] === '`') length++
    const run = '`'.repeat(length)
    const lineEnd = text.includes('\n', i) ? text.indexOf('\n', i) : text.length
    let close = text.indexOf(run, i + length + 1)
    while (
      close >= 0 &&
      close < lineEnd &&
      (text[close - 1] === '`' || text[close + length] === '`')
    )
      close = text.indexOf(run, close + 1)
    if (close >= 0 && close + length <= lineEnd) {
      spans.push({ start: i, end: close + length })
      i = close + length
    } else i++
  }
  return spans
}

/**
 * The `step` and `exercise` blocks of a page, `step example` included, each with where its code is,
 * and whether a list or a directive holds it, indented (`nested`).
 */
export function listStepBlocks(source: string) {
  return findFencedBlocks(source).flatMap(({ start, end }) => {
    const newline = source.indexOf('\n', start)
    const opening = source.slice(start, newline === -1 || newline > end ? end : newline)
    const match = /^([ \t]*)(`{3,}|~{3,})(step|exercise|sequence)(?:[ \t]+(.*))?$/.exec(opening)
    if (!match) return []
    const codeStart = Math.min(start + opening.length + 1, end)
    const lastLine = source.lastIndexOf('\n', end - 1)
    const closed =
      lastLine >= codeStart &&
      source
        .slice(lastLine + 1, end)
        .trim()
        .startsWith(match[2]!)
    const codeEnd = closed ? lastLine : end
    const lang = match[3] as 'step' | 'exercise' | 'sequence'
    return [{ lang, meta: match[4], start, end, codeStart, codeEnd, nested: match[1] !== '' }]
  })
}

/** The code of the `step` block at `offset` of a page, if any, an empty line of it included. */
export const findStepBlock = (source: string, offset: number) =>
  listStepBlocks(source).find((block) => block.codeStart <= offset && offset <= block.codeEnd)

/**
 * The `step` block at `offset` of a page as a `.step` file, for an editor's help there:
 * the rest of the page blank, so that its offsets stay the page's.
 */
export function readStepBlock(source: string, offset: number) {
  const block = findStepBlock(source, offset)
  if (!block) return undefined
  const blank = (part: string) => part.replaceAll(/[^\n]/g, ' ')
  return (
    blank(source.slice(0, block.start)) +
    source.slice(block.start, block.end) +
    blank(source.slice(block.end))
  )
}

/**
 * The `step` blocks a page shows as exercises, as `readFence` reads them, with where their code is:
 * the page imports what they define from itself, `./page.mdx?step` (`writeStepImport`),
 * which compiles them with the page's other lines blank, so that its errors keep their lines.
 * A block written in a list or a directive, indented, is `nested`: its lines would no longer read as a step's.
 */
export function listStepFences(source: string) {
  return listStepBlocks(source).flatMap(
    ({ lang, meta, start, end, codeStart, codeEnd, nested }) => {
      const fence = readFence(lang, meta, source.slice(codeStart, codeEnd))
      return fence.step ? [{ ...fence.step, start, end, codeStart, codeEnd, nested }] : []
    },
  )
}

/** The import of the exercises a page's `step` blocks define, from the page itself, `from` (`./page.mdx?step`). */
export function writeStepImport(source: string, from: string) {
  const names = [...new Set(listStepFences(source).map((fence) => fence.name))]
  return names.length ? `import { ${names.join(', ')} } from ${JSON.stringify(from)}` : ''
}
