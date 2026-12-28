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
