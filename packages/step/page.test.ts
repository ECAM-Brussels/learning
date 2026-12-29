import { expect, test } from 'bun:test'
import { loadStep } from './index'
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
