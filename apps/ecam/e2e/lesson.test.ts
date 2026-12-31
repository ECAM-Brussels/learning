// A teacher gives a lesson on a deck, and the students' screens follow it.
import { afterAll, beforeAll, expect, setDefaultTimeout } from 'bun:test'
import type { Browser, Page } from 'playwright-core'
import { eventually, openPage, test, useBrowser } from './browser'
import { admin, startSite, type Site } from './site'

setDefaultTimeout(120_000)

// The documentation's deck, on which its admins draw.
const url = '/doc/presentation'

let site: Site
let browser: Browser

beforeAll(async () => {
  site = await startSite()
  browser = await useBrowser()
})

afterAll(async () => {
  await site.stop()
})

/** The title of the slide shown. */
const readTitle = (page: Page) =>
  page.evaluate(() => {
    const shown = Array.from(document.querySelectorAll<HTMLElement>('.reveal section.present'))
    return shown.at(-1)?.querySelector('h1, h2')?.textContent.trim()
  })

const strokes = (page: Page) => page.locator('svg[data-annotations] path')

test('a student sees the slide the teacher shows and what they draw on it, live and after a reload', async () => {
  const teacher = await openPage(browser, site, admin)
  await teacher.page.goto(url)
  await teacher.page.getByRole('button', { name: 'Séances' }).click()
  await teacher.page.getByPlaceholder('Nouvelle séance').fill('Groupe A')
  await teacher.page.getByRole('button', { name: 'Créer' }).click()
  await teacher.page.getByLabel('en direct').first().waitFor()

  const pupil = await openPage(browser, site, '24010@ecam.be')
  await pupil.page.goto(url)
  await pupil.page.getByRole('button', { name: 'Groupe A' }).waitFor()
  // Only who may draw has the tools.
  expect(await pupil.page.getByRole('button', { name: 'Stylo' }).count()).toBe(0)

  const first = await readTitle(teacher.page)
  await teacher.page.getByRole('button', { name: 'Groupe A' }).click()
  await teacher.page.locator('.reveal').first().press('PageDown')
  await eventually(async () => (await readTitle(teacher.page)) !== first, true)
  const shown = await readTitle(teacher.page)
  await eventually(() => readTitle(pupil.page), shown)

  await teacher.page.getByRole('button', { name: 'Stylo' }).click()
  const slide = (await teacher.page.locator('svg[data-annotations]').boundingBox())!
  await teacher.page.mouse.move(slide.x + slide.width * 0.3, slide.y + slide.height * 0.6)
  await teacher.page.mouse.down()
  await teacher.page.mouse.move(slide.x + slide.width * 0.6, slide.y + slide.height * 0.7, {
    steps: 8,
  })
  await teacher.page.mouse.up()
  await eventually(() => strokes(pupil.page).count(), 1)
  const drawn = await strokes(teacher.page).getAttribute('d')
  await eventually(() => strokes(pupil.page).getAttribute('d'), drawn)

  // Who joins late finds the slide and the stroke.
  await pupil.page.reload()
  await eventually(() => readTitle(pupil.page), shown)
  await eventually(() => strokes(pupil.page).count(), 1)

  await teacher.page.getByRole('button', { name: 'Annuler' }).click()
  await eventually(() => strokes(pupil.page).count(), 0)

  await Promise.all([teacher.close(), pupil.close()])
  expect([...teacher.errors, ...pupil.errors]).toEqual([])
})
