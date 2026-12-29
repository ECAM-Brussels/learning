import { readFileSync } from 'node:fs'
import { compileStep } from './compile'
import { findLang } from './lang'
import { locate, type Builder } from './map'
import { readPageSteps } from './page'
import { StepError } from './parse'

/**
 * A `.step` file as Vite and the tests load it: the TypeScript it compiles to, with a source map to its lines,
 * or an error that names the file, line and column of its first mistake.
 * An MDX page's path gives its `step` blocks (`readPageSteps`), mapped to the page's lines.
 */
export function loadStep(path: string, page = readFileSync(path, 'utf8')) {
  const source = path.endsWith('.mdx') ? readPageSteps(page) : page
  let compiled: Builder
  try {
    compiled = compileStep(source, path.split('/').at(-1)!, undefined, findLang(path))
  } catch (error) {
    if (!(error instanceof StepError)) throw error
    const { line, column } = locate(source, error.offset)
    throw new Error(`${path}:${line + 1}:${column + 1}: ${error.message}`, { cause: error })
  }
  return { code: compiled.code, map: createSourceMap(compiled, source, path, page) }
}

const base64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

function encode(value: number) {
  let vlq = value < 0 ? (-value << 1) | 1 : value << 1
  let out = ''
  do {
    let digit = vlq & 31
    vlq >>>= 5
    if (vlq > 0) digit |= 32
    out += base64[digit]!
  } while (vlq > 0)
  return out
}

/** The line and column, from 0, of an offset of `text`, found among its line starts rather than by scanning it again. */
function createLocator(text: string) {
  const starts = [0]
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1)
  return (offset: number) => {
    let low = 0
    let high = starts.length - 1
    while (low < high) {
      const middle = (low + high + 1) >> 1
      if (starts[middle]! <= offset) low = middle
      else high = middle - 1
    }
    return { line: low, column: offset - starts[low]! }
  }
}

/**
 * A source map of the compiled code: each piece maps to where it comes from,
 * a piece copied from the source at the start of each of its lines too.
 */
function createSourceMap(compiled: Builder, source: string, path: string, content = source) {
  const inCode = createLocator(compiled.code)
  const inSource = createLocator(source)
  const lines: string[][] = compiled.code.split('\n').map(() => [])
  const previous = { column: 0, sourceLine: 0, sourceColumn: 0 }
  let previousLine = -1
  const add = (gen: number, src: number) => {
    const at = inCode(gen)
    const from = inSource(src)
    if (at.line !== previousLine) previous.column = 0
    previousLine = at.line
    lines[at.line]!.push(
      encode(at.column - previous.column) +
        encode(0) +
        encode(from.line - previous.sourceLine) +
        encode(from.column - previous.sourceColumn),
    )
    Object.assign(previous, { column: at.column, sourceLine: from.line, sourceColumn: from.column })
  }
  for (const { gen, length, src, exact } of compiled.listSegments()) {
    add(gen, src)
    if (exact)
      for (let i = 1; i < length; i++)
        if (compiled.code[gen + i - 1] === '\n') add(gen + i, src + i)
  }
  return {
    version: 3,
    sources: [path],
    sourcesContent: [content],
    names: [],
    mappings: lines.map((segments) => segments.join(',')).join(';'),
  }
}
