// A student follows their progress on their profile, and a teacher follows the students':
// one by one, found by name, or a course's table.
import { afterAll, beforeAll, expect, setDefaultTimeout } from 'bun:test'
import type { Browser, Page } from 'playwright-core'
import pages from '../src/pages.json'
import { eventually, findMark, openPage, scenario, scrollToExercise, useChrome } from './browser'
import { admin, startSite, type Site } from './site'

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

/** Creates a student with a name of their own, as they would be after signing in with Microsoft. */
const addStudent = (email: string, name: string) =>
  site.sql`insert into "user" (id, email, name) values (${email}, ${email}, ${name})`

/** Answers the doc's live example of `MultipleChoice`, whose right answer is B. */
async function answerMultipleChoice(page: Page, choice: string) {
  await page.goto('/doc/exercises')
  const step = await scrollToExercise(page, 'demo-choix-multiple')
  await step.locator(`[data-choice="${choice}"]`).check()
  await step.getByRole('button', { name: 'Soumettre' }).click()
  await findMark(step, choice === 'B' ? 'Correct' : 'Incorrect').waitFor()
}

/** The number shown above a figure of the profile's summary, such as "exercices réussis". */
const figure = (page: Page, label: string) =>
  page.locator('dl > div').filter({ hasText: label }).locator('dd').innerText()

scenario('a student finds on their profile what they got right and what to review', async () => {
  const email = '24020@ecam.be'
  await addStudent(email, 'Éloïse Martin')
  const { page, errors, close } = await openPage(browser, site, email)
  await answerMultipleChoice(page, 'A')
  await page.goto('/doc/random-questions')
  const practice = page.locator('#exercise-demo-entrainement')
  await practice.locator('[data-choice="right"]').filter({ visible: true }).check()
  await practice.getByRole('button', { name: 'Soumettre' }).click()
  await findMark(practice, 'Correct').waitFor()

  await page.goto('/profile')
  await page.getByRole('heading', { name: 'Éloïse Martin' }).waitFor()
  await page.getByText('Étudiant·e', { exact: true }).waitFor()
  await eventually(() => figure(page, 'exercices réussis'), '1')
  expect(await figure(page, 'à revoir')).toBe('1')
  expect(await figure(page, 'cours suivi')).toBe('1')

  const resume = page.locator('section').filter({ hasText: 'Reprendre là où vous en étiez' })
  await resume.getByRole('link', { name: /Ajouter des exercices/ }).waitFor()
  await resume.getByRole('link', { name: /Générer des questions aléatoires/ }).waitFor()
  const review = page.locator('section').filter({ hasText: 'À revoir' })
  // The badge leads to the exercise itself, on its page.
  const badge = review.getByRole('link', { name: 'demo-choix-multiple' })
  expect(await badge.getAttribute('href')).toBe('/doc/exercises#exercise-demo-choix-multiple')
  expect(await review.getByRole('link', { name: 'demo-entrainement' }).count()).toBe(0)

  await badge.click()
  await page.waitForURL('**/doc/exercises#exercise-demo-choix-multiple')
  await findMark(page.locator('#exercise-demo-choix-multiple'), 'Incorrect').waitFor()

  await close()
  expect(errors).toEqual([])
})

scenario('a guest is asked to sign in to see their progress', async () => {
  const { page, errors, close } = await openPage(browser, site)
  await page.goto('/profile')
  await page.getByText('Connectez-vous pour retrouver votre progression.').waitFor()
  await page.getByRole('main').getByRole('button', { name: 'Se connecter' }).waitFor()
  await close()
  expect(errors).toEqual([])
})

