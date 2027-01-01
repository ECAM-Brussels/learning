import { nameSequence } from '@learning/mdx/fence'
import { providedNames, snippets } from '@learning/mdx/snippets'
import { findDeclarations } from './code'
import { type Ask, createContext } from './context'
import { createDataCompiler } from './data'
import { createExerciseCompiler } from './exercise'
import { createFeedbackCompiler } from './feedback'
import { createFieldCompiler } from './fields'
import { createInputsCompiler } from './inputs'
import { Builder } from './map'
import { findHelpers, lastLine, type Line, parseLines, StepError, stepFence } from './parse'
import { createPromptCompiler } from './prompt'
import { createProseCompiler } from './prose'
import { createStepCompiler } from './step'

/**
 * What the generated code imports, each under a name of its own that no `.step` file can take:
 * one by one, as the scope check of a course's code asks (`scripts/content-safety.ts`).
 */
const imports = {
  '@learning/core': [
    'findMistake',
    'pickData',
    'checkAlias',
    'checkModuleName',
    'checkRead',
    'choice',
    'createDerivedStep',
    'createStep',
    'Sequence',
    'data',
    'type DataOf',
    'expr',
    'feedback',
    'field',
    'schemas',
    'flatScope',
    'operators',
    'quantity',
    'type Expanded',
    'type Fragment',
    'tex',
    'unsaved',
    'variableOf',
  ],
  valibot: ['array', 'literal', 'picklist', 'record', 'string', 'tuple', 'union'],
  '@learning/components': ['Attempt'],
}
/** The modules the compiled code imports: whatever runs it, such as the playground's frame, must have them. */
export const compiledImports = Object.keys(imports)

const imported = Object.values(imports).flatMap((names) =>
  names.map((name) => `$${name.replace(/^type /, '')}`),
)

/** The blocks of a `.step` file that the compiler writes, its other lines being TypeScript as it is. */
const blocks = new Set(['step', 'fragment', 'exercise', 'sequence', 'text', 'data'])

/**
 * Refuses, in a page's `step` block, a clause of its step written below what the block declares,
 * and a block whose first line declares a step rather than give its step's clauses.
 */
