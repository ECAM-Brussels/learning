import { describe, expect, test } from 'bun:test'
import ts from 'typescript'
import { compileStep, locate, StepError } from './index'
import { readScope } from './src/scope'
import { proseToJsx } from './src/text'

describe('readScope', () => {
  test('reads the names an expression leaves free from the scope', () => {
    expect(readScope('length.isEqual(to.add(from))', new Set()).code).toBe(
      'scope.length.isEqual(scope.to.add(scope.from))',
    )
  })

  test('leaves properties, imports, globals and its own parameters as they are', () => {
    const known = new Set(['axes'])
    expect(readScope('axes[axis].coordinate + Math.abs(x.y) + [a].map((a) => a)', known).code).toBe(
      'axes[scope.axis].coordinate + Math.abs(scope.x.y) + [scope.a].map((a) => a)',
    )
  })

  test('expands a shorthand property', () => {
    expect(readScope('{ length: expected, names }', new Set()).code).toBe(
      '{ length: scope.expected, names: scope.names }',
    )
  })

  test('maps each character of its code back to the expression', () => {
    const scoped = readScope('a + bc', new Set())
    expect(scoped.code).toBe('scope.a + scope.bc')
    expect(scoped.toInput(scoped.code.indexOf('bc'))).toBe(4)
    expect(scoped.toInput(scoped.code.indexOf('+'))).toBe(2)
  })
})

describe('proseToJsx', () => {
  test('writes $…$ as a formula, #value as a value in it, and the no-break spaces as expressions', () => {
    expect(proseToJsx('Que vaut $#x^2$\u202f?', 'tex').code).toBe(
      "Que vaut {tex`${x}^2`}{'\\u202f'}?",
    )
  })

  test('reads a value up to what no longer reads from it, so that a sentence ends after it', () => {
    expect(
      proseToJsx('Les #axes[axis].coordinate. Et #P.coordinates() puis #(a + b)!', 'tex').code,
    ).toBe('Les {axes[axis].coordinate}. Et {P.coordinates()} puis {(a + b)}!')
  })

  test('leaves braces to LaTeX in a formula, and to the text outside one', () => {
    expect(proseToJsx('$\\frac{#a}{2}$ et {b}', 'tex').code).toBe(
      "{tex`\\frac{${a}}{2}`} et {'{'}b{'}'}",
    )
  })

  test('writes \\# as #, and refuses # followed by no value, which is likely a typo', () => {
    expect(proseToJsx('Le \\#1', 'tex').code).toBe('Le #1')
    expect(() => proseToJsx('Le # seul', 'tex')).toThrow('write \\# for the sign itself')
  })

  test('keeps JSX as it is', () => {
    expect(proseToJsx('Voir <Hint level={2} /> et #fields.x', 'tex').code).toBe(
      'Voir <Hint level={2} /> et {fields.x}',
    )
  })

  test('refuses a formula never closed', () => {
    expect(() => proseToJsx('Que vaut $x', 'tex')).toThrow('never closed')
  })
})

const source = [
  "import * as v from 'valibot'",
  '',
  'step Twice',
  '  data v.object({ x: v.number() })',
  "  inputs { y: 'exact' }",
  '  prompt',
  '    Que vaut le double de $#x$\u202f?',
  '    attempt $y =$ #fields.y',
  '  grade y.isEqual(2 * x)',
  '  feedback',
  '    answer { y: String(2 * x) }',
].join('\n')

