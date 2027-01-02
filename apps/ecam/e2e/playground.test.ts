// A page written in the playground, and an example of the documentation edited, on a phone and on a computer.
import { Glob } from 'bun'
import { afterAll, beforeAll, expect, setDefaultTimeout } from 'bun:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { devices, type Browser, type Locator, type Page } from 'playwright-core'
import { commandKey, eventually, inWebKit, openPage, test, useBrowser } from './browser'
import { startSite, type Site } from './site'

setDefaultTimeout(5 * 60_000)

/**
 * An iPhone in WebKit; in Chrome, a phone whose browser doesn't say it is Android: there, CodeMirror expects the events of an on-screen keyboard,
 * and loses its place with the keys that Playwright presses.
 */
const phone = inWebKit
  ? devices['iPhone 15']
  : {
      ...devices['Galaxy S8'],
      userAgent: devices['Galaxy S8'].userAgent.replace(/Android [\d.]+/, 'X11'),
    }

let site: Site
let browser: Browser

beforeAll(async () => {
  site = await startSite()
  browser = await useBrowser()
})

afterAll(async () => {
  await site.stop()
})

/** The scripts a page loads whose address names Monaco, which a phone does without. */
function followMonaco(page: Page) {
  const loaded: string[] = []
  page.on('request', (request) => {
    if (/monaco/i.test(new URL(request.url()).pathname)) loaded.push(request.url())
  })
  return loaded
}

/** The playground's saved source of the page shown. */
const readSource = (page: Page) =>
  page.evaluate(() => {
    const pages = JSON.parse(localStorage.getItem('playground:pages') ?? '[]') as {
      source: string
    }[]
    return pages[0]?.source ?? ''
  })

/** Replaces the whole text of the editor, as someone who types. */
async function write(page: Page, editor: string, text: string) {
  const shown = page.locator(editor).locator('visible=true').first()
  await shown.click()
  // On a slow machine, CodeMirror may miss the first keys after the click.
  await eventually(async () => {
    await page.keyboard.press(`${commandKey}+a`)
    await page.keyboard.press('Delete')
    // On an iPhone, CodeMirror handles a deletion a quarter of a second later.
    await page.waitForTimeout(300)
    return (await shown.innerText()).trim()
  }, '')
  for (const [i, line] of text.split('\n').entries()) {
    if (i > 0) await page.keyboard.press('Enter')
    await page.keyboard.type(line)
  }
}

test('on a phone, a teacher writes a page with an exercise in CodeMirror', async () => {
  const { page, errors, close } = await openPage(browser, site, undefined, phone)
  const monaco = followMonaco(page)
  await page.goto('/playground')
  await page.locator('.cm-editor').waitFor()

  // A component completed from its first letters, its example written with it.
  await write(page, '.cm-content', '# Essai\n\n<Fact')
  await page.locator('.cm-tooltip-autocomplete [role="option"]', { hasText: /^Factor$/ }).tap()
  await eventually(
    async () => (await readSource(page)).split('\n').at(-1),
    '<Factor id="factoriser" expr="x^2 - 5x + 6" />',
  )
  await page.getByRole('tab', { name: 'Aperçu' }).tap()
  await page.frameLocator('iframe').getByRole('heading', { name: 'Essai' }).waitFor()

  // A block inserted from the menu, below the line the cursor is on, which shows the code again.
  await page.getByRole('combobox', { name: 'Insérer' }).selectOption({ label: 'Root' })
  await page.locator('.cm-editor:visible').waitFor()
  await eventually(async () => (await readSource(page)).includes('<Root id="racine"'), true)

  // A component nothing defines, and a rule of French typography, underlined.
  await write(page, '.cm-content', '# Essai\n\nVoyez ceci: <Inconnu />')
  await page.locator('.cm-lintRange-error').first().waitFor()
  await page.locator('.cm-lintRange-warning').first().waitFor()

  expect(monaco).toEqual([])
  // The page beside runs without the component too, and says so.
  expect(errors.filter((error) => !error.includes('Inconnu'))).toEqual([])
  await close()
})

