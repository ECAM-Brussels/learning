// A student reports an answer graded wrongly, and a teacher regrades every answer to the exercise.
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from 'bun:test'
import type { Browser } from 'playwright-core'
import { eventually, launchChrome, openPage } from './browser'
import { admin, startSite, type Site } from './site'

setDefaultTimeout(120_000)

// The doc's live example of `MultipleChoice`, whose right answer is B. The doc has no teachers: its admins regrade.
const url = '/doc/exercises'
const sequenceId = 'demo-choix-multiple'
const student = 'grading.student@ecam.be'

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

test('a teacher regrades a reported answer, and the student sees the new grade', async () => {
  const pupil = await openPage(browser, site, student)
  await pupil.page.goto(url)
  let step = pupil.page.locator(`#exercise-${sequenceId}`)
  await step.locator('[data-choice="B"]').check()
  await step.getByRole('button', { name: 'Soumettre' }).click()
  await step.getByText('✓').waitFor()
  // As a grading that has since been fixed left it.
  await site.sql`update steps set correct = false where user_email = ${student} and sequence_id = ${sequenceId}`
  await pupil.page.reload()
  await step.getByText('❌').waitFor()
  // A student sees no regrading.
  expect(await step.getByRole('button', { name: /^Recorriger/ }).count()).toBe(0)

  await step.getByRole('button', { name: 'Signaler une erreur de correction' }).click()
  const report = pupil.page.getByRole('dialog')
  await report.getByRole('textbox').fill('e^x est sa propre dérivée.')
  await report.getByRole('button', { name: 'Envoyer' }).click()
  await report.waitFor({ state: 'hidden' })
  expect(
    await site.sql`select status, comment, correct from grading_reports where user_email = ${student}`,
  ).toEqual([{ status: 'open', comment: 'e^x est sa propre dérivée.', correct: false }])

  const teacher = await openPage(browser, site, admin)
  await teacher.page.goto(url)
  step = teacher.page.locator(`#exercise-${sequenceId}`)
  await step.getByRole('button', { name: 'Recorriger (1 signalement)' }).click()
  const regrade = teacher.page.getByRole('dialog')
  await regrade.getByText('e^x est sa propre dérivée.').waitFor()
  await regrade.getByRole('button', { name: 'Corriger à nouveau (aperçu)' }).click()
  await regrade.getByRole('checkbox', { name: 'Changer la note de grading.student' }).waitFor()
  await regrade.getByRole('button', { name: 'Enregistrer 1 changement(s)' }).click()
  await regrade.getByText('1 note modifiée, 1 signalement fermé.').waitFor()

  expect(
    await site.sql`select correct from steps where user_email = ${student} and sequence_id = ${sequenceId}`,
  ).toEqual([{ correct: true }])
  expect(await site.sql`select status from grading_reports where user_email = ${student}`).toEqual([
    { status: 'regraded' },
  ])
  expect(await site.sql`select teacher_email, changes from regrades`).toEqual([
    {
      teacher_email: admin,
      changes: [{ userEmail: student, sequencePosition: 0, from: false, to: true }],
    },
  ])

  await pupil.page.reload()
  await pupil.page.locator(`#exercise-${sequenceId}`).getByText('✓').waitFor()
  await eventually(() => pupil.page.locator(`#exercise-${sequenceId}`).getByText('❌').count(), 0)

  await Promise.all([pupil.close(), teacher.close()])
  expect([...pupil.errors, ...teacher.errors]).toEqual([])
})
