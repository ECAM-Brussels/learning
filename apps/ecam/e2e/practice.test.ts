// A student moves around the site and practises: following a link, answering a formula graded with SymAPI,
// and a question bank's generated questions.
import { afterAll, beforeAll, expect, setDefaultTimeout } from 'bun:test'
import type { Browser } from 'playwright-core'
import {
  drag,
  eventually,
  findMark,
  openPage,
  scrollToExercise,
  test,
  typeFormula,
  useBrowser,
} from './browser'
import { startSite, type Site } from './site'

setDefaultTimeout(120_000)

let site: Site
let browser: Browser

beforeAll(async () => {
  site = await startSite()
  browser = await useBrowser()
})

afterAll(async () => {
  await site.stop()
})

test('a link inside the site opens its page without loading the whole site again', async () => {
  const { page, errors, close } = await openPage(browser, site, '24003@ecam.be')
  await page.goto('/doc')
  // Lost if the browser loads the next page itself, rather than the router.
  await page.evaluate(() => Object.assign(window, { stayed: true }))
  await page.getByRole('link', { name: 'Placer un exercice' }).click()
  await page.waitForURL('**/doc/exercises')
  const step = await scrollToExercise(page, 'demo-choix-multiple')
  await step.locator('[data-choice="B"]').check()
  await step.getByRole('button', { name: 'Soumettre' }).click()
  await findMark(step, 'Correct').waitFor()
  expect(await page.evaluate(() => 'stayed' in window)).toBe(true)

  await close()
  expect(errors).toEqual([])
})

test('a factorisation is graded with SymAPI, and its grade and skill are kept', async () => {
  const email = '24004@ecam.be'
  const { page, errors, close } = await openPage(browser, site, email)
  await page.goto('/doc/exercises')
  const sequence = await scrollToExercise(page, 'demo-factorisation')
  await typeFormula(sequence.locator('math-field').filter({ visible: true }), '(x-2)(x-3)')
  await sequence.getByRole('button', { name: 'Soumettre' }).click()
  await findMark(sequence, 'Correct').waitFor()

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
  await findMark(sequence, 'Correct').waitFor()

  await close()
  expect(errors).toEqual([])
})

test('a question bank asks the same question again after a reload, then a new one', async () => {
  const email = '24005@ecam.be'
  const { page, errors, close } = await openPage(browser, site, email)
  await page.goto('/doc/exercises/random')
  const practice = page.locator('#exercise-demo-entrainement')
  const question = practice.getByText('Quelle est la dérivée de').filter({ visible: true })
  const first = await question.innerText()
  // The question is saved as soon as it is seen, a moment after it shows.
  await eventually(async () => {
    const rows = await site.sql<{ id: string }[]>`
      select id from steps where user_email = ${email} and sequence_id = 'demo-entrainement'`
    return rows.length
  }, 1)
  await page.reload()
  await eventually(() => question.innerText(), first)

  await practice.locator('[data-choice="right"]').filter({ visible: true }).check()
  await practice.getByRole('button', { name: 'Soumettre' }).click()
  await findMark(practice, 'Correct').waitFor()
  const [saved] = await site.sql<[{ data: { kind: string } }]>`
    select data from steps where user_email = ${email} and sequence_id = 'demo-entrainement'`
  // What the question was drawn from is saved, so that it can be asked again, and regraded.
  expect(saved.data.kind).toBe('doc/power-rule')

  await page.reload()
  await findMark(practice, 'Correct').waitFor()
  await eventually(() => question.innerText(), first)

  await close()
  expect(errors).toEqual([])
})

test('a point dragged on a figure takes its coordinates, and the triangle drawn from it, along', async () => {
  const { page, errors, close } = await openPage(browser, site)
  await page.goto('/doc/pages/figures')
  const field = page.locator('math-field[aria-label="Coordonnées de C"]')
  await field.scrollIntoViewIfNeeded()
  // The figure whose legend is the field: its last vertex is C.
  const figure = page.locator('.my-2').filter({ has: field }).last()
  const triangle = figure.locator('svg polygon').first()
  const readVertex = async () =>
    (await triangle.getAttribute('points'))!.trim().split(/\s+/).at(2)!.split(',').map(Number)
  await triangle.waitFor()
  await figure.locator('svg').first().scrollIntoViewIfNeeded()

  // C starts at (1, 1); 400 pixels show 9 units.
  const board = (await figure.locator('svg').first().boundingBox())!
  const unit = board.width / 9
  const [x, y] = await readVertex()
  const from: [number, number] = [board.x + x!, board.y + y!]
  await drag(page, from, [from[0] + 2 * unit, from[1] - unit])

  const readCoordinates = () =>
    field.evaluate((el) =>
      Array.from(
        (el as HTMLInputElement).value.matchAll(/\\placeholder\[[xy]\]\{(.*?)\}/g),
        (m) => m[1],
      ),
    )
  await eventually(readCoordinates, ['3', '2'])
  const [toX, toY] = await readVertex()
  expect(Math.round((toX! - x!) / unit)).toBe(2)
  expect(Math.round((y! - toY!) / unit)).toBe(1)

  await close()
  expect(errors).toEqual([])
})
