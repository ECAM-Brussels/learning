/**
 * The line of a `.step` file that a line of its compiled `.step.tsx` comes from, from 0,
 * for an editor that opens the source rather than what the compiler wrote:
 * a step, an exercise or a fragment where it is declared, `step Pythagoras` for `export const Pythagoras`,
 * a line of the helpers where it is copied from, and otherwise the first line.
 */
export function findSourceLine(compiled: string, line: number, source: string): number {
  const sourceLines = source.split('\n')
  const text = compiled.split('\n')[line]?.trim() ?? ''
  const declared = /^export (?:const|function) (\w+)/.exec(text)?.[1]
  if (declared) {
    const block = sourceLines.findIndex((l) =>
      new RegExp(`^(?:step|exercise|fragment|text) ${declared}\\b`).test(l),
    )
    if (block >= 0) return block
  }
  // A line too short to be told apart, such as `}`, would be found anywhere.
  if (text.length > 3) {
    const copied = sourceLines.findIndex((l) => l.trim() === text)
    if (copied >= 0) return copied
  }
  return 0
}
