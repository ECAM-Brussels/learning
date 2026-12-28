import config, { sourceLines } from '@learning/mdx/config'
import { writeStepImport } from '@learning/mdx/fence'
import { readFrontmatter } from '@learning/mdx/frontmatter'
import { transform } from '@solidjs/compiler'
import { mdxToJs } from 'satteri'
import 'server-only'
import { toFunctionBody } from './module'
import { parsePageSource } from './parse.server'
import type { Compiled } from './tree'

/** The frontmatter as blank lines, which the pipeline would read as Markdown: the page's lines stay where they are. */
function blankFrontmatter(source: string) {
  const frontmatter = readFrontmatter(source)
  if (!frontmatter) return source
  return source.slice(0, frontmatter.end).replaceAll(/[^\n]/g, '') + source.slice(frontmatter.end)
}

/** The module of a page's `step` blocks, which it imports its exercises from, as the site's `./page.mdx?step`. */
export const PAGE_STEPS = './index.mdx?step'

/**
 * A page compiled as the site compiles its pages (`packages/mdx/vite.ts`), with Solid's compiler,
 * into the body of a function that the playground's frame runs, and what is wrong in it.
 * It runs nothing: the frame runs it, sandboxed (`Frame.tsx`).
 */
export function compilePageSource(source: string): Compiled {
  const parsed = parsePageSource(source)
  if (!parsed.nodes || parsed.issues.some((issue) => issue.severity === 'error'))
    return { ...parsed, page: null }
  try {
    // At the end, so that the page's lines stay where they are.
    const steps = writeStepImport(source, PAGE_STEPS)
    const { code } = mdxToJs(`${blankFrontmatter(source)}${steps ? `\n\n${steps}\n` : ''}`, {
      features: config.features,
      // Each block with its line, which a double click in the frame leads the editor to.
      mdastPlugins: [sourceLines, ...config.mdastPlugins],
      ...config.mdx,
    }) as { code: string }
    // The tags the page renders, by their names, become components (`intrinsic.ts`), as in `vite.ts`.
    const intrinsic = code.replaceAll(
      /\b_components = Object\.assign\(\{([^{}]*)\}/g,
      '_components = Object.assign(_intrinsic({$1})',
    )
    const compiled = transform(
      `import { intrinsic as _intrinsic } from '@learning/mdx'\n${intrinsic}`,
      { generate: 'dom', moduleName: '@solidjs/web', filename: 'page.jsx' },
    ).code
    return { ...parsed, page: toFunctionBody(compiled) }
  } catch (error) {
    return {
      ...parsed,
      page: null,
      issues: [
        ...parsed.issues,
        {
          message: `La page ne peut pas être compilée\u00a0: ${error instanceof Error ? error.message : String(error)}`,
          position: { line: 1, column: 1, endLine: 1, endColumn: 1000 },
          severity: 'error',
        },
      ],
    }
  }
}
