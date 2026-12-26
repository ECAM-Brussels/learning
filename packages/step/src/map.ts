/**
 * Generated code, built piece by piece, and where each piece comes from in the source:
 * a piece copied from it maps each of its characters back,
 * one the compiler writes maps to where the source it stands for starts.
 */
export class Builder {
  code = ''
  private readonly anchors: { gen: number; src: number; exact: boolean }[] = []

  /** Writes `text`, which stands for the source at `src`, or comes from it character by character when `exact`. */
  emit(text: string, src?: number, exact = false) {
    if (src !== undefined) this.anchors.push({ gen: this.code.length, src, exact })
    this.code += text
    return this
  }

  /** Writes code whose characters map back to the source through `toSource`, from offsets in `text`. */
  emitMapped(text: string, toSource: (offset: number) => number) {
    const start = this.code.length
    let previous = Number.NaN
    for (let i = 0; i <= text.length; i++) {
      const src = toSource(i)
      // One anchor per run of characters copied in a row.
      if (src !== previous + 1) this.anchors.push({ gen: start + i, src, exact: true })
      previous = src
    }
    this.code += text
    return this
  }

  /** The offset in the source that the generated code at `gen` comes from. */
  toSource(gen: number): number {
    let found = { gen: 0, src: 0, exact: false }
    for (const anchor of this.anchors) {
      if (anchor.gen > gen) break
      found = anchor
    }
    return found.exact ? found.src + (gen - found.gen) : found.src
  }
}

/** The line and column, from 0, of an offset in `text`. */
export function locate(text: string, offset: number) {
  const before = text.slice(0, offset)
  const line = before.split('\n').length - 1
  return { line, column: offset - (before.lastIndexOf('\n') + 1) }
}
