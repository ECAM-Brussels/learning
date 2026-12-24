/** A formula of a file, where it is, its LaTeX and whether it shows on a line of its own. */
export type Formula = { start: number; end: number; latex: string; display: boolean }

/** What a `${…}` of a `tex` template shows in a hover: its value, which only the page knows. */
export const SUBSTITUTION = '\\square'

/**
 * The formulas of a page's prose, `$…$` and `$$…$$`, as the site reads them (remark-math):
 * none in its code blocks, its `import` and `export` blocks, its inline code, its frontmatter or after a `\$`.
 */
export function findMathFormulas(source: string): Formula[] {
  const formulas: Formula[] = []
  let i = 0
  if (source.startsWith('---')) {
    const end = source.indexOf('\n---', 3)
    if (end > 0) i = end + 4
  }
  while (i < source.length) {
    const char = source[i]!
    const lineStart = i === 0 || source[i - 1] === '\n'
    const fence = lineStart ? /^[ \t]*(`{3,}|~{3,})/.exec(source.slice(i, i + 40))?.[1] : undefined
    if (fence) {
      const close = source.indexOf(`\n${fence}`, i + fence.length)
      i = close < 0 ? source.length : close + fence.length + 1
      continue
    }
    // An `import` or `export` block is code, up to a blank line.
    if (lineStart && /^(?:import|export)\s/.test(source.slice(i, i + 7))) {
      const close = source.indexOf('\n\n', i)
      i = close < 0 ? source.length : close + 2
      continue
    }
    if (char === '\\') {
      i += 2
      continue
    }
    if (char === '`') {
      const ticks = /^`+/.exec(source.slice(i))![0]
      const close = source.indexOf(ticks, i + ticks.length)
      i = close < 0 ? i + ticks.length : close + ticks.length
      continue
    }
    if (char === '$') {
      const display = source[i + 1] === '$'
      const marker = display ? '$$' : '$'
      let end = i + marker.length
      while (end < source.length) {
        if (source[end] === '\\') end += 2
        else if (source.startsWith(marker, end)) break
        // An inline formula ends with its paragraph.
        else if (!display && source.startsWith('\n\n', end)) break
        else end++
      }
      if (end < source.length && source.startsWith(marker, end)) {
        formulas.push({
          start: i,
          end: end + marker.length,
          latex: source.slice(i + marker.length, end).trim(),
          display,
        })
        i = end + marker.length
        continue
      }
      i = end
      continue
    }
    i++
  }
  return formulas
}

/**
 * The `` tex`…` `` templates of some code, with `tex.display` and `tex.inline`,
 * each `${…}` shown as a box: plain `tex` puts a formula of several lines on a line of its own (`isDisplayedTex`).
 */
export function findTexTemplates(source: string): Formula[] {
  const formulas: Formula[] = []
  const tag = /\btex(?:\.(display|inline))?`/g
  for (let match = tag.exec(source); match; match = tag.exec(source)) {
    let latex = ''
    let i = match.index + match[0].length
    while (i < source.length && source[i] !== '`') {
      if (source.startsWith('${', i)) {
        let depth = 1
        i += 2
        while (i < source.length && depth > 0) {
          if (source[i] === '{') depth++
          else if (source[i] === '}') depth--
          i++
        }
        latex += SUBSTITUTION
      } else if (source[i] === '\\' && source[i + 1] === '`') {
        latex += '`'
        i += 2
      } else {
        latex += source.charAt(i)
        i++
      }
    }
    if (i >= source.length) break
    formulas.push({
      start: match.index,
      end: i + 1,
      latex: latex.trim(),
      display: match[1] === 'display' || (match[1] !== 'inline' && latex.includes('\n')),
    })
    tag.lastIndex = i + 1
  }
  return formulas
}

/** The formula at a place of a file, if any: a page's prose has both kinds, code only templates. */
export function findFormula(source: string, offset: number, mdx: boolean): Formula | undefined {
  const formulas = [...findTexTemplates(source), ...(mdx ? findMathFormulas(source) : [])]
  return formulas.find((formula) => offset >= formula.start && offset <= formula.end)
}
