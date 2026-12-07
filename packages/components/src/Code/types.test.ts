import { describe, expect, test } from 'bun:test'
import { collectTypes } from './types'

/** npm as jsDelivr serves it, for a few made-up packages: `name@range/path`. */
const npm: Record<string, string> = {
  'lib@latest/package.json': JSON.stringify({
    version: '2.0.0',
    exports: {
      '.': { browser: { types: './types/index.d.ts' } },
      './jsx-runtime': { types: './types/jsx.d.ts' },
      './jsx-dev-runtime': { types: './types/jsx.d.ts' },
    },
    dependencies: { dep: '^1.2.0' },
  }),
  'lib@2.0.0/types/index.d.ts': [
    '/// <reference path="global.d.ts" />',
    "/** @example import { x } from 'not-a-module' */",
    "export * from './a.js'",
    "export type { D } from 'dep'",
  ].join('\n'),
  'lib@2.0.0/types/global.d.ts': 'declare var lib: 1',
  'lib@2.0.0/types/a.d.ts': "import type { Sub } from './sub'\nexport type A = Sub",
  'lib@2.0.0/types/sub/index.d.ts': "export type Sub = 1\nexport type { Sub as Again } from '.'",
  'lib@2.0.0/types/jsx.d.ts': 'export namespace JSX {}',
  'dep@^1.2.0/package.json': JSON.stringify({ version: '1.3.0' }),
  '@types/dep@latest/package.json': JSON.stringify({ version: '1.3.5', types: 'index.d.ts' }),
  '@types/dep@1.3.5/index.d.ts': 'export type D = 2',
}
const requested: string[] = []
const fetchText = (url: string) => {
  const key = url.replace('https://cdn.jsdelivr.net/npm/', '')
  requested.push(key)
  return Promise.resolve(npm[key])
}

describe('collectTypes', () => {
  test("follows a package's imports, takes @types for one without types, and its JSX runtime", async () => {
    const files = await collectTypes(['lib'], fetchText, 'lib')
    expect([...files.keys()].sort()).toEqual([
      '/node_modules/@types/dep/index.d.ts',
      '/node_modules/@types/dep/package.json',
      '/node_modules/lib/package.json',
      '/node_modules/lib/types/a.d.ts',
      '/node_modules/lib/types/global.d.ts',
      '/node_modules/lib/types/index.d.ts',
      '/node_modules/lib/types/jsx.d.ts',
      '/node_modules/lib/types/sub/index.d.ts',
    ])
    expect(requested.some((key) => key.includes('not-a-module'))).toBe(false)
    // Only `./sub` is tried before `./sub/index.d.ts`.
    expect(requested.filter((key) => !(key in npm))).toEqual(['lib@2.0.0/types/sub.d.ts'])
  })
})
