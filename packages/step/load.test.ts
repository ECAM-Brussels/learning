import { expect, test } from 'bun:test'
import { loadStep } from './index'

test('a mistake in a .step file names its file, line and column when the site or the tests load it', () => {
  expect(() => loadStep('content/A/_a.step', 'step A\n  bogus')).toThrow(
    /^content\/A\/_a\.step:2:3: /,
  )
})

const digits = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

/** The source line, from 0, of the first segment of each generated line that has one. */
function decodeLines(mappings: string) {
  let sourceLine = 0
  return mappings.split(';').map((line) => {
    let first: number | undefined
    for (const segment of line.split(',').filter(Boolean)) {
      const values: number[] = []
      let value = 0
      let shift = 0
      for (const char of segment) {
        const digit = digits.indexOf(char)
        value += (digit & 31) << shift
        shift += 5
        if (!(digit & 32)) {
          values.push(value & 1 ? -(value >> 1) : value >> 1)
          value = shift = 0
        }
      }
      sourceLine += values[2]!
      first ??= sourceLine
    }
    return first
  })
}

test('the code a .step file loads as maps back to its lines, for errors and the debugger', () => {
  const source = [
    "import * as v from 'valibot'",
    '',
    'helpers',
    'export const half = (x: number) => x / 2',
    'export const Schema = v.number()',
  ].join('\n')
  const { code, map } = loadStep('content/A/_a.step', source)
  const lines = decodeLines(map.mappings)
  const generated = code.split('\n')
  expect(map.sources).toEqual(['content/A/_a.step'])
  expect(lines[generated.findIndex((line) => line.startsWith('export const half'))]).toBe(3)
  expect(lines[generated.findIndex((line) => line.startsWith('export const Schema'))]).toBe(4)
  expect(lines[generated.findIndex((line) => line.startsWith('import * as v'))]).toBe(0)
})
