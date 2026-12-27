// A `.step.tsx` file is compiled from its `.step` file (`bun run steps`): what ESLint reports in the generated code is no mistake of anyone's,
// but its helpers, the TypeScript below `helpers`, are copied as written, between two marks the compiler leaves.
// This processor keeps the reports on them, by their lines, and offers no fix: a fix belongs in the `.step` file.
const start = '// helpers: copied from the .step file\n'
const end = '// end of helpers\n'

/** The lines of each file's helpers, from its first to its last, by the file's path. */
const regions = new Map()

export default {
  meta: { name: 'step-helpers' },
  supportsAutofix: false,
  preprocess(text, filename) {
    const from = text.indexOf(start)
    const to = text.indexOf(end, from)
    regions.set(
      filename,
      from === -1 || to === -1
        ? undefined
        : [
            text.slice(0, from + start.length).split('\n').length,
            text.slice(0, to).split('\n').length - 1,
          ],
    )
    return [text]
  },
  postprocess(messages, filename) {
    const region = regions.get(filename)
    regions.delete(filename)
    if (!region) return []
    return messages
      .flat()
      .filter((message) => message.line >= region[0] && message.line <= region[1])
      .map(({ fix: _fix, suggestions: _suggestions, ...message }) => message)
  },
}
