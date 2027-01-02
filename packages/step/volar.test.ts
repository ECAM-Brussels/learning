import { expect, test } from 'bun:test'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
import { compileStep } from './src/compile'
import { findScriptLang } from './src/lang'
import { addPageSteps, compileErrors, createStepLanguagePlugin } from './src/volar'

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
// `with { part } from diagnoseDerivative(…)` once coloured `diag` as a string, and `nosis` as a function.
test('the editor reads the mistakes of a diagnosis, `with { part } from diagnoseDerivative(…)`, as their names, the diagnosis and the names it gives, each as itself', async () => {
  const path = join(import.meta.dir, '../exercises/math/calculus/Derivative.step')
  const source = await Bun.file(path).text()
  const compiled = compileStep(source, 'Derivative.step', () => {})
  const branches = [
    ...source.matchAll(
      /^[ \t]+with \{ part \} from diagnoseDerivative\(f, attempt, variable\)$|(?<=^[ \t]+case )([\w-]+)$/gm,
    ),
  ]
  const cases = branches.map((match) => [match.index, match.index + match[0].length] as const)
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
    new Set([
      ...['diagnoseDerivative(', 'f, ', 'attempt, ', 'variable)'].map(
        (name) => `${name} → ${name}`,
      ),
      ...branches.flatMap(([, name]) => (name ? [`${name} → ${name}`] : [])),
    ]),
  )
})

test("the type check reads a page's step blocks as a .step file beside it, each at its place in the page", () => {
  const page = '# Une page\n\n```step A\nprompt\n  Combien\ngrade attempt.isEqul(4)\n```\n'
  const path = '/content/A/index.mdx'
  const host = ts.createCompilerHost({})
  const options: ts.CreateProgramOptions = {
    rootNames: [path, '/content/A/other.mdx'],
    options: {},
    host: { ...host, readFile: (name) => (name === path ? page : '# Other') },
  }
  addPageSteps(options)
  expect(options.rootNames).toEqual([path, '/content/A/other.mdx', `${path}.step`])
  const steps = options.host!.readFile(`${path}.step`)!
  expect(steps).toHaveLength(page.length)
  expect(steps.indexOf('isEqul')).toBe(page.indexOf('isEqul'))
  expect(steps.trim().startsWith('```step A')).toBe(true)
  expect(options.host!.getSourceFile(`${path}.step`, ts.ScriptTarget.Latest)?.text).toBe(steps)
})

test('the editor puts right a space French wants unbreakable, in the file itself', () => {
  const source = 'step S\n  prompt\n    Que vaut $1 + 1$ ?\n  grade attempt == 2\n'
  const path = '/S.step'
  createStepLanguagePlugin(() => 'fr').createVirtualCode!(
    path,
    'step',
    ts.ScriptSnapshot.fromString(source),
    { getAssociatedScript: () => undefined },
  )
  const [found, ...others] = compileErrors.get(path) ?? []
  expect(others).toEqual([])
  const fix = found!.issue!.fix![0]!
  expect(source.slice(0, fix.start) + fix.text + source.slice(fix.end)).toBe(
    source.replace(' ?', '\u202f?'),
  )
  compileErrors.delete(path)
})
