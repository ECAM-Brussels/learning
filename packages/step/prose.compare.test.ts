import { afterEach, expect, test } from 'bun:test'
import { join, relative } from 'node:path'
import { compileStep, findLang } from './index'
import { proseParser } from './src/text'
import { legacyProseToJsx } from './src/text.legacy'

const root = join(import.meta.dir, '../..')
const files = Bun.spawnSync(['git', 'ls-files', '*.step'], { cwd: root })
  .stdout.toString()
  .split('\n')
  .filter(Boolean)
  .map((file) => join(root, file))

const markdown = proseParser.toJsx
afterEach(() => {
  proseParser.toJsx = markdown
})

/** What a file compiles to, or the errors it gets, with one parser of prose. */
const compileWith = async (toJsx: typeof markdown, file: string) => {
  proseParser.toJsx = toJsx
  const errors: string[] = []
  const { code } = compileStep(
    await Bun.file(file).text(),
    file,
    (error) => errors.push(error.message),
    findLang(file),
  )
  return errors.length > 0 ? `errors: ${errors.join('; ')}` : code
}

test('every .step file compiles to the same code whether Markdown or the hand-written parser reads its prose', async () => {
  expect(files.length).toBeGreaterThan(20)
  const differing: string[] = []
  for (const file of files) {
    const before = await compileWith(legacyProseToJsx, file)
    const after = await compileWith(markdown, file)
    if (before === after) continue
    const a = before.split('\n')
    const b = after.split('\n')
    const line = a.findIndex((text, i) => text !== b[i])
    differing.push(`${relative(root, file)}\n  before: ${a[line]}\n  after:  ${b[line]}`)
  }
  expect(differing).toEqual([])
})
