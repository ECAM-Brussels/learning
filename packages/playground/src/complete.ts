import { listKeywords, listTexts } from '@learning/step/keywords'
import { allowed } from './components'

/** What both editors complete where the cursor is, its `snippet` in Monaco's form. */
export type Suggestion = {
  label: string
  kind: 'text' | 'keyword' | 'property'
  snippet: string
  /** Markdown. */
  documentation: string
}

/** Its value's placeholders, as a snippet: `squareHint(side)` gives `squareHint(${1:side})`. */
const toSnippet = (signature: string) =>
  signature.replace(
    /\(([^()]*)\)/,
    (_, params: string) =>
      `(${params
        .split(',')
        .map((param, i) => `\${${i + 1}:${param.trim()}}`)
        .join(', ')})`,
  )

/**
 * What to complete in a `.step` file, or in the block of a page it stands for, at `offset`, `line` being the text before it there:
 * the keywords a line may start with, and after `#`, the texts the file shares, which TypeScript doesn't know.
 */
export function completeStep(source: string, offset: number, line: string): Suggestion[] {
  if (/(?:^|[^\\])#\w*$/.test(line))
    return listTexts(source).map((text) => ({
      label: text.signature,
      kind: 'text',
      snippet: toSnippet(text.signature),
      documentation: `${text.doc ?? ''}\n\n${text.said}`,
    }))
  if (!/^\s*(?:else\s+)?[a-z]*$/.test(line)) return []
  return listKeywords(source, offset).map((keyword) => ({
    label: keyword.name,
    kind: 'keyword',
    snippet: keyword.name,
    documentation: keyword.summary,
  }))
}

/** The component whose opening tag the cursor is in, as `<Factor expr="x" |`, and the text before it. */
const OPENING_TAG = /<([A-Z][\w.]*)\s[^<>]*$/

/** The usual props of the component whose opening tag ends `line`, the text before the cursor. */
export async function completeProps(line: string): Promise<Suggestion[]> {
  const tag = OPENING_TAG.exec(line)
  const entry = tag && Object.hasOwn(allowed, tag[1]!) ? allowed[tag[1]!] : undefined
  return ((await entry?.props()) ?? []).map((prop) => ({
    label: prop,
    kind: 'property',
    snippet: `${prop}="$1"`,
    documentation: '',
  }))
}
