// Checks that what a teacher's pull request changes in a course uses only what lessons need,
// to show the maintainer who reviews it what to read closely:
// the server renders every page, so that a page's code could read its secrets,
// and each visitor's browser runs it as that visitor.
// Anything else fails the check until a maintainer approves the pull request.
// It catches mistakes and code a reviewer could miss, not someone determined to hide what their code does.
// Usage: bun scripts/content-safety.ts <author> <commit> <folder of the pull request's files> <reviews.json> < changed-files
import { ESLint, type Rule } from 'eslint'
import * as mdx from 'eslint-plugin-mdx'
import globals from 'globals'
import { lstatSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import tseslint from 'typescript-eslint'
import { providedNames } from '../packages/mdx/snippets'
import { compileStep, findLang, locate, StepError } from '../packages/step/index'
import { readPageSteps } from '../packages/step/src/page'

type Teachers = { maintainers: string[]; courses: Record<string, string[]> }

const root = join(import.meta.dir, '..')

// A `.step` file is checked as the TypeScript it compiles to, which the site runs in its place.
const code = /\.(tsx?|mdx|step)$/
// `_limits.test.tsx`, and what tests share, `test.helpers.tsx`.
const test = /(\.test|\/test\.\w+)\.tsx?$/
// Files that run nothing. An SVG is read for scripts, and code goes through ESLint.
const inert = /\.(md|jpe?g|png|gif|webp|avif|pdf|mp4|webm|mp3|vtt|csv|txt|json)$/i

const packages = [
  /^@learning\/(core|components|skills|video|ecam\/router)$/,
  /^@learning\/exercises\/[\w/]+$/,
  /^solid-js$/,
  /^@solidjs\/(router|web|web\/jsx-runtime)$/,
  /^@fortawesome\/free-solid-svg-icons$/,
  /^es-toolkit(\/\w+)?$/,
  /^valibot$/,
]
// What these packages also export for the platform itself.
const allowedNames: Record<string, (name: string) => boolean> = {
  '@solidjs/web': (name) => ['JSX', 'Dynamic', 'dynamic', 'Portal'].includes(name),
  '@learning/core': (name) => !['registerPages', 'registerPageSources'].includes(name),
}

/** Why a file of a course may not import `source`, if so. */
function refuseImport(file: string, source: string) {
  if (!source.startsWith('.'))
    return packages.some((name) => name.test(source))
      ? undefined
      : `imports ${source}, which isn't among the packages courses use`
  const course = file.split('/').slice(0, 2).join('/')
  const target = posix.join(posix.dirname(file), source.split('?')[0]!)
  if (!target.startsWith(`${course}/`) || target.includes('node_modules'))
    return `imports ${source}, outside its course`
  // Tests aren't checked, so a page can't bring one in.
  if (test.test(target) || test.test(`${target}.ts`)) return `imports a test, ${source}`
  return undefined
}

type Specifier = { type: string; imported?: { name?: string; value?: string } }
type Exported = { local: { name?: string; value?: string } }
type Source = { value?: unknown } | null | undefined

const importRule = (file: string): Rule.RuleModule => ({
  create(context) {
    const check = (node: Rule.Node, source: Source, names: (string | undefined)[]) => {
      if (!source) return
      const name = String(source.value)
      const refused = refuseImport(file, name)
      if (refused) context.report({ node, message: refused })
      const allowed = allowedNames[name]
      for (const imported of allowed ? names : []) {
        if (imported === undefined)
          context.report({ node, message: `imports all of ${name}: name what the page uses` })
        else if (!allowed!(imported))
          context.report({
            node,
            message: `imports ${imported} from ${name}, for the platform only`,
          })
      }
    }
    return {
      ImportDeclaration(node) {
        const specifiers = node.specifiers as Specifier[]
        check(
          node,
          node.source,
          specifiers.map((each) => each.imported?.name ?? each.imported?.value),
        )
      },
      ExportNamedDeclaration(node) {
        const specifiers = node.specifiers as Exported[]
        check(
          node,
          node.source,
          specifiers.map((each) => each.local.name ?? each.local.value),
        )
      },
      ExportAllDeclaration: (node) => check(node, node.source, [undefined]),
      ImportExpression: (node: Rule.Node) =>
        context.report({ node, message: 'loads a module with import(…)' }),
      TSImportEqualsDeclaration: (node: Rule.Node) =>
        context.report({ node, message: 'loads a module with require' }),
    }
  },
})

// Names that lead from an element or a function to the whole page or to code made from text.
const names =
  '/^(innerHTML|outerHTML|insertAdjacentHTML|setHTMLUnsafe|srcdoc|constructor|__proto__|ownerDocument|defaultView|contentWindow|contentDocument)$/'

const restricted = [
  { selector: "Literal[value='use server']", message: 'defines a server function' },
  { selector: 'MetaProperty', message: 'uses import.meta' },
  {
    selector: `:not(MethodDefinition) > Identifier[name=${names}]`,
    message: 'reaches raw HTML or the page itself',
  },
  { selector: `JSXIdentifier[name=${names}]`, message: 'writes raw HTML' },
  { selector: `Literal[value=${names}]`, message: 'reaches raw HTML or the page itself' },
  {
    selector: 'JSXOpeningElement[name.name=/^(script|iframe|object|embed|link|meta|base)$/]',
    message: 'loads outside content with an HTML element: use a component of the platform',
  },
  { selector: 'Literal[value=/^\\s*javascript:/i]', message: 'has a javascript: address' },
  {
    selector: 'CallExpression[callee.name=/^set(Timeout|Interval)$/] > Literal:first-child',
    message: 'runs code from text',
  },
]

// Beyond JavaScript's own (`Math`, `Map`…), which `no-undef` knows.
const allowedGlobals = [
  ...['console', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
  ...['requestAnimationFrame', 'cancelAnimationFrame', 'queueMicrotask', 'structuredClone'],
  ...['performance', 'AbortController', 'URLSearchParams'],
  // Types, for the most part.
  ...Object.keys(globals.browser).filter((name) => /^(HTML|SVG)\w*Element$|Event$/.test(name)),
  'JXG',
  // Given to every MDX page (`MDXProvidedComponents` in apps/ecam/mdx.d.ts):
  // what the pipeline writes, then those of every course.
  ...['Code', 'Deck', 'Highlight', 'Formula', 'Steps'],
  ...providedNames,
]

const createLinter = (file: string) =>
  new ESLint({
    cwd: root,
    // Never a configuration beside the file, which the pull request could bring.
    overrideConfigFile: true,
    ignore: false,
    overrideConfig: [
      { files: ['**/*.{ts,tsx}'], languageOptions: { parser: tseslint.parser as never } },
      { ...mdx.flat, files: ['**/*.mdx'], rules: {} },
      {
        files: ['**/*.{ts,tsx,mdx}'],
        // An `eslint-disable` would turn the check off.
        linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'off' },
        languageOptions: {
          globals: Object.fromEntries(allowedGlobals.map((name) => [name, 'readonly'])),
        },
        plugins: { safety: { rules: { imports: importRule(file) } } },
        rules: {
          'no-undef': 'error',
          'no-restricted-globals': ['error', 'globalThis', 'eval', 'Function', 'Reflect'],
          'no-restricted-syntax': ['error', ...restricted],
          'safety/imports': 'error',
        },
      },
    ],
  })

const describeGlobal = (message: string) =>
  message
    .replace(/^'(.+)' is not defined\.$/, 'uses $1, which courses have no use for')
    .replace(/^Unexpected use of '(.+)'\.$/, 'uses $1, which courses have no use for')

export type Issue = { file: string; line?: number; message: string }

/** What a file of a course does beyond a lesson's needs, from its path in the repository and its text. */
export async function listSafetyIssues(file: string, text: string): Promise<Issue[]> {
  if (file.split('/').some((part) => part.startsWith('.')))
    return [{ file, message: 'is a hidden file, or in a hidden folder' }]
  // Run by CI and on teachers' machines, never by the site.
  if (test.test(file)) return []
  if (/\.svg$/i.test(file))
    return /<script|<foreignObject|\son\w+\s*=|javascript:|<!ENTITY/i.test(text)
      ? [{ file, message: 'is an image that runs a script' }]
      : []
  if (!code.test(file))
    return inert.test(file) || /\/LICENSE$/.test(file)
      ? []
      : [{ file, message: 'is a kind of file courses have no use for' }]
  const targets = [{ text, file, toLine: (line: number) => line }]
  // A page's `step` blocks run in the browser as a `.step` file does: they are checked as the code they compile to.
  const steps = file.endsWith('.step')
    ? text
    : file.endsWith('.mdx')
      ? readPageSteps(text)
      : undefined
  if (steps !== undefined && (file.endsWith('.step') || steps.trim())) {
    let compiled
    try {
      compiled = compileStep(steps, file.split('/').at(-1)!, undefined, findLang(join(root, file)))
    } catch (error) {
      if (!(error instanceof StepError)) throw error
      const line = locate(text, error.offset).line + 1
      return [{ file, line, message: `doesn't compile: ${error.message}` }]
    }
    const { code } = compiled
    const starts = [0, ...[...code.matchAll(/\n/g)].map((match) => match.index + 1)]
    const toLine = (line: number) => locate(text, compiled.toSource(starts[line - 1] ?? 0)).line + 1
    const step = {
      text: code,
      file: file.endsWith('.step') ? `${file}.tsx` : `${file}.step.tsx`,
      toLine,
    }
    if (file.endsWith('.step')) targets[0] = step
    else targets.push(step)
  }
  const issues: Issue[] = []
  for (const lint of targets) {
    const [result] = await createLinter(lint.file).lintText(lint.text, {
      filePath: join(root, lint.file),
    })
    issues.push(
      ...result!.messages
        // ESLint warns that it ignores `eslint-disable` comments.
        .filter(({ severity }) => severity === 2)
        .map(({ line, message }) => ({
          file,
          line: lint.toLine(line),
          message: describeGlobal(message),
        })),
    )
  }
  // A page's imports are its step blocks' too: each is reported once.
  const reported = new Set<string>()
  const once = issues.filter(({ line, message }) => {
    const key = `${line}:${message}`
    if (reported.has(key)) return false
    reported.add(key)
    return true
  })
  text.split('\n').forEach((content, index) => {
    if (/\]\((?:\s*<\s*|\s*)javascript:/i.test(content))
      once.push({ file, line: index + 1, message: 'has a javascript: address' })
  })
  return once
}

function isInCourse(file: string, teachers: Teachers) {
  const [top, code] = file.split('/')
  return top === 'content' && !!code && code in teachers.courses
}

export type Review = { user: { login: string } | null; state: string; commit_id: string }

/** Whether a maintainer's last word on the pull request approves this very commit. */
export function isApproved(reviews: Review[], commit: string, teachers: Teachers) {
  const last = new Map<string, Review>()
  for (const review of reviews)
    if (review.user && review.state !== 'COMMENTED') last.set(review.user.login, review)
  return teachers.maintainers.some((login) => {
    const review = last.get(login)
    return review?.state === 'APPROVED' && review.commit_id === commit
  })
}

if (import.meta.main) {
  const [author, commit, folder, reviewsFile] = process.argv.slice(2) as [
    string,
    string,
    string,
    string,
  ]
  const teachers = JSON.parse(
    readFileSync(join(root, '.github/course-teachers.json'), 'utf8'),
  ) as Teachers
  const files = (await Bun.stdin.text()).split('\n').filter(Boolean)
  const issues: Issue[] = []
  if (!teachers.maintainers.includes(author)) {
    // GitHub lists no more.
    if (files.length >= 3000) issues.push({ file: '.', message: 'changes too many files to check' })
    // The platform's own code may do what lessons may not: its review is enough.
    for (const file of new Set(files.filter((file) => isInCourse(file, teachers)))) {
      const path = join(folder, file)
      const stat = lstatSync(path, { throwIfNoEntry: false })
      if (!stat) continue
      if (stat.isFile()) issues.push(...(await listSafetyIssues(file, readFileSync(path, 'utf8'))))
      else issues.push({ file, message: 'is a link, not a file' })
    }
  }
  const approved = isApproved(
    JSON.parse(readFileSync(reviewsFile, 'utf8')) as Review[],
    commit,
    teachers,
  )
  for (const { file, line = 1, message } of issues)
    console.log(
      `::${approved ? 'notice' : 'error'} file=${file},line=${line}::${file}:${line} ${message}`,
    )
  if (issues.length && approved) console.log('A maintainer approved this commit.')
  else if (issues.length) {
    console.error(
      `This pull request does what course pages don't usually need (scripts/content-safety.ts): ` +
        `write it otherwise, or ask a maintainer (${teachers.maintainers.join(', ')}) to approve it.`,
    )
    process.exit(1)
  }
}
