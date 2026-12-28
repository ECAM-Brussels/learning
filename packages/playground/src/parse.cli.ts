// The server's compiler, for the tests, which run in the browser's conditions, where satteri can't parse:
// reads a page and its `.step` files on stdin, as JSON, writes what they compile to as JSON.
import { compileProject } from './project.server'
import type { StepFile } from './tree'

const { source, files } = JSON.parse(await Bun.stdin.text()) as {
  source: string
  files: StepFile[]
}
process.stdout.write(JSON.stringify(compileProject(source, files)))
