import { expect, test } from 'bun:test'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
import { compileStep } from './src/compile'
import { findScriptLang } from './src/lang'
import { compileErrors, createStepLanguagePlugin } from './src/volar'

test('the editor checks an English course’s .step file as English, though the server names it by URI', async () => {
  const path = join(import.meta.dir, '../../content/SA4T/05-weighted-graphs/_prim.step')
  const source = await Bun.file(path).text()
  // Without a no-break space before `:`, which French would require.
  expect(source).toContain('**Example**:')
  const uri = pathToFileURL(path).href
  createStepLanguagePlugin(findScriptLang).createVirtualCode!(
    uri,
    'step',
    ts.ScriptSnapshot.fromString(source),
    {
      getAssociatedScript: () => undefined,
    },
  )
  expect(compileErrors.get(uri)?.map(({ error }) => error.message)).toEqual([])
})

// The editor colours, describes and renames what a mapping copies as the code it maps to:
// `mistake trig-sign from diagnosis` once coloured `diag` as a string, and `nosis` as a function.
test('the editor reads the helper of a case it names, `from diagnosis`, as the helper alone', async () => {
  const path = join(import.meta.dir, '../exercises/math/calculus/Derivative.step')
  const source = await Bun.file(path).text()
  const compiled = compileStep(source, 'Derivative.step', () => {})
  const cases = [...source.matchAll(/^[ \t]+mistake [\w-]+ from diagnosis$/gm)].map(
    (match) => [match.index, match.index + match[0].length] as const,
  )
  expect(cases.length).toBeGreaterThan(0)
  const copied = compiled
    .createMappings(source)
    .filter((mapping) => mapping.data.semantic)
    .flatMap((mapping) =>
      mapping.sourceOffsets.map((src, i) => ({
        src,
        text: source.slice(src, src + mapping.lengths[i]!),
        code: compiled.code.slice(
          mapping.generatedOffsets[i],
          mapping.generatedOffsets[i]! + mapping.lengths[i]!,
        ),
      })),
    )
    .filter(({ src }) => cases.some(([from, to]) => src >= from && src < to))
  expect(new Set(copied.map(({ text, code }) => `${text} → ${code}`))).toEqual(
    new Set(['diagnosis → diagnosis']),
  )
})
