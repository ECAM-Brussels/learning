import { expect, test } from 'bun:test'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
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
