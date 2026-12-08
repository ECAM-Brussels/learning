import { isSkillId } from '@learning/skills'
import { Glob } from 'bun'
import { expect, test } from 'bun:test'

test('every page under /skills is the page of a skill', () => {
  const pages = [...new Glob('**/*.{mdx,tsx}').scanSync(import.meta.dir)]
    .filter((file) => !/(^|\/)_/.test(file) && !file.includes('[...'))
    .map((file) => file.replace(/\.(mdx|tsx)$/, '').replace(/(^|\/)index$/, ''))
    .filter((id) => id !== '')
  expect(pages).not.toEqual([])
  expect(pages.filter((id) => !isSkillId(id))).toEqual([])
})
