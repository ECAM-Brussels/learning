// A student answers an exercise, signed in, when it is saved in the database, or as a guest, in the browser's localStorage,
// and finds the answer again after a reload.
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test'
import type { Browser, Page } from 'playwright-core'
import { eventually, launchChrome, openPage } from './browser'
import { startSite, type Site } from './site'

setDefaultTimeout(120_000)

// The doc's live example of `MultipleChoice`, whose right answer is B.
const url = '/doc/exercises'
const sequenceId = 'demo-choix-multiple'

let site: Site
let browser: Browser

beforeAll(async () => {
  site = await startSite()
  browser = await launchChrome()
})

afterAll(async () => {
  await browser.close()
  await site.stop()
})

const findStep = (page: Page) => page.locator(`#exercise-${sequenceId}`)

test('a signed-in student finds their answer and its grade after a reload', async () => {
  const email = 'answers.student@ecam.be'
  const { page, errors, close } = await openPage(browser, site, email)
  await page.goto(url)
  const step = findStep(page)
  await step.locator('[data-choice="A"]').check()
  await step.getByRole('button', { name: 'Soumettre' }).click()
  await step.getByText('❌').waitFor()

  const rows = await site.sql<unknown[]>`
    select state, submitted, correct from steps where user_email = ${email} and sequence_id = ${sequenceId}`
  expect([...rows]).toEqual([{ state: { selection: ['A'] }, submitted: true, correct: false }])

  await page.reload()
  await eventually(() => step.locator('[data-choice="A"]').isChecked(), true)
  await eventually(() => step.locator('[data-choice="A"]').isDisabled(), true)
  await step.getByText('❌').waitFor()
  await step.getByRole('button', { name: 'Signaler une erreur de correction' }).waitFor()

  await close()
  expect(errors).toEqual([])
})

test("a guest's answer stays in their browser, until they start the exercise again", async () => {
  const countRows = async () =>
    (await site.sql<[{ count: number }]>`select count(*)::int as count from steps`)[0].count
  const rowsBefore = await countRows()
  const { page, errors, close } = await openPage(browser, site)
  await page.goto(url)
  const step = findStep(page)
  await step.locator('[data-choice="B"]').check()
  await step.getByRole('button', { name: 'Soumettre' }).click()
  await step.getByText('✓').waitFor()

  const stored = await page.evaluate((key) => localStorage.getItem(key), `${url}:${sequenceId}:0`)
  expect(JSON.parse(stored!)).toMatchObject([
    { state: { selection: ['B'] }, submitted: true, correct: true },
  ])
  expect(await countRows()).toBe(rowsBefore)

  // The server renders the step without the answer, which the browser then reads from localStorage.
  await page.reload()
  await eventually(() => step.locator('[data-choice="B"]').isChecked(), true)
  await step.getByText('✓').waitFor()
  // Only a signed-in student can report a grade.
  await eventually(
    () => step.getByRole('button', { name: 'Signaler une erreur de correction' }).count(),
    0,
  )

  // Starting again keeps the answer, to change, without its grade, after a reload too.
  await step.getByRole('button', { name: "Recommencer l'exercice" }).click()
  await step.getByRole('button', { name: 'Soumettre' }).waitFor()
  await page.reload()
  await step.getByRole('button', { name: 'Soumettre' }).waitFor()
  await eventually(() => step.locator('[data-choice="B"]').isEnabled(), true)
  await eventually(() => step.getByText('✓').count(), 0)

  await close()
  expect(errors).toEqual([])
})
