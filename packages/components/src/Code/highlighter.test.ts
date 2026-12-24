import { describe, expect, test } from 'bun:test'
import { highlightCode } from './highlighter'

/** The colours of a line of MDX, as the editor and a page show it. */
async function findColours(source: string, line: number) {
  const tokens = await highlightCode(source, 'mdx')
  return new Set(tokens[line]?.map((token) => token.color))
}

describe('MDX, highlighted', () => {
  test('colours a component after a formula on lines of its own', async () => {
    const source = '$$\n\\frac{1}{3}\n$$\n\n<Factor id="a" expr={[1, 2]} />\n'
    expect((await findColours(source, 4)).size).toBeGreaterThan(2)
  })

  test("colours a formula's LaTeX apart from the text around it", async () => {
    const colours = await findColours('Soit $\\frac{1}{2}$ ici.', 0)
    expect(colours.size).toBeGreaterThan(1)
  })

  test('colours the code of an export', async () => {
    expect((await findColours("export const f = expr('x')\n", 0)).size).toBeGreaterThan(2)
  })
})
