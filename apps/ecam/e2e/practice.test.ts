// A student moves around the site and practises: following a link, answering a formula graded with SymAPI,
// and a question bank's generated questions.
import { afterAll, beforeAll, expect, setDefaultTimeout } from 'bun:test'
import type { Browser, Locator } from 'playwright-core'
import { eventually, openPage, scenario, scrollToExercise, useChrome } from './browser'
import { startSite, type Site } from './site'

setDefaultTimeout(120_000)

let site: Site
let browser: Browser

beforeAll(async () => {
  site = await startSite()
  browser = await useChrome()
})

afterAll(async () => {
  await site.stop()
})

/**
 * Types a formula into a math field, as a student would.
 * MathLive takes over the field after it appears, and drops what was typed before: type again until it holds it.
 */
async function typeFormula(field: Locator, latex: string) {
  await eventually(async () => {
    const value = await field.evaluate((el) => (el as HTMLInputElement).value)
    if (value === latex) return true
    await field.evaluate((el) => Object.assign(el as HTMLInputElement, { value: '' }))
    await field.focus()
    await field.page().keyboard.insertText(latex)
    return false
  }, true)
}

/** What the step shows: hidden steps of a sequence, at other positions, are left out. */
const shown = (step: Locator, text: string) => step.getByText(text).filter({ visible: true })

scenario('a link inside the site opens its page without loading the whole site again', async () => {
  const { page, errors, close } = await openPage(browser, site, '24003@ecam.be')
  await page.goto('/doc')
  // Lost if the browser loads the next page itself, rather than the router.
  await page.evaluate(() => Object.assign(window, { stayed: true }))
  await page.getByRole('link', { name: 'Ajouter des exercices' }).click()
  await page.waitForURL('**/doc/exercises')
  const step = await scrollToExercise(page, 'demo-choix-multiple')
  await step.locator('[data-choice="B"]').check()
  await step.getByRole('button', { name: 'Soumettre' }).click()
  await shown(step, '✓').waitFor()
  expect(await page.evaluate(() => 'stayed' in window)).toBe(true)

  await close()
  expect(errors).toEqual([])
})

scenario('a factorisation is graded with SymAPI, and its grade and skill are kept', async () => {
  const email = '24004@ecam.be'
  const { page, errors, close } = await openPage(browser, site, email)
  await page.goto('/doc/exercises')
  const sequence = await scrollToExercise(page, 'demo-factorisation')
  await typeFormula(sequence.locator('math-field').filter({ visible: true }), '(x-2)(x-3)')
  await sequence.getByRole('button', { name: 'Soumettre' }).click()
  await shown(sequence, '✓').waitFor()

  const rows = await site.sql<{ state: unknown; correct: boolean; skill: string }[]>`
    select state, correct, skill from steps
    where user_email = ${email} and sequence_id = 'demo-factorisation' and sequence_position = 0`
  expect(rows.map(({ state, correct }) => ({ state, correct }))).toEqual([
    { state: { attempt: '(x-2)(x-3)' }, correct: true },
  ])
  // The skill Factor finds by asking SymAPI which technique the polynomial calls for.
  expect(rows[0]?.skill).toMatch(/^algebra\//)

  await page.reload()
  await scrollToExercise(page, 'demo-factorisation')
  await shown(sequence, '✓').waitFor()

  await close()
  expect(errors).toEqual([])
})

scenario(
  'a question bank asks the same question again after a reload, then a new one',
  async () => {
    const email = '24005@ecam.be'
    const { page, errors, close } = await openPage(browser, site, email)
    await page.goto('/doc/random-questions')
    const practice = page.locator('#exercise-demo-entrainement')
    const question = practice.getByText('Quelle est la dérivée de').filter({ visible: true })
    const first = await question.innerText()
    await page.reload()
    await eventually(() => question.innerText(), first)

    await practice.locator('[data-choice="right"]').filter({ visible: true }).check()
    await practice.getByRole('button', { name: 'Soumettre' }).click()
    await shown(practice, '✓').waitFor()
    const [saved] = await site.sql<[{ data: { kind: string } }]>`
    select data from steps where user_email = ${email} and sequence_id = 'demo-entrainement'`
    // What the question was drawn from is saved, so that it can be asked again, and regraded.
    expect(saved.data.kind).toBe('doc/power-rule')

    await page.reload()
    await shown(practice, '✓').waitFor()
    await eventually(() => question.innerText(), first)

    await close()
    expect(errors).toEqual([])
  },
)