test('on a phone, a teacher writes a `.step` file, its keywords completed and its mistakes underlined', async () => {
  const { page, errors, close } = await openPage(browser, site, undefined, phone)
  const monaco = followMonaco(page)
  await page.goto('/playground')
  await page.locator('.cm-editor').waitFor()
  page.on('dialog', (dialog) => void dialog.accept('Racine.step'))
  await page.getByRole('button', { name: 'Nouveau fichier .step' }).tap()
  const file = page.locator('.cm-editor:visible')
  await file.getByText('step Racine').waitFor()

  // Enter goes one level deeper below a clause that opens a block.
  await write(page, '.cm-content', 'step Racine\ninp')
  await page.locator('.cm-tooltip-autocomplete [role="option"]', { hasText: /^inputs$/ }).tap()
  await page.keyboard.press('Enter')
  await page.keyboard.type('attempt: exprr')
  await eventually(
    () => file.locator('.cm-line').allTextContents(),
    ['step Racine', '  inputs', '    attempt: exprr'],
  )
  await file.locator('.cm-lintRange-error').first().waitFor()

  // The tolerance of a comparison, which a keyboard types as two signs.
  await write(page, '.cm-content', 'step Racine\ngrade attempt == 2 +-0.1')
  await eventually(
    async () => (await file.locator('.cm-line').allTextContents()).at(-1)?.trim(),
    'grade attempt == 2 ±0.1',
  )

  expect(monaco).toEqual([])
  expect(errors).toEqual([])
  await close()
})

test('on a computer, a teacher writes a page in Monaco, checked by TypeScript', async () => {
  const { page, errors, close } = await openPage(browser, site)
  await page.goto('/playground')
  await page.locator('.monaco-editor .view-line').first().waitFor()
  await write(page, '.monaco-editor .view-lines', '# Essai\n\n{expr(1).isEqal(2)}')
  await page.locator('.monaco-editor .squiggly-error').first().waitFor()
  await page.getByRole('combobox', { name: 'Insérer' }).selectOption({ label: 'Root' })
  await eventually(async () => (await readSource(page)).includes('<Root id="racine"'), true)
  // The mistake runs too, in the page beside.
  expect(errors.filter((error) => !error.includes('isEqal'))).toEqual([])
  await close()
})

for (const [name, device, editor] of [
  ['a phone', phone, '.cm-content'],
  ['a computer', {}, '.monaco-editor'],
] as const) {
  test(`on ${name}, an example of the documentation shows its code, and its editor once clicked`, async () => {
    const { page, errors, close } = await openPage(browser, site, undefined, device)
    // What helps with the language may load before the editor itself.
    await page.route(/\/Monaco[-.]/, async (route) => {
      await Bun.sleep(1500)
      await route.continue()
    })
    await page.goto('/doc/steps/physics')
    const code = page.getByRole('textbox', { name: 'Code' }).filter({ hasText: 'TrainDistance' })
    await code.scrollIntoViewIfNeeded()
    // Its lines are numbered before the editor starts: each number, drawn left of its line, belongs to it where it shows.
    const listNumbered = () =>
      code.locator('[data-line]').evaluateAll((lines) =>
        lines.slice(0, 3).map((line) => {
          // Away from the navigation bar, which covers the top of the screen.
          line.scrollIntoView({ block: 'center' })
          const { left, top } = line.getBoundingClientRect()
          // Not a number until the page's style applies.
          const x = left - parseFloat(getComputedStyle(line, '::before').marginRight) - 4
          return Number.isFinite(x) && document.elementFromPoint(x, top + 8) === line
        }),
      )
    await eventually(listNumbered, [true, true, true])
    expect(await page.locator(editor).count()).toBe(0)
    await code.getByText('Un train roule').click()
    await page.locator(editor).first().waitFor()
    await page.keyboard.type('Mais ')
    await page.locator('iframe').first().contentFrame().getByText('Mais').waitFor()
    if (editor === '.monaco-editor') {
      // ESLint reports an import that nothing uses, and nothing else.
      await page.keyboard.press(inWebKit ? 'Meta+ArrowUp' : 'ControlOrMeta+Home')
      await page.keyboard.type("import { expr as unused } from '@learning/core'")
      await page.keyboard.press('Enter')
      await eventually(() => page.locator('.squiggly-error').count(), 1, 30_000)
    }
    expect(errors).toEqual([])
    await close()
  })
}

test('on a computer, a teacher is offered to copy the errors of a page for an assistant, until none is left', async () => {
  const { page, close } = await openPage(browser, site)
  await page.goto('/playground')
  await page.locator('.monaco-editor .view-line').first().waitFor()
  const copy = page.getByRole('button', { name: "Copier les erreurs pour l'IA" })
  // Only TypeScript and the page as it runs know that the component doesn't exist.
  await write(page, '.monaco-editor .view-lines', '# Essai\n\n<Inconnu />')
  await copy.waitFor()
  await write(page, '.monaco-editor .view-lines', '# Essai')
  await copy.waitFor({ state: 'hidden' })
  await close()
})

