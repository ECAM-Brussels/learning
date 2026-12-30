import { describe, expect, test } from 'bun:test'
import {
  explainMistake,
  fillSnippet,
  findDocumentation,
  findPlace,
  shortenType,
  type MessageChain,
} from './explain'

/** A message as TypeScript chains them, the first line its top. */
const chain = (...lines: [number, string][]): MessageChain => {
  const [[code, messageText], ...rest] = lines as [[number, string], ...[number, string][]]
  return { code, messageText, ...(rest.length > 0 && { next: [chain(...rest)] }) }
}

const stepAttributes =
  'IntrinsicAttributes & ({ id?: string | undefined; skill?: SkillId | undefined; solution?: { attempt: ExprInput; } | undefined; } & (Pick<...> & ({ ...; } | DataSource<...>)))'

describe('what a teacher reads of a mistake in a component', () => {
  test('an attribute it does not take, without its type written out', () => {
    const message = chain(
      [2322, `Type '{ id: string; exp: string; }' is not assignable to type '${stepAttributes}'.`],
      [2339, `Property 'exp' does not exist on type '${stepAttributes}'.`],
    )
    expect(explainMistake(message, { word: 'exp', tag: 'Factor' })).toBe(
      "«\u00a0exp\u00a0» n'est pas un attribut de Factor.",
    )
  })

  test('with the attribute TypeScript suggests', () => {
    const message = chain(
      [
        2322,
        "Type '{ stepp: number; }' is not assignable to type 'IntrinsicAttributes & { step?: number | undefined; }'.",
      ],
      [
        2551,
        "Property 'stepp' does not exist on type 'IntrinsicAttributes & { step?: number | undefined; }'. Did you mean 'step'?",
      ],
    )
    expect(explainMistake(message, { word: 'stepp', tag: 'Figure.Grid' })).toBe(
      "«\u00a0stepp\u00a0» n'est pas un attribut de Figure.Grid. Vouliez-vous dire «\u00a0step\u00a0»\u202f?",
    )
  })

  test("a step's missing data, rather than the `generate` TypeScript names", () => {
    const message = chain(
      [2322, `Type '{ id: string; }' is not assignable to type '${stepAttributes}'.`],
      [2322, "Type '{ id: string; }' is not assignable to type 'IntrinsicAttributes & { … }'."],
      [
        2741,
        "Property 'generate' is missing in type '{ id: string; }' but required in type '{ generate: () => MaybeAsync<{ expr: ExprInput; variable?: string | undefined; }>; data?: undefined; }'.",
      ],
    )
    expect(explainMistake(message, { word: 'Factor', tag: 'Factor' })).toBe(
      'Il manque à Factor son attribut «\u00a0expr\u00a0».',
    )
  })

  test('several missing data, named together', () => {
    const message = chain([
      2741,
      "Property 'generate' is missing in type '{ id: string; }' but required in type '{ generate: () => MaybeAsync<{ a: ExprInput; b: ExprInput; c?: string; }>; data?: undefined; }'.",
    ])
    expect(explainMistake(message, { word: 'Pythagoras', tag: 'Pythagoras' })).toBe(
      'Il manque à Pythagoras ses attributs «\u00a0a\u00a0» et «\u00a0b\u00a0».',
    )
  })

  test('a missing attribute of a component', () => {
    const message = chain(
      [
        2322,
        "Type '{ fit: [number, number][]; }' is not assignable to type 'IntrinsicAttributes & { fit: FigurePoint[]; label: string; }'.",
      ],
      [
        2741,
        "Property 'label' is missing in type '{ fit: [number, number][]; }' but required in type '{ fit: FigurePoint[]; label: string; }'.",
      ],
    )
    expect(explainMistake(message, { word: 'Figure', tag: 'Figure' })).toBe(
      'Il manque à Figure son attribut «\u00a0label\u00a0».',
    )
  })

  test('an attribute given a value of another kind', () => {
    const message = chain([2322, "Type 'boolean' is not assignable to type 'ExprInput'."])
    expect(explainMistake(message, { word: 'expr', tag: 'Factor' })).toBe(
      '«\u00a0expr\u00a0» attend ExprInput, pas boolean.',
    )
  })

  test("TypeScript's own words for the rest, or a type too long to read", () => {
    expect(
      explainMistake(chain([2304, "Cannot find name 'Factr'."]), { word: 'Factr', tag: undefined }),
    ).toBeUndefined()
    const long = `Type 'number' is not assignable to type '${'A | '.repeat(30)}B'.`
    expect(
      explainMistake(chain([2322, long]), { word: 'choices', tag: 'MultipleChoice' }),
    ).toBeUndefined()
  })
})

