// Fails when a workspace takes a package of the root's `catalog` at a version of its own,
// when several workspaces take one that the catalog lacks,
// or when bun.lock still resolves a catalog package for one workspace apart,
// as it keeps doing after the workspace's specifier changes:
// two versions of a package, such as Solid's, break only CI's fresh install.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const read = (folder) => JSON.parse(readFileSync(join(root, folder, 'package.json'), 'utf8'))
const { catalog, workspaces } = read('.')

const folders = [
  '.',
  ...workspaces.flatMap((pattern) =>
    pattern.endsWith('/*')
      ? readdirSync(join(root, pattern.slice(0, -2)), { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) => join(pattern.slice(0, -2), entry.name))
      : [pattern],
  ),
]

const errors = []
const users = new Map()
const names = []
for (const folder of folders) {
  let pkg
  try {
    pkg = read(folder)
  } catch {
    continue
  }
  if (folder !== '.') names.push(pkg.name)
  // A peer dependency states the range a package accepts, not the version installed.
  for (const section of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    for (const [name, spec] of Object.entries(pkg[section] ?? {})) {
      if (spec.startsWith('workspace:')) continue
      if (name in catalog && spec !== 'catalog:') {
        errors.push(`${folder}: ${name} is "${spec}", where the catalog has it: write "catalog:"`)
      }
      if (!(name in catalog)) users.set(name, [...(users.get(name) ?? []), folder])
    }
  }
}
for (const [name, folders] of users) {
  if (folders.length > 1) {
    errors.push(
      `${name} is in ${folders.join(', ')}: add it to the root's catalog, and take it as "catalog:"`,
    )
  }
}

const lock = readFileSync(join(root, 'bun.lock'), 'utf8')
for (const name of names) {
  for (const dependency of Object.keys(catalog)) {
    if (lock.includes(`"${name}/${dependency}": [`)) {
      errors.push(
        `bun.lock resolves ${dependency} apart for ${name}: delete that entry, then run \`bun install\``,
      )
    }
  }
}

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
