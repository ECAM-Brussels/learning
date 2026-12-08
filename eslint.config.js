import js from '@eslint/js'
import prettier from 'eslint-config-prettier/flat'
import * as mdx from 'eslint-plugin-mdx'
import solid from 'eslint-plugin-solid/configs/v2-strict'
import { defineConfig, includeIgnoreFile } from 'eslint/config'
import globals from 'globals'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import tseslint from 'typescript-eslint'
import frenchTypography from './eslint/french-typography.js'
import jsxNoBreakSpace from './eslint/jsx-no-break-space.js'
import pageLinks from './eslint/page-links.js'
import pageTitle from './eslint/page-title.js'
import texBraces from './eslint/tex-braces.js'

const gitignore = fileURLToPath(new URL('.gitignore', import.meta.url))
const routes = 'apps/ecam/src/routes'
const courses = readdirSync(new URL(routes, import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)

export default defineConfig(
  includeIgnoreFile(gitignore),
  { ignores: ['**/*gen.*.ts', '**/*.d.ts'] },

  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.strict, tseslint.configs.stylistic],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      '@typescript-eslint/no-namespace': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/triple-slash-reference': ['error', { path: 'always' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      // French prose needs no-break spaces before punctuation (see AGENTS.md).
      'no-irregular-whitespace': [
        'error',
        { skipJSXText: true, skipStrings: true, skipTemplates: true },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
    },
  },

  {
    // One program for the whole repository, as `bun run typecheck` does: `projectService` builds
    // one per package and runs out of memory.
    files: ['{apps/ecam,packages}/**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: {
        project: './tsconfig.typecheck.json',
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-confusing-void-expression': 'off',
      // Solid stores hold entries in records by id, not in Maps they couldn't track: deleting a key
      // is how an entry goes.
      '@typescript-eslint/no-dynamic-delete': 'off',
      '@typescript-eslint/no-unnecessary-condition': [
        'error',
        { allowConstantLoopConditions: 'only-allowed-literals' },
      ],
      // `||` on a string or a boolean is meant: an empty string or `false` falls back too.
      '@typescript-eslint/prefer-nullish-coalescing': [
        'error',
        { ignorePrimitives: { string: true, boolean: true } },
      ],
      // Solid ignores what an event handler returns, so async handlers are fine.
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { attributes: false } },
      ],
      // The typed presets turn these back on.
      '@typescript-eslint/no-namespace': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/restrict-template-expressions': 'off',
      // Crashes in typescript-eslint 8.73 (`getNominalClass`).
      '@typescript-eslint/no-unsafe-class-instance-assignment': 'off',
    },
  },

  {
    files: ['{apps/ecam,packages}/**/*.{jsx,tsx}'],
    ...solid,
    rules: {
      ...solid.rules,
      // Reports async callbacks passed as props (`grade={async …}`), which are not tracked scopes.
      'solid/reactivity': 'off',
      // `.map` in JSX here builds arrays that components take as arrays (`Pagination`, `Sequence`),
      // which `<For>` would replace with a single accessor.
      'solid/prefer-for': 'off',
    },
  },

  {
    files: ['**/*.test.{ts,tsx}', '**/test.*.{ts,tsx}', '**/*Stubs.ts', '**/fake*.ts'],
    rules: {
      // Stubs and mocks that do nothing are the point of a test double.
      '@typescript-eslint/no-empty-function': 'off',
      // Async stubs stand in for async functions, whether they await or not.
      '@typescript-eslint/require-await': 'off',
      // Testing Library's queries are bound to their container, so they can be destructured.
      '@typescript-eslint/unbound-method': 'off',
      // Bun types `expect(…).rejects` and `.resolves` matchers as returning void, though they
      // return promises that must be awaited.
      '@typescript-eslint/await-thenable': 'off',
      // Bun types `expect(…).rejects` and `.resolves` matchers as returning void, though they
      // return promises that must be awaited.
    },
  },

  ...courses.map((course) => ({
    files: [`${routes}/${course}/**/*.{ts,tsx,mdx}`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: courses
            .filter((other) => other !== course)
            .map((other) => ({
              // A package, such as `@learning/skills`, may share a course's name.
              regex: `^(?!@)(.*/)?${other}(/|$)`,
              message: `A course never imports from another course's folder: move what both need to a package.`,
            })),
        },
      ],
    },
  })),

  {
    files: [`${routes}/**/*.{ts,tsx}`],
    rules: {
      'max-lines': ['warn', { max: 500, skipBlankLines: true, skipComments: true }],
    },
  },

  {
    files: ['{apps/ecam,packages}/**/*.{jsx,tsx}'],
    plugins: { jsx: { rules: { 'no-break-space': jsxNoBreakSpace } } },
    rules: { 'jsx/no-break-space': 'error' },
  },

  {
    // Pages in a course whose layout sets `lang="en"` on `<Meta>` are skipped by the rule itself.
    files: [`${routes}/**/*.{jsx,tsx,mdx}`],
    plugins: { local: { rules: { 'french-typography': frenchTypography } } },
    rules: { 'local/french-typography': 'error' },
  },

  {
    files: ['apps/ecam/src/**/*.{ts,tsx,mdx}'],
    plugins: { links: { rules: { 'page-links': pageLinks } } },
    rules: { 'links/page-links': 'error' },
  },

  {
    files: [`${routes}/**/*.{tsx,mdx}`],
    plugins: { pages: { rules: { title: pageTitle } } },
    rules: { 'pages/title': 'error' },
  },

  {
    ...mdx.flat,
    files: ['**/*.mdx'],
    processor: mdx.createRemarkProcessor({ lintCodeBlocks: false }),
    rules: {
      ...mdx.flat.rules,
      // Markdown links to a page that doesn't exist, among others (`.remarkrc.js`).
      'mdx/remark': 'error',
      'no-unused-vars': 'error',
    },
  },

  {
    files: ['**/*.mdx'],
    plugins: { tex: { rules: { braces: texBraces } } },
    rules: { 'tex/braces': 'error' },
  },

  // Must stay last: turns off every rule that would conflict with prettier.
  prettier,
)
