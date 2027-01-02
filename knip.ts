import type { KnipConfig } from 'knip'
import { compileStepToJs } from './packages/step/vite'

// Every file of a page folder is a page, but those starting with `_` (besides `_layout`)
// or with an extra dot, which pages import (AGENTS.md, "Where code goes").
// Without negated globs, which knip applies to every entry of the workspace.
const pages = ['**/[!_]*.{md,mdx,ts,tsx}', '**/_layout.tsx']

function withoutCodeBlocks(text: string) {
  let fence: string | undefined
  return text
    .split('\n')
    .filter((line) => {
      const opening = /^(`{3,}|~{3,})/.exec(line)?.[1]
      if (fence === undefined) {
        fence = opening
        return opening === undefined
      }
      if (opening?.startsWith(fence)) fence = undefined
      return false
    })
    .join('\n')
}

/**
 * What knip needs of an MDX page: its imports, outside code blocks, and the members of a namespace it uses,
 * as `<Demo.Square />` does.
 */
function mdx(text: string) {
  const source = withoutCodeBlocks(text)
  const imports = [...source.matchAll(/^import\s[^;]+?from\s+['"][^'"]+['"]/gms)].map(
    ([line]) => line,
  )
  const namespaces = imports.flatMap((line) => /\*\s+as\s+(\w+)/.exec(line)?.[1] ?? [])
  const members = namespaces.flatMap((name) =>
    [...source.matchAll(new RegExp(`\\b${name}\\.\\w+`, 'g'))].map(([use]) => use),
  )
  return [...imports, ...members].join(';\n')
}

/**
 * What knip reads of a `.step` file, which pages import as the file itself: its code, parsed as `.ts`, without JSX.
 * The compiler exports every step and `data` block: one that the file itself uses, such as a question asked
 * after a wrong answer, needs no page to import it.
 */
const step = async (text: string, path: string) => {
  const { code } = await compileStepToJs(path, text, 'calls')
  const declared = [...text.matchAll(/^(?:step|exercise|data)\s+(\w+)/gm)].map(([, name]) => name!)
  return declared
    .filter((name) => [...code.matchAll(new RegExp(`\\b${name}\\b`, 'g'))].length > 1)
    .reduce((left, name) => left.replace(new RegExp(`^export (?=const ${name}\\b)`, 'm'), ''), code)
}

export default {
  compilers: { mdx },
  asyncCompilers: { step },
  ignoreBinaries: ['uv'],
  rules: {
    // A component that `clientOnly` loads is its module's default export, and its tests import it by name.
    duplicates: 'off',
  },
  workspaces: {
    '.': {
      entry: ['.remarkrc.js', 'eslint/*.js', 'eslint/*.test.ts', 'scripts/*.{ts,mjs}'],
      // Named as strings, in `.remarkrc.js`'s plugins and `tsconfig.json`'s `mdx.plugins`.
      ignoreDependencies: ['remark-directive', 'remark-frontmatter', 'remark-gfm', 'remark-math'],
    },
    content: {
      entry: pages,
      // Compiled MDX imports it, as its `providerImportSource` (packages/mdx/config.ts).
      ignoreDependencies: ['@learning/mdx'],
    },
    'apps/ecam': {
      entry: [
        ...pages.map((glob) => `src/routes/${glob}`),
        'server.ts',
        'e2e/server.ts',
        // The browser tests' preload (e2e/bunfig.toml).
        'e2e/setup.ts',
        'mdx.compile.ts',
        // `strip.vite.test.ts` runs it in a process of its own, with the site's Vite.
        'strip.transform.ts',
      ],
      ignoreDependencies: [
        // The server's image installs only the app's dependencies, for what its bundle leaves out (Dockerfile):
        // the playground compiles pages with satteri.
        'es-toolkit',
        'satteri',
        // Named in vite.config.ts: optimizeDeps, ssr.noExternal, the Solid plugin's `diagnostics`,
        // and the browser's `path` for ESLint.
        'better-auth',
        '@solidjs/diagnostics',
        'pathe',
        // The tests load pages' blocks, which import steps from it, from here (solutions.test.tsx, strip.vite.test.ts).
        '@learning/exercises',
      ],
    },
    'packages/vscode': {
      // VS Code loads their builds, `dist/extension.js` and the tests' `dist/suite.js` (build.ts).
      entry: ['src/extension.ts', 'e2e/suite.ts'],
    },
    'packages/step': {
      // The VS Code extension starts its build (packages/vscode/build.ts).
      entry: ['server.ts'],
    },
    'packages/playground': {
      // The tests run it in a process of its own (`parse.testing.ts`).
      entry: ['src/parse.cli.ts'],
    },
  },
} satisfies KnipConfig
