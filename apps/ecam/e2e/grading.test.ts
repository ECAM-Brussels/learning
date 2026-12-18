// A student reports an answer graded wrongly, and a teacher regrades every answer to the exercise.
import { afterAll, beforeAll, expect, setDefaultTimeout } from 'bun:test'
import type { Browser } from 'playwright-core'
import { eventually, findMark, openPage, scenario, scrollToExercise, useChrome } from './browser'
import { admin, startSite, type Site } from './site'

setDefaultTimeout(120_000)

// The doc's live example of `MultipleChoice`, whose right answer is B. The doc has no teachers: its admins regrade.
const url = '/doc/exercises'
const sequenceId = 'demo-choix-multiple'
// Students' addresses start with a digit (roles.ts).
const student = '24002@ecam.be'

let site: Site
let browser: Browser

beforeAll(async () => {
  site = await startSite()
  browser = await useChrome()
})

afterAll(async () => {
  await site.stop()
})

scenario('a teacher regrades a reported answer, and the student sees the new grade', async () => {
  const pupil = await openPage(browser, site, student)
  await pupil.page.goto(url)
  let step = await scrollToExercise(pupil.page, sequenceId)
  await step.locator('[data-choice="B"]').check()
  await step.getByRole('button', { name: 'Soumettre' }).click()
  await findMark(step, 'Correct').waitFor()
  // As a grading that has since been fixed left it.
  await site.sql`update steps set correct = false where user_email = ${student} and sequence_id = ${sequenceId}`
  await pupil.page.reload()
  await scrollToExercise(pupil.page, sequenceId)
  await findMark(step, 'Incorrect').waitFor()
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
  step = await scrollToExercise(teacher.page, sequenceId)
  await step.getByRole('button', { name: 'Recorriger (1 signalement)' }).click()
  const regrade = teacher.page.getByRole('dialog')
  await regrade.getByText('e^x est sa propre dérivée.').waitFor()
  await regrade.getByRole('button', { name: 'Corriger à nouveau (aperçu)' }).click()
  await regrade.getByRole('checkbox', { name: 'Changer la note de 24002' }).waitFor()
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
  await scrollToExercise(pupil.page, sequenceId)
  await findMark(pupil.page.locator(`#exercise-${sequenceId}`), 'Correct').waitFor()
  await eventually(
    () => findMark(pupil.page.locator(`#exercise-${sequenceId}`), 'Incorrect').count(),
    0,
  )

  await Promise.all([pupil.close(), teacher.close()])
  expect([...pupil.errors, ...teacher.errors]).toEqual([])
})

scenario(
  'a teacher finds a report on the reports page, refuses it, and the student reads why',
  async () => {
    const email = '24030@ecam.be'
    await site.sql`insert into "user" (id, email, name) values (${email}, ${email}, ${'Chloé Renard'})`
    const pupil = await openPage(browser, site, email)
    await pupil.page.goto(url)
    let step = await scrollToExercise(pupil.page, sequenceId)
    await step.locator('[data-choice="A"]').check()
    await step.getByRole('button', { name: 'Soumettre' }).click()
    await findMark(step, 'Incorrect').waitFor()
    await step.getByRole('button', { name: 'Signaler une erreur de correction' }).click()
    const dialog = pupil.page.getByRole('dialog')
    await dialog.getByRole('textbox').fill('A et B disent la même chose.')
    await dialog.getByRole('button', { name: 'Envoyer' }).click()
    await dialog.waitFor({ state: 'hidden' })
    await step.getByText("Correction signalée, en attente d'un·e enseignant·e").waitFor()

    const teacher = await openPage(browser, site, admin)
    const { page } = teacher
    await page.goto('/reports')
    const report = page.getByRole('listitem').filter({ hasText: 'Chloé Renard' })
    await report.getByText('« A et B disent la même chose. »').waitFor()
    expect(await report.getByText('Ouvert', { exact: true }).count()).toBe(1)
    const exercise = page.getByRole('link', {
      name: 'Ajouter des exercices, exercice « demo-choix-multiple »',
    })
    await exercise.click()
    await page.waitForURL(`**${url}#exercise-${sequenceId}`)

    step = page.locator(`#exercise-${sequenceId}`)
    await step.getByRole('button', { name: 'Recorriger (1 signalement)' }).click()
    const regrade = page.getByRole('dialog')
    await regrade.getByPlaceholder('Pourquoi la correction est juste').fill('Seule B est juste.')
    await regrade.getByRole('button', { name: 'Refuser le signalement' }).click()
    await eventually(
      async () =>
        (
          await site.sql<{ status: string }[]>`
          select status from grading_reports where user_email = ${email}`
        ).map((r) => r.status),
      ['rejected'],
    )

    await page.goto('/reports')
    await page.getByRole('heading', { name: 'Signalements' }).waitFor()
    await eventually(
      () => page.getByRole('listitem').filter({ hasText: 'Chloé Renard' }).count(),
      0,
    )
    await page
      .getByRole('navigation', { name: 'Signalements' })
      .getByRole('link', { name: 'Tous' })
      .click()
    const all = page.getByRole('listitem').filter({ hasText: 'Chloé Renard' })
    await all.getByText('Refusé', { exact: true }).waitFor()
    await all.getByText('Seule B est juste.', { exact: false }).waitFor()

    // The answer stays wrong, and the student reads the teacher's reply under it.
    expect(
      await site.sql`select correct from steps where user_email = ${email} and sequence_id = ${sequenceId}`,
    ).toEqual([{ correct: false }])
    await pupil.page.reload()
    step = await scrollToExercise(pupil.page, sequenceId)
    await step.getByText('Signalement refusé : Seule B est juste.').waitFor()
    await findMark(step, 'Incorrect').waitFor()

    await Promise.all([pupil.close(), teacher.close()])
    expect([...pupil.errors, ...teacher.errors]).toEqual([])
  },
)
