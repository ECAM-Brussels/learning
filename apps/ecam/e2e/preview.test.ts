// A preview deployment, which Microsoft doesn't know, lets testers sign in under any address;
// the real site never does.
import { previewUsers } from '@learning/auth/preview'
import { afterAll, beforeAll, expect, setDefaultTimeout } from 'bun:test'
import type { Browser } from 'playwright-core'
import { openPage, scenario, useChrome } from './browser'
import { startSite, type Site } from './site'

setDefaultTimeout(120_000)

let preview: Site
let site: Site
let browser: Browser

beforeAll(async () => {
  ;[preview, site, browser] = await Promise.all([
    startSite('live', { preview: true }),
    startSite(),
    useChrome(),
  ])
})

afterAll(async () => {
  await Promise.all([preview.stop(), site.stop()])
})

/** What the browser's "Se connecter" asks the server, which answers where to go to sign in. */
const askToSignIn = (url: string) =>
  fetch(`${url}/api/auth/sign-in/social`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: url },
    body: JSON.stringify({ provider: 'microsoft', callbackURL: '/doc' }),
  }).then((response) => response.json() as Promise<{ url: string }>)

scenario(
  'on a preview, a tester signs in as a teacher in one click and sees the profile of one',
  async () => {
    const { page, close } = await openPage(browser, preview)
    await page.goto('/')
    await page.getByRole('navigation').getByRole('button', { name: 'Se connecter' }).click()
    await page.getByRole('button', { name: `Enseignant·e (${previewUsers.teacher})` }).click()
    await page.getByRole('button', { name: 'enseignant' }).waitFor()
    await page.goto('/profile')
    await page.getByText(previewUsers.teacher).waitFor()
    await page.getByText('Enseignant·e').waitFor()
    await close()
  },
)

scenario(
  'on a preview, a tester signs in as a student under an address of their choice',
  async () => {
    const { page, close } = await openPage(browser, preview)
    await page.goto('/profile')
    await page.getByRole('main').getByRole('button', { name: 'Se connecter' }).click()
    await page.getByRole('textbox', { name: 'Adresse' }).fill('24123@ecam.be')
    await page.getByRole('button', { name: 'Se connecter' }).click()
    await page.getByRole('button', { name: '24123' }).waitFor()
    await page.goto('/profile')
    await page.getByText('Étudiant·e').waitFor()
    await close()
  },
)

scenario('on a preview, a tester signs in as the admin in one click', async () => {
  const { page, close } = await openPage(browser, preview)
  await page.goto('/')
  await page.getByRole('navigation').getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('button', { name: `Admin (${previewUsers.admin})` }).click()
  await page.getByRole('button', { name: 'admin' }).waitFor()
  await page.goto('/profile')
  await page.getByText('Administrateur·rice').waitFor()
  await close()
})

scenario(
  'on the real site, signing in still goes through Microsoft, and the test sign-in is missing',
  async () => {
    expect((await askToSignIn(site.url)).url).toStartWith('https://login.microsoftonline.com/')
    expect(new URL((await askToSignIn(preview.url)).url, preview.url).pathname).toBe(
      '/api/auth/preview-sign-in',
    )
    const signIn = await fetch(`${site.url}/api/auth/preview-sign-in`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: site.url },
      body: JSON.stringify({ email: previewUsers.admin }),
    })
    expect(signIn.status).toBe(404)
  },
)

scenario('on a preview, signing in never sends the tester to another site', async () => {
  for (const callbackURL of ['https://example.com/', '//example.com/', '/\\example.com/']) {
    const signIn = await fetch(`${preview.url}/api/auth/preview-sign-in`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', origin: preview.url },
      body: new URLSearchParams({ email: '24124@ecam.be', callbackURL }),
      redirect: 'manual',
    })
    expect(signIn.headers.get('location')).toBe('/')
  }
})
