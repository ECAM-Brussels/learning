/** A block of a page and the source line it starts on (`data-line`), with where it starts on the page. */
export type Block = { line: number; top: number }

/**
 * Where to scroll a page so that a source line is at the top, as VS Code's preview follows its editor:
 * between the blocks the line falls between, in proportion,
 * so that the page moves on through what has no line of its own, such as an exercise.
 * `end` is the line after the source's last, at the bottom of the page.
 * A block out of the order of its line, such as one a layout moves elsewhere, is left out.
 */
export function findScrollTop(blocks: Block[], line: number, end: Block) {
  // The first of the blocks of a line, a list before its first item.
  const sorted = blocks
    .filter((block) => block.line > 1 && block.line < end.line)
    .sort((a, b) => a.line - b.line || a.top - b.top)
    .filter((block, index, all) => all[index - 1]?.line !== block.line)
  const descending = [{ line: 1, top: 0 }, ...findLongestDescent(sorted), end]
  const after = descending.findIndex((block) => block.line > line)
  if (after <= 0) return end.top
  const from = descending[after - 1]!
  const to = descending[after]!
  return from.top + ((to.top - from.top) * (line - from.line)) / (to.line - from.line)
}

/**
 * The most blocks, in the order of their lines, each at least as far down the page as the one before:
 * a block out of place, such as one that a layout moves elsewhere, is left out, and only it.
 */
function findLongestDescent(blocks: Block[]) {
  // For each length, the index of the block that ends such a run highest on the page.
  const ends: number[] = []
  const previous: (number | undefined)[] = []
  blocks.forEach((block, index) => {
    let low = 0
    let high = ends.length
    while (low < high) {
      const middle = (low + high) >> 1
      if (blocks[ends[middle]!]!.top <= block.top) low = middle + 1
      else high = middle
    }
    previous[index] = low > 0 ? ends[low - 1] : undefined
    ends[low] = index
  })
  const run: Block[] = []
  for (let index = ends.at(-1); index !== undefined; index = previous[index])
    run.unshift(blocks[index]!)
  return run
}
