import { mdx } from '@learning/mdx/vite'
import { expect, test } from 'bun:test'
import { loadStep } from './index'
import { step } from './vite'

const page = [
  '# Dérivées',
  '',
  'Une question :',
  '',
  '```step',
  'step SineDerivative',
  '  prompt',
  '    Dérive $\\sin(3x)$.',
  "  grade attempt.isEqual('3\\\\cos(3x)')",
  '```',
  '',
  '```step example',
  'step Shown',
  '```',
].join('\n')

test('a page shows each of its step blocks as an exercise, saved under its name in kebab case', async () => {
  const transform = mdx().transform as (code: string, id: string) => Promise<{ code: string }>
  const { code } = await transform(page, '/content/A/page.mdx')
  expect(code).toContain('import { SineDerivative } from "./page.mdx?step"')
  expect(code).toContain('<SineDerivative id={"sine-derivative"} />')
  expect(code).not.toContain('import { Shown')
})

test("a page's step blocks compile as a .step file, whose mistakes keep their line in the page", async () => {
  const transform = step().transform as {
    handler: (code: string, id: string) => Promise<{ code: string }>
  }
  const { code } = await transform.handler(page, '/content/A/page.mdx?step')
  expect(code).toContain('export const SineDerivative = $createStep(')
  expect(code).not.toContain('Shown')
  expect(() => loadStep('/content/A/page.mdx', page.replace('  grade', '  grad'))).toThrow(
    /^\/content\/A\/page\.mdx:9:3: A step doesn't know `grad`/,
  )
})
