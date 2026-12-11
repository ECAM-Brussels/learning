import { isSkillId } from '@learning/skills'
import { Glob } from 'bun'
import { expect, test } from 'bun:test'
import { join } from 'node:path'

test('every page under /skills is the page of a skill', () => {
  const pages = [import.meta.dir, join(import.meta.dir, '../../../../../content/skills')]
    .flatMap((folder) => [...new Glob('**/*.{mdx,tsx}').scanSync(folder)])
    .filter((file) => !/(^|\/)_/.test(file) && !file.includes('[...'))
    .map((file) => file.replace(/\.(mdx|tsx)$/, '').replace(/(^|\/)index$/, ''))
    .filter((id) => id !== '')
  expect(pages).not.toEqual([])
  expect(pages.filter((id) => !isSkillId(id))).toEqual([])
})
