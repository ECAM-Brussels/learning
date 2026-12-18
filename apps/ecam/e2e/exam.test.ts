// An exam, the doc's live example, seen by a student before, during and after its hour (1 December 2026, 8:00 to 9:00).
import { afterAll, beforeAll, expect, setDefaultTimeout } from 'bun:test'
import type { Browser } from 'playwright-core'
import { eventually, findMark, openPage, scenario, scrollToExercise, useChrome } from './browser'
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

const at = (time: string) => new Date(`2026-12-01T${time}:00+01:00`)

scenario(
  'a student answers an exam during its hour, and sees the correction once it ends',
  async () => {
    const email = '24006@ecam.be'
    const { page, errors, close } = await openPage(browser, site, email)
    await page.clock.install({ time: at('07:30') })
    await page.goto('/doc/exercises')
    await page.getByText('Ce test sera disponible à partir du').waitFor()
    const exam = page.locator('#exercise-demo-examen')
    // Its question: a placeholder may stay, which the server rendered by its own clock, already past the start.
    expect(await exam.locator('[data-choice]').count()).toBe(0)

    // It opens at its start, without a reload.
    await page.clock.setSystemTime(at('08:30'))
    await scrollToExercise(page, 'demo-examen')
    await exam.locator('[data-choice="A"]').check()
    await exam.getByRole('button', { name: 'Soumettre' }).click()
    await eventually(async () => {
      const rows = await site.sql<{ correct: boolean }[]>`
      select correct from steps where user_email = ${email} and sequence_id = 'demo-examen'`
      return rows.map((row) => row.correct)
    }, [true])
    // Graded, but its correction waits for the end.
    await page.clock.runFor(2000)
    expect(await findMark(exam, 'Correct').count()).toBe(0)

    await page.clock.setSystemTime(at('09:30'))
    await page.reload()
    await scrollToExercise(page, 'demo-examen')
    await findMark(exam, 'Correct').waitFor()
    await eventually(() => exam.locator('[data-choice="A"]').isDisabled(), true)

    await close()
    expect(errors).toEqual([])
  },
)
