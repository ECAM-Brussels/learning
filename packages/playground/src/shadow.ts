/**
 * A page's code as TypeScript reads it: its `import` and `export` blocks, its `{…}` expressions,
 * and the opening tags of its components, with their props, each copied as it is written,
 * so that the editor completes, explains and checks them as it would code (`pageMonaco.ts`).
 * The Markdown around them, code blocks and formulas are left out.
 * Built anew at each keystroke, in the browser: completion can't wait for the server's compiler.
 */
export type Shadow = {
  text: string
  segments: Segment[]
  /** What of the source isn't prose: code, formulas, tags and the frontmatter, each `[start, end]`. */
  hidden: [number, number][]
}

/** A piece of the source copied into the shadow, at `shadow`, from `source`, both offsets of its first character. */
type Segment = { source: number; shadow: number; length: number }

const isTagStart = (char: string | undefined) => char !== undefined && /[A-Za-z]/.test(char)

/**
 * Where the JavaScript that starts at `start` ends, at its closing brace or the end of the source:
 * strings, template literals and comments don't count their braces.
 */
function skipCode(source: string, start: number, closing = '}'): number {
  let depth = 0
  let i = start
  while (i < source.length) {
    const char = source[i]!
    if (char === '"' || char === "'") {
      i = skipString(source, i)
      continue
    }
    if (char === '`') {
      i = skipTemplate(source, i)
      continue
    }
    if (char === '/' && source[i + 1] === '/') {
      const end = source.indexOf('\n', i)
      i = end === -1 ? source.length : end
      continue
    }
    if (char === '/' && source[i + 1] === '*') {
      const end = source.indexOf('*/', i + 2)
      i = end === -1 ? source.length : end + 2
      continue
    }
    if (char === '{' || char === '(' || char === '[') depth++
    else if (char === '}' || char === ')' || char === ']') {
      if (depth === 0 && char === closing) return i
      depth--
    }
    i++
  }
  return i
}

function skipString(source: string, start: number): number {
  const quote = source[start]
  let i = start + 1
  while (i < source.length && source[i] !== quote && source[i] !== '\n') {
    i += source[i] === '\\' ? 2 : 1
  }
  return i + 1
}

function skipTemplate(source: string, start: number): number {
  let i = start + 1
  while (i < source.length && source[i] !== '`') {
    if (source[i] === '\\') i += 2
    else if (source[i] === '$' && source[i + 1] === '{') i = skipCode(source, i + 2) + 1
    else i++
  }
  return i + 1
}

/** What the shadow writes for a component's children, which TypeScript takes as whatever the component asks for. */
export const CHILDREN = '__children'

/** Where an opening tag that starts at `<` ends, after its `>`, and whether it closes itself. */
function skipTag(source: string, start: number) {
  let i = start + 1
  while (i < source.length) {
    const char = source[i]!
    if (char === '"' || char === "'") i = skipString(source, i)
    else if (char === '{') i = skipCode(source, i + 1) + 1
    else if (char === '>') return { end: i + 1, selfClosing: source[i - 1] === '/' }
    else if (char === '<') return undefined
    else i++
  }
  return undefined
}

