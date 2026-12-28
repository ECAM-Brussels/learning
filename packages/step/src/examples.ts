import { findHelpers } from './parse'

/** A use of a step that a doc comment shows after `@example`: JSX, as a page writes it. */
type Example = { code: string; offset: number }

/**
 * The examples of a `.step` file's doc comments, `@example` and the lines below it up to the next tag,
 * without the comment's stars: `<Quotient id="quotient" expr="x^2 - 5x + 6" factor="x - 2" />`.
 * Its helpers are TypeScript, whose comments show other code.
 */
export function findExamples(source: string): Example[] {
  const end = findHelpers(source)?.marker ?? source.length
  const examples: Example[] = []
  for (const comment of source.slice(0, end).matchAll(/\/\*\*[^]*?\*\//g)) {
    const lines = comment[0].slice(3, -2).split('\n')
    let offset = comment.index + 3
    let current: Example | undefined
    for (const line of lines) {
      const text = line.replace(/^\s*\* ?/, '')
      if (/^@\w/.test(text.trim())) {
        current = undefined
        if (text.trim().startsWith('@example')) {
          current = { code: '', offset: offset + line.indexOf('@example') }
          examples.push(current)
        }
      } else if (current && text.trim()) {
        if (!current.code) current.offset = offset + line.length - text.length
        current.code += `${text}\n`
      }
      offset += line.length + 1
    }
  }
  return examples.filter((example) => example.code)
}
