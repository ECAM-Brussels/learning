// What a student sees when something the site needs doesn't answer: their connection, or SymAPI.
import { afterAll, beforeAll, expect, setDefaultTimeout } from 'bun:test'
import type { Browser } from 'playwright-core'
import {
  findMark,
  openPage,
  scrollToExercise,
  test,
  typeFormula,
  useBrowser,
  waitUntilIdle,
} from './browser'
import { startSite, type Site } from './site'

setDefaultTimeout(120_000)

let site: Site
let browser: Browser

beforeAll(async () => {
  // Without SymAPI: a multiple choice doesn't ask it.
  site = await startSite('down')
  browser = await useBrowser()
})

afterAll(async () => {
  await site.stop()
})

test('a student whose connection drops is told that their answer was not saved, and submits it once it is back', async () => {
  const email = '24013@ecam.be'
  const { page, errors, close } = await openPage(browser, site, email)
  await page.goto('/doc/exercises')
  const exercise = await scrollToExercise(page, 'demo-choix-multiple')
  const submit = exercise.getByRole('button', { name: 'Soumettre' })
  await exercise.locator('[data-choice="B"]').check()
  // Opening the exercise saves it too, and reads the page's answers again: only the answer itself is to fail.
  await waitUntilIdle(page)
  await page.context().setOffline(true)
  await submit.click()
  await exercise.getByRole('alert').getByText("n'a pas pu être enregistrée").waitFor()
  expect(await exercise.locator('[data-choice="B"]').isChecked()).toBe(true)
  expect(await findMark(exercise, 'Correct').count()).toBe(0)
  // The page logs why, for whoever helps the student.
  expect(errors.splice(0).join('\n')).toContain('Could not save an answer')

  await page.context().setOffline(false)
  // Two clicks within a second are one.
  await page.waitForTimeout(1000)
  await submit.click()
  await findMark(exercise, 'Correct').waitFor()
  const rows = await site.sql<{ correct: boolean }[]>`
    select correct from steps
    where user_email = ${email} and sequence_id = 'demo-choix-multiple' and submitted`
  expect(rows.map(({ correct }) => correct)).toEqual([true])

  await close()
  expect(errors).toEqual([])
})

test('a student whose formula could not be checked is told to try again, rather than graded wrong', async () => {
  const email = '24014@ecam.be'
  const { page, close } = await openPage(browser, site, email)
  await page.goto('/doc/exercises')
  const exercise = await scrollToExercise(page, 'demo-factorisation')
  await typeFormula(exercise.locator('math-field').filter({ visible: true }), '(x-2)(x-3)')
  await exercise.getByText("Ta réponse n'a pas pu être vérifiée").waitFor()
  expect(await findMark(exercise, 'Incorrect').count()).toBe(0)
  expect(
    await site.sql`select id from steps where user_email = ${email} and submitted`,
  ).toHaveLength(0)
  await close()
})
