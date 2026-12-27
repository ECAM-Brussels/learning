import js from '@eslint/js'
import prettier from 'eslint-config-prettier/flat'
import tailwind from 'eslint-plugin-better-tailwindcss'
import * as mdx from 'eslint-plugin-mdx'
import solid from 'eslint-plugin-solid/configs/v2-strict'
import { defineConfig, includeIgnoreFile } from 'eslint/config'
import globals from 'globals'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import tseslint from 'typescript-eslint'
import codeLanguage from './eslint/code-language.js'
import frenchTypography from './eslint/french-typography.js'
import inclusiveWriting from './eslint/inclusive-writing.js'
import jsxNoBreakSpace from './eslint/jsx-no-break-space.js'
import pageLinks from './eslint/page-links.js'
import pageMeta from './eslint/page-meta.js'
import pageTitle from './eslint/page-title.js'
import stepHelpers from './eslint/step-helpers.js'
import texBraces from './eslint/tex-braces.js'

const gitignore = fileURLToPath(new URL('.gitignore', import.meta.url))
// Teachers' courses and documentation (`content`) and the app's own pages: see `apps/ecam/pageFolders.js`.
const pages = '{content,apps/ecam/src/routes}'
const courses = readdirSync(new URL('content', import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name !== 'node_modules')
  .map((entry) => entry.name)

export default defineConfig(
  includeIgnoreFile(gitignore),
  { ignores: ['**/*gen.*.ts', '**/*.d.ts'] },
  // Git ignores what `bun run steps` writes from a `.step` file, which `bun run lint` runs first,
  // but its helpers are code someone wrote (`eslint/step-helpers.js`), checked with the types of what they read.
  { ignores: ['!**/*.step.tsx'] },
  { files: ['**/*.step.tsx'], processor: stepHelpers },

  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.strict, tseslint.configs.stylistic],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      // A method is checked loosely, which would let a field bound to an input (`ctx.bind`) take another value.
      '@typescript-eslint/method-signature-style': ['error', 'property'],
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
    files: ['{apps/ecam,content,packages}/**/*.{ts,tsx}'],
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
    files: ['{apps/ecam,content,packages}/**/*.{jsx,tsx}'],
    ...solid,
    rules: {
      ...solid.rules,
      // Reports async callbacks passed as props (`grade={async …}`), which are not tracked scopes.
      'solid/reactivity': 'off',
      // `.map` in JSX here builds arrays that components take as arrays (`Pagination`, `Sequence`),
      // which `<For>` would replace with a single accessor.
      'solid/prefer-for': 'off',
      // solid-refresh hot-reloads only components with a name: an anonymous page shows no edit until a reload.
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'ExportDefaultDeclaration > :matches(ArrowFunctionExpression, FunctionDeclaration[id=null])',
          message:
            'Name the component, `export default function Page() {…}`, so that it hot-reloads.',
        },
      ],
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

  {
    files: ['**/*.video.ts', 'packages/video/*.test.ts'],
    rules: {
      // A video's sentences are tagged templates, `v.say`…``, said for what they do.
      '@typescript-eslint/no-unused-expressions': ['error', { allowTaggedTemplates: true }],
    },
  },

  ...courses.map((course) => ({
    files: [`content/${course}/**/*.{ts,tsx,mdx}`],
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
    files: [`${pages}/**/*.{ts,tsx}`],
    rules: {
      'max-lines': ['warn', { max: 500, skipBlankLines: true, skipComments: true }],
    },
  },

  {
    files: ['{apps/ecam,content,packages}/**/*.{jsx,tsx}'],
    plugins: { jsx: { rules: { 'no-break-space': jsxNoBreakSpace } } },
    rules: { 'jsx/no-break-space': 'error' },
  },

  {
    // Pages in a course whose layout sets `lang="en"` on `<Meta>` are skipped by the rule itself.
    files: [`${pages}/**/*.{jsx,tsx,mdx}`],
    plugins: { local: { rules: { 'french-typography': frenchTypography } } },
    rules: { 'local/french-typography': 'error' },
  },

  {
    files: ['{apps/ecam/src,content,packages}/**/*.{ts,tsx,mdx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    plugins: { french: { rules: { 'inclusive-writing': inclusiveWriting } } },
    rules: { 'french/inclusive-writing': 'error' },
  },

  {
    files: ['{apps/ecam/src,content}/**/*.{ts,tsx,mdx}'],
    plugins: { links: { rules: { 'page-links': pageLinks } } },
    rules: { 'links/page-links': 'error' },
  },

  {
    files: [`${pages}/**/*.{tsx,mdx}`],
    plugins: { pages: { rules: { title: pageTitle, meta: pageMeta } } },
    rules: { 'pages/title': 'error' },
  },

  {
    files: [`${pages}/**/*.mdx`],
    rules: { 'pages/meta': 'error' },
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
    // Tailwind classes in `class`, `classList`, `cn(…)` and ``tw`…` `` (`packages/components/src/classes.ts`),
    // checked against the site's theme.
    files: ['{apps/ecam,content,packages}/**/*.{ts,tsx,mdx}'],
    extends: [tailwind.configs['recommended-error']],
    settings: {
      'better-tailwindcss': {
        // Tailwind is a dependency of the app only.
        cwd: fileURLToPath(new URL('apps/ecam', import.meta.url)),
        entryPoint: 'src/style.css',
        selectors: {
          extends: [
            { kind: 'tag', name: '^tw$' },
            // Solid's `class` takes objects too, `{ 'font-bold': active() }`.
            { kind: 'attribute', name: '^class$', match: [{ type: 'objectKeys' }] },
            // A component's other class props, such as `Modal`'s `triggerClass`.
            { kind: 'attribute', name: '^[a-z]\\w*Class$', match: [{ type: 'strings' }] },
          ],
        },
      },
    },
    rules: {
      // Prettier sorts and wraps class lists (`prettier-plugin-tailwindcss`).
      'better-tailwindcss/enforce-consistent-class-order': 'off',
      'better-tailwindcss/enforce-consistent-line-wrapping': 'off',
      'better-tailwindcss/enforce-consistent-important-position': 'error',
      'better-tailwindcss/enforce-consistent-variable-syntax': 'error',
      'better-tailwindcss/no-unknown-classes': [
        'error',
        // `not-prose` is the typography plugin's marker, the others are reveal.js's.
        { ignore: ['^not-prose$', '^(reveal|slides|fragment|notes)$'] },
      ],
    },
  },

  {
    files: ['{apps/ecam,content,packages}/**/*.{ts,tsx,mdx}'],
    plugins: { code: { rules: { language: codeLanguage } } },
    rules: { 'code/language': 'error' },
  },

  {
    files: ['**/*.mdx'],
    plugins: { tex: { rules: { braces: texBraces } } },
    rules: { 'tex/braces': 'error' },
  },

  // Must stay last: turns off every rule that would conflict with prettier.
  prettier,
)
