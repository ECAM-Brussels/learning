import {
  CompletionContext,
  type CompletionResult,
  type CompletionSource,
} from '@codemirror/autocomplete'
import { getIndentation, IndentContext } from '@codemirror/language'
import { EditorState } from '@codemirror/state'
import { describe, expect, test } from 'bun:test'
import { completeSource, helpWith } from './codeMirror'
import { findUnknownComponents } from './unknownNames'

/** The text, and the place of the cursor, `|` in it. */
function read(text: string) {
  const pos = text.indexOf('|')
  return { doc: text.replace('|', ''), pos }
}

async function complete(source: CompletionSource, text: string) {
  const { doc, pos } = read(text)
  const context = new CompletionContext(EditorState.create({ doc }), pos, false)
  const result: CompletionResult | null = await source(context)
  return result && { from: result.from, labels: result.options.map((option) => option.label) }
}

/** The columns that Enter indents the line it opens at `|`. */
function indent(lang: 'mdx' | 'step', text: string) {
  const { doc, pos } = read(text)
  const state = EditorState.create({ doc, extensions: helpWith(lang) })
  return getIndentation(new IndentContext(state, { simulateBreak: pos }), pos)
}

describe('In CodeMirror, a teacher on a phone', () => {
  test("completes a page's components, their props and its skills", async () => {
    const page = completeSource('mdx')
    const components = await complete(page, 'Voici.\n\n<Fac|')
    expect(components?.from).toBe('Voici.\n\n'.length)
    expect(components?.labels).toContain('<Factor')
    expect((await complete(page, '<Factor e|'))?.labels).toContain('expr')
    expect((await complete(page, '<Factor skill="algebra/|'))?.labels).toContain(
      'algebra/factoring',
    )
  })

  test('is offered nothing while writing prose', async () => {
    expect((await complete(completeSource('mdx'), 'Une phrase|'))?.labels ?? []).toEqual([])
  })

  test("completes a step's keywords, in its file as in a page's block, but not one already whole", async () => {
    const file = await complete(completeSource('step'), 'step A\n  inp|')
    expect(file?.labels).toContain('inputs')
    const block = await complete(completeSource('mdx'), '```step A\ninp|\n```\n')
    expect(block?.labels).toContain('inputs')
    const whole = await complete(completeSource('step'), 'step A\n  inputs|')
    expect(whole?.labels).not.toContain('inputs')
  })

  test('is told of a component that nothing defines, but not of one the page imports, declares or only quotes', () => {
    const names = (source: string) =>
      findUnknownComponents(source).map(({ start, end }) => source.slice(start, end))
    expect(names('<Facotr id="a" />\n\n<Factor id="b" />\n\n<Figure.Grid />')).toEqual(['Facotr'])
    expect(names("import { Racine } from './Racine.step'\n\n<Racine />")).toEqual([])
    expect(names('export const Mine = () => <p>a</p>\n\n<Mine />')).toEqual([])
    expect(names('```step Mine\n```\n\n<Mine />')).toEqual([])
    expect(names('Écrivez `<Inconnu />`.')).toEqual([])
  })

  test('goes one level deeper after a clause that opens a block, and stays level after any other', () => {
    expect(indent('step', 'step A|')).toBe(2)
    expect(indent('step', 'step A\n  inputs|')).toBe(4)
    expect(indent('step', 'step A\n  inputs\n    attempt: expr|')).toBe(4)
    expect(indent('mdx', '```step A\ninputs|\n```\n')).toBe(2)
    expect(indent('mdx', '<Card>|')).toBe(2)
    expect(indent('mdx', 'Une phrase|')).toBe(0)
  })
})