describe('what a teacher reads of a mistake in code', () => {
  test("an operation that doesn't exist, with the one TypeScript suggests", () => {
    const message = chain([
      2551,
      "Property 'difff' does not exist on type 'Expr'. Did you mean 'diff'?",
    ])
    expect(explainMistake(message, { word: 'difff', tag: undefined })).toBe(
      "«\u00a0difff\u00a0» n'existe pas sur Expr. Vouliez-vous dire «\u00a0diff\u00a0»\u202f?",
    )
  })
})

describe('what a teacher reads on hovering a component', () => {
  test("a step's data, without the schema and machinery TypeScript writes after it", () => {
    const hover = `(alias) const Factor: Step<{
    expr: ExprInput;
    variable?: string | undefined;
}, {
    data: SchemaWithPipe<readonly [ObjectSchema<{ readonly expr: UnionSchema<[…]> }>]>;
    inputs: { attempt: "expr" };
}, Nothing, {
    factors: (ctx: { a: number }) => Expr[];
}>`
    expect(shortenType(hover)).toBe(`(alias) const Factor: Step<{
    expr: ExprInput;
    variable?: string | undefined;
}>`)
  })

  test('no more than a dozen lines of a long type', () => {
    const long = [
      '(alias) const Big: (props: {',
      ...Array.from({ length: 30 }, (_, i) => `    a${i}: number;`),
      '}) => JSX.Element',
    ]
    const shown = shortenType(long.join('\n')).split('\n')
    expect(shown).toHaveLength(13)
    expect(shown.at(-1)).toBe('    …')
  })

  test('its example as a page writes it, LaTeX included', () => {
    expect(fillSnippet('<Factor id="${1:factoriser}" expr="${2:x^2 - 5x + 6}" />$0')).toBe(
      '<Factor id="factoriser" expr="x^2 - 5x + 6" />',
    )
    expect(fillSnippet('<Figure.Arrow label="\\\\vec v" />')).toBe(
      '<Figure.Arrow label="\\vec v" />',
    )
  })
})

describe('where TypeScript puts a mistake', () => {
  test('the tag an attribute is in', () => {
    const shadow = '<>\n  <Factor id="c" exp="x" />\n</>'
    expect(findPlace(shadow, shadow.indexOf('exp='), 3)).toEqual({ word: 'exp', tag: 'Factor' })
  })

  test('no tag for code outside one', () => {
    const shadow = '<Factor id="a" expr="x" />\nconst g = f.difff()'
    expect(findPlace(shadow, shadow.indexOf('difff'), 5)).toEqual({ word: 'difff', tag: undefined })
  })
})

describe('the documentation a global of the playground shows', () => {
  const files = {
    'packages/core/src/expr/expr.ts':
      '/** Unrelated. */\nconst a = 1\n/** A mathematical expression. */\nexport function expr(input: string) {}',
    'packages/exercises/math/algebra/Factor.tsx':
      '/**\n * Asks to factor a polynomial.\n */\nexport const Factor = createStep({})',
    'packages/exercises/math/algebra/Other.tsx': '/** Another Factor. */\nexport const Factor = 1',
  }

  test("is its declaration's, in the module it comes from", () => {
    expect(findDocumentation(files, 'Factor', '@learning/exercises/math/algebra/Factor')).toBe(
      '/**\n * Asks to factor a polynomial.\n */',
    )
    expect(findDocumentation(files, 'expr', '@learning/core')).toBe(
      '/** A mathematical expression. */',
    )
  })

  test('is none for what has none', () => {
    expect(findDocumentation(files, 'tex', '@learning/core')).toBeUndefined()
  })
})
