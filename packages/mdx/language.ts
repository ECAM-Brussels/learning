import { skills, type SkillId } from '@learning/skills'
import { directives } from './directives.ts'
import { findCodeSpans, findFencedBlocks, listStepFences } from './fence.ts'
import { providedNames, snippets, type Snippet } from './snippets.ts'

/**
 * What an editor knows of a page's MDX beyond its grammar, as plain functions of its source:
 * VS Code's extension (`packages/vscode`) and the playground's editors (`packages/playground`) adapt them,
 * each to its own positions, which count from the start of the source here.
 */

/** A piece of the source, from `start` to `end`, as offsets. */
export type Span = { start: number; end: number }

export type Completion = {
  label: string
  kind: 'component' | 'directive' | 'skill'
  detail?: string
  /** What replaces `range`, as a snippet: `${1:…}` is where the cursor goes next. */
  snippet: string
  range: Span
  /** What an editor matches against what `range` holds, as typed: `<Factor` for `<Fac`. */
  filter: string
  /** What a course's page imports for it, which the playground's pages have without an import. */
  import?: Pick<Snippet, 'module' | 'export'>
}

export type Diagnostic = Span & { message: string; severity: 'error' | 'warning' }

export type SymbolKind = 'heading' | 'directive' | 'exercise'
export type PageSymbol = Span & {
  name: string
  kind: SymbolKind
  /** Where the symbol is named, which an editor selects when it goes there. */
  selection: Span
  children: PageSymbol[]
}

function blankRanges(
  text: string,
  ranges: { start: number; end: number }[],
  blank: (text: string) => string,
) {
  let out = ''
  let from = 0
  for (const { start, end } of ranges) {
    out += text.slice(from, start) + blank(text.slice(start, end))
    from = end
  }
  return out + text.slice(from)
}

/**
 * The source with what isn't the page's prose or components blanked out, its offsets kept:
 * the frontmatter, code blocks and inline code, whose `<Factor id="…">` or `skill="…"` are examples.
 */
export function blankCode(source: string) {
  const blank = (text: string) => text.replaceAll(/[^\n]/g, ' ')
  let text = source.replace(/^---\n[\s\S]*?\n---(?=\n|$)/, blank)
  text = blankRanges(text, findFencedBlocks(text), blank)
  return blankRanges(text, findCodeSpans(text), blank)
}

/** A skill's French name. */
const describeSkill = (id: SkillId) => skills.get(id)?.label.fr ?? id

/**
 * What to complete at `offset`, if anything:
 * a component after `<`, the site's directives after the colons that open one,
 * and a skill in `skill="…"`, with its name.
 */
export function complete(source: string, offset: number): Completion[] | undefined {
  const lineStart = source.lastIndexOf('\n', offset - 1) + 1
  const before = source.slice(lineStart, offset)

  const skill = /\bskill=(?:"|\{\s*['"`])([\w/-]*)$/.exec(before)
  if (skill) {
    const range = { start: offset - skill[1]!.length, end: offset }
    return [...skills.values()].map((entry) => ({
      label: entry.id,
      kind: 'skill' as const,
      detail: entry.label.fr,
      snippet: entry.id,
      range,
      filter: entry.id,
    }))
  }

  const directive = /^\s*(:{3,})([a-z]*)$/.exec(before)
  if (directive) {
    const colons = directive[1]!
    const range = { start: offset - colons.length - directive[2]!.length, end: offset }
    return Object.entries(directives).map(([name, { kind, in: parents }]) => ({
      label: `${colons}${name}`,
      kind: 'directive' as const,
      detail: parents ? `${kind}, dans ${parents.join(', ')}` : kind,
      snippet: `${colons}${name}[\${1:${name === 'div' ? 'classes' : 'Titre'}}]\n$0\n${colons}`,
      range,
      filter: `${colons}${name}`,
    }))
  }

  const tag = /<([A-Z][\w.]*)?$/.exec(before)
  if (tag) {
    const range = { start: offset - tag[0].length, end: offset }
    return Object.entries(snippets as Record<string, Snippet>)
      .filter(([, entry]) => entry.snippet)
      .map(([name, entry]) => ({
        label: name,
        kind: 'component' as const,
        detail: entry.module,
        snippet: entry.snippet,
        range,
        filter: `<${name}`,
        import: (providedNames as readonly string[]).includes(entry.export)
          ? undefined
          : { module: entry.module, export: entry.export },
      }))
  }
  return undefined
}

/** The skill named at `offset` in `skill="…"`, with where it is written. */
function findSkill(source: string, offset: number) {
  for (const match of blankCode(source).matchAll(/\bskill=(?:"|\{\s*['"`])([\w/-]+)/g)) {
    const start = match.index + match[0].length - match[1]!.length
    const end = start + match[1]!.length
    if (offset >= start && offset <= end) return { id: match[1]!, start, end }
  }
  return undefined
}

