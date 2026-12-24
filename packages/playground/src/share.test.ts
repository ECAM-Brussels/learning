import { describe, expect, test } from 'bun:test'
import { decodeSource, encodeSource } from './share'
import { MAX_SOURCE_LENGTH } from './tree'

describe('A link to a page of the playground', () => {
  test('holds its source, accents and formulas included, and opens it as it was', async () => {
    const source = '# Équations\n\nRésolvez $x^2 = 4$ ?\n\n<Factor id="f" expr="x^2 - 4" />\n'
    const hash = await encodeSource(source)
    expect(hash).toMatch(/^v1\.[\w-]+$/)
    expect(await decodeSource(`#${hash}`)).toBe(source)
  })

  test('is short enough to send, for a page of a few paragraphs', async () => {
    const source = 'Une phrase de cours, avec $f(x) = x^2$.\n\n'.repeat(40)
    expect((await encodeSource(source)).length).toBeLessThan(200)
  })

  test('opens nothing when its hash holds no page, or one longer than the server reads', async () => {
    expect(await decodeSource('#section')).toBeUndefined()
    expect(await decodeSource('#v1.not-deflate')).toBeUndefined()
    expect(
      await decodeSource(await encodeSource('x'.repeat(MAX_SOURCE_LENGTH + 1))),
    ).toBeUndefined()
  })
})