scenario('a teacher finds a student by name, then sees their progress', async () => {
  const email = '24021@ecam.be'
  await addStudent(email, 'Théo Dubois')
  await addStudent('24022@ecam.be', 'Inès Leroy')
  const pupil = await openPage(browser, site, email)
  await answerMultipleChoice(pupil.page, 'B')
  await pupil.close()

  const teacher = await openPage(browser, site, admin)
  const { page } = teacher
  await page.goto('/profile')
  await page.getByRole('link', { name: 'Voir la progression des étudiant·es' }).click()
  await page.waitForURL('**/students')
  const search = page.getByRole('searchbox', { name: 'Rechercher un·e étudiant·e' })
  // Without its accent, as a teacher types it.
  await search.fill('theo')
  await eventually(() => page.getByText(/^\d+ étudiant/).innerText(), '1 étudiant·e')
  expect(await page.getByRole('link', { name: /Inès Leroy/ }).count()).toBe(0)
  await page.getByRole('link', { name: /Théo Dubois/ }).click()

  await page.getByRole('heading', { name: 'Théo Dubois' }).waitFor()
  await page.getByText(email).waitFor()
  await eventually(() => figure(page, 'exercices réussis'), '1')
  expect(await figure(page, 'à revoir')).toBe('0')
  await page.getByText('Aucun exercice échoué ou inachevé.', { exact: true }).waitFor()
  await page.locator('section').filter({ hasText: 'Dernières pages ouvertes' }).waitFor()

  await page.goto('/students')
  await page.getByRole('searchbox').fill('personne')
  await page.getByText('Aucun·e étudiant·e ne correspond à cette recherche.').waitFor()

  await teacher.close()
  expect([...pupil.errors, ...teacher.errors]).toEqual([])
})

scenario("a teacher sees a course's table, a row per student who answered", async () => {
  const email = '24023@ecam.be'
  await addStudent(email, 'Noah Lambert')
  await site.sql`insert into steps (user_email, url, sequence_id, data, state, submitted, correct)
    values (${email}, '/MN1M/01-python', ${pages['/MN1M/01-python'].sequences[0]!.id}, '{}', '{}', true, true)`

  const teacher = await openPage(browser, site, admin)
  const { page } = teacher
  await page.goto('/students')
  const courses = page.getByRole('navigation', { name: 'Cours' })
  // The documentation and the skills' pages have exercises, but are no course.
  await courses.getByRole('link', { name: 'Méthodes numériques' }).waitFor()
  expect(await courses.getByRole('link', { name: /Documentation|Compétences/ }).count()).toBe(0)
  await courses.getByRole('link', { name: 'Méthodes numériques' }).click()
  await page.waitForURL('**/students?course=*')
  const row = page.getByRole('row').filter({ hasText: 'Noah Lambert' })
  await row.waitFor()
  await page.getByRole('columnheader', { name: 'Séance 1: Introduction à Python' }).waitFor()
  // One exercise right out of the course's, in the total column.
  expect(await row.innerText()).toMatch(/\b1\/\d+/)
  await row.getByRole('link', { name: 'Noah Lambert' }).click()
  await page.getByRole('heading', { name: 'Noah Lambert' }).waitFor()

  await teacher.close()
  expect(teacher.errors).toEqual([])
})

scenario("a student can't see the other students", async () => {
  const email = '24024@ecam.be'
  await addStudent(email, 'Lucas Petit')
  const { page, errors, close } = await openPage(browser, site, email)
  await page.goto('/students')
  await page
    .getByText('Seul·es les enseignant·es peuvent voir le profil des étudiant·es.')
    .waitFor()
  expect(await page.getByRole('searchbox').count()).toBe(0)
  await page.goto('/students/24020@ecam.be')
  await page
    .getByText('Seul·es les enseignant·es peuvent voir le profil des étudiant·es.')
    .waitFor()
  await page.goto('/profile')
  await page.getByRole('heading', { name: 'Lucas Petit' }).waitFor()
  expect(
    await page.getByRole('link', { name: 'Voir la progression des étudiant·es' }).count(),
  ).toBe(0)
  await close()
  expect(errors).toEqual([])
})