test('on a computer, +- typed after == becomes ± in a `.step` file and in a page, and undoing gives it back', async () => {
  const { page, errors, close } = await openPage(browser, site)
  await page.goto('/playground')
  await page.locator('.monaco-editor .view-line').first().waitFor()
  const shown = async () =>
    (await page.locator('.monaco-editor:visible .view-lines').first().innerText()).replaceAll(
      '\u00a0',
      ' ',
    )
  await write(page, '.monaco-editor .view-lines', '1 == 1 +-2\n\n```step A\ngrade attempt == 2 +-')
  await eventually(async () => (await shown()).includes('grade attempt == 2 ±'), true)
  expect(await shown()).toContain('1 == 1 +-2')
  await page.keyboard.press(`${commandKey}+z`)
  await eventually(async () => (await shown()).includes('grade attempt == 2 +-'), true)

  page.on('dialog', (dialog) => void dialog.accept('Racine.step'))
  await page.getByRole('button', { name: 'Nouveau fichier .step' }).click()
  await page.locator('.monaco-editor:visible').getByText('step Racine').first().waitFor()
  await write(page, '.monaco-editor .view-lines', 'step Racine\ngrade attempt == 2 +-0.1')
  await eventually(async () => (await shown()).includes('grade attempt == 2 ±0.1'), true)
  // The page beside runs while its exercise is half written, and says that nothing defines it.
  expect(errors.filter((error) => !error.includes('component `A`'))).toEqual([])
  await close()
})

const content = path.resolve(import.meta.dirname, '../../../content')
/** The documentation's pages that show a playground, by address, with how many. */
const documented = [...new Glob('doc/**/*.mdx').scanSync(content)].sort().flatMap((file) => {
  // A block that shows how to write one is in a longer fence, which isn't a playground.
  const source = readFileSync(path.join(content, file), 'utf8').replaceAll(
    /^(`{4,})mdx\n[\s\S]*?^\1$/gm,
    '',
  )
  const count = [...source.matchAll(/^`{3,}mdx playground/gm)].length
  return count > 0 ? [{ address: `/${file.replace(/(\/index)?\.mdx$/, '')}`, count }] : []
})

test('each playground of the documentation shows its page, its formulas written and its exercises with a field', async () => {
  expect(documented.length).toBeGreaterThan(10)
  const queue = [...documented]
  const visit = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const { address, count } = next
      const { page, errors, close } = await openPage(browser, site)
      await page.goto(address)
      const open = page.getByRole('button', { name: 'Ouvrir dans le bac à sable' })
      await open.first().waitFor()
      expect([address, await open.count()]).toEqual([address, count])
      for (let i = 0; i < count; i++) {
        await open.nth(i).scrollIntoViewIfNeeded()
        const body = page
          .locator('iframe[src*="/playground/frame"]')
          .nth(i)
          .contentFrame()
          .locator('body')
        const read = async () => {
          const text = await body.innerText()
          return {
            empty: text.trim() === '',
            // A formula left as its code, or that failed.
            unwritten: /\{tex|\$\{/.test(text),
            alerts: await body.getByRole('alert').allTextContents(),
            answerable:
              !text.includes('Soumettre') ||
              (await body.locator('math-field, input, textarea, [contenteditable]').count()) > 0,
          }
        }
        await eventually(
          async () => [address, i, await read()],
          [address, i, { empty: false, unwritten: false, alerts: [], answerable: true }],
        )
      }
      expect([address, errors]).toEqual([address, []])
      await close()
    }
  }
  await Promise.all([visit(), visit(), visit()])
})

