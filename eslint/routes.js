import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const routes = fileURLToPath(new URL('../apps/ecam/src/routes', import.meta.url))

/** Whether the router makes a page of this file: `_` files, besides `_layout`, and names with an extra dot are not. */
const isPage = (name) => /^[^._][^.]*\.(mdx|tsx)$/.test(name) || /^index\.(mdx|tsx)$/.test(name)

/** Every page's address, without a trailing slash, as the router builds it from `apps/ecam/src/routes`. */
export function pageAddresses() {
  const addresses = new Set()
  for (const entry of readdirSync(routes, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !isPage(entry.name)) continue
    const folder = entry.parentPath.slice(routes.length).split('/').filter(Boolean)
    if (folder.some((part) => part.startsWith('_'))) continue
    const name = entry.name.replace(/\.(mdx|tsx)$/, '')
    const parts = name === 'index' ? folder : [...folder, name]
    addresses.add('/' + parts.join('/'))
  }
  return addresses
}

/** The address of a link to a page of the site, without its search, hash or trailing slash, or null. */
export function internalAddress(url) {
  if (!url.startsWith('/') || url.startsWith('//')) return null
  const path = url.replace(/[?#].*$/, '')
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