scenario('the home page lists every course, those a student works on first', async () => {
  const courses = (page: Page) =>
    page.getByRole('main').getByRole('heading', { level: 3 }).allInnerTexts()
  const guest = await openPage(browser, site)
  await guest.page.goto('/')
  await guest.page.getByRole('heading', { name: 'Cours', exact: true }).waitFor()
  const all = await courses(guest.page)
  for (const course of ['Mathématiques de base', 'Méthodes numériques', 'Algorithms']) {
    expect(all).toContain(course)
  }
  expect(await guest.page.getByRole('heading', { name: 'Mes cours' }).count()).toBe(0)
  // A visitor reads what the site is, and may sign in from there.
  const welcome = guest.page.getByRole('heading', { name: 'Apprendre en pratiquant' }).locator('..')
  await welcome.getByRole('button', { name: 'Se connecter' }).waitFor()
  // They draw a right triangle: the hint tells which side to straighten until its vertex is in place.
  await guest.page.getByRole('button', { name: 'Géométrie' }).click()
  const slide = guest.page.getByRole('group', { name: 'Géométrie' })
  await slide.getByText("n'est parallèle à aucun axe").waitFor()
  const figure = slide.locator('svg').first()
  // Waits for the carousel to stop sliding.
  await figure.hover()
  const board = (await figure.boundingBox())!
  const unit = board.width / 8
  const moveTo = (x: number, y: number) =>
    guest.page.mouse.move(board.x + (x + 0.5) * unit, board.y + (5.5 - y) * unit, { steps: 5 })
  await moveTo(4, 1)
  await guest.page.mouse.down()
  await moveTo(6, 1)
  await guest.page.mouse.up()
  await slide.getByText('est droit').waitFor()
  await guest.close()

  const email = '24025@ecam.be'
  await addStudent(email, 'Sarah Claes')
  const save = (url: string, sequenceId: string, submitted: boolean, day: string) =>
    site.sql`insert into steps (user_email, url, sequence_id, data, state, submitted, correct, created)
      values (${email}, ${url}, ${sequenceId}, '{}', '{}', ${submitted}, ${submitted || null}, ${day})`
  await save('/MN1M/01-python', pages['/MN1M/01-python'].sequences[0]!.id, true, '2026-10-01')
  await save('/SA4T/01-divide-and-conquer', 'dc-merge-by-hand', true, '2026-11-01')
  // Answered since, but in the documentation and a skill's page, which are no course.
  await save('/doc/design', pages['/doc/design'].sequences[0]!.id, true, '2026-11-15')
  await save(
    '/skills/algebra/factoring',
    pages['/skills/algebra/factoring'].sequences[0]!.id,
    true,
    '2026-11-20',
  )
  // Opened, but never answered.
  await save(
    '/MA1M/diagnostic-test',
    pages['/MA1M/diagnostic-test'].sequences[0]!.id,
    false,
    '2026-12-01',
  )
  const { page, errors, close } = await openPage(browser, site, email)
  await page.goto('/')
  const mine = page.locator('section').filter({ hasText: 'Mes cours' })
  await mine.waitFor()
  expect(await mine.getByRole('heading', { level: 3 }).allInnerTexts()).toEqual([
    'Algorithms',
    'Méthodes numériques',
  ])
  expect(await page.getByRole('heading', { name: 'Apprendre en pratiquant' }).count()).toBe(0)
  expect((await courses(page)).toSorted()).toEqual(all.toSorted())
  // The last page answered, not the one only opened since.
  await page.getByRole('heading', { name: 'Bonjour Sarah Claes' }).waitFor()
  await page.getByRole('link', { name: 'Continuer' }).click()
  await page.waitForURL('**/SA4T/01-divide-and-conquer')
  await page.goto('/')
  await mine.getByRole('link', { name: /Algorithms/ }).click()
  await page.waitForURL('**/SA4T')
  await close()

  await addStudent('24026@ecam.be', 'Nora Lambert')
  const newcomer = await openPage(browser, site, '24026@ecam.be')
  await newcomer.page.goto('/')
  await newcomer.page.getByText('Choisissez un cours ci-dessous').waitFor()
  expect(await newcomer.page.getByRole('link', { name: 'Continuer' }).count()).toBe(0)
  await newcomer.close()
  expect([...guest.errors, ...errors, ...newcomer.errors]).toEqual([])
})

scenario("a student goes on from a course's home page where they last answered", async () => {
  const guest = await openPage(browser, site)
  await guest.page.goto('/MN1M')
  const start = guest.page.getByRole('link', { name: 'Commencer' })
  expect(await start.getAttribute('href')).toBe('/MN1M/01-python')
  await guest.close()

  const email = '24027@ecam.be'
  await addStudent(email, 'Lina Peeters')
  await site.sql`insert into steps (user_email, url, sequence_id, data, state, submitted, correct)
    values (${email}, '/MN1M/03-diff', ${pages['/MN1M/03-diff'].sequences[0]!.id}, '{}', '{}', true, true)`
  const { page, errors, close } = await openPage(browser, site, email)
  await page.goto('/MN1M')
  await page.getByRole('heading', { level: 1, name: 'Méthodes numériques' }).waitFor()
  await page.getByRole('link', { name: /Continuer.*Différences finies/ }).click()
  await page.waitForURL('**/MN1M/03-diff')
  await close()
  expect([...guest.errors, ...errors]).toEqual([])
})
