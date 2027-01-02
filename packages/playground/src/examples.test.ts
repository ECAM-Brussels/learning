import { compileStep } from '@learning/step'
import { readPageSteps } from '@learning/step/page'
import { Glob } from 'bun'
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import ts from 'typescript'
import { collectTypes } from '../types.vite'
import { guideExamples } from './guide'
import type { StepFile } from './tree'

const content = path.resolve(import.meta.dirname, '../../../content')
const lib = path.dirname(createRequire(import.meta.url).resolve('typescript'))

/** The pages that the documentation shows in an editor, by where each is. */
const listExamples = () =>
  [...new Glob('**/*.mdx').scanSync(content)]
    .sort()
    .flatMap((page) =>
      [
        ...readFileSync(path.join(content, page), 'utf8').matchAll(
          /^(`{3,})mdx playground.*\n([\s\S]*?)^\1$/gm,
        ),
      ].map((block, i) => ({ name: `${page} ${i + 1}`, source: block[2]! })),
    )

/**
 * What TypeScript says of the `step` blocks of some pages, as the editor's worker reads them (`step.worker.ts`):
 * from the platform's types alone, and as strictly as in a course, where a teacher may copy them.
 */
function findTypeErrors(pages: { name: string; source: string; files?: StepFile[] }[]) {
  const types = collectTypes()
  const files = new Map(Object.entries(types.files).map(([file, text]) => [`/${file}`, text]))
  const examples = pages.flatMap(({ name, source, files: steps = [] }, i) =>
    [{ name: 'index.step', source: readPageSteps(source) }, ...steps].map((step) => {
      const file = `/playground/${i}/${step.name}.tsx`
      files.set(file, compileStep(step.source, step.name, undefined, 'fr').code)
      return { name, file }
    }),
  )
  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.Preserve,
    jsxImportSource: '@solidjs/web',
    strict: true,
    noUncheckedIndexedAccess: true,
    allowImportingTsExtensions: true,
    noEmit: true,
    skipLibCheck: true,
    types: [],
    baseUrl: '/',
    paths: types.paths,
  }
  const readFile = (file: string) =>
    files.get(file) ?? (file.startsWith(lib) ? ts.sys.readFile(file) : undefined)
  const program = ts.createProgram(
    examples.map(({ file }) => file),
    options,
    {
      ...ts.createCompilerHost(options),
      getCurrentDirectory: () => '/',
      getDefaultLibLocation: () => lib,
      getDefaultLibFileName: () => path.join(lib, 'lib.esnext.full.d.ts'),
      directoryExists: undefined,
      realpath: (file) => file,
      fileExists: (file) => readFile(file) !== undefined,
      readFile,
      getSourceFile(file, version) {
        const text = readFile(file)
        return text === undefined ? undefined : ts.createSourceFile(file, text, version)
      },
    },
  )
  return examples.flatMap(({ name, file }) => {
    const source = program.getSourceFile(file)
    return [
      ...program.getSyntacticDiagnostics(source),
      ...program.getSemanticDiagnostics(source),
    ].map((error) => {
      const word = source!.text.slice(error.start, error.start! + error.length!)
      return `${name}: ${word}: ${ts.flattenDiagnosticMessageText(error.messageText, '\n')}`
    })
  })
}

test("the editor underlines nothing in the exercises of the documentation and of the assistants' guide, but an exercise with a mistake", () => {
  const mistaken = {
    name: 'mistaken',
    source:
      '```step Mistaken\ninputs\n  attempt: quantity\nprompt\n  [attempt]\ngrade attempt.isEqal(3 km)\n```\n',
  }
  const examples = listExamples()
  expect(examples.length).toBeGreaterThan(10)
  const guide = guideExamples.map((example) => ({ ...example, name: example.about }))
  expect(findTypeErrors([...examples, ...guide, mistaken])).toEqual([
    "mistaken: isEqal: Property 'isEqal' does not exist on type 'Quantity'. Did you mean 'isEqual'?",
  ])
}, 60_000)
