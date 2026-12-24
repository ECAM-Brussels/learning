import { describe, expect, test } from 'bun:test'
import { toFunctionBody } from './module'

/** Runs a module as the frame does, its imports given by name. */
function run(
  code: string,
  modules: Record<string, unknown> = {},
  given: Record<string, unknown> = {},
) {
  const { body, imports } = toFunctionBody(code)
  const names = Object.keys(given)
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const make = new Function('__import', ...names, body) as (...args: unknown[]) => unknown
  return {
    imports,
    exports: make((name: string) => modules[name], ...names.map((name) => given[name])) as Record<
      string,
      unknown
    >,
  }
}

describe("A page's module, made the body of a function", () => {
  test('returns its exports, the default one included', () => {
    const { exports } = run(
      'export const a = 1\nexport function b() { return a + 1 }\nexport default b',
    )
    expect(exports.a).toBe(1)
    expect((exports.default as () => number)()).toBe(2)
  })

  test('takes its imports from the modules the frame gives, and names them', () => {
    const { exports, imports } = run(
      "import { tex } from '@learning/core'\nimport * as solid from 'solid-js'\nexport const x = [tex, solid]",
      { '@learning/core': { tex: 'tex' }, 'solid-js': { name: 'solid' } },
    )
    expect(imports).toEqual(['@learning/core', 'solid-js'])
    expect(exports.x).toEqual(['tex', { name: 'solid' }])
  })

  test('may name a global again without an error', () => {
    const { exports } = run('const expr = 2\nexport const y = expr * 2', {}, { expr: () => 0 })
    expect(exports.y).toBe(4)
  })
})
