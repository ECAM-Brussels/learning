import { describe, expect, test } from 'bun:test'
import {
  addImport,
  complete,
  describe as describeAt,
  diagnose,
  findHeading,
  fold,
  outline,
} from './language.ts'

/** The source without its cursor, `|`, and where the cursor was. */
const at = (written: string) => [written.replace('|', ''), written.indexOf('|')] as const

describe('completions', () => {
  test('offer the components a page writes after `<`, with what imports them', () => {
    const [source, offset] = at('Texte\n\n<Fac|')
    const factor = complete(source, offset)?.find((item) => item.label === 'Factor')
    expect(factor?.snippet).toStartWith('<Factor id="')
    expect(factor?.import).toEqual({
      module: '@learning/exercises/math/algebra/Factor',
      export: 'Factor',
    })
    expect(factor?.range).toEqual({ start: 7, end: 11 })
  })

  test('import nothing for the components every page has, such as a sequence', () => {
    const [source, offset] = at('<Seq|')
    const sequence = complete(source, offset)?.find((item) => item.label === 'Sequence')
    expect(sequence?.snippet).toStartWith('<Sequence id="')
    expect(sequence?.import).toBeUndefined()
  })

  test('offer the directives after `:::`, closed with as many colons', () => {
    const [source, offset] = at('::::def|')
    const definition = complete(source, offset)?.find((item) => item.label === '::::definition')
    expect(definition?.snippet).toBe('::::definition[${1:Titre}]\n$0\n::::')
  })

  test('offer the skills in `skill="…"`, each with its name', () => {
    const [source, offset] = at('<Factor id="f" skill="algebra/exp|" />')
    const expanding = complete(source, offset)?.find((item) => item.label === 'algebra/expanding')
    expect(expanding?.detail).toBe('Développer une expression')
    expect(expanding!.range.end - expanding!.range.start).toBe('algebra/exp'.length)
  })

  test('offer nothing in prose', () => {
    expect(complete(...at('Une phrase|'))).toBeUndefined()
  })
})

test("a skill's hover gives its name", () => {
  const [source, offset] = at('<Factor skill="algebra/expan|ding" />')
  expect(describeAt(source, offset)?.text).toContain('**Développer une expression**')
})

describe('problems in a page', () => {
  test('an unknown skill', () => {
    const [problem] = diagnose('<Factor id="f" skill="algebra/nope" />')
    expect(problem?.message).toContain('« algebra/nope »')
  })

  test("two exercises with one id, which would share their answers, naming the first one's line", () => {
    const source = '<Factor id="f" expr="x^2 - 1" />\n\n<Expand\n  id="f"\n  expr="(x + 1)^2" />\n'
    const [problem] = diagnose(source)
    expect(problem?.message).toContain('ligne 1')
    expect(source.slice(problem!.start, problem!.end)).toBe('f')
  })

  test('a sequence block whose id another exercise of the page has', () => {
    const source = '<Factor id="calculs" />\n\n```sequence calculs\nSquare\n```\n'
    const [problem] = diagnose(source)
    expect(problem?.message).toContain('ligne 1')
    expect(source.slice(problem!.start, problem!.end)).toBe('calculs')
    expect(problem!.start).toBeGreaterThan(source.indexOf('```'))
  })

  test('not in code blocks or inline code, nor the same GeoGebra applet twice', () => {
    const source = [
      '<Factor id="f" />',
      '```mdx',
      '<Factor id="f" skill="nope" />',
      '```',
      'Écrivez `<Factor id="f" />`.',
      '<Geogebra id="G2yWterN" />',
      '<Geogebra id="G2yWterN" />',
      '<Figure label={x > 1 ? "a" : "b"} />',
    ].join('\n')
    expect(diagnose(source)).toEqual([])
  })
})

describe("a page's outline", () => {
  const source = [
    '---',
    'title: Limites',
    '---',
    '# Limites',
    ':::definition[Limite]',
    'Texte',
    ':::',
    '## Exercices',
    '<Factor id="f" />',
    '```md',
    '# Pas un titre',
    '```',
  ].join('\n')

  test('holds the headings, the directives and the exercises, each in what surrounds it', () => {
    const show = (symbols: ReturnType<typeof outline>): unknown =>
      symbols.map((s) => (s.children.length ? [s.name, show(s.children)] : s.name))
    expect(show(outline(source))).toEqual([
      ['Limites', ['definition · Limite', ['Exercices', ['Factor #f']]]],
    ])
  })

  test('folds the directives and the sections', () => {
    expect(fold(source)).toEqual([
      { start: 3, end: 11 },
      { start: 4, end: 6 },
      { start: 7, end: 11 },
    ])
  })
})

test("folds a page's imports as imports, so that editors can fold them as it opens", () => {
  const source = [
    '---',
    'title: Limites',
    '---',
    '',
    "import { Sequence } from '@learning/core'",
    'import {',
    '  Limit,',
    '  Continuity,',
    "} from './_limits'",
    '',
    "import { Figure } from '@learning/components'",
    '',
    '# Limites',
    "import { NotAnImport } from 'nowhere'",
  ].join('\n')
  expect(fold(source)[0]).toEqual({ start: 4, end: 10, kind: 'imports' })
  expect(fold("import { A } from 'a'\n\n# A").filter((range) => 'kind' in range)).toEqual([])
})

test('the heading a line is under is numbered as the page numbers them, from 0', () => {
  const source = '# A\n```\n# code\n```\n## B\n#### C\ntexte'
  expect(findHeading(source, 2)).toBe(0)
  expect(findHeading(source, 6)).toBe(1)
  expect(findHeading('texte\n# A', 0)).toBeUndefined()
})

describe('the import a completion adds to a page', () => {
  const factor = { module: '@learning/exercises/math/algebra/Factor', export: 'Factor' }
  const apply = (source: string) => {
    const edit = addImport(source, factor)
    return edit && source.slice(0, edit.start) + edit.text + source.slice(edit.end)
  }

  test('goes after the frontmatter, apart from the text', () => {
    expect(apply('---\ntitle: A\n---\n# A\n')).toBe(
      "---\ntitle: A\n---\nimport { Factor } from '@learning/exercises/math/algebra/Factor'\n\n# A\n",
    )
  })

  test("goes after the page's imports, or beside those of the same module", () => {
    expect(apply("import { x } from 'y'\n\n# A")).toBe(
      "import { x } from 'y'\nimport { Factor } from '@learning/exercises/math/algebra/Factor'\n\n# A",
    )
    expect(apply("import { Other } from '@learning/exercises/math/algebra/Factor'\n")).toBe(
      "import { Other, Factor } from '@learning/exercises/math/algebra/Factor'\n",
    )
  })

  test('is nothing when the page imports it already', () => {
    expect(addImport("import { Factor, Expand } from 'somewhere'\n", factor)).toBeUndefined()
  })
})
