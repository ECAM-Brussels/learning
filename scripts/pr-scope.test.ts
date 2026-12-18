import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { listCodeownersErrors, listScopeErrors, type Teachers } from './pr-scope'

const teachers: Teachers = {
  maintainers: ['admin'],
  courses: { MA1M: ['ruben'], MN1M: ['ruben', 'alex'] },
}

describe('a pull request', () => {
  test("a teacher merges changes to their own course's pages and the files they regenerate", () => {
    const files = [
      'content/MA1M/limits/index.mdx',
      'content/MA1M/limits/_limits.tsx',
      'apps/ecam/src/pages.json',
    ]
    expect(listScopeErrors('ruben', files, teachers)).toEqual([])
  })

  test('a teacher proposes a change to a package on its own, for a maintainer to review', () => {
    expect(listScopeErrors('ruben', ['packages/core/src/expr.ts'], teachers)).toEqual([])
  })

  test("a teacher's change to a package is refused beside a change to their course", () => {
    const [error] = listScopeErrors(
      'ruben',
      ['content/MA1M/index.mdx', 'packages/core/src/expr.ts'],
      teachers,
    )
    expect(error).toContain('packages/core/src/expr.ts')
    expect(error).toContain('pull request of their own')
  })

  test("a teacher can't change a course they don't teach", () => {
    expect(listScopeErrors('alex', ['content/MA1M/index.mdx'], teachers)).toHaveLength(1)
  })

  test('a teacher of two courses changes them in separate pull requests', () => {
    const files = ['content/MA1M/index.mdx', 'content/MN1M/index.mdx']
    expect(listScopeErrors('ruben', files, teachers)).toHaveLength(1)
  })

  test('the documentation and the home page are shared, not a course', () => {
    const files = [
      'content/MA1M/index.mdx',
      'content/doc/slides.mdx',
      'apps/ecam/src/routes/index.tsx',
    ]
    expect(listScopeErrors('ruben', files, teachers)).toHaveLength(1)
  })

  test('moving a file out of a course folder counts its old path too', () => {
    const files = ['content/MA1M/_figure.tsx', 'packages/components/src/Figure2.tsx']
    expect(listScopeErrors('ruben', files, teachers)).toHaveLength(1)
  })

  test('only a maintainer changes the generated files without the pages they list', () => {
    const files = ['apps/ecam/src/pages.json', 'apps/ecam/file-routes.d.ts']
    expect(listScopeErrors('ruben', files, teachers)).toHaveLength(1)
    expect(listScopeErrors('admin', files, teachers)).toEqual([])
  })

  test('a maintainer changes anything at once', () => {
    const files = ['content/MA1M/index.mdx', 'content/MN1M/index.mdx', 'packages/core/src/expr.ts']
    expect(listScopeErrors('admin', files, teachers)).toEqual([])
  })
})

test("every course's folder and the generated files are left without owners in CODEOWNERS, so that teachers merge alone", () => {
  const root = join(import.meta.dir, '..')
  const read = (file: string) => readFileSync(join(root, file), 'utf8')
  expect(
    listCodeownersErrors(
      JSON.parse(read('.github/course-teachers.json')),
      read('.github/CODEOWNERS'),
    ),
  ).toEqual([])
  expect(
    listCodeownersErrors(teachers, '* @admin\n/content/MA1M/\n/apps/ecam/src/pages.json\n'),
  ).toEqual([
    '.github/CODEOWNERS lacks a line "/content/MN1M/" without owners.',
    '.github/CODEOWNERS lacks a line "/apps/ecam/file-routes.d.ts" without owners.',
  ])
})
