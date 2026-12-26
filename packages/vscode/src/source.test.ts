import { describe, expect, test } from 'bun:test'
import { findSourceLine } from './source'

const source = [
  "import { tex } from '@learning/core'",
  '',
  'step Pythagoras',
  '  name math/geometry/Pythagoras',
  '',
  'helpers',
  '',
  'export const computeLength = (data: Triangle) => computeSquare(data).sqrt()',
  '}',
].join('\n')

const compiled = [
  '// Generated from Pythagoras.step by @learning/step: edit that file, then run `bun run steps`.',
  'export const computeLength = (data: Triangle) => computeSquare(data).sqrt()',
  '}',
  'export const Pythagoras = $createStep({',
  "  name: 'math/geometry/Pythagoras',",
].join('\n')

describe('a teacher who opens a compiled step', () => {
  test('finds the step where the .step file declares it', () => {
    expect(findSourceLine(compiled, 3, source)).toBe(2)
  })

  test('finds a helper where the .step file writes it', () => {
    expect(findSourceLine(compiled, 1, source)).toBe(7)
  })

  test('finds the start of the file for a line the compiler wrote, or too short to tell apart', () => {
    expect(findSourceLine(compiled, 0, source)).toBe(0)
    expect(findSourceLine(compiled, 2, source)).toBe(0)
  })
})
