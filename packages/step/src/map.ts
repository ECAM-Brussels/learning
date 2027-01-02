import type { CodeInformation, CodeMapping } from '@volar/language-core'

/**
 * A piece of the generated code and where it comes from in the source:
 * copied from it, character by character (`exact`), or written by the compiler for what starts at `src`, a keyword,
 * or before a name (`prefix`), where only the name's start stands for it.
 */
type Segment = { gen: number; length: number; src: number; exact: boolean; prefix?: boolean }

/** What an editor reads through a name copied from the source: everything TypeScript knows of it. */
const copied: CodeInformation = {
  verification: true,
  completion: true,
  semantic: true,
  navigation: true,
}

/** What it reads through code the compiler writes for a keyword: only the errors, reported on the keyword. */
const written: CodeInformation = { verification: true }

/**
 * What the compiler writes before a name it copies: `scope.`, and the `$operators.` of an operator's function.
 * TypeScript reports a mistake about the whole, `scope.length`, from there: unmapped, the editor and the type check would drop it.
 */
const writtenBefore = /(?:scope|\$operators)\.$/

/** Generated code, built piece by piece, and where each piece comes from in the source. */
export class Builder {
  code = ''
  /** The expressions the source writes, each with where it starts, for `lintStep`. */
  readonly expressions: { text: string; start: number }[] = []
  private readonly segments: Segment[] = []

  /** Writes `text`, which stands for the source at `src`, or is copied from it when `exact`. */
  emit(text: string, src?: number, exact = false) {
    const last = this.segments.at(-1)
    if (
      exact &&
      last?.exact &&
      last.gen + last.length === this.code.length &&
      last.src + last.length === src
    )
      last.length += text.length
    else if (src !== undefined && text.length > 0)
      this.segments.push({ gen: this.code.length, length: text.length, src, exact })
    this.code += text
    return this
  }

  /** Writes the code `other` built, with where each of its pieces comes from. */
  append(other: Builder) {
    for (const segment of other.segments)
      this.segments.push({ ...segment, gen: segment.gen + this.code.length })
    this.code += other.code
    return this
  }

  /**
   * Writes code whose characters come from the source through `toSource`, from offsets in `text`:
   * `undefined` for a character it doesn't come from, such as the `scope.` written before a name.
   */
  emitMapped(text: string, toSource: (offset: number) => number | undefined) {
    const start = this.code.length
    let run: Segment | undefined
    for (let i = 0; i < text.length; i++) {
      const src = toSource(i)
      if (src !== undefined && run && src === run.src + run.length) run.length++
      else if (src === undefined) run = undefined
      else {
        const before = writtenBefore.exec(text.slice(Math.max(0, i - 12), i))?.[0].length ?? 0
        if (before > 0 && toSource(i - 1) === undefined)
          this.segments.push({
            gen: start + i - before,
            length: before,
            src,
            exact: false,
            prefix: true,
          })
        run = { gen: start + i, length: 1, src, exact: true }
        this.segments.push(run)
      }
    }
    this.code += text
    return this
  }

  /** Each piece of the code, in order, and where it comes from: copied from the source, or written for what starts there. */
  listSegments(): readonly Readonly<Segment>[] {
    return this.segments
  }

  /** Where the source holds the character at `gen`, when it is copied from it. */
  findCopied(gen: number): number | undefined {
    const segment = this.segments.find((s) => s.exact && s.gen <= gen && gen < s.gen + s.length)
    return segment && segment.src + (gen - segment.gen)
  }

  /**
   * The offset in the source that the generated code at `gen` comes from:
   * where it is copied from, the keyword it is written for, or the name after it, as `scope.` is.
   */
  toSource(gen: number): number {
    let found: Segment | undefined
    for (const segment of this.segments) {
      if (segment.gen > gen) {
        if (found?.exact && gen >= found.gen + found.length) return segment.src
        break
      }
      found = segment
    }
    if (!found) return 0
    return found.exact ? found.src + Math.min(gen - found.gen, found.length) : found.src
  }

  /**
   * Volar's mappings between `source` and the code: a name copied maps to itself,
   * and code written for a keyword maps to that keyword, for its errors only.
   */
  createMappings(source: string): CodeMapping[] {
    return this.segments.map(({ gen, length, src, exact, prefix }) =>
      exact
        ? { sourceOffsets: [src], generatedOffsets: [gen], lengths: [length], data: copied }
        : {
            sourceOffsets: [src],
            generatedOffsets: [gen],
            // A prefix takes none of the name, which the editor would otherwise read as the scope.
            lengths: [prefix ? 0 : Math.max(1, /^\S*/.exec(source.slice(src))![0].length)],
            generatedLengths: [length],
            data: written,
          },
    )
  }
}

/** The line and column, from 0, of an offset in `text`. */
export function locate(text: string, offset: number) {
  const before = text.slice(0, offset)
  const line = before.split('\n').length - 1
  return { line, column: offset - (before.lastIndexOf('\n') + 1) }
}
