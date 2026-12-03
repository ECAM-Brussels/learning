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
              regex: `(^|/)${other}(/|$)`,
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
    files: [`${routes}/**/*.{jsx,tsx}`],
    ignores: [`${routes}/SA4T/**`],
    plugins: { local: { rules: { 'french-typography': frenchTypography } } },
    rules: { 'local/french-typography': 'error' },
  },

  {
    ...mdx.flat,
    files: ['**/*.mdx'],
    processor: mdx.createRemarkProcessor({ lintCodeBlocks: false }),
    rules: {
      ...mdx.flat.rules,
      'no-unused-vars': 'error',
    },
  },

  {
    // Rules not yet satisfied by the existing code: each is removed once its problems are fixed.
    rules: {
      '@typescript-eslint/array-type': 'off',
      '@typescript-eslint/await-thenable': 'off',
      '@typescript-eslint/consistent-indexed-object-style': 'off',
      '@typescript-eslint/consistent-type-definitions': 'off',
      '@typescript-eslint/dot-notation': 'off',
      '@typescript-eslint/no-base-to-string': 'off',
      '@typescript-eslint/no-deprecated': 'off',
      '@typescript-eslint/no-duplicate-type-constituents': 'off',
      '@typescript-eslint/no-dynamic-delete': 'off',
      '@typescript-eslint/no-empty-function': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-floating-promises': 'off',
      '@typescript-eslint/no-inferrable-types': 'off',
      '@typescript-eslint/no-invalid-void-type': 'off',
      '@typescript-eslint/no-misused-promises': 'off',
      '@typescript-eslint/no-misused-spread': 'off',
      '@typescript-eslint/no-redundant-type-constituents': 'off',
      '@typescript-eslint/no-unnecessary-boolean-literal-compare': 'off',
      '@typescript-eslint/no-unnecessary-condition': 'off',
      '@typescript-eslint/no-unnecessary-type-arguments': 'off',
      '@typescript-eslint/no-unnecessary-type-assertion': 'off',
      '@typescript-eslint/no-unnecessary-type-parameters': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/non-nullable-type-assertion-style': 'off',
      '@typescript-eslint/only-throw-error': 'off',
      '@typescript-eslint/prefer-includes': 'off',
      '@typescript-eslint/prefer-nullish-coalescing': 'off',
      '@typescript-eslint/prefer-optional-chain': 'off',
      '@typescript-eslint/prefer-reduce-type-parameter': 'off',
      '@typescript-eslint/prefer-regexp-exec': 'off',
      '@typescript-eslint/prefer-string-starts-ends-with': 'off',
      '@typescript-eslint/require-await': 'off',
      '@typescript-eslint/restrict-plus-operands': 'off',
      '@typescript-eslint/unbound-method': 'off',
      '@typescript-eslint/use-unknown-in-catch-callback-variable': 'off',
      'local/french-typography': 'off',
      'max-lines': 'off',
      'no-irregular-whitespace': 'off',
      'solid/components-return-once': 'off',
      'solid/imports': 'off',
      'solid/no-destructure': 'off',
      'solid/no-innerhtml': 'off',
      'solid/prefer-for': 'off',
      'solid/self-closing-comp': 'off',
    },
  },

  // Must stay last: turns off every rule that would conflict with prettier.
  prettier,
)
