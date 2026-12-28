import * as v from 'valibot'
import { MAX_FILES, MAX_SOURCE_LENGTH, STEP_FILE_NAME, type Compiled, type StepFile } from './tree'

const Project = v.pipe(
  v.object({
    source: v.string(),
    files: v.pipe(
      v.array(v.object({ name: v.pipe(v.string(), v.regex(STEP_FILE_NAME)), source: v.string() })),
      v.maxLength(MAX_FILES),
      v.check(
        (files) => new Set(files.map((file) => file.name)).size === files.length,
        'Two files of a page have one name.',
      ),
    ),
  }),
  v.check(
    ({ source, files }) =>
      files.reduce((length, file) => length + file.source.length, source.length) <=
      MAX_SOURCE_LENGTH,
    'The page is too long.',
  ),
)

/**
 * A page of the playground and its `.step` files, compiled by the site's pipeline, which only the server runs.
 * It returns code and touches nothing else: no database, and the code runs only in the playground's frame.
 */
export async function compilePage(source: string, files: StepFile[] = []): Promise<Compiled> {
  'use server'
  const project = v.parse(Project, { source, files })
  // Loaded where it runs: satteri's build for the browser needs shared memory, which the site doesn't give.
  const { compileProject } = await import('./project.server')
  return compileProject(project.source, project.files)
}
