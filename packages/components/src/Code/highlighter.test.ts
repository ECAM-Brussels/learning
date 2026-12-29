import { describe, expect, test } from 'bun:test'
import { highlightCode } from './highlighter'

/** The colours of a line of MDX, as the editor and a page show it. */
async function findColours(source: string, line: number) {
  const tokens = await highlightCode(source, 'mdx')
  return new Set(tokens[line]?.map((token) => token.color))
}

/** The colour of a piece of a line, on the first line. */
async function findColour(source: string, content: string, lang: string) {
  const tokens = await highlightCode(source, lang)
  return tokens[0]?.find((token) => token.content.startsWith(content))?.color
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

  test("colours a directive's name and its title, apart from the text", async () => {
    const colours = await findColours(':::definition[Dérivée]{#derivee}\nTexte\n:::\n', 0)
    expect(colours.size).toBeGreaterThan(2)
  })

  test('leaves the colon of French prose as text, and a word after a colon', async () => {
    expect((await findColours('Le programme suivant\u00a0: la suite\n', 0)).size).toBe(1)
    expect((await findColours('Note:abc et la suite\n', 0)).size).toBe(1)
  })

  test("colours an exercise block's name, and its model answer as Python", async () => {
    const source =
      '```exercise ZeroToTen from PythonCode\nsolution\n  x = np.linspace(0, 10, 100)\n```\n'
    expect((await findColours(source, 0)).size).toBeGreaterThan(2)
    expect((await findColours(source, 2)).size).toBeGreaterThan(2)
  })

  test("colours a sequence block's exercises apart from their props, and their model answers as Python", async () => {
    const source =
      '```sequence calculs\nCalculator\n  prompt $1 + 1$\n  solution\n    x = np.linspace(0, 10, 100)\n```\n'
    const tokens = await highlightCode(source, 'mdx')
    const colour = (line: number, content: string) =>
      tokens[line]?.find((token) => token.content === content)?.color
    expect(colour(1, 'Calculator')).toBeDefined()
    expect(colour(1, 'Calculator')).not.toBe(colour(2, 'prompt'))
    expect((await findColours(source, 4)).size).toBeGreaterThan(2)
  })

  test("colours the LaTeX of a tex template in a component's props", async () => {
    const source = '<Latex value={tex`\\frac{${a}}{2}`} />\n'
    expect(await findColour(source, '\\frac', 'mdx')).not.toBe(await findColour(source, '`', 'mdx'))
  })
})

describe('TypeScript, highlighted', () => {
  test('colours the LaTeX of a tex template apart from its quotes', async () => {
    const source = 'const f = tex`\\frac{${a}}{2}`'
    expect(await findColour(source, '\\frac', 'ts')).not.toBe(await findColour(source, '`', 'ts'))
  })
})
