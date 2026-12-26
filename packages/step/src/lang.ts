import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const metaLang = /<Meta\b(?:[^>]|=>)*?\blang=["'](\w+)["']/

/**
 * The language of a file's prose: the `lang` of the nearest layout that sets one on `<Meta>`, or French,
 * as ESLint reads it for pages (`pageLang` in `eslint/routes.js`), which checks French typography only in French.
 */
export function findLang(file: string) {
  for (let folder = dirname(file); folder !== dirname(folder); folder = dirname(folder)) {
    const layout = join(folder, '_layout.tsx')
    const match = existsSync(layout) && metaLang.exec(readFileSync(layout, 'utf8'))
    if (match) return match[1]!
    if (existsSync(join(folder, '.git'))) break
  }
  return 'fr'
}
