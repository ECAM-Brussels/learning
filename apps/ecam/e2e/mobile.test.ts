// Every page on a phone: what it shows fits the screen's width, and its menus open and lead where they say.
import { afterAll, beforeAll, expect, setDefaultTimeout } from 'bun:test'
import { devices, type Browser, type Page } from 'playwright-core'
import { eventually, openPage, test, useBrowser } from './browser'
import { membersOnly, pages } from './pages'
import { admin, artifacts, startSite, type Site } from './site'

setDefaultTimeout(20 * 60_000)

/** A phone as narrow as common ones still are, 360 pixels wide, with Chrome on Android. */
const phone = devices['Galaxy S8']
const phoneWidth = phone.viewport.width

let site: Site
let browser: Browser

beforeAll(async () => {
  site = await startSite()
  browser = await useBrowser()
})

afterAll(async () => {
  await site.stop()
})

/** Scrolls to each exercise still waiting, as a reader does, until the page has rendered them all. */
async function renderAll(page: Page) {
  await page.waitForFunction(
    () => {
      const busy = Array.from(document.querySelectorAll('[aria-busy="true"]')).find(
        (element) => element.getClientRects().length > 0,
      )
      busy?.scrollIntoView()
      return busy === undefined
    },
    undefined,
    { polling: 250, timeout: 180_000 },
  )
  // Figures and formulas lay themselves out once they have rendered.
  await page.waitForTimeout(1000)
}

/**
 * What the page shows beyond the screen's left or right edge, and the reader would have to scroll sideways to see.
 * Measured on what is seen, text, media, fields and boxes with a background or a border,
 * rather than on layout boxes, such as a figure's label wider than its text.
 * What a box that fits scrolls or clips on purpose, such as a long line of code, is fine;
 * `main` doesn't count as such a box, since a whole page scrolling sideways inside it is what this looks for.
 * Marks what it finds `data-beyond-screen`.
 */
function findOverflows(page: Page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const outside = (rect: DOMRect) =>
      rect.width > 0 && rect.height > 0 && (rect.right > width + 1 || rect.left < -1)
    const fits = (element: Element) => {
      const rect = element.getBoundingClientRect()
      return rect.left >= -1 && rect.right <= width + 1
    }
    /** Whether a box that fits scrolls or clips `from` or what it holds. */
    const contained = (from: Element | null) => {
      for (let box = from; box && box.tagName !== 'MAIN'; box = box.parentElement) {
        if (box === document.body) return false
        if (getComputedStyle(box).overflowX !== 'visible' && fits(box)) return true
      }
      return false
    }
    const seen = (element: Element) =>
      element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    const describe = (element: Element) =>
      `<${element.tagName.toLowerCase()} class="${element.getAttribute('class') ?? ''}">`
    const found: string[] = []

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement
      if (!parent || !node.textContent?.trim() || !seen(parent)) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      if (Array.from(range.getClientRects()).some(outside) && !contained(parent)) {
        parent.dataset.beyondScreen = ''
        found.push(`"${node.textContent.trim().slice(0, 60)}" in ${describe(parent)}`)
      }
    }

    const media = 'img, svg, canvas, video, iframe, input, select, textarea, button, math-field'
    for (const element of Array.from(document.body.querySelectorAll('*'))) {
      if (!seen(element) || !outside(element.getBoundingClientRect())) continue
      const style = getComputedStyle(element)
      const drawn =
        (element.matches(media) && !element.parentElement?.closest('svg')) ||
        style.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
        style.backgroundImage !== 'none' ||
        parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth) > 0
      if (drawn && !contained(element.parentElement)) {
        element.setAttribute('data-beyond-screen', '')
        found.push(describe(element))
      }
    }
    return found
  })
}

test('on a phone, every page fits the width of the screen', async () => {
  const problems: string[] = []
  for (const email of [undefined, admin]) {
    const queue = pages
      .filter((page) => email || !membersOnly.includes(page))
      // MOBILE_ONLY=part of an address checks only those pages.
      .filter((page) => page.includes(Bun.env.MOBILE_ONLY ?? ''))
    const worker = async () => {
      // Errors are the hydration test's concern, which visits every page too.
      const { page, close } = await openPage(browser, site, email, phone)
      // A page doesn't wait for the videos and applets of other sites, nor fail when one is slow.
      await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (route) => route.abort())
      for (let url = queue.shift(); url; url = queue.shift()) {
        const who = `${email ?? 'guest'} ${url}`
        await page.goto(url)
        // Without `<meta name="viewport">`, a phone lays the page out as a desktop's, 980 pixels wide, and shrinks it.
        const width = await page.evaluate(() => document.documentElement.clientWidth)
        if (width !== phoneWidth) problems.push(`${who}: laid out ${width} pixels wide`)
        await renderAll(page)
        // Once each: a list repeats the same element.
        const overflows = [...new Set(await findOverflows(page))]
        for (const overflow of overflows.slice(0, 5))
          problems.push(`${who}: beyond the screen: ${overflow}`)
        if (overflows.length > 0) {
          await page.locator('[data-beyond-screen]').first().scrollIntoViewIfNeeded()
          const file = `${artifacts}/phone${url.replaceAll('/', '_')}-${email ?? 'guest'}.png`
          await page.screenshot({ path: file })
          problems.push(`  screenshot: ${file}`)
        }
      }
      await close()
    }
    await Promise.all(Array.from({ length: 4 }, worker))
  }
  expect(problems.join('\n')).toBe('')
})

test('on a phone, the menus open within the screen and lead where they say', async () => {
  const { page, errors, close } = await openPage(browser, site, admin, phone)
  await page.goto('/doc/exercises')

  // The bar of a lesson's sections, which takes the place of the contents beside the page on a wide screen.
  const bar = page.locator('details:has(> summary)').filter({ visible: true })
  await bar.locator('summary').tap()
  const contents = bar.getByRole('navigation', { name: 'Table des matières' })
  await contents.waitFor()
  expect(await findOverflows(page)).toEqual([])
  const section = contents.getByRole('link').nth(2)
  const title = (await section.textContent())!.trim()
  await section.tap()
  await eventually(() => contents.isVisible(), false)
  const heading = page.getByRole('heading', { name: title, exact: true })
  await eventually(() => heading.evaluate((h) => h.getBoundingClientRect().top < innerHeight), true)
  await eventually(async () => (await bar.locator('summary').textContent())?.includes(title), true)

  // The user's menu, which keeps its links on a screen too narrow for the name beside them.
  await page.getByRole('button', { name: admin.split('@')[0] }).tap()
  const menu = page.locator('#user-menu')
  await menu.waitFor()
  expect(await findOverflows(page)).toEqual([])
  await menu.getByRole('link', { name: 'Mon profil' }).tap()
  await page.waitForURL('**/profile')

  await close()
  expect(errors).toEqual([])
})
