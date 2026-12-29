import { expect, test } from 'bun:test'
import { compileStep, loadStep } from './index'
import { step } from './vite'

const page = [
  '# Dérivées',
  '',
  'Une question :',
  '',
  '```step SineDerivative',
  'prompt',
  '  Dérive $\\sin(3x)$.',
  'grade attempt.isEqual($3\\cos(3x)$)',
  '```',
  '',
  '```step example',
  'step Shown',
  '```',
].join('\n')

test("a page's step blocks compile as a .step file, whose mistakes keep their line in the page", async () => {
  const transform = step().transform as {
    handler: (code: string, id: string) => Promise<{ code: string }>
  }
  const { code } = await transform.handler(page, '/content/A/page.mdx?step')
  expect(code).toContain('export const SineDerivative = $createStep(')
  expect(code).toContain('scope.attempt.isEqual($expr($tex.raw`3\\cos(3x)`))')
  expect(code).not.toContain('Shown')
  expect(() => loadStep('/content/A/page.mdx', page.replace('grade', 'grad'))).toThrow(
    /^\/content\/A\/page\.mdx:8:1: A step doesn't know `grad`/,
  )
})

test("a page's step blocks read the page's imports, and write none of their own", async () => {
  const transform = step().transform as {
    handler: (code: string, id: string) => Promise<{ code: string }>
  }
  const imported = [
    "import { expr } from '@learning/core'",
    'import {',
    '  Shown,',
    "} from './_shown.step'",
    '',
    page.replace('$3\\cos(3x)$', "expr('3\\\\cos(3x)')"),
  ].join('\n')
  const { code } = await transform.handler(imported, '/content/A/page.mdx?step')
  expect(code).toContain('import { expr } from "@learning/core"')
  expect(code).toContain('scope.attempt.isEqual(expr("3\\\\cos(3x)"))')
  // What the blocks don't read, the page alone imports.
  expect(code).not.toContain('_shown.step')
  const ownImport = page.replace('prompt\n', "import { expr } from '@learning/core'\nprompt\n")
  expect(() => loadStep('/content/A/page.mdx', ownImport)).toThrow(
    /^\/content\/A\/page\.mdx:6:1: A page's `step` block reads the page's imports: write this one at the top of the page/,
  )
})

