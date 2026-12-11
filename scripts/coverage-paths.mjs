// Bun names a report's files from the package whose tests ran, `../core/src/…` from packages/exercises:
// named from the repository's root instead, a file is the same in every package's report,
// and codecov adds up the hits of all of them, so that core's code tested from exercises counts.
// Run it once the tests have written their reports; a path already rewritten is left as it is.
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
for (const report of globSync('{apps/*,content,packages/*}/coverage/**/lcov.info', { cwd: root })) {
  const dir = resolve(root, report.slice(0, report.indexOf('/coverage/')))
  const lines = readFileSync(resolve(root, report), 'utf8').split('\n')
  const rewritten = lines.map((line) => {
    if (!line.startsWith('SF:')) return line
    const file = resolve(dir, line.slice(3))
    return existsSync(file) ? `SF:${relative(root, file)}` : line
  })
  writeFileSync(resolve(root, report), rewritten.join('\n'))
  console.log(`${report}: files named from the repository's root`)
}
