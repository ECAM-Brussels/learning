import { compiledImports } from '@learning/step'
import { render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { checkPage } from './check'
import { createStore, runPage, ShownPage } from './Frame'
import { compileOnServer } from './parse.testing'
import type { FromFrame } from './protocol'
import { starter } from './starter'
import { compileStepSource } from './step.server'
import type { Compiled } from './tree'

// Exercises render once near the screen: here, at once.
globalThis.IntersectionObserver = class {
  constructor(private callback: IntersectionObserverCallback) {}
  observe(target: Element) {
    this.callback(
      [{ isIntersecting: true, target } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    )
  }
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return []
  }
} as unknown as typeof IntersectionObserver

let runs = 0

/** A page compiled as the server compiles it, run as the frame runs it, and what it sends the playground. */
async function show(source: string, compile: (source: string) => Compiled = compileOnServer) {
  const { page, issues } = compile(source)
  if (!page) throw new Error(issues.map((issue) => issue.message).join('\n'))
  const sent: FromFrame[] = []
  const store = createStore({}, (message) => sent.push(message))
  const { Page, components } = await runPage(page)
  render(() => (
    <ShownPage
      Page={Page}
      components={components}
      store={store}
      url="/playground/test"
      run={++runs}
      onError={(message) => sent.push({ type: 'error', message })}
    />
  ))
  return { sent }
}

/** What the playground underlines in a page, besides what TypeScript and ESLint say in the editor. */
function findIssues(source: string) {
  const { nodes, issues } = compileOnServer(source)
  return [...issues, ...(nodes ? checkPage(nodes) : [])].map((issue) => issue.message).join('\n')
}

describe('A page of the playground', () => {
  test('shows its Markdown, its formulas and its boxes as a course page does', async () => {
    await show('# Titre\n\nDu *texte* et $x^2$.\n\n:::definition[Carré]\nUn produit.\n:::')
    expect(await screen.findByRole('heading', { name: 'Titre' })).toBeInTheDocument()
    expect(screen.getByText('texte').tagName).toBe('EM')
    expect(document.querySelector('.katex')).not.toBeNull()
    expect(screen.getByText('Un produit.')).toBeInTheDocument()
  })

  test('computes its expressions, with expr and tex as a course page has them', async () => {
    await show(
      "export const f = expr('x^2 + 1')\n\nDeux : {1 + 1}. La fonction {tex`f(x) = ${f}`}.",
    )
    expect(await screen.findByText(/Deux : 2/)).toBeInTheDocument()
    // The tests' formulas show their LaTeX (`test.mocks.tsx`).
    expect(await screen.findByText('f(x) = x^2 + 1')).toBeInTheDocument()
  })

  test('draws a figure', async () => {
    await show(
      '<Figure fit={[[0, 0], [4, 3]]} label="Un vecteur">\n  <Figure.Arrow from={[0, 0]} to={[4, 3]} />\n</Figure>',
    )
    expect(await screen.findByRole('img', { name: 'Un vecteur' })).toBeInTheDocument()
  })

  test('shows a code block that would run as highlighted code, without running it', async () => {
    expect(findIssues('```python run\nprint(1)\n```')).toContain(
      "Le code ne s'exécute pas dans le bac à sable",
    )
    await show('```python run\nprint(1)\n```')
    expect(await screen.findByText('print(1)')).toBeInTheDocument()
  })

  test('shows what its code throws where it is', async () => {
    const { sent } = await show("Avant\n\n{(() => { throw new Error('Raté') })()}")
    expect(await screen.findByText('Raté')).toBeInTheDocument()
    expect(sent).toContainEqual({ type: 'error', message: 'Raté' })
  })
})

describe('An exercise of the playground', () => {
  test('needs an id', () => {
    expect(findIssues('<Expand expr="(x + 1)^2" />')).toContain("Donnez un id à l'exercice")
  })

  test('is told when another exercise of the page has its id, whose answers it would share', () => {
    expect(
      findIssues('<Factor id="a" expr="x^2 - 1" />\n\n<Expand id="a" expr="(x + 1)^2" />'),
    ).toContain("Un autre exercice de la page a déjà l'id « a »")
  })

  test('sends its answer to the playground, to keep under the address of its page', async () => {
    const { sent } = await show(
      '<MultipleChoice id="qcm" prompt="Combien font 1 + 1 ?" choices={{ a: "1", b: "2" }} answer="b" />',
    )
    expect(await screen.findByText('Combien font 1 + 1 ?')).toBeInTheDocument()
    ;(await screen.findByLabelText('2')).click()
    ;(await screen.findByRole('button', { name: 'Soumettre' })).click()
    await waitFor(() => {
      const saves = sent.filter((message) => message.type === 'save')
      expect(saves.at(-1)).toMatchObject({ key: '/playground/test:qcm:0' })
      expect(JSON.parse(saves.at(-1)!.value)).toEqual([
        expect.objectContaining({ submitted: true, correct: true }),
      ])
    })
  })

  test('may be a step the page makes itself with createStep', async () => {
    await show(
      [
        'export const Double = createStep({',
        "  schema: { data: { n: 'number' }, inputs: { answer: 'number' } },",
        '  prompt: (ctx) => <p>Le double de {ctx.data.n}{"\\u202f"}?</p>,',
        '  grade: (ctx) => ctx.inputs.answer === 2 * ctx.data.n,',
        '})',
        '',
        '<Double id="double" n={21} />',
      ].join('\n'),
    )
    expect(await screen.findByText(/Le double de 21/)).toBeInTheDocument()
  })
})

describe('What a page imports', () => {
  test('is a module of the platform, or the page is told it has it without an import', () => {
    expect(findIssues("import { db } from '@learning/db'\n\n# Titre")).toContain(
      "Le bac à sable n'a pas @learning/db",
    )
    expect(findIssues("import { tex } from '@learning/core'\n\n# Titre")).toBe('')
  })
})

describe('An exercise of the step playground', () => {
  test('shows the example of its .step file, as a page using it would', async () => {
    const quotient = await Bun.file(
      `${import.meta.dir}/../../exercises/math/algebra/Quotient.step`,
    ).text()
    const { sent } = await show(quotient, compileStepSource)
    expect(await screen.findByText(/Complète la factorisation/)).toBeInTheDocument()
    expect(sent.filter((message) => message.type === 'error')).toEqual([])
  })

  test('starts from an exercise that shows', async () => {
    const { sent } = await show(starter, compileStepSource)
    expect(await screen.findByText(/Factorise/)).toBeInTheDocument()
    expect(sent.filter((message) => message.type === 'error')).toEqual([])
  })

  test('has every module that the code of a .step file imports, as the compiler writes it', async () => {
    const page = { body: '"use strict";\nreturn {}', imports: compiledImports }
    expect(await runPage(page)).toBeDefined()
  })

  // Those that import only the platform: the others import another file, or PythonCode, which the frame doesn't run.
  const selfContained = Bun.spawnSync(['git', 'ls-files', '*.step'], {
    cwd: `${import.meta.dir}/../../..`,
  })
    .stdout.toString()
    .trim()
    .split('\n')
    .map((file) => ({ file, source: readFileSync(`${import.meta.dir}/../../../${file}`, 'utf8') }))
    .filter(({ source }) =>
      [...source.matchAll(/^import [^]*? from '([^']+)'/gm)].every(([, module]) =>
        ['@learning/core', '@learning/components', 'solid-js', 'valibot'].includes(module!),
      ),
    )

  test.each(selfContained)('runs $file as the site does, without a mistake', async ({ source }) => {
    const { page, issues } = compileStepSource(source)
    expect(issues.map((issue) => issue.message)).toEqual([])
    await runPage(page!)
  })
})
