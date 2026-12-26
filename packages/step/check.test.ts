import { expect, test } from 'bun:test'
import { join } from 'node:path'
import ts from 'typescript'
import { checkSteps } from './index'

const root = join(import.meta.dir, '../..')
const path = join(root, 'packages/exercises/math/geometry/AxisLength.step')

test("reports a name the step's scope doesn't hold where it is in the .step file", () => {
  const read = (file: string) =>
    ts.sys
      .readFile(file)!
      .replace('when length.isEqual(to.add(from)', 'when lenght.isEqual(to.add(from)')
  const [diagnostic, ...others] = checkSteps(ts, join(root, 'tsconfig.json'), [path], read)
  expect(others).toEqual([])
  expect(diagnostic?.message).toContain("Property 'lenght' does not exist")
  const line = read(path).split('\n')[diagnostic!.line]!
  expect(line.slice(diagnostic!.column, diagnostic!.column + diagnostic!.length)).toBe('lenght')
}, 60_000)

test('finds nothing wrong in a step that type-checks', () => {
  expect(checkSteps(ts, join(root, 'tsconfig.json'), [path])).toEqual([])
}, 60_000)