function checkBlockOrder(lines: Line[]) {
  lines.forEach((block, i) => {
    if (block.indent !== -1) return
    const declared = lines
      .slice(i + 1)
      .find((line) => line.indent === 0 && blocks.has(line.keyword))
    const nextBlock = lines.slice(i + 1).find((line) => line.indent === -1)
    if (!declared || (nextBlock && nextBlock.start < declared.start)) return
    if (block.children.length === 0)
      throw new StepError(
        `The fence names the ${block.keyword}: write its clauses from the first column, without a \`${block.keyword} ${block.rest}\` line`,
        declared.start,
      )
    const late = block.children.find((line) => line.start > declared.start)
    if (late)
      throw new StepError(
        `The block's own clauses come before what it declares: write \`${late.keyword}\` above \`${declared.keyword} ${/^\S+/.exec(declared.rest)?.[0] ?? ''}\``,
        late.start,
      )
  })
}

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
  if (helpers && new RegExp(stepFence.source, 'm').test(source))
    throw new StepError(
      "A page's `step` block has no `helpers`: write them in a `.step` file beside the page, which the page imports",
      helpers.marker,
    )
  const lines = parseLines(source.slice(0, helpers?.marker ?? source.length))
  checkBlockOrder(lines)
  const out = new Builder()
  const verbatim = lines.filter((line) => !blocks.has(line.keyword))
  const known = findDeclarations(
    [
      ...verbatim.map((line) => source.slice(line.start, lastLine(line).end)),
      helpers?.code ?? '',
    ].join('\n'),
  )
  for (const line of lines)
    if (line.keyword === 'sequence') known.add(nameSequence(line.rest))
    else if (blocks.has(line.keyword)) known.add(/^\w+/.exec(line.rest)?.[0] ?? '')
  for (const name of imported) known.add(name)
  // A page's blocks have the components the site gives every page, as the page has, unless it imports them:
  // those with a snippet, written as a tag, `<MultipleChoice …>`, an exercise of a sequence or a base.
  const provided = new RegExp(stepFence.source, 'm').test(source)
    ? Object.entries(snippets).filter(
        ([name]) =>
          (providedNames as readonly string[]).includes(name) &&
          !known.has(name) &&
          new RegExp(`(?:<|^|\\bfrom\\s+)${name}\\b`, 'm').test(source),
      )
    : []
  for (const [name] of provided) known.add(name)

  out.emit(
    `// Compiled from ${file} by @learning/step, for editors and ESLint: edit that file.\n` +
      Object.entries(imports)
        .map(
          ([module, names]) =>
            `import { ${names.map((name) => `${name} as $${name.replace(/^type /, '')}`).join(', ')} } from '${module}'\n`,
        )
        .join('') +
      provided
        .map(
          ([name, { module, export: exported }]) =>
            `import { ${exported === name ? name : `${exported} as ${name}`} } from '${module}'\n`,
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
  const fieldCompiler = createFieldCompiler(c)
  const dataCompiler = createDataCompiler(c, fieldCompiler)
  const inputsCompiler = createInputsCompiler(c, fieldCompiler, proseCompiler)
  const { step, ownData } = createStepCompiler(
    c,
    promptCompiler,
    feedbackCompiler,
    exerciseCompiler,
    dataCompiler,
    inputsCompiler,
  )

  feedbackCompiler.readSharedFragments(lines)
  proseCompiler.readTexts(lines)
  // First, as steps read them when the module loads, wherever the file writes them.
  /** The `/** … *\/` comment right above a line, which describes what it declares. */
  const findDoc = (siblings: Line[], line: Line) => {
    const before = siblings[siblings.indexOf(line) - 1]
    return before?.keyword.startsWith('/**') ? before : undefined
  }
  const docs = new Set<Line>()
  for (const line of lines.filter((l) => l.keyword === 'data')) {
    c.startBlock()
    const doc = findDoc(lines, line)
    if (doc) docs.add(doc)
    const name = /^[A-Z]\w*$/.exec(line.rest)?.[0]
    if (!name) c.fail('Name the data that steps share: `data Triangle`', line.restStart)
    if (line.children.length === 0) c.fail("Write the data's fields below it", line.start)
    dataCompiler.block(line, name!, line.restStart, doc)
  }
  for (const line of lines.filter((l) => l.keyword === 'step')) {
    c.startBlock()
    ownData(line)
  }
  for (const line of lines) {
    if (line.keyword === 'data' || docs.has(line)) continue
    if (blocks.has(line.keyword)) c.startBlock()
    if (line.keyword === 'step') step(line)
    else if (line.keyword === 'fragment') feedbackCompiler.fragment(line)
    else if (line.keyword === 'exercise') exerciseCompiler.exercise(line)
    else if (line.keyword === 'sequence') {
      // A sequence saves its answers under an id of its page.
      if (line.indent !== -1)
        c.fail(
          "A sequence is its page's: write it there, as a ```` ```sequence ```` block",
          line.start,
        )
      exerciseCompiler.sequence(line)
    } else if (line.keyword !== 'text')
      c.out.emit(source.slice(line.start, lastLine(line).end), line.start, true).emit('\n')
  }
  feedbackCompiler.refuseUnused()
  proseCompiler.refuseUnsaid()
  refuseCycles(c.asks, c.fail)
  return c.out
}

/**
 * Refuses a step that asks itself in its feedback, through other steps of the file or to read its own answer (`as`):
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
          `${cycle.map((a) => a.from).join(' asks ')} asks ${ask.to}: ask it through a fragment outside the exercise, with the type of what it reads, \`fragment name { side }: Scope\`, or TypeScript loses its type`,
          cycle[0]!.offset,
        )
      if (!path.some((a) => a.from === ask.to)) visit(ask.to, cycle)
    }
  }
  for (const step of steps) visit(step, [])
}
