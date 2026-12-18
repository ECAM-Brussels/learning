// Checks what a pull request changes against .github/course-teachers.json:
// a teacher changes their own course folder in a pull request of its own,
// and anything else (packages, apps, documentation, another course) in another one,
// which CODEOWNERS leaves for a maintainer to review.
// Usage: bun scripts/pr-scope.ts <author> < changed-files
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export type Teachers = { maintainers: string[]; courses: Record<string, string[]> }

// Files a build or test writes when a page changes, committed with the page.
const generated = new Set(['apps/ecam/src/pages.json', 'apps/ecam/file-routes.d.ts'])

export const findCourse = (file: string, teachers: Teachers) => {
  const [top, code] = file.split('/')
  return top === 'content' && code && code in teachers.courses ? code : undefined
}

export function listScopeErrors(author: string, files: string[], teachers: Teachers) {
  if (teachers.maintainers.includes(author)) return []
  const changed = files.filter((file) => !generated.has(file))
  const courses = new Set(
    changed.map((file) => findCourse(file, teachers)).filter((code) => code !== undefined),
  )
  const shared = changed.filter((file) => findCourse(file, teachers) === undefined)
  const errors: string[] = []
  // Without owners in CODEOWNERS, they would otherwise be merged by anyone.
  if (files.length && !changed.length)
    errors.push(
      `This pull request changes only generated files: leave them to the one that changes the pages, ` +
        `or to a maintainer.\n` +
        files.map((file) => `  ${file}\n`).join(''),
    )
  for (const code of courses) {
    if (!teachers.courses[code]!.includes(author))
      errors.push(
        `${author} isn't a teacher of ${code} in .github/course-teachers.json: ` +
          `ask a maintainer to add them, or leave content/${code} to its teachers.`,
      )
  }
  if (courses.size > 1)
    errors.push(
      `This pull request changes several courses (${[...courses].join(', ')}): open one pull request per course.`,
    )
  if (courses.size && shared.length)
    errors.push(
      `This pull request changes a course and files outside it, which a maintainer reviews:\n` +
        shared.map((file) => `  ${file}\n`).join('') +
        `Move these changes to a pull request of their own, from a branch of main, ` +
        `and stack the course on it: its branch starts from that one, and its pull request has it as its base. ` +
        `Claude does it when asked to publish the course (/publish-course).`,
    )
  return errors
}

// A course folder, and the generated files, need a line without owners in CODEOWNERS,
// or a course's teachers can't merge alone.
export function listCodeownersErrors(teachers: Teachers, codeowners: string) {
  const lines = new Set(codeowners.split('\n').map((line) => line.trim()))
  return [
    ...Object.keys(teachers.courses).map((code) => `/content/${code}/`),
    ...[...generated].map((file) => `/${file}`),
  ]
    .filter((path) => !lines.has(path))
    .map((path) => `.github/CODEOWNERS lacks a line "${path}" without owners.`)
}

if (import.meta.main) {
  const root = join(import.meta.dir, '..')
  const teachers: Teachers = JSON.parse(
    readFileSync(join(root, '.github/course-teachers.json'), 'utf8'),
  )
  const codeowners = readFileSync(join(root, '.github/CODEOWNERS'), 'utf8')
  const files = (await Bun.stdin.text()).split('\n').filter(Boolean)
  const errors = [
    ...listCodeownersErrors(teachers, codeowners),
    ...listScopeErrors(process.argv[2]!, files, teachers),
  ]
  for (const error of errors) console.error(error)
  if (errors.length) process.exit(1)
}