/** An expression that holds only a comment, `{/* … *\/}`, is no expression to TypeScript. */
const isComment = (code: string) =>
  code
    .replaceAll(/\/\*[\s\S]*?\*\//g, '')
    .replaceAll(/\/\/[^\n]*/g, '')
    .trim() === ''

export function buildShadow(source: string): Shadow {
  let text = ''
  const segments: Segment[] = []
  const hidden: [number, number][] = []
  const hide = (start: number, end: number) => hidden.push([start, end])
  const copy = (start: number, end: number, before = '', after = '') => {
    text += before
    segments.push({ source: start, shadow: text.length, length: end - start })
    text += source.slice(start, end) + after
  }

  let i = 0
  // The frontmatter, YAML.
  const frontmatter = /^---\r?\n[\s\S]*?\r?\n---(\r?\n|$)/.exec(source)
  if (frontmatter) {
    i = frontmatter[0].length
    hide(0, i)
  }
  let lineStart = true

  while (i < source.length) {
    const char = source[i]!
    if (lineStart) {
      const rest = source.slice(i)
      const fence = /^ {0,3}(`{3,}|~{3,})/.exec(rest)
      if (fence) {
        const marker = fence[1]!
        const close = new RegExp(
          `\\n {0,3}${marker.startsWith('`') ? '`' : '~'}{${marker.length},}[ \\t]*(?=\\n|$)`,
        )
        const end = close.exec(rest.slice(fence[0].length))
        const after = end ? i + fence[0].length + end.index + end[0].length : source.length
        hide(i, after)
        i = after
        continue
      }
      if (/^(import|export)\s/.test(rest)) {
        const blank = /\n[ \t]*\n/.exec(rest)
        const end = blank ? i + blank.index : source.length
        copy(i, end, '', '\n')
        hide(i, end)
        i = end
        continue
      }
    }
    lineStart = char === '\n'
    if (char === '\\') {
      i += 2
      continue
    }
    if (char === '`') {
      const run = /^`+/.exec(source.slice(i))![0]
      const end = source.indexOf(run, i + run.length)
      const after = end === -1 ? i + run.length : end + run.length
      hide(i, after)
      i = after
      continue
    }
    if (char === '$') {
      const display = source[i + 1] === '$'
      const end = source.indexOf(display ? '$$' : '$', i + (display ? 2 : 1))
      const after = end === -1 ? i + 1 : end + (display ? 2 : 1)
      hide(i, after)
      i = after
      continue
    }
    if (char === '{') {
      const end = skipCode(source, i + 1)
      // A directive's attributes, `:::div{.note}`, aren't code.
      const directive = /(?:^|\s):{1,}[\w-]+(\[[^\]]*\])?$/.test(source.slice(0, i))
      if (!directive && !isComment(source.slice(i + 1, end))) copy(i + 1, end, ';(', ');\n')
      hide(i, end + 1)
      i = end + 1
      continue
    }
    if (char === '<' && source[i + 1] === '/') {
      const end = source.indexOf('>', i)
      const after = end === -1 ? i + 2 : end + 1
      hide(i, after)
      i = after
      continue
    }
    if (char === '<' && isTagStart(source[i + 1])) {
      const name = /^[A-Za-z][\w.:-]*/.exec(source.slice(i + 1))![0]
      // An autolink, `<https://…>`, is no tag.
      if (source[i + 1 + name.length] === ':' || name.includes(':')) {
        i += 1
        continue
      }
      const tag = skipTag(source, i)
      if (!tag) {
        i += 1
        continue
      }
      // Its children are the page's next lines, Markdown or components of their own: `CHILDREN` stands in for them.
      copy(i, tag.end, ';(', `${tag.selfClosing ? '' : `{${CHILDREN}}</${name}>`});\n`)
      hide(i, tag.end)
      i = tag.end
      continue
    }
    i++
  }
  return { text, segments, hidden }
}

/** The source with all but its prose blanked out, line breaks kept, so that its places stay where they are. */
export function maskProse(source: string, shadow: Shadow) {
  // By UTF-16 units, as the offsets count.
  const masked = source.split('')
  for (const [start, end] of shadow.hidden) {
    for (let k = start; k < end && k < masked.length; k++) {
      if (masked[k] !== '\n') masked[k] = '\0'
    }
  }
  return masked.join('')
}

/** Where a place of the source is in the shadow, if its code is there. */
export function toShadowOffset(shadow: Shadow, offset: number): number | undefined {
  for (const segment of shadow.segments) {
    if (offset >= segment.source && offset <= segment.source + segment.length)
      return segment.shadow + offset - segment.source
  }
  return undefined
}

/** Where a place of the shadow is in the source, if it was copied from there. */
export function toSourceOffset(shadow: Shadow, offset: number): number | undefined {
  for (const segment of shadow.segments) {
    if (offset >= segment.shadow && offset <= segment.shadow + segment.length)
      return segment.source + offset - segment.shadow
  }
  return undefined
}
