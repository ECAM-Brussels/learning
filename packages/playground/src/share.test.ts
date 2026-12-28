import { describe, expect, test } from 'bun:test'
import { decodePage, decodeStepLink, encodePage } from './share'
import { MAX_SOURCE_LENGTH } from './tree'

describe('A link to a page of the playground', () => {
  test('holds its source, accents and formulas included, and opens it as it was', async () => {
    const source = '# Équations\n\nRésolvez $x^2 = 4$ ?\n\n<Factor id="f" expr="x^2 - 4" />\n'
    const hash = await encodePage({ source, files: [] })
    expect(hash).toMatch(/^v1\.[\w-]+$/)
    expect(await decodePage(`#${hash}`)).toEqual({ source, files: [] })
  })

  test('holds its .step files too, which open with it', async () => {
    const page = {
      source: 'import { Double } from \'./Double.step\'\n\n<Double id="d" n={2} />\n',
      files: [{ name: 'Double.step', source: 'step Double\n' }],
    }
    expect(await decodePage(`#${await encodePage(page)}`)).toEqual(page)
  })

  test('is short enough to send, for a page of a few paragraphs', async () => {
    const source = 'Une phrase de cours, avec $f(x) = x^2$.\n\n'.repeat(40)
    expect((await encodePage({ source, files: [] })).length).toBeLessThan(200)
  })

  test('opens nothing when its hash holds no page, or one longer than the server reads', async () => {
    expect(await decodePage('#section')).toBeUndefined()
    expect(await decodePage('#v1.not-deflate')).toBeUndefined()
    const long = 'x'.repeat(MAX_SOURCE_LENGTH / 2 + 1)
    expect(await decodePage(await encodePage({ source: long + long, files: [] }))).toBeUndefined()
    expect(
      await decodePage(
        await encodePage({ source: long, files: [{ name: 'Long.step', source: long }] }),
      ),
    ).toBeUndefined()
  })

  test('opens no file whose name the page could not import', async () => {
    const hash = await encodePage({
      source: '# Titre',
      files: [{ name: '../Ailleurs.step', source: '' }],
    })
    expect(await decodePage(hash)).toBeUndefined()
  })
})

describe('A link to the step playground, which the playground took the place of', () => {
  test('still opens its .step file', async () => {
    const step = 'step Double\n'
    // As the step playground wrote its links: the file alone.
    const hash = await encodePage({ source: step, files: [] })
    expect(await decodeStepLink(`#${hash}`)).toBe(step)
  })
})