describe('compileStep', () => {
  test('writes a step as a createStep whose functions read the scope', () => {
    const code = compileStep(source, 'Twice.step').code
    expect(code).toContain('export const Twice = $step.createStep({')
    expect(code).toContain('return (scope.y.isEqual(2 * scope.x)\n)')
    expect(code).toContain('answer: (scope) => ({ y: String(2 * scope.x) })')
  })

  test('maps the generated code back to the .step file', () => {
    const compiled = compileStep(source, 'Twice.step')
    const at = compiled.code.indexOf('isEqual(2 * scope.x)') + 'isEqual(2 * scope.'.length
    expect(locate(source, compiled.toSource(at))).toEqual({ line: 8, column: 22 })
    expect(source[compiled.toSource(at)]).toBe('x')
  })

  test("maps a name to itself in the code, and the scope's reading of it to nothing, for an editor", () => {
    const compiled = compileStep(source, 'Twice.step')
    const mappings = compiled.createMappings(source)
    const name = source.indexOf('grade y') + 'grade '.length
    const mapping = mappings.find(
      (m) => m.sourceOffsets[0]! <= name && name < m.sourceOffsets[0]! + m.lengths[0]!,
    )!
    const generated = mapping.generatedOffsets[0]! + (name - mapping.sourceOffsets[0]!)
    expect(compiled.code.slice(generated - 'scope.'.length, generated + 1)).toBe('scope.y')
    expect(mapping.data.semantic).toBe(true)
    const inserted = compiled.code.indexOf('scope.y.isEqual')
    expect(
      mappings.some(
        (m) =>
          m.generatedOffsets[0]! <= inserted && inserted < m.generatedOffsets[0]! + m.lengths[0]!,
      ),
    ).toBe(false)
  })

  test('reports a clause it does not know where it is', () => {
    const wrong = source.replace('grade', 'grad')
    try {
      compileStep(wrong, 'Twice.step')
      expect.unreachable()
    } catch (error) {
      expect(error).toBeInstanceOf(StepError)
      expect((error as StepError).message).toBe("A step doesn't know `grad`")
      expect(locate(wrong, (error as StepError).offset)).toEqual({ line: 8, column: 2 })
    }
  })

  test('compiles to code that TypeScript reads without syntax errors', () => {
    const code = compileStep(source, 'Twice.step').code
    const file = ts.createSourceFile('x.tsx', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    expect((file as unknown as { parseDiagnostics: unknown[] }).parseDiagnostics).toEqual([])
  })
})

describe('the cases of a feedback', () => {
  const feedback = (lines: string[]) =>
    compileStep(
      [
        'step S',
        '  data D',
        "  inputs { y: 'exact' }",
        '  prompt',
        '    attempt #fields.y',
        '  grade y.isEqual(1)',
        '  feedback',
        ...lines.map((line) => `    ${line}`),
      ].join('\n'),
      'S.step',
    ).code

  test("reads what a case says, such as a mistake's tell again or an explanation's say, as its text, not its steps", () => {
    const code = feedback([
      'mistake sign',
      '  when y.isEqual(-1)',
      '  tell Attention au signe.',
      '  tell again Toujours le signe.',
      "  example { y: '-1' }",
      'explain zero',
      '  when y.isZero()',
      '  say Zéro ?',
      "  example { y: '0' }",
    ])
    expect(code).toContain('tellAgain: (scope) => <>Toujours le signe.</>')
    expect(code).toContain('say: (scope) => <>Zéro ?</>')
    expect(code).not.toContain('steps:')
  })

  test('spreads mistakes that several steps share, from mistake from', () => {
    const code = feedback([
      "mistake from distanceMistakes(['P', 'Q'], 'length', { quantity: 'distance' })",
    ])
    expect(code).toContain(
      "mistakes: [\n...distanceMistakes(['P', 'Q'], 'length', { quantity: 'distance' }), \n],",
    )
  })

  test('adds clauses of its own to one shared mistake, such as when it applies and its examples', () => {
    const code = feedback([
      'mistake from distance.lengths',
      '  possible y === undefined',
      "  example { y: '7' }",
    ])
    expect(code).toContain(
      "{ ...distance.lengths, possible: (scope) => (scope.y === undefined), examples: [{ y: '7' }, ] }, ",
    )
  })
})

describe('compileStep while a value is typed', () => {
  const source = [
    'step S',
    '  data D',
    "  inputs { y: 'exact' }",
    '  prompt',
    '    Que vaut # ?',
    '    attempt #fields.y',
    '  grade y.isEqual(1)',
    '',
  ].join('\n')

  test('refuses a # with no value', () => {
    expect(() => compileStep(source, 'S.step')).toThrow('write \\# for the sign itself')
  })

  test('given report, reports it where it is and compiles the rest, for an editor', () => {
    const errors: StepError[] = []
    const compiled = compileStep(source, 'S.step', (error) => errors.push(error))
    expect(errors.map((error) => error.offset)).toEqual([source.indexOf('#')])
    expect(compiled.code).toContain('Que vaut #')
  })
})

describe('a prompt', () => {
  test('reads a tag whose /> stands on a line of its own', () => {
    const code = compileStep(
      [
        'step S',
        '  data D',
        "  inputs { y: 'exact' }",
        '  prompt',
        '    <Figure',
        '      at={P}',
        '    />',
        '    attempt #fields.y',
        '  grade y.isEqual(1)',
        '',
      ].join('\n'),
      'S.step',
    ).code
    expect(code).toContain('<Figure\n      at={scope.P}\n    />\n<$components.Attempt>')
  })

  test('reads a block of JSX to the line that closes its tag, a figure inside included', () => {
    const code = compileStep(
      [
        'step S',
        '  data D',
        "  inputs { y: 'exact' }",
        '  prompt',
        '    Que vaut $y$\u202f?',
        '    <Show when={figure}>',
        '      <Figure at={P} />',
        '    </Show>',
        '    attempt #fields.y',
        '  grade y.isEqual(1)',
        '',
      ].join('\n'),
      'S.step',
    ).code
    expect(code).toContain(
      '\n<Show when={scope.figure}>\n      <Figure at={scope.P} />\n    </Show>\n<$components.Attempt>',
    )
  })
})

describe('lines chosen by if', () => {
  const step = (prompt: string[], feedback: string[] = []) =>
    compileStep(
      [
        'step S',
        '  data D',
        "  inputs { y: 'exact' }",
        '  prompt',
        ...prompt.map((line) => `    ${line}`),
        '    attempt #fields.y',
        '  grade y.isEqual(1)',
        ...(feedback.length ? ['  feedback', ...feedback.map((line) => `    ${line}`)] : []),
        '',
      ].join('\n'),
      'S.step',
    ).code

  test('choose the paragraphs of a prompt, as a conditional through which TypeScript narrows', () => {
    const code = step([
      'if A',
      '  On donne $A#A.coordinates()$.',
      'else if figure',
      '  Le vecteur est dessiné.',
      'else',
      '  On donne $#components.coordinates()$.',
    ])
    expect(code).toContain(
      '{(scope.A) ? <><p>On donne {$step.tex`A${scope.A.coordinates()}`}.</p>\n</> : (scope.figure) ? <><p>Le vecteur est dessiné.</p>\n</> : <><p>On donne {$step.tex`${scope.components.coordinates()}`}.</p>\n</>}',
    )
  })

  test('choose what the coach says, nothing when no branch holds and no else follows', () => {
    const code = step(
      [],
      [
        'mistake m',
        '  when y.isEqual(2)',
        '  tell',
        '    if exact',
        '      Il faut sa valeur exacte.',
        "  example { y: '2' }",
      ],
    )
    expect(code).toContain(
      'tell: (scope) => <>{(scope.exact) ? <>Il faut sa valeur exacte.</> : null}</>',
    )
  })

  test('refuses an else that follows no if', () => {
    expect(() => step(['else', '  Rien.'])).toThrow('`else` follows the lines of an `if`')
  })
})

describe('an expression that awaits', () => {
  test('makes its function async, but not for an await inside a function of its own', () => {
    const code = compileStep(
      [
        'step S',
        '  data D',
        "  inputs { y: 'exact' }",
        '  prompt',
        '    attempt #fields.y',
        '  grade y.isEqual(1)',
        '  feedback',
        '    mistake rounded',
        '      when (await findRounding(scope)) !== null',
        "      example { y: '2' }",
        '    mistake later',
        '      when y.isEqual(2)',
        '      tell #(list.map(async (x) => await x).length)',
        "      example { y: '2' }",
        '',
      ].join('\n'),
      'S.step',
    ).code
    expect(code).toContain('when: async (scope) => ((await scope.findRounding(scope)) !== null)')
    expect(code).toContain('when: (scope) => (scope.y.isEqual(2))')
    expect(code).toContain('tell: (scope) => <>{(scope.list.map(async (x) => await x).length)}</>')
  })
})

describe('values', () => {
  const compile = (lines: string[]) =>
    compileStep(
      [
        'step S',
        '  data D',
        "  inputs { y: 'exact', z: 'exact' }",
        ...lines.map((line) => `  ${line}`),
        '',
      ].join('\n'),
      'S.step',
    ).code
  const prompt = ['prompt', '  attempt #fields.y']

  test('are computed before the answer, or once it is given when they read it or a value that does', () => {
    const code = compile([
      'expected = x * 2',
      'gap = y.subtract(expected)',
      'far = gap.abs()',
      'name = names[0]',
      'name math/S',
      ...prompt,
      'grade y.isEqual(expected)',
    ])
    expect(code).toContain(
      "compute: (v) => v.asked('expected', (scope) => (scope.x * 2)).answered('gap', (scope) => (scope.y.subtract(scope.expected))).answered('far', (scope) => (scope.gap.abs())).asked('name', (scope) => (scope.names[0])),",
    )
    expect(code).toContain('name: "math/S"')
  })

  test('in a feedback, are what only its cases read; when names one in a guide, which holds when it exists', () => {
    const code = compile([
      ...prompt,
      'grade y.isEqual(1)',
      'feedback',
      '  found = findFactor(y)',
      '  guide factor',
      '    when found',
      '    say Mets #found en évidence.',
      "    example { y: '2' }",
      '  guide arrow',
      '    when arrow = drawable ? P : null',
      '    say Dessine #arrow.',
      "    example { y: '3' }",
    ])
    expect(code).toContain(
      "compute: (v) => v.answered('found', (scope) => (scope.findFactor(scope.y))),",
    )
    expect(code).toContain("steps: (g) => g.on('found').say(")
    expect(code).toContain(
      "steps: (g) => g.on('arrow', (scope) => (scope.drawable ? scope.P : null)).say(",
    )
    expect(code).not.toContain('when: ')
  })

  test('in a mistake, a value its steps read, without deciding whether the mistake applies', () => {
    const code = compile([
      ...prompt,
      'grade y.isEqual(1)',
      'feedback',
      '  mistake doubled',
      '    when y.isEqual(2)',
      '    target = y.add(1)',
      '    ask Equation { target }',
      "    example { y: '2' }",
    ])
    expect(code).toContain(
      "{ name: 'doubled', when: (scope) => (scope.y.isEqual(2)), steps: (g) => g.on('target', (scope) => (scope.y.add(1))).ask(Equation, (scope) => ({ target: scope.target })), ",
    )
  })

  test('in a guide, a value is refused unless it is a when: the guide applies only when it exists', () => {
    expect(() =>
      compile([
        ...prompt,
        'grade y.isEqual(1)',
        'feedback',
        '  guide back',
        '    target = y.add(1)',
        '    ask Equation { target }',
        "    example { y: '2' }",
      ]),
    ).toThrow('Write `when name = …`')
  })

  test('in a branch, must all hold: a condition, and a name the branch narrows', () => {
    const code = compile([
      ...prompt,
      'grade y.isEqual(1)',
      'feedback',
      '  guide back',
      '    choose',
      '      branch write',
      '        when vertices === undefined',
      '        when names',
      '        ask Equation { names }',
      "    example { y: '2' }",
    ])
    expect(code).toContain(
      "{ name: 'write', when: (scope) => (scope.vertices === undefined), steps: (b) => b.on('names').ask(Equation, (scope) => ({ names: scope.names })) }",
    )
  })

  test('refuse a mistake whose when names a value', () => {
    expect(() =>
      compile([
        ...prompt,
        'grade y.isEqual(1)',
        'feedback',
        '  mistake m',
        '    when m = y',
        "    example { y: '2' }",
      ]),
    ).toThrow('Only a guide or a branch names a value')
  })
})

describe('the mistakes a .step file could hide', () => {
  const compile = (module: string[], steps: string[]) =>
    compileStep([...module, ...steps, ''].join('\n'), 'S.step').code
  const step = (name: string, lines: string[]) => [
    `step ${name}`,
    '  data D',
    "  inputs { attempt: 'exact' }",
    '  prompt',
    '    attempt #fields.attempt',
    '  grade attempt.isEqual(1)',
    ...lines.map((line) => `  ${line}`),
  ]

  test('a name read from the module is checked against the whole scope, once, where it is first read', () => {
    const code = compile(
      ["import { notation } from './rules'"],
      step('S', [
        'feedback',
        '  guide g',
        '    say #notation',
        '    say #notation',
        "    example { attempt: '2' }",
      ]),
    )
    expect(code.match(/checkModuleName/g)).toHaveLength(1)
    expect(code).toContain(
      "const scope = $step.flatScope(ctx.data, ctx.inputs, ctx.computed)\n$step.checkModuleName<typeof scope>()('notation')\nreturn (",
    )
  })

  test("a fragment's names read from the module are checked against its declared scope", () => {
    const code = compile(
      ["import { notation } from './rules'"],
      ['fragment f: { attempt: number }', '  say #notation'],
    )
    expect(code).toContain("$step.checkModuleName<{ attempt: number }>()('notation')")
  })

  test('a value named as one of the module is refused: the step would read the module', () => {
    expect(() =>
      compile(["import { expected } from './rules'"], step('S', ['expected = 2'])),
    ).toThrow('`expected` names a value of the step and one of the module')
  })

  test("a mistake's when can't read a value computed from the answer, which the right answer would not have", () => {
    expect(() =>
      compile(
        [],
        step('S', [
          'twice = attempt.multiply(2)',
          'feedback',
          '  mistake doubled',
          '    when twice.isEqual(4)',
          '    tell Non.',
          "    example { attempt: '2' }",
        ]),
      ),
    ).toThrow("A mistake's `when` can't read `twice`, computed from the answer")
    expect(() =>
      compile(
        [],
        step('S', [
          'feedback',
          '  gap = attempt.subtract(1)',
          '  mistake far',
          '    when gap.isEqual(4)',
          '    tell Non.',
          "    example { attempt: '5' }",
        ]),
      ),
    ).toThrow("can't read `gap`")
  })

  test("a mistake's when reads a value computed before the answer", () => {
    expect(() =>
      compile(
        [],
        step('S', [
          'expected = x * 2',
          'feedback',
          '  mistake negative',
          '    when attempt.isEqual(expected.negate())',
          '    tell Non.',
          "    example { attempt: '-2' }",
        ]),
      ),
    ).not.toThrow()
  })

  test('a step that asks itself, or a step that asks it back, is refused: TypeScript would lose its type', () => {
    expect(() =>
      compile(
        [],
        step('S', ['feedback', '  guide again', '    ask S { x }', "    example { attempt: '2' }"]),
      ),
    ).toThrow('S asks S: ask it through a fragment')
    expect(() =>
      compile(
        [],
        [
          ...step('A', [
            'feedback',
            '  guide b',
            '    ask B { x }',
            "    example { attempt: '2' }",
          ]),
          ...step('B', [
            'feedback',
            '  guide a',
            '    ask A { x }',
            "    example { attempt: '2' }",
          ]),
        ],
      ),
    ).toThrow('A asks B asks A')
  })

  test('a step asks itself through a fragment, whose declared scope keeps its type', () => {
    expect(() =>
      compile(
        [],
        [
          'fragment again: { x: number }',
          '  ask S { x }',
          ...step('S', [
            'feedback',
            '  guide again',
            '    use again',
            "    example { attempt: '2' }",
          ]),
        ],
      ),
    ).not.toThrow()
  })
})

test("refuses a mistake's `again` written as before, which is `tell again`", () => {
  const source = [
    'step S',
    '  data D',
    "  inputs { y: 'exact' }",
    '  prompt',
    '    #fields.y',
    '  grade y.isEqual(1)',
    '  feedback',
    '    mistake sign',
    '      when y.isEqual(-1)',
    '      tell Attention au signe.',
    '      again Toujours le signe.',
    '',
  ].join('\n')
  expect(() => compileStep(source, 'S.step')).toThrow('or `tell again`')
})

describe('what a .step file no longer has to write', () => {
  const compile = (lines: string[]) => compileStep([...lines, ''].join('\n'), 'S.step').code
  const step = (lines: string[], attempt = 'attempt $AB =$ #fields.attempt') => [
    'step S',
    '  data D',
    "  inputs { attempt: 'exact' }",
    '  prompt',
    `    ${attempt}`,
    '  grade attempt.isEqual(1)',
    ...lines.map((line) => `  ${line}`),
  ]

  test('an example writes its LaTeX as a page does, each backslash one', () => {
    const code = compile(
      step(['feedback', '  guide g', '    say Non.', "    example { attempt: '\\frac{1}{2}' }"]),
    )
    expect(code).toContain("examples: [{ attempt: '\\\\frac{1}{2}' }, ]")
  })

  test("a mistake's texts read its values, as its steps do", () => {
    const code = compile(
      step([
        'feedback',
        '  mistake doubled',
        '    when attempt.isEqual(2)',
        '    target = attempt.add(1)',
        '    hint Regarde $#target$.',
        "    example { attempt: '2' }",
      ]),
    )
    expect(code).toContain(
      'hint: (scope) => ((scope) => <>Regarde {$step.tex`${scope.target}`}.</>)($step.flatScope({ target: scope.attempt.add(1) }, scope))',
    )
  })

  test('the final question repeats the first answer as the answer line writes it', () => {
    const mistake = [
      'feedback',
      '  mistake doubled',
      '    when attempt.isEqual(2)',
      '    choice J’ai doublé',
      "    example { attempt: '2' }",
    ]
    expect(compile(step(mistake))).toContain(
      "ask: (scope) => <>Tu avais d'abord trouvé {$step.tex`AB = ${scope.attempt}`}. D'où venait cette réponse{'\\u202f'}?</>",
    )
    expect(compile(step(mistake, 'attempt <F /> #fields.attempt'))).toContain(
      "ask: (scope) => <>Tu avais d'abord trouvé {$step.tex`${scope.attempt}`}.",
    )
    expect(compile(step([...mistake, '  ask Pourquoi ?']))).not.toContain("Tu avais d'abord")
  })

  test('a migration that renames inputs is written as such', () => {
    expect(compile(step(['migration rename length to attempt, x to attemptX']))).toContain(
      'migrations: [({ data, state: { length, x, ...state } }) => ({ data, state: { ...state, attempt: length, attemptX: x } }), ]',
    )
  })

  test("a derived step gives its base's data, prose below a clause, an expression beside it or below it in brackets", () => {
    const code = compile([
      'step T from MultipleChoice',
      '  data D',
      '  names = sides.join()',
      '  prompt',
      '    Quel côté ?',
      '  choices',
      '    { a: names }',
      "  answer 'a'",
    ])
    expect(code).toContain('export const T = $step.createDerivedStep(MultipleChoice, {\nschema: D,')
    expect(code).toContain(
      "return ((scope) => ({\nprompt: <>\n<p>Quel côté ?</p>\n</>,\nchoices: \n    { a: scope.names },\nanswer: 'a',\n}))($step.flatScope({ names: scope.sides.join() }, scope))",
    )
  })
})