test("a student's quantity in an example of the documentation is told what is wrong with it: its size, or its unit", async () => {
  const { page, errors, close } = await openPage(browser, site)
  await page.goto('/doc/steps/physics')
  const frame = page.locator('iframe').first()
  await frame.scrollIntoViewIfNeeded()
  const example = frame.contentFrame()
  const field = example.locator('math-field').first()

  /** Answers in the field's two boxes, the number then its unit, with the keyboard alone after a click in the first. */
  const answer = async (magnitude: string, unit: string) => {
    await field.waitFor()
    await eventually(async () => {
      // MathLive may take over the field in the middle of a try, and miss a key: the next one starts with empty boxes.
      await field.evaluate((el) => {
        // Missing until MathLive defines the field.
        const { setPromptValue } = el as {
          setPromptValue?: (id: string, value: string, options: object) => void
        }
        for (const id of ['magnitude', 'unit']) setPromptValue?.call(el, id, '', {})
      })
      const box = (await field.boundingBox())!
      await page.mouse.click(box.x + 18, box.y + box.height / 2)
      await page.keyboard.type(magnitude)
      await page.keyboard.press('Tab')
      await page.keyboard.type(unit)
      const value = await field.evaluate((el) => (el as HTMLInputElement).value)
      return value.includes(`[magnitude]{${magnitude}}`) && !value.includes('[unit]{}')
    }, true)
    await example.getByRole('button', { name: 'Soumettre' }).click()
  }
  await answer('3', 'km')
  await example.getByText('10 fois trop petit').waitFor()

  await page.reload()
  await frame.scrollIntoViewIfNeeded()
  await answer('30', 'km/h')
  await example.getByText("C'est une vitesse").waitFor()
  await close()
  expect(errors).toEqual([])
})

test("on a phone, a student taps a quantity's value, then its unit, and fills both", async () => {
  const { page, errors, close } = await openPage(browser, site, undefined, {
    ...phone,
    // Chrome may miss giving an emulated density to a frame, whose taps then fall elsewhere.
    deviceScaleFactor: 1,
  })
  await page.goto('/doc/steps/physics')
  await page.locator('iframe').first().scrollIntoViewIfNeeded()
  const field = page.locator('iframe').first().contentFrame().locator('math-field').first()
  await field.waitFor()
  /** Taps the box, again until MathLive has started, then types in it. */
  const fill = async (findX: (width: number) => number, text: string, filled: string) => {
    await eventually(async () => {
      const { width, height } = (await field.boundingBox())!
      await field.tap({ position: { x: findX(width), y: height / 2 } })
      await page.waitForTimeout(500)
      await page.keyboard.type(text)
      return (await field.evaluate((el) => (el as HTMLInputElement).value)).includes(filled)
    }, true)
    expect(await field.evaluate(() => window.mathVirtualKeyboard.visible)).toBe(true)
  }
  await fill(() => 20, '3', '[magnitude]{3}')
  await fill((width) => width - 22, 'm', '[unit]{m}')
  await close()
  expect(errors).toEqual([])
})

const screens = [
  // At a density of 1: Chrome may miss giving an emulated one to a frame, whose taps then fall elsewhere.
  ['a phone', { ...phone, deviceScaleFactor: 1 }],
  ['a computer', { viewport: { width: 1280, height: 720 } }],
] as const
for (const [device, screen] of screens) {
  test(`on ${device}, the math keyboard opens in sight, below the field it fills`, async () => {
    const { page, errors, close } = await openPage(browser, site, undefined, screen)
    /** Presses the field, then waits until the window shows the field and its button whole, and the whole keyboard below them. */
    const check = async (frame: Locator) => {
      const field = frame.contentFrame().locator('math-field').first()
      await field.waitFor()
      await field.click()
      const keys = frame.contentFrame().locator('.ML__keyboard .MLK__plate')
      const submit = frame.contentFrame().getByRole('button', { name: 'Soumettre' }).first()
      await eventually(async () => {
        const [fieldBox, keysBox] = [await field.boundingBox(), await keys.boundingBox()]
        if (!fieldBox || !keysBox) return 'no keyboard'
        if (fieldBox.y < 0) return 'the field is above the window'
        if (fieldBox.y + fieldBox.height > keysBox.y) return 'the keyboard covers the field'
        const submitBox = await submit.boundingBox()
        if (submitBox && submitBox.y + submitBox.height > keysBox.y)
          return 'the keyboard covers the button'
        if (keysBox.y + keysBox.height > page.viewportSize()!.height + 2)
          return 'the keyboard is out of sight'
        return 'in sight'
      }, 'in sight')
    }

    await page.goto('/playground')
    await page.locator('.cm-editor, .monaco-editor').first().waitFor()
    await page
      .getByRole('combobox', { name: 'Nouvelle page' })
      .selectOption({ label: 'Un exercice dans la page' })
    if (device === 'a phone') await page.getByRole('tab', { name: 'Aperçu' }).tap()
    await check(page.locator('iframe').first())

    // An example of the documentation, its frame as tall as its page.
    await page.goto('/doc/steps/physics')
    const example = page.locator('iframe').first()
    await example.scrollIntoViewIfNeeded()
    await check(example)

    await close()
    expect(errors).toEqual([])
  })
}
