// What a student who gets it wrong goes through: the coach's questions, one after the other, and a Python exercise's checks.
import { afterAll, beforeAll, expect, setDefaultTimeout } from 'bun:test'
import type { Browser, Locator } from 'playwright-core'
import {
  commandKey,
  eventually,
  findMark,
  openPage,
  scrollToExercise,
  test,
  typeFormula,
  useBrowser,
} from './browser'
import { startSite, type Site } from './site'

setDefaultTimeout(180_000)

let site: Site
let browser: Browser

beforeAll(async () => {
  site = await startSite()
  browser = await useBrowser()
})

afterAll(async () => {
  await site.stop()
})

/** Answers the question that waits for an answer, with a formula, once the coach has asked it: `question` is in its statement. */
async function answer(exercise: Locator, question: string | RegExp, latex: string) {
  const form = exercise
    .locator('form')
    .filter({ hasText: question })
    .filter({ has: exercise.page().getByRole('button', { name: 'Soumettre' }) })
    .filter({ visible: true })
  await typeFormula(form.locator('math-field'), latex)
  await form.getByRole('button', { name: 'Soumettre' }).click()
}

test('a student who factors wrongly is led to the roots, then back to the question, a reload in between', async () => {
  const email = '24011@ecam.be'
  const { page, errors, close } = await openPage(browser, site, email)
  await page.goto('/doc/exercises')
  let exercise = await scrollToExercise(page, 'demo-factorisation')
  await answer(exercise, 'Factorise', '(x+2)(x+3)')
  await exercise.getByText("Ta réponse n'est pas égale à").waitFor()

  // The coach's own question, answered wrongly first: it says why, and asks it again.
  await answer(exercise, /racine/, '1')
  await exercise.getByText('En remplaçant').waitFor()
  await answer(exercise, /racine/, '2')
  await exercise.getByText('cette racine donne un premier facteur').waitFor()

  // The student goes on where they were.
  await page.reload()
  exercise = await scrollToExercise(page, 'demo-factorisation')
  await exercise.getByText('cette racine donne un premier facteur').waitFor()
  await answer(exercise, /facteur/, 'x-2')
  await exercise.getByText("Il reste l'autre facteur").waitFor()
  await answer(exercise, /=/, 'x-3')
  await answer(exercise, 'Factorise', '(x-2)(x-3)')

  await eventually(async () => {
    const rows = await site.sql<{ correct: boolean }[]>`
      select correct from steps
      where user_email = ${email} and sequence_id = 'demo-factorisation' and sequence_position = 0 and submitted
      order by position`
    return rows.map(({ correct }) => correct)
  }, [false, false, true, true, true, true])
  expect(await findMark(exercise, 'Incorrect').count()).toBe(2)

  await close()
  expect(errors).toEqual([])
})

test("a student's Python runs in their browser, and the coach names the mistake its checks recognise", async () => {
  const email = '24012@ecam.be'
  const { page, errors, close } = await openPage(browser, site, email)
  await page.goto('/doc/code')
  const exercise = await scrollToExercise(page, 'demo-moyenne')
  /** The exercise's own mark: each of its checks has one too, « Correct » or « Incorrect ». */
  const verdict = (name: string) => exercise.getByRole('img', { name })
  const write = async (code: string) => {
    // The code as the page shows it, or Monaco's lines, which replace it on the first click.
    await exercise.locator('[role="textbox"][aria-label="Code"], .view-lines').first().click()
    await exercise.locator('.monaco-editor').first().waitFor()
    await page.keyboard.press(`${commandKey}+a`)
    await page.keyboard.type(code)
    await exercise.getByRole('button', { name: 'Soumettre' }).click()
  }
  await write('def moyenne(l): return sum(l) // len(l)')
  await verdict('À revoir').waitFor()
  await exercise.getByText('Une division entière').waitFor()
  await exercise.getByText('renvoie 1, au lieu de 1.5').waitFor()

  await exercise.getByRole('button', { name: "Recommencer l'exercice" }).click()
  await verdict('À revoir').waitFor({ state: 'detached' })
  await write('def moyenne(l): return sum(l) / len(l)')
  await verdict('Réussi').waitFor()
  const rows = await site.sql<{ correct: boolean }[]>`
    select correct from steps
    where user_email = ${email} and sequence_id = 'demo-moyenne' and submitted and not deleted`
  expect(rows.map(({ correct }) => correct)).toEqual([true])

  await close()
  expect(errors).toEqual([])
})
