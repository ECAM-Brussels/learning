// A student answers an exercise, signed in, when it is saved in the database, or as a guest, in the browser's localStorage,
// and finds the answer again after a reload.
import { afterAll, beforeAll, expect, setDefaultTimeout } from 'bun:test'
import type { Browser, Page } from 'playwright-core'
import { eventually, findMark, openPage, scenario, scrollToExercise, useChrome } from './browser'
import { startSite, type Site } from './site'

setDefaultTimeout(120_000)

// The doc's live example of `MultipleChoice`, whose right answer is B.
const url = '/doc/exercises'
const sequenceId = 'demo-choix-multiple'

let site: Site
let browser: Browser

beforeAll(async () => {
  site = await startSite()
  browser = await useChrome()
})

afterAll(async () => {
  await site.stop()
})

const findStep = (page: Page) => scrollToExercise(page, sequenceId)

/** Starting again empties the answer and its grade, after a reload too. */
async function startAgain(page: Page) {
  const step = await findStep(page)
  await step.getByRole('button', { name: "Recommencer l'exercice" }).click()
  for (const reload of [false, true]) {
    if (reload) {
      await page.reload()
      await findStep(page)
    }
    await eventually(() => step.locator('[data-choice]:checked').count(), 0)
    await eventually(() => step.locator('[data-choice="B"]').isEnabled(), true)
    await eventually(() => step.getByRole('img', { name: /^(Correct|Incorrect)$/ }).count(), 0)
  }
}

scenario('a signed-in student finds their answer and its grade after a reload', async () => {
  const email = '24001@ecam.be'
  const { page, errors, close } = await openPage(browser, site, email)
  await page.goto(url)
  const step = await findStep(page)
  await step.locator('[data-choice="A"]').check()
  await step.getByRole('button', { name: 'Soumettre' }).click()
  await findMark(step, 'Incorrect').waitFor()

  const rows = await site.sql<unknown[]>`
    select state, submitted, correct from steps where user_email = ${email} and sequence_id = ${sequenceId}`
  expect([...rows]).toEqual([{ state: { selection: ['A'] }, submitted: true, correct: false }])

  await page.reload()
  await findStep(page)
  await eventually(() => step.locator('[data-choice="A"]').isChecked(), true)
  await eventually(() => step.locator('[data-choice="A"]').isDisabled(), true)
  await findMark(step, 'Incorrect').waitFor()
  await step.getByRole('button', { name: 'Signaler une erreur de correction' }).waitFor()

  await startAgain(page)
  const [row] = await site.sql<[{ state: unknown; submitted: boolean }]>`
    select state, submitted from steps where user_email = ${email} and sequence_id = ${sequenceId} and not deleted`
  expect({ ...row }).toEqual({ state: {}, submitted: false })

  await close()
  expect(errors).toEqual([])
})

scenario(
  "a guest's answer stays in their browser, until they start the exercise again",
  async () => {
    const countRows = async () =>
      (await site.sql<[{ count: number }]>`select count(*)::int as count from steps`)[0].count
    const rowsBefore = await countRows()
    const { page, errors, close } = await openPage(browser, site)
    await page.goto(url)
    const step = await findStep(page)
    await step.locator('[data-choice="B"]').check()
    await step.getByRole('button', { name: 'Soumettre' }).click()
    await findMark(step, 'Correct').waitFor()

    const stored = await page.evaluate((key) => localStorage.getItem(key), `${url}:${sequenceId}:0`)
    expect(JSON.parse(stored!)).toMatchObject([
      { state: { selection: ['B'] }, submitted: true, correct: true },
    ])
    expect(await countRows()).toBe(rowsBefore)

    // The server renders the step without the answer, which the browser then reads from localStorage.
    await page.reload()
    await findStep(page)
    await eventually(() => step.locator('[data-choice="B"]').isChecked(), true)
    await findMark(step, 'Correct').waitFor()
    // Only a signed-in student can report a grade.
    await eventually(
      () => step.getByRole('button', { name: 'Signaler une erreur de correction' }).count(),
      0,
    )

    await startAgain(page)

    await close()
    expect(errors).toEqual([])
  },
)
