import { findDeclarations } from './code'
import { type Ask, createContext } from './context'
import { createExerciseCompiler } from './exercise'
import { createFeedbackCompiler } from './feedback'
import { Builder } from './map'
import { findHelpers, lastLine, parseLines, StepError } from './parse'
import { createPromptCompiler } from './prompt'
import { createProseCompiler } from './prose'
import { createStepCompiler } from './step'

/**
 * What the generated code imports, each under a name of its own that no `.step` file can take:
 * one by one, as the scope check of a course's code asks (`scripts/content-safety.ts`).
 */
const imports = {
  '@learning/core': [
    'caseValues',
    'checkAlias',
    'checkModuleName',
    'checkRead',
    'createDerivedStep',
    'createStep',
    'feedback',
    'flatScope',
    'type Expanded',
    'type Fragment',
    'tex',
  ],
  '@learning/components': ['Attempt'],
}
const imported = Object.values(imports).flatMap((names) =>
  names.map((name) => `$${name.replace(/^type /, '')}`),
)

/** The blocks of a `.step` file that the compiler writes, its other lines being TypeScript as it is. */
const blocks = new Set(['step', 'fragment', 'exercise', 'text'])

/**
 * Compiles a `.step` file to TypeScript, which Vite and the tests load in its place (`load.ts`),
 * and which editors read in the `.step.tsx` beside it (`bun run steps`):
 * its TypeScript as it is, and each `step` and `fragment` block as the `createStep` or `fragment` it stands for.
 * The returned builder maps each offset of the code back to the file, to report TypeScript's errors there.
 * It throws a `StepError` at the file's first mistake;
 * given `report`, one that leaves the rest whole, such as a `#` with no value, goes there instead,
 * so that an editor still reads the file while it is being typed.
 * `lang` is its prose's language (`findLang`): French typography and inclusive writing are checked in French.
 */
export function compileStep(
  source: string,
  file: string,
  report = (error: StepError): void => {
    throw error
  },
  lang = 'fr',
): Builder {
  const helpers = findHelpers(source)
  const lines = parseLines(source.slice(0, helpers?.marker ?? source.length))
  const out = new Builder()
  const verbatim = lines.filter((line) => !blocks.has(line.keyword))
  const known = findDeclarations(
    [
      ...verbatim.map((line) => source.slice(line.start, lastLine(line).end)),
      helpers?.code ?? '',
    ].join('\n'),
  )
  for (const line of lines)
    if (blocks.has(line.keyword)) known.add(/^\w+/.exec(line.rest)?.[0] ?? '')
  for (const name of imported) known.add(name)

  out.emit(
    `// Compiled from ${file} by @learning/step, for editors and ESLint: edit that file.\n` +
      Object.entries(imports)
        .map(
          ([module, names]) =>
            `import { ${names.map((name) => `${name} as $${name.replace(/^type /, '')}`).join(', ')} } from '${module}'\n`,
        )
        .join(''),
  )
  // First, as a step reads its data's schema, or any constant, as soon as the module loads.
  // Between marks, the only code of the file that ESLint reports on (`eslint/step-helpers.js`).
  if (helpers)
    out
      .emit('// helpers: copied from the .step file\n')
      .emit(helpers.code, helpers.start, true)
      .emit('\n// end of helpers\n')

  const c = createContext(source, out, known, report, lang)
  const proseCompiler = createProseCompiler(c)
  const promptCompiler = createPromptCompiler(c, proseCompiler)
  const feedbackCompiler = createFeedbackCompiler(c, proseCompiler)
  const exerciseCompiler = createExerciseCompiler(c, promptCompiler)
  const { step } = createStepCompiler(c, promptCompiler, feedbackCompiler, exerciseCompiler)

  feedbackCompiler.readFragments(lines)
  proseCompiler.readTexts(lines)
  for (const line of lines) {
    if (blocks.has(line.keyword)) c.startBlock()
    if (line.keyword === 'step') step(line)
    else if (line.keyword === 'fragment') feedbackCompiler.fragment(line)
    else if (line.keyword === 'exercise') exerciseCompiler.exercise(line)
    else if (line.keyword !== 'text')
      c.out.emit(source.slice(line.start, lastLine(line).end), line.start, true).emit('\n')
  }
  feedbackCompiler.refuseUnused()
  proseCompiler.refuseUnsaid()
  refuseCycles(c.asks, c.fail)
  return c.out
}

/**
 * Refuses a step that asks itself in its feedback, directly or through other steps of the file:
 * TypeScript would lose its type, which its initializer would read.
 * A fragment, whose scope is declared, breaks the cycle.
 */
function refuseCycles(asks: Ask[], fail: (message: string, offset: number) => never) {
  const steps = new Set(asks.map((ask) => ask.from))
  const visit = (step: string, path: Ask[]): void => {
    for (const ask of asks.filter((a) => a.from === step && steps.has(a.to))) {
      const cycle = [...path, ask]
      if (cycle[0]!.from === ask.to)
        fail(
          `${cycle.map((a) => a.from).join(' asks ')} asks ${ask.to}: ask it through a fragment that names its scope's type, \`fragment name: Scope\`, or TypeScript loses its type`,
          cycle[0]!.offset,
        )
      if (!path.some((a) => a.from === ask.to)) visit(ask.to, cycle)
    }
  }
  for (const step of steps) visit(step, [])
}