test("a page's step block declares below its clauses the steps its step asks, which the page doesn't show", async () => {
  const transform = step().transform as {
    handler: (code: string, id: string) => Promise<{ code: string }>
  }
  const block = [
    '```step SineDerivative',
    'prompt',
    '  Dérive $\\sin(3x)$.',
    'grade attempt.isEqual($3\\cos(3x)$)',
    'feedback',
    '  guide inside',
    '    ask InnerDerivative { u: $3x$ }',
    '',
    'step InnerDerivative',
    '  data',
    '    u: expr',
    '  prompt',
    '    Dérive $#u$.',
    '  grade attempt.isEqual(u.diff())',
    '```',
  ]
  const { code } = await transform.handler(block.join('\n'), '/content/A/page.mdx?step')
  expect(code).toContain('export const InnerDerivative = $createStep(')
  expect(code).toMatch(/\.ask\(InnerDerivative, /)
  const late = [...block.slice(0, -1), 'skill analysis/derivatives', '```'].join('\n')
  expect(() => loadStep('/content/A/page.mdx', late)).toThrow(
    /^\/content\/A\/page\.mdx:15:1: The block's own clauses come before what it declares: write `skill` above `step InnerDerivative`/,
  )
})

test("a page's exercise block is an exercise written once with its props, and its model answer in Python", async () => {
  const transform = step().transform as {
    handler: (code: string, id: string) => Promise<{ code: string }>
  }
  const block = [
    "import { PythonCode } from '@learning/exercises/python/Code'",
    '',
    '```exercise ZeroToTen from PythonCode',
    'skill python/numpy/linspace',
    'prompt',
    '  Créez une variable `x` contenant $100$ points entre $0$ et $10$.',
    'check La variable `x` a 100 points',
    '  len(x) returns 100',
    'solution',
    '  import numpy as np',
    '',
    '  x = np.linspace(0, 10, 100)',
    '```',
  ]
  const { code } = await transform.handler(block.join('\n'), '/content/A/page.mdx?step')
  expect(code).toContain('export const ZeroToTen = (props) =>')
  expect(code).toContain('id={props.id}')
  expect(code).toContain('x = np.linspace(0, 10, 100)')
})

test("a page's sequence block shows its exercises in order, saved under its id, a formula of a prop as typed", async () => {
  const transform = step().transform as {
    handler: (code: string, id: string) => Promise<{ code: string }>
  }
  const block = [
    "import { Calculator } from '@learning/exercises/numerical/Calculator'",
    "import { Square } from './_demo'",
    '',
    '```sequence python-as-calculator',
    'options { showFeedback: true }',
    '',
    'Calculator',
    '  prompt $\\sqrt{67}$',
    '  answer Math.sqrt(67)',
    '',
    'Calculator',
    "  prompt '10^{15} + 0.01'",
    '  answer 10 ** 15 + 0.01',
    '',
    'Square',
    '```',
  ]
  const { code } = await transform.handler(block.join('\n'), '/content/A/page.mdx?step')
  expect(code).toContain('prompt={$tex.raw`\\sqrt{67}`}')
  const sequence = code.slice(code.indexOf('export const PythonAsCalculatorSequence'))
  expect(sequence).toContain(
    '<$Sequence id="python-as-calculator" options={{ showFeedback: true }}>',
  )
  expect(sequence.indexOf('<$PythonAsCalculatorSequence1 />')).toBeGreaterThan(0)
  expect(sequence.indexOf('<$PythonAsCalculatorSequence2 />')).toBeGreaterThan(
    sequence.indexOf('<$PythonAsCalculatorSequence1 />'),
  )
  expect(sequence.indexOf('<Square />')).toBeGreaterThan(
    sequence.indexOf('<$PythonAsCalculatorSequence2 />'),
  )
  expect(() =>
    loadStep(
      '/content/A/page.mdx',
      block.join('\n').replace(/^Calculator$/m, 'Big from Calculator'),
    ),
  ).toThrow(
    /An exercise of a sequence has no name, which it would never use: write `Calculator` alone/,
  )

  const withId = [...block.slice(0, 9), '  id calculator', ...block.slice(9)].join('\n')
  expect(() => loadStep('/content/A/page.mdx', withId)).toThrow(
    /page\.mdx:10:3: A sequence saves the answers of its exercises under its own id/,
  )
  const late = [...block.slice(0, 4), ...block.slice(5, 9), 'options {}', ...block.slice(9)]
  expect(() => loadStep('/content/A/page.mdx', late.join('\n'))).toThrow(
    /Write the options of the sequence above its first exercise/,
  )
  const file = ['sequence calculs', '  Calculator', "    prompt '1 + 1'"].join('\n')
  expect(() => compileStep(file, 'calculs.step')).toThrow(/A sequence is its page's/)
})

test("an exercise's prop named as a clause of Python exercises is written `prop check`, and a check stays a check", async () => {
  const transform = step().transform as {
    handler: (code: string, id: string) => Promise<{ code: string }>
  }
  const block = [
    "import { DiffAtPoint } from '@learning/exercises/numerical/AutomaticDifferentiation'",
    '',
    '```exercise Cube from DiffAtPoint',
    'expr $x^3$',
    'a 2',
    'prop check',
    '```',
  ]
  const { code } = await transform.handler(block.join('\n'), '/content/A/page.mdx?step')
  expect(code).toContain('check={true}')
  expect(code).not.toContain('tests=')
})

test("a page's blocks have the steps every page has without importing them, unless the page imports its own", async () => {
  const transform = step().transform as {
    handler: (code: string, id: string) => Promise<{ code: string }>
  }
  const block = ['```sequence quiz', 'MultipleChoice', "  answer 'A'", '```']
  const { code } = await transform.handler(block.join('\n'), '/content/A/page.mdx?step')
  expect(code).toMatch(
    /import \{ MultipleChoice \} from ["']@learning\/exercises\/MultipleChoice["']/,
  )
  const own = ["import { MultipleChoice } from './_choice'", '', ...block].join('\n')
  const imported = await transform.handler(own, '/content/A/page.mdx?step')
  expect(imported.code).not.toContain('@learning/exercises/MultipleChoice')
})
