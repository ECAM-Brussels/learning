import { markdownToMdast, mdxToMdast } from 'satteri'
import type { Plugin } from 'vite'
import satteri from 'vite-plugin-satteri'
import config, { sourceLines } from './config'
import { writeStepImport } from './fence.ts'
import { readFrontmatter } from './frontmatter.ts'
import { syntaxIssues } from './issues.ts'

/**
 * Gives a page's frontmatter to `defineMeta`, as the layout that MDX wraps the page in,
 * on as many lines as it took, so that errors in the page keep their lines.
 */
function frontmatterLayout(code: string, id: string): string {
  const frontmatter = readFrontmatter(code)
  if (!frontmatter) return code
  const [issue] = frontmatter.issues
  if (issue) throw new Error(`${id}: invalid frontmatter, ${issue.message}`)
  // A page that also exports a layout fails to compile: MDX takes a single one.
  const layout =
    "import { defineMeta as _defineMeta } from '@learning/components'\n" +
    `export default _defineMeta(${JSON.stringify(frontmatter.meta)})`
  const lines = code.slice(0, frontmatter.end).split('\n').length - 1
  return layout + '\n'.repeat(Math.max(lines - 1, 2)) + code.slice(frontmatter.end)
}

/** What the site would ignore or refuse in a page, as ESLint reports it, each with its line. */
function findIssues(code: string, id: string) {
  const parse = id.endsWith('.mdx') ? mdxToMdast : markdownToMdast
  const tree = parse(code, { features: config.features }) as Parameters<typeof syntaxIssues>[0]
  return syntaxIssues(tree).map(
    ({ message, node }) => `${id}:${node.position?.start.line ?? 1}: ${message}`,
  )
}

/**
 * Compiles `.md` and `.mdx` files with this repository's syntax, an MDX page's frontmatter as its `defineMeta`,
 * except those imported with `?raw`, which Vite gives as source:
 * the server reads who may draw on a deck from the page's source (`registerPageSources` in `@learning/core`),
 * and satteri's plugin compiles every `.mdx` id, whatever its query.
 * What the site would ignore or refuse in a page (`issues.ts`) is a warning, with its page and line:
 * ESLint reports it as an error, which CI refuses.
 * The development server marks each block of Markdown with its line (`sourceLines`), the build doesn't.
 * A page imports the exercises of its `step` blocks from itself, `./page.mdx?step` (`listStepFences`).
 */
export function mdx(): Plugin {
  const plugin = satteri(config)
  // The development server marks each block with its line, for VS Code's preview (`sourceLines`).
  const withLines = satteri({ ...config, mdastPlugins: [sourceLines, ...config.mdastPlugins] })
  type Hook<K extends keyof Plugin> = Extract<Plugin[K], (...args: never[]) => unknown>
  let serving = false
  return {
    ...plugin,
    configResolved(resolved) {
      serving = resolved.command === 'serve'
      for (const each of [plugin, withLines])
        void (each.configResolved as Hook<'configResolved'>).call(this, resolved)
    },
    async transform(code, id, options) {
      const transform = (serving ? withLines : plugin).transform as Hook<'transform'>
      // `?step` is the page's `step` blocks, which `@learning/step/vite` compiles.
      if (/[?&](?:raw|step)(?:&|$)/.test(id)) return null
      if (!/\.mdx?(?:\?|$)/.test(id)) return null
      const issues = findIssues(code, id.split('?')[0]!)
      // Outside Vite, as the tests compile pages (`apps/ecam/mdx.compile.ts`), there is no `this`.
      const context = this as typeof this | undefined
      for (const issue of issues) {
        if (context) context.warn(issue)
        else console.warn(issue)
      }
      if (/\.mdx(?:\?|$)/.test(id)) {
        code = frontmatterLayout(code, id)
        // At the end, so that the page's lines stay where they are.
        const steps = writeStepImport(code, `./${id.split('?')[0]!.split('/').at(-1)!}?step`)
        if (steps) code = `${code}\n\n${steps}\n`
      }
      const result = (await transform.call(this, code, id, options)) as
        { code: string; map: null } | null | undefined
      // solid-refresh re-renders a component whose source changed, and registers only those with a capitalised name.
      // A page with a layout, such as its frontmatter, uses its text only as `<_createMdxContent />`,
      // which it neither registers nor counts as a dependency: editing the text would show nothing until a reload.
      // satteri gives no source map, so renaming moves no position.
      if (!result) return result
      const compiled = result.code
        .replaceAll(/\b_createMdxContent\b/g, 'MDXBody')
        // The tags the page renders, by their names, become components (`intrinsic.ts`).
        .replaceAll(
          /\b_components = Object\.assign\(\{([^{}]*)\}/g,
          '_components = Object.assign(_intrinsic({$1})',
        )
      return {
        ...result,
        // At the end, so that the page's lines stay where they are: imports apply to the whole module.
        code: compiled.includes('_intrinsic(')
          ? `${compiled}\nimport { intrinsic as _intrinsic } from '@learning/mdx'\n`
          : compiled,
      }
    },
  }
}
