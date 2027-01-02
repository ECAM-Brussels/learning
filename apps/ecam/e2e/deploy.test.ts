// A student keeps a page open while a new version of the site is deployed, then goes on.
// Only the build has chunks named after their content, which a deployment replaces: the dev server has none to lose.
import { afterAll, beforeAll, describe, expect, setDefaultTimeout } from 'bun:test'
import type { Browser } from 'playwright-core'
import { openPage, scrollToExercise, test, useBrowser } from './browser'
import { startSite, type Site } from './site'

setDefaultTimeout(120_000)

describe.skipIf(!Bun.env.E2E_BUILD)('after a deployment', () => {
  let site: Site
  let browser: Browser

  beforeAll(async () => {
    site = await startSite()
    browser = await useBrowser()
  })

  afterAll(async () => {
    await site.stop()
  })

  test('a link followed after a deployment opens its page', async () => {
    const { page, close } = await openPage(browser, site, '24003@ecam.be')
    await page.goto('/doc')
    await page.waitForLoadState('networkidle')

    // The old build's chunks are gone, until the page loads the new build's, here named alike.
    await page.route('**/assets/**', (route) => route.fulfill({ status: 404, body: 'Not found' }))
    page.on('request', (request) => {
      // The frame of an example may still navigate as the page closes, when there is nothing left to do:
      // had it failed before, the page would miss its chunks, which the test sees.
      if (request.isNavigationRequest()) page.unrouteAll().catch(() => {})
    })
    await page.getByRole('link', { name: 'Placer un exercice' }).click()

    await page.waitForURL('**/doc/exercises')
    await scrollToExercise(page, 'demo-choix-multiple')
    expect(await page.getByText("Cette partie n'a pas pu s'afficher").count()).toBe(0)
    await close()
  })
})
