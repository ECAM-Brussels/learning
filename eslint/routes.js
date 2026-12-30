import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { basename, dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pageFolders } from '../apps/ecam/pageFolders.js'

/** The files in a folder and its subfolders, but not in `node_modules`, whose links lead out of it. */
function* filesIn(folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (entry.isDirectory() && entry.name !== 'node_modules')
      yield* filesIn(join(folder, entry.name))
    else if (entry.isFile()) yield entry
  }
}

/** The folder of pages a file is in, or undefined. */
const findFolder = (file) => pageFolders.find((folder) => file.startsWith(folder + sep))

/** Whether the router makes a page of this file: `_` files, besides `_layout`, and names with an extra dot are not. */
const isPage = (name) => /^[^._][^.]*\.(mdx|tsx)$/.test(name) || /^index\.(mdx|tsx)$/.test(name)

const skills = fileURLToPath(new URL('../packages/skills', import.meta.url))

/** The ids of the skills and their domains, which `skills/[...id].tsx` gives a page, read from their sources. */
function skillIds() {
  return readdirSync(skills)
    .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
    .flatMap((name) => [
      ...readFileSync(join(skills, name), 'utf8').matchAll(
        /^[ \t]*(?:'([\w-]+(?:\/[\w-]+)+)': \{|domain\('([\w-]+)')/gm,
      ),
    ])
    .map((match) => match[1] ?? match[2])
}

/**
 * Every page's address, without a trailing slash, as the router builds it from `pageFolders`,
 * and those of the skills.
 */
export function pageAddresses() {
  const addresses = new Set()
  for (const root of pageFolders) {
    for (const entry of filesIn(root)) {
      if (!isPage(entry.name)) continue
      const folder = entry.parentPath.slice(root.length).split('/').filter(Boolean)
      if (folder.some((part) => part.startsWith('_'))) continue
      const name = entry.name.replace(/\.(mdx|tsx)$/, '')
      const parts = name === 'index' ? folder : [...folder, name]
      addresses.add('/' + parts.join('/'))
    }
  }
  for (const id of skillIds()) addresses.add(`/skills/${id}`)
  return addresses
}

/**
 * Whether a file is a page that must give its own title:
 * a folder's home page takes the title of the `_layout.tsx` beside it,
 * the site's that of `Layout.tsx`, and a skill's page its label.
 */
export function needsTitle(file) {
  const root = findFolder(file)
  if (!root) return false
  const parts = relative(root, file).split(sep)
  if (parts[0] === 'skills') return false
  if (!isPage(basename(file)) || parts.some((part) => part.startsWith('_'))) return false
  const isHome = /^index\./.test(basename(file))
  return !(isHome && (parts.length === 1 || existsSync(join(dirname(file), '_layout.tsx'))))
}

/** The address of a link to a page of the site, without its search, hash or trailing slash, or null. */
export function internalAddress(url) {
  if (!url.startsWith('/') || url.startsWith('//')) return null
  const path = url.split(/[?#]/, 1)[0]
  return path.length > 1 ? path.replace(/\/$/, '') : path
}

const distance = (a, b) => {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const current = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1))
      previous = current
    }
  }
  return row[b.length]
}

/** The page whose address is closest to a mistyped one, if one is close enough to be meant. */
export function closestAddress(address, addresses) {
  let best = null
  for (const candidate of addresses) {
    const d = distance(address, candidate)
    if (d <= 3 && (!best || d < best.d)) best = { candidate, d }
  }
  return best?.candidate ?? null
}

// `lang` on the `<Meta>` of a layout, read from its source like the teachers
// (packages/core/src/pages/sources.ts). `=>` lets the match pass arrow functions in attributes.
const metaLang = /<Meta\b(?:[^>]|=>)*?\blang=["'](\w+)["']/
const folderLangs = new Map()

/** The language of a page's file: the `lang` of the nearest layout that sets one, or French. */
export function pageLang(file) {
  const folders = []
  let lang = 'fr'
  const root = findFolder(file)
  if (!root) return lang
  for (let folder = dirname(file); folder.startsWith(root); folder = dirname(folder)) {
    if (folderLangs.has(folder)) {
      lang = folderLangs.get(folder)
      break
    }
    folders.push(folder)
    const layout = join(folder, '_layout.tsx')
    const match = existsSync(layout) && metaLang.exec(readFileSync(layout, 'utf8'))
    if (match) {
      lang = match[1]
      break
    }
  }
  for (const folder of folders) folderLangs.set(folder, lang)
  return lang
}
