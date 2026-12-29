import { compiledImports } from '@learning/step'
import { render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { checkPage, checkStepFile } from './check'
import { createStore, runPage, ShownPage } from './Frame'
import { compileOnServer } from './parse.testing'
import type { FromFrame } from './protocol'
import { compileStepFile } from './step.server'
import { templates } from './templates'
import type { StepFile } from './tree'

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

/**
 * A page and its `.step` files compiled as the server compiles them, run as the frame runs them,
 * and what it sends the playground.
 */
async function show(source: string, files: StepFile[] = []) {
  const { page, modules, issues } = compileOnServer(source, files)
  if (!page) throw new Error(issues.map((issue) => issue.message).join('\n'))
  const sent: FromFrame[] = []
  const store = createStore({}, (message) => sent.push(message))
  const { Page, components } = await runPage(page, modules)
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

/** What the playground underlines in a page and its files, besides what TypeScript and ESLint say in the editor. */
function findIssues(source: string, files: StepFile[] = []) {
  const { nodes, issues } = compileOnServer(source, files)
  const names = files.map((file) => file.name)
  return [
    ...issues,
    ...(nodes ? checkPage(nodes, names) : []),
    ...files.flatMap((file) => checkStepFile(file, names)),
  ]
    .map((issue) => (issue.file ? `${issue.file}: ${issue.message}` : issue.message))
    .join('\n')
}

const quotient = {
  name: 'Quotient.step',
  source: readFileSync(`${import.meta.dir}/../../exercises/math/algebra/Quotient.step`, 'utf8'),
}
const double = (name = 'Double') => `step ${name}
  data
    n: number
  inputs
    attempt: number

  prompt
    Que vaut le double de $#n$\u202f?
    attempt [attempt]

  grade attempt.isEqual(2 * n)
`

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

describe('A .step file of a page', () => {
  test('is imported by the page, which shows its step as a course page does', async () => {
    const { sent } = await show(
      'import { Quotient } from \'./Quotient.step\'\n\n<Quotient id="q" expr="x^2 - 5x + 6" factor="x - 2" />',
      [quotient],
    )
    expect(await screen.findByText(/Complète la factorisation/)).toBeInTheDocument()
    expect(sent.filter((message) => message.type === 'error')).toEqual([])
  })

  test('starts from a template whose page shows its exercise', async () => {
    const template = templates.find((entry) => entry.files)!
    const { sent } = await show(template.source, template.files)
    expect(await screen.findByText(/Factorise/)).toBeInTheDocument()
    expect(sent.filter((message) => message.type === 'error')).toEqual([])
  })

  test('may import another file of the page', async () => {
    await show('import { Twice } from \'./Twice.step\'\n\n<Twice id="t" n={4} />', [
      { name: 'Double.step', source: double() },
      {
        name: 'Twice.step',
        source: "import { Double } from './Double.step'\n\nexport const Twice = Double\n",
      },
    ])
    expect(await screen.findByText(/Que vaut le double de/)).toBeInTheDocument()
  })

  test('is named where the page imports a file it lacks', () => {
    expect(findIssues("import { Double } from './Double.step'\n\n# Titre")).toContain(
      "La page n'a pas de fichier Double.step",
    )
  })

  test('keeps the page from running while it has a mistake, said with its name and line', () => {
    const broken = double().replace('  grade', '  grad')
    const { page, issues } = compileOnServer(
      'import { Double } from \'./Double.step\'\n\n<Double id="d" n={2} />',
      [{ name: 'Double.step', source: broken }],
    )
    expect(page).toBeNull()
    expect(issues).toMatchObject([
      { file: 'Double.step', message: "A step doesn't know `grad`", position: { line: 11 } },
    ])
  })

  test("doesn't keep the page from running when the page doesn't import it", () => {
    const broken = double().replace('  grade', '  grad')
    const { page } = compileOnServer('# Titre', [{ name: 'Double.step', source: broken }])
    expect(page).not.toBeNull()
  })

  test('imports only the modules the frame has', () => {
    expect(
      findIssues('# Titre', [
        { name: 'Double.step', source: `import { db } from '@learning/db'\n\n${double()}` },
      ]),
    ).toContain("Double.step: Le bac à sable n'a pas @learning/db")
  })

  test('is told when it imports itself through the files it imports', async () => {
    const files = [
      { name: 'A.step', source: "import { B } from './B.step'\n\nexport const A = B\n" },
      { name: 'B.step', source: "import { A } from './A.step'\n\nexport const B = A\n" },
    ]
    const { page, modules } = compileOnServer("import { A } from './A.step'\n\n# Titre", files)
    await expect(runPage(page!, modules)).rejects.toThrow("s'importe lui-même")
  })
})

describe("A page's step block", () => {
  const block = (grade = 'grade') =>
    `# Titre\n\n\`\`\`step Sum\nprompt\n  Combien vaut $2 + 2$\u202f?\n${grade} attempt.isEqual(4)\n\`\`\`\n`

  test('shows its exercise where it is, its box below the question', async () => {
    const { sent } = await show(block())
    expect(await screen.findByText(/Combien vaut/)).toBeInTheDocument()
    expect(sent.filter((message) => message.type === 'error')).toEqual([])
  })

  test("shows only its step, not those it declares for its step's feedback", async () => {
    const page = [
      '```step Sum',
      'prompt',
      '  Combien vaut $2 + 2$\u202f?',
      'grade attempt.isEqual(4)',
      'feedback',
      '  guide one-more',
      '    ask Successor { n: 3 }',
      '',
      'step Successor',
      '  data',
      '    n: number',
      '  prompt',
      '    Quel nombre suit $#n$\u202f?',
      '  grade attempt.isEqual(n + 1)',
      '```',
    ].join('\n')
    const { sent } = await show(page)
    expect(await screen.findByText(/Combien vaut/)).toBeInTheDocument()
    expect(screen.queryByText(/Quel nombre suit/)).toBeNull()
    expect(sent.filter((message) => message.type === 'error')).toEqual([])
  })

  test('may use a step of a .step file that the page imports', async () => {
    const page = [
      "import { Double } from './Double.step'",
      '',
      '```step Quadruple from Double',
      'data',
      '  n: number = 2',
      'n 2 * n',
      '```',
    ].join('\n')
    await show(page, [{ name: 'Double.step', source: double() }])
    expect(await screen.findByText(/Que vaut le double de/)).toBeInTheDocument()
  })

  test('keeps the page from running while it has a mistake, said at its line in the page', () => {
    const { page, issues } = compileOnServer(block('grad'))
    expect(page).toBeNull()
    expect(issues).toMatchObject([
      { message: "A step doesn't know `grad`", position: { line: 6, column: 1 } },
    ])
    expect(issues[0]!.file).toBeUndefined()
  })
})

describe('The frame', () => {
  test('has every module that the code of a .step file imports, as the compiler writes it', async () => {
    const page = { body: '"use strict";\nreturn {}', imports: compiledImports }
    expect(await runPage(page)).toBeDefined()
  })

  // Those that import only the platform: the others import another file of the repository, or PythonCode, which the frame doesn't run.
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
    const { module, issues } = compileStepFile({ name: 'Exercise.step', source })
    expect(issues.map((issue) => issue.message)).toEqual([])
    const page = {
      body: '"use strict";\n{\n__import("./Exercise.step")\nreturn {}\n}',
      imports: ['./Exercise.step'],
    }
    await runPage(page, { './Exercise.step': module! })
  })
})