/** What a hover says at `offset`: a skill's name and where it sits among the others. */
export function describe(source: string, offset: number) {
  const skill = findSkill(source, offset)
  if (!skill || !skills.has(skill.id as SkillId)) return undefined
  const entry = skills.get(skill.id as SkillId)!
  const parent = entry.parent && `Dans « ${describeSkill(entry.parent)} »`
  const text = [`**${entry.label.fr}**`, `\`${entry.id}\``, parent].filter(Boolean).join('\n\n')
  return { text, start: skill.start, end: skill.end }
}

/** The components of a page with an `id` that names their answers: a step's, not an applet's. */
const notAnswers = new Set(['Geogebra'])

const blank = (text: string) => ' '.repeat(text.length)

/** Each component tag of the prose, `<Factor …>`, its name, and its `id` if written as text. */
function* findTags(text: string) {
  for (const match of text.matchAll(/<([A-Z][\w.]*)(?=[\s/>])/g)) {
    // Its attributes run to the `>` outside braces and quotes: `{a > b}` is an expression.
    let depth = 0
    let quote = ''
    let end = match.index + match[0].length
    for (; end < text.length; end++) {
      const char = text[end]!
      if (quote) {
        if (char === quote) quote = ''
      } else if (char === '"' || char === "'") quote = char
      else if (char === '{') depth++
      else if (char === '}') depth--
      else if (char === '>' && depth === 0) break
    }
    const attributes = text.slice(match.index, end)
    let id: (Span & { value: string }) | undefined
    const written = /\sid=(["'])([^"']*)\1/.exec(attributes.replaceAll(/\{[^{}]*\}/g, blank))
    if (written) {
      const start = match.index + written.index + written[0].indexOf(written[1]!) + 1
      id = { value: written[2]!, start, end: start + written[2]!.length }
    }
    yield { name: match[1]!, start: match.index, end: end + 1, id }
  }
}

/**
 * Each component tag of the prose, `<Factor …>`, and each `sequence` block, as a `Sequence` whose `id` follows its language.
 */
function* findExercises(source: string, text: string) {
  yield* findTags(text)
  for (const fence of listStepFences(source)) {
    if (!fence.sequence) continue
    const opening = source.slice(fence.start, fence.codeStart)
    const start =
      fence.start + opening.indexOf(fence.id, opening.indexOf('sequence') + 'sequence'.length)
    yield {
      name: 'Sequence',
      start: fence.start,
      end: fence.end,
      id: { value: fence.id, start, end: start + fence.id.length },
    }
  }
}

/**
 * What is wrong in a page that its compiler lets through:
 * a skill that `packages/skills` doesn't define, and two exercises of one page with the same `id`,
 * which would share their answers.
 */
export function diagnose(source: string): Diagnostic[] {
  const text = blankCode(source)
  const diagnostics: Diagnostic[] = []
  for (const match of text.matchAll(/\bskill=(?:"|\{\s*['"`])([\w/-]+)/g)) {
    if (skills.has(match[1] as SkillId)) continue
    const start = match.index + match[0].length - match[1]!.length
    diagnostics.push({
      start,
      end: start + match[1]!.length,
      severity: 'error',
      message: `Aucune compétence ne s'appelle « ${match[1]} »\u00a0: les compétences sont dans packages/skills.`,
    })
  }
  const ids = new Map<string, number>()
  const exercises = [...findExercises(source, text)].toSorted((a, b) => a.start - b.start)
  for (const tag of exercises) {
    if (!tag.id || notAnswers.has(tag.name)) continue
    const first = ids.get(tag.id.value)
    if (first === undefined) {
      ids.set(tag.id.value, tag.id.start)
      continue
    }
    const line = source.slice(0, first).split('\n').length
    diagnostics.push({
      start: tag.id.start,
      end: tag.id.end,
      severity: 'error',
      message: `Un autre exercice de la page, ligne ${line}, a déjà l'identifiant « ${tag.id.value} »\u00a0: ils partageraient leurs réponses.`,
    })
  }
  return diagnostics
}

/**
 * The page's outline: its headings, each holding what follows up to the next of its level or above,
 * its directives, from `:::name` to their closing colons, and its exercises, by their `id`.
 */
export function outline(source: string): PageSymbol[] {
  const text = blankCode(source)
  const flat: PageSymbol[] = []
  const headings = [...text.matchAll(/^(#{1,6})[ \t]+(\S.*)$/gm)]
  headings.forEach((match, index) => {
    const level = match[1]!.length
    const next = headings.slice(index + 1).find((other) => other[1]!.length <= level)
    const selection = {
      start: match.index + match[1]!.length + 1,
      end: match.index + match[0].length,
    }
    flat.push({
      name: match[2]!.trim(),
      kind: 'heading',
      start: match.index,
      end: next ? next.index - 1 : text.length,
      selection,
      children: [],
    })
  })
  const open: { colons: string; symbol: PageSymbol }[] = []
  for (const match of text.matchAll(/^[ \t]*(:{3,})([a-zA-Z][\w-]*)?(?:\[([^\]\n]*)\])?/gm)) {
    const [, colons, name, label] = match
    const lineEnd = text.includes('\n', match.index) ? text.indexOf('\n', match.index) : text.length
    const line = text.slice(match.index, lineEnd)
    if (name) {
      const symbol: PageSymbol = {
        name: label ? `${name} · ${label}` : name,
        kind: 'directive',
        start: match.index,
        end: match.index + line.length,
        selection: { start: match.index, end: match.index + line.length },
        children: [],
      }
      open.push({ colons: colons!, symbol })
      flat.push(symbol)
    } else {
      const index = open.findLastIndex((entry) => entry.colons === colons)
      if (index < 0) continue
      open[index]!.symbol.end = match.index + line.length
      open.splice(index)
    }
  }
  for (const tag of findExercises(source, text)) {
    if (!tag.id || notAnswers.has(tag.name)) continue
    flat.push({
      name: `${tag.name} #${tag.id.value}`,
      kind: 'exercise',
      start: tag.start,
      end: tag.end,
      selection: tag.id,
      children: [],
    })
  }
  return nest(flat)
}

/** Symbols each inside the one around it. */
function nest(symbols: PageSymbol[]) {
  const sorted = symbols.toSorted((a, b) => a.start - b.start || b.end - a.end)
  const roots: PageSymbol[] = []
  const stack: PageSymbol[] = []
  for (const symbol of sorted) {
    while (stack.length > 0 && stack.at(-1)!.end < symbol.end) stack.pop()
    ;(stack.at(-1)?.children ?? roots).push(symbol)
    stack.push(symbol)
  }
  return roots
}

/** The lines an editor folds, counted from 0: each heading's section and each directive. */
export function fold(source: string) {
  const lineOf = (offset: number) => source.slice(0, offset).split('\n').length - 1
  const ranges: { start: number; end: number; kind?: 'imports' }[] = []
  const visit = (symbols: PageSymbol[]) => {
    for (const symbol of symbols) {
      const start = lineOf(symbol.start)
      // A section folds up to the line before the next, which stays in view.
      const end = lineOf(symbol.kind === 'heading' ? symbol.end - 1 : symbol.end)
      if (symbol.kind !== 'exercise' && end > start) ranges.push({ start, end })
      visit(symbol.children)
    }
  }
  const imports = findImportLines(source)
  if (imports) ranges.push({ ...imports, kind: 'imports' })
  visit(outline(source))
  return ranges
}

/**
 * The lines of a page's imports, from the first to the end of the last, blank lines between them included:
 * editors fold them as imports (`editor.foldingImportsByDefault`), so that a page opens on its text.
 */
function findImportLines(source: string) {
  const lines = source.split('\n')
  let start: number | undefined
  let end: number | undefined
  let open = false
  for (const [index, text] of lines.entries()) {
    if (open) {
      if (/\bfrom\s*['"][^'"]+['"]/.test(text)) {
        open = false
        end = index
      }
    } else if (/^import\b/.test(text)) {
      start ??= index
      open = !/['"][^'"]+['"]\s*;?\s*$/.test(text)
      if (!open) end = index
    } else if (start !== undefined && text.trim() !== '') break
  }
  return start !== undefined && end !== undefined && end > start ? { start, end } : undefined
}

/**
 * The id of the heading a line of a page is under, as the site numbers them, or none above it:
 * the page gives its headings of levels 1 to 3 their place among them, from 0 (`Page`).
 */
export function findHeading(source: string, line: number): number | undefined {
  const lines = blankCode(source)
    .split('\n')
    .slice(0, line + 1)
  const count = lines.filter((text) => /^#{1,3}\s/.test(text)).length
  return count > 0 ? count - 1 : undefined
}

/**
 * What to insert so that a page imports what a completion wrote, or nothing if it does already:
 * the name beside the others from its module, or a line after the page's imports, below its frontmatter.
 */
export function addImport(source: string, wanted: Pick<Snippet, 'module' | 'export'>) {
  const imports = [...source.matchAll(/^import\s*\{([^}]*)\}\s*from\s*(['"])([^'"]+)\2.*$/gm)]
  const listNames = (match: RegExpExecArray) =>
    match[1]!
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean)
  if (imports.some((match) => listNames(match).includes(wanted.export))) return undefined
  const same = imports.find((match) => match[3] === wanted.module)
  if (same) {
    const start = same.index + same[0].indexOf('{')
    const end = same.index + same[0].indexOf('}') + 1
    return { start, end, text: `{ ${[...listNames(same), wanted.export].join(', ')} }` }
  }
  const last = imports.at(-1)
  const frontmatter = /^---\n[\s\S]*?\n---\n/.exec(source)
  const offset = last ? last.index + last[0].length + 1 : (frontmatter?.[0].length ?? 0)
  const line = `import { ${wanted.export} } from '${wanted.module}'\n`
  return { start: offset, end: offset, text: last ? line : `${line}\n` }
}
