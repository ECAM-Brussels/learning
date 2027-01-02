import { describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import ts from 'typescript'
import { compileStep, findLang, locate, StepError } from './index'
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
    ).toBe('Les {axes[axis].coordinate}. Et {P.coordinates()} puis {($operators.add(a, b))}!')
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

  test("reads [attempt] as an input's box on the answer's line, and as text elsewhere or in a formula", () => {
    const answerLine = (text: string) => proseToJsx(text, 'tex', undefined, true).code
    expect(answerLine('$AB =$ [attempt]')).toBe('{tex`AB =`} {fields.attempt}')
    expect(answerLine('$[a, b]$ [attempt]')).toBe('{tex`[a, b]`} {fields.attempt}')
    expect(proseToJsx('dans [0, 1]', 'tex').code).toBe('dans [0, 1]')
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
  '    attempt $y =$ [y]',
  '  grade y.isEqual(2 * x)',
  '  feedback',
  '    answer { y: String(2 * x) }',
  '    if [halved] y.isEqual(x / 2)',
  "      example { x: 4, y: '2' }",
  '      mistake',
  "        description J'ai divisé par deux",
  '    else',
  '      go back',
].join('\n')

describe('compileStep', () => {
  test('writes a step as a createStep whose functions read the scope', () => {
    const code = compileStep(source, 'Twice.step').code
    expect(code).toContain('export const Twice = $createStep({')
    expect(code).toContain('return (scope.y.isEqual($operators.multiply(2, scope.x))\n)')
    expect(code).toContain('answer: (scope) => ({ y: String($operators.multiply(2, scope.x)) })')
  })

  test('maps the generated code back to the .step file', () => {
    const compiled = compileStep(source, 'Twice.step')
    const at =
      compiled.code.indexOf('isEqual($operators.multiply(2, scope.x)') +
      'isEqual($operators.multiply(2, scope.'.length
    expect(locate(source, compiled.toSource(at))).toEqual({ line: 8, column: 22 })
    expect(source[compiled.toSource(at)]).toBe('x')
  })

  test("maps a name to itself in the code, and the scope's reading of it to nothing, for an editor", () => {
    const compiled = compileStep(source, 'Twice.step')
    const mappings = compiled.createMappings(source)
    const name = source.indexOf('grade y') + 'grade '.length
    const mapping = mappings.find(
      (m) =>
        m.data.semantic &&
        m.sourceOffsets[0]! <= name &&
        name < m.sourceOffsets[0]! + m.lengths[0]!,
    )!
    const generated = mapping.generatedOffsets[0]! + (name - mapping.sourceOffsets[0]!)
    expect(compiled.code.slice(generated - 'scope.'.length, generated + 1)).toBe('scope.y')
    expect(mapping.data.semantic).toBe(true)
    const inserted = compiled.code.indexOf('scope.y.isEqual')
    expect(
      mappings.some(
        (m) =>
          m.data.semantic &&
          m.generatedOffsets[0]! <= inserted &&
          inserted < m.generatedOffsets[0]! + m.lengths[0]!,
      ),
    ).toBe(false)
  })

  test('reports on a name what TypeScript finds wrong with the scope’s reading of it, `scope.y`', () => {
    const compiled = compileStep(source, 'Twice.step')
    const inserted = compiled.code.indexOf('scope.y.isEqual')
    const mapping = compiled
      .createMappings(source)
      .find((m) => m.generatedOffsets[0] === inserted && m.data.verification)
    expect(source.slice(mapping!.sourceOffsets[0]).startsWith('y.isEqual')).toBe(true)
    // Past its start, the name is only itself: after `y.`, the editor offers what `y` has, not the scope's names.
    expect(mapping!.lengths).toEqual([0])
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

describe('a step that asks the same question every time', () => {
  const oneOff = [
    'step Sum',
    '  prompt',
    '    Combien vaut $2 + 2$\u202f?',
    '  grade attempt.isEqual(4)',
  ].join('\n')

  test('has no data, and asks for one expression in a box below its question', () => {
    const code = compileStep(oneOff, 'Sum.step').code
    expect(code).toContain("schema: { data: {}, inputs: { attempt: 'expr' } }")
    expect(code).toContain('?</p>\n<$Attempt>{scope.fields.attempt}</$Attempt>\n</>')
  })

  test('shows its box only where its prompt places it', () => {
    const placed = oneOff.replace('Combien vaut $2 + 2$\u202f?', 'attempt $2 + 2 =$ [attempt]')
    const code = compileStep(placed, 'Sum.step').code
    expect(code.match(/scope\.fields\.attempt/g)).toHaveLength(1)
  })

  test('names the inputs it asks for when they are not one expression', () => {
    const exact = oneOff.replace('  prompt', '  inputs\n    attempt: exact\n  prompt')
    const code = compileStep(exact, 'Sum.step').code
    expect(code).toContain("attempt: 'exact'")
  })

  test('has the box of its only input below its question, whatever its name and kind', () => {
    const choice = oneOff.replace(
      '  prompt',
      '  inputs\n    technique: choice\n      table: Une table\n      parts: Par parties\n  prompt',
    )
    const code = compileStep(choice, 'Sum.step').code
    expect(code).toContain('?</p>\n<$Attempt>{scope.fields.technique}</$Attempt>\n</>')
  })

  test('leaves its input to the component that takes it, and several inputs to its prompt', () => {
    const inputs = (names: string[]) =>
      `  inputs\n${names.map((name) => `    ${name}: point\n`).join('')}  prompt`
    const bound = oneOff
      .replace('  prompt', inputs(['attemptP']))
      .replace('Combien vaut $2 + 2$\u202f?', "<Board.Point {...bind('attemptP')} />")
    expect(compileStep(bound, 'Sum.step').code).not.toContain('<$Attempt>')
    const several = oneOff.replace('  prompt', inputs(['attemptP', 'attemptQ']))
    expect(compileStep(several, 'Sum.step').code).not.toContain('<$Attempt>')
  })

  test('reads a formula as a value: an expression in code, the LaTeX a student types in an example', () => {
    const code = compileStep(
      [
        'step Derivative',
        '  expected = $3\\cos(3x)$',
        '  prompt',
        '    Dérive $\\sin(3x)$.',
        '  grade attempt.isEqual(expected)',
        '  feedback',
        '    answer { attempt: expected }',
        '    if [chain-rule] attempt.isEqual($\\cos(3x)$)',
        '      example { attempt: $\\cos(3x)$ }',
        "      say Dérive aussi l'intérieur.",
        '      mistake',
        "        description J'ai oublié de dériver l'intérieur",
        '    else',
        '      go back',
      ].join('\n'),
      'Derivative.step',
    ).code
    expect(code).toContain('$expr($tex.raw`3\\cos(3x)`)')
    expect(code).toContain('scope.attempt.isEqual($expr($tex.raw`\\cos(3x)`))')
    expect(code).toContain('examples: [{ attempt: $tex.raw`\\cos(3x)` }')
  })

  test('asks for the right answer before its mistakes, which rules out one that gives it', () => {
    const told = [
      'step Sum',
      '  prompt',
      '    Combien.',
      '  grade attempt.isEqual(4)',
      '  feedback',
      '    if [three] attempt.isEqual(3)',
      "      example { attempt: '3' }",
      '      mistake',
      "        description J'ai compté trois",
      '    else',
      '      go back',
    ].join('\n')
    expect(() => compileStep(told, 'Sum.step')).toThrow(
      'Mistakes need the right answer, which rules out one that gives it: write `answer { attempt: … }` under `feedback`',
    )
  })

  test('is refused as a derived step, whose data is what it gives its base', () => {
    expect(() => compileStep('step Sum from Twice\n  prompt\n    Combien\n', 'Sum.step')).toThrow(
      'A derived step has `data`',
    )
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
        '    attempt [y]',
        '  grade y.isEqual(1)',
        '  feedback',
        "    answer { y: '1' }",
        ...lines.map((line) => `    ${line}`),
      ].join('\n'),
      'S.step',
    ).code

  test('reads each branch as its condition and its steps, the steps of its closing command included', () => {
    const code = feedback([
      'if [sign] y.isEqual(-1)',
      "  example { y: '-1' }",
      '  if previous is sign',
      '    say Toujours le signe.',
      '  else',
      '    say Attention au signe.',
      '  mistake',
      '    description Je me suis trompé·e de signe',
      'else if [zero] y.isZero()',
      "  example { y: '0' }",
      '  say Zéro\u202f?',
      '  move on',
      'else',
      '  go back',
    ])
    expect(code).toContain("name: 'sign', when: (scope) => (scope.y.isEqual(-1))")
    expect(code).toContain("scope.previous.is('sign')")
    expect(code).toContain('description: (scope) => <>Je me suis trompé·e de signe</>')
    expect(code).toContain("b.say((scope) => <>Zéro{'\\u202f'}?</>).moveOn()")
    expect(code).toContain('steps: (b) => b.goBack()')
  })

  test('adapts to whether the student needed help with an exercise asked above, by its name', () => {
    const asking = (condition: string, name = ' as copy') =>
      feedback([
        'if [zero] y.isZero()',
        '  mistake',
        "    description J'ai répondu zéro",
        'else',
        `  ask Copy { y }${name}`,
        `  if ${condition}`,
        '    say Relis.',
        '  go back',
      ])
    expect(asking('copy needed help')).toContain('when: (scope) => (scope.copy.neededHelp)')
    expect(asking('not copy needed help')).toContain('!scope.copy.neededHelp')
    expect(asking('copy needed help and y.isZero()')).toContain('scope.copy.neededHelp')
    expect(() => asking('copy needed help', '')).toThrow('No exercise is asked as copy')
    expect(() => asking('other needed help')).toThrow('No exercise is asked as other')
  })

  test('asks the question about other data first, then goes back to it, and says so to who writes `again`', () => {
    const last = (lines: string[]) =>
      feedback([
        'if [zero] y.isZero()',
        '  mistake',
        "    description J'ai répondu zéro",
        'else',
        ...lines.map((line) => `  ${line}`),
      ])
    expect(last(['ask S { y: 1 }', 'go back'])).toContain(
      'b.askSelf((scope) => ({ y: 1 })).goBack()',
    )
    expect(() => last(['again'])).toThrow('`again` is written `go back`')
    expect(() => last(['again { y: 1 }'])).toThrow('`ask S { y: 1 }`, and `go back`')
    expect(() => last(['go back { y: 1 }'])).toThrow('Write `go back` alone')
    expect(() => last(['go back', '  say Encore.'])).toThrow('Nothing goes below `go back`')
    expect(() => last(['go back', 'say Encore.'])).toThrow('Nothing follows `go back`')
  })

  test('spreads the branch a helper shared by several steps makes, from', () => {
    const code = feedback([
      'if [lengths] from distance.lengths',
      '  say Vois.',
      '  mistake',
      'else',
      '  go back',
    ])
    expect(code).toContain("{ ...distance.lengths, name: 'lengths', ")
  })

  test("adds clauses of its own to a helper's branch, such as when it applies and its examples", () => {
    const code = feedback([
      'if [lengths] from distance.lengths',
      '  possible if y === undefined',
      "  example { y: '7' }",
      '  mistake',
      'else',
      '  go back',
    ])
    expect(code).toContain('possible: (scope) => (scope.y === undefined)')
    expect(code).toContain("examples: [{ y: '7' }, ]")
  })
})

describe('compileStep while a value is typed', () => {
  const source = [
    'step S',
    '  data D',
    "  inputs { y: 'exact' }",
    '  prompt',
    '    Que vaut #\u202f?',
    '    attempt [y]',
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
        '    attempt [y]',
        '  grade y.isEqual(1)',
        '',
      ].join('\n'),
      'S.step',
    ).code
    expect(code).toContain('<Figure\n      at={scope.P}\n    />\n<$Attempt>')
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
        '    attempt [y]',
        '  grade y.isEqual(1)',
        '',
      ].join('\n'),
      'S.step',
    ).code
    expect(code).toContain(
      '\n<Show when={scope.figure}>\n      <Figure at={scope.P} />\n    </Show>\n<$Attempt>',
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
        '    attempt [y]',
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
      '{(scope.A) ? <><p>On donne {$tex`A${scope.A.coordinates()}`}.</p>\n</> : (scope.figure) ? <><p>Le vecteur est dessiné.</p>\n</> : <><p>On donne {$tex`${scope.components.coordinates()}`}.</p>\n</>}',
    )
  })

  test('choose what the coach says, nothing when no branch holds and no else follows', () => {
    const code = step([], ['say', '  if exact', '    Il faut sa valeur exacte.', 'go back'])
    expect(code).toContain(
      'f.say((scope) => <>{(scope.exact) ? <>Il faut sa valeur exacte.</> : null}</>).goBack()',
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
        '    attempt [y]',
        '  grade y.isEqual(1)',
        '  feedback',
        '    if [rounded] (await findRounding(scope)) !== null',
        "      example { y: '2' }",
        '      go back',
        '    else if [later] y.isEqual(3)',
        "      example { y: '3' }",
        '      say #(list.map(async (x) => await x).length)',
        '      go back',
        '    else',
        '      go back',
        '',
      ].join('\n'),
      'S.step',
    ).code
    expect(code).toContain('when: async (scope) => ((await scope.findRounding(scope)) !== null)')
    expect(code).toContain('when: (scope) => (scope.y.isEqual(3))')
    expect(code).toContain('b.say((scope) => <>{(scope.list.map(async (x) => await x).length)}</>)')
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
  const prompt = ['prompt', '  attempt [y]']

  test('are computed before the answer, or once it is given when they read it or a value that does', () => {
    const code = compile([
      'expected = x * 2',
      'gap = y.subtract(expected)',
      'far = gap.abs()',
      'name = names[0]',
      'name math/S',
      ...prompt,
      "grade y.isEqual(expected) || far.isZero() || name === ''",
    ])
    expect(code).toContain(
      "compute: (v) => v.asked('expected', (scope) => {\nconst expected = $operators.multiply(scope.x, 2)\nreturn expected\n}).answered('gap', (scope) => {\nconst gap = scope.y.subtract(scope.expected)\nreturn gap\n}).answered('far', (scope) => {\nconst far = scope.gap.abs()\nreturn far\n}).asked('name', (scope) => {\nconst name = scope.names[0]\nreturn name\n}),",
    )
    expect(code).toContain('name: "math/S"')
  })

  test("in a feedback, are what only its branches read; a branch's condition that names one holds when it exists", () => {
    const code = compile([
      ...prompt,
      'grade y.isEqual(1)',
      'feedback',
      '  found = findFactor(y)',
      '  if [factor] found',
      "    example { y: '2' }",
      '    say Mets #found en évidence.',
      '    go back',
      '  else if [arrow] arrow = drawable ? P : null',
      "    example { y: '3' }",
      '    say Dessine #arrow.',
      '    go back',
      '  else',
      '    go back',
    ])
    expect(code).toContain(
      "compute: (v) => v.answered('found', (scope) => {\nconst found = scope.findFactor(scope.y)\nreturn found\n}),",
    )
    expect(code).toContain("steps: (b) => b.when('found', (scope) => (scope.found)).say(")
    expect(code).toContain(
      "steps: (b) => b.when('arrow', (scope) => (scope.drawable ? scope.P : null)).say(",
    )
    expect(code).not.toContain('when: ')
  })

  test('at the start of a branch, a value its steps read, without deciding whether the branch holds', () => {
    const code = compile([
      ...prompt,
      'grade y.isEqual(1)',
      'feedback',
      "  answer { y: '1' }",
      '  if [doubled] y.isEqual(2)',
      "    example { y: '2' }",
      '    target = y.add(1)',
      '    ask Equation { target }',
      '    mistake',
      "      description J'ai doublé",
      '  else',
      '    go back',
    ])
    expect(code).toContain(
      'steps: (b) => b.withValues((scope) => ({ target: scope.y.add(1) })).ask(Equation, (scope) => ({ target: scope.target })).mistake()',
    )
  })

  test('in a branch, a value after its first step is refused: it would not be computed where it is written', () => {
    expect(() =>
      compile([
        ...prompt,
        'grade y.isEqual(1)',
        'feedback',
        '  if [back] y.isEqual(2)',
        "    example { y: '2' }",
        '    say Deux.',
        '    target = y.add(1)',
        '    ask Equation { target }',
        '    go back',
        '  else',
        '    go back',
      ]),
    ).toThrow('A value of a branch comes first in it')
  })

  test('in an if, must all hold: a condition, and a name the steps read narrowed', () => {
    const code = compile([
      ...prompt,
      'grade y.isEqual(1)',
      'feedback',
      '  if vertices === undefined && names',
      '    ask Equation { names }',
      '    go back',
      '  else',
      '    say Choisis le théorème.',
      '    go back',
    ])
    expect(code).toContain(
      "f.cases([{ when: (scope) => (scope.vertices === undefined), steps: (b) => b.when('names', (scope) => (scope.names)).ask(Equation, (scope) => ({ names: scope.names })).goBack(),  }, { steps: (b) => b.say(",
    )
  })

  test('an if without else whose steps run only when its value exists, and what follows always', () => {
    const code = compile([
      ...prompt,
      'grade y.isEqual(1)',
      'feedback',
      '  if arrow = findArrow(y)',
      '    ask Equation { names: arrow }',
      '  else if y.isEqual(3)',
      '    say Trois.',
      '  say Ensuite.',
      '  go back',
    ])
    expect(code).toContain(
      "steps: (f): $FeedbackEnd => f.choose([{ steps: (b) => b.when('arrow', (scope) => (scope.findArrow(scope.y))).ask(Equation, (scope) => ({ names: scope.arrow })),  }, { when: (scope) => (scope.y.isEqual(3)), steps: (b) => b.say(",
    )
    expect(code).toMatch(/\]\)\.say\(\(scope\) => <>Ensuite\.<\/>\)\.goBack\(\)/)
  })

  test('in an if, two values that must both exist, the second reading the first', () => {
    const code = compile([
      ...prompt,
      'grade y.isEqual(1)',
      'feedback',
      '  if arrow = findArrow(y) && names = arrow.names',
      '    ask Equation { names }',
      '  go back',
    ])
    expect(code).toContain(
      "f.choose([{ steps: (b) => b.when('arrow', (scope) => (scope.findArrow(scope.y))).when('names', (scope) => (scope.arrow.names)).ask(",
    )
  })

  test('refuse an if whose condition is written below it, and an else that follows no if', () => {
    const feedback = (lines: string[]) =>
      compile([...prompt, 'grade y.isEqual(1)', 'feedback', ...lines, '  go back'])
    expect(() => feedback(['  if y.isEqual(2)', '    when names', '    say Deux.'])).toThrow(
      'Write the condition on the line of the `if`',
    )
    expect(() => feedback(['  else', '    say Deux.'])).toThrow(
      '`else` follows the steps of an `if`',
    )
  })

  test('read without `?.` a value that the condition found, but not below a mistake or another condition', () => {
    const steps = (condition: string, mistaken = false) =>
      compile([
        ...prompt,
        'grade y.isEqual(1)',
        'feedback',
        '  wrong = diagnose(y)',
        ...(mistaken ? ["  answer { y: '1' }"] : []),
        `  if [found] ${condition}`,
        "    example { y: '2' }",
        ...(mistaken
          ? ['    mistake', '      description Le signe']
          : ['    say #wrong.got', '    go back']),
        '  else',
        '    go back',
      ])
    const narrowed = "b.when('wrong', (scope) => (scope.wrong)).say("
    expect(steps("wrong?.code === 'sign'")).toContain(narrowed)
    expect(steps("wrong?.code === 'sign' || wrong?.code === 'factor'")).toContain(narrowed)
    // Held once, by the operand that names it.
    expect(steps("wrong && wrong?.code === 'sign'").split("b.when('wrong'")).toHaveLength(2)
    for (const other of [
      "wrong?.code !== 'sign'",
      'wrong?.code === undefined',
      "wrong?.code === 'sign' || y.isEqual(2)",
    ])
      expect(steps(other)).not.toContain("b.when('wrong'")
    expect(steps('wrong?.code is sign')).toContain(narrowed)
    expect(steps("wrong?.code === 'sign'", true)).not.toContain("b.when('wrong'")
  })

  test('refuse a branch ending with mistake whose condition names a value: the right answer is tested too', () => {
    expect(() =>
      compile([
        ...prompt,
        'grade y.isEqual(1)',
        'feedback',
        "  answer { y: '1' }",
        '  if [m] m = y',
        "    example { y: '2' }",
        '    mistake',
        '      description M #m',
        '  else',
        '    go back',
      ]),
    ).toThrow('A branch that ends with `mistake` tests the answer')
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
    '    attempt [attempt]',
    '  grade attempt.isEqual(1)',
    ...lines.map((line) => `  ${line}`),
  ]

  test('a branch says what it is, whether the mistake can happen and its examples, before what the coach does', () => {
    const lines = [
      'feedback',
      '  answer { attempt: 1 }',
      '  if [doubled] attempt.isEqual(2)',
      '    say Regarde le double.',
      "    example { attempt: '2' }",
      '    possible if x > 0',
      '    mistake',
      '      description J’ai doublé',
      '  else',
      '    go back',
    ]
    const source = [...step('S', lines), ''].join('\n')
    const errors: StepError[] = []
    const { code } = compileStep(source, 'S.step', (error) => errors.push(error))
    expect(errors.map((error) => [error.message.split(':')[0], error.offset])).toEqual([
      ['Write `example` above `say`', source.indexOf('example')],
      ['Write `possible if` above `say`', source.indexOf('possible')],
    ])
    expect(code).toContain("examples: [{ attempt: '2' }, ]")
  })

  test('a grade written with if decides in turn, each condition awaited, and ends with else', () => {
    const grade = (lines: string[]) =>
      compile(
        [],
        step('S', []).flatMap((line) => (line === '  grade attempt.isEqual(1)' ? lines : [line])),
      )
    const code = grade([
      '  grade',
      '    if attempt.isPositive()',
      '      attempt.isEqual(1)',
      '    else if attempt.isZero()',
      '      false',
      '    else',
      '      attempt.isEqual(-1)',
    ])
    expect(code).toContain('grade: async (ctx) => {')
    expect(code).toContain(
      'return ((await Promise.resolve(scope.attempt.isPositive())) ? (scope.attempt.isEqual(1)) : (await Promise.resolve(scope.attempt.isZero())) ? (false) : (scope.attempt.isEqual(-1))',
    )
    expect(() => grade(['  grade', '    if attempt.isPositive()', '      true'])).toThrow(
      'End with `else` and its verdict',
    )
    expect(() =>
      grade([
        '  grade',
        '    if attempt.isPositive()',
        '      true',
        '    else',
        '      false',
        '    else',
        '      true',
      ]),
    ).toThrow('Nothing follows `else`')
  })

  test('a grade joins its checks with &&, not as a list', () => {
    expect(() =>
      compile(
        [],
        step('S', []).map((line) =>
          line === '  grade attempt.isEqual(1)'
            ? '  grade [attempt.isEqual(1), attempt.isPositive()]'
            : line,
        ),
      ),
    ).toThrow('Write `a && b`')
  })

  test('a value that joins checks waits for each, as a test does', () => {
    const code = compile(
      [],
      step('S', ['both = attempt.isEqual(1) && attempt.isPositive()', 'grade both']).filter(
        (line) => line !== '  grade attempt.isEqual(1)',
      ),
    )
    expect(code).toContain(
      'const both = (await Promise.resolve(scope.attempt.isEqual(1))) && (await Promise.resolve(scope.attempt.isPositive()))',
    )
  })

  test('a feedback says what holds for every answer before its branches', () => {
    const source = [
      ...step('S', [
        'feedback',
        '  answer { attempt: 1 }',
        '  if [doubled] attempt.isEqual(2)',
        "    example { attempt: '2' }",
        '    say Le double.',
        '    mistake',
        "      description J'ai doublé",
        '  else',
        '    go back',
        '  question D’où venait cette réponse\u202f?',
      ]),
      '',
    ].join('\n')
    const errors: StepError[] = []
    compileStep(source, 'S.step', (error) => errors.push(error))
    expect(errors.map((error) => [error.message.split(':')[0], error.offset])).toEqual([
      ['Write `question` above `if`', source.indexOf('  question') + 2],
    ])
    expect(() =>
      compile(
        [],
        step('S', [
          'feedback',
          '  if [g] attempt.isEqual(2)',
          '    go back',
          '  gap = attempt.subtract(1)',
          '  go back',
        ]),
      ),
    ).toThrow('Write the values the feedback reads above what the coach does')
  })

  test('a value of a branch is computed at its start, below what says which branch it is', () => {
    const code = compile(
      [],
      step('S', [
        'feedback',
        '  answer { attempt: 1 }',
        '  if [doubled] attempt.isEqual(2)',
        "    example { attempt: '2' }",
        '    target = attempt.add(1)',
        '    say Regarde $#target$.',
        '    mistake',
        "      description J'ai doublé",
        '  else',
        '    go back',
      ]),
    )
    expect(code).toContain('b.withValues((scope) => ({ target: scope.attempt.add(1) })).say(')
  })

  test('a name read from the module is checked against the whole scope, once, where it is first read', () => {
    const code = compile(
      ["import { notation } from './rules'"],
      step('S', ['feedback', '  say #notation', '  say #notation', '  go back']),
    )
    expect(code.match(/\$checkModuleName</g)).toHaveLength(1)
    expect(code).toContain(
      "const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)\n$checkModuleName<typeof scope>()('notation')\nreturn (",
    )
  })

  test("a fragment's names read from the module are checked against its declared scope", () => {
    const code = compile(
      ["import { notation } from './rules'"],
      ['fragment f { attempt }: { attempt: number }', '  say #notation#attempt'],
    )
    expect(code).toContain("$checkModuleName<Pick<{ attempt: number }, 'attempt'>>()('notation')")
  })

  test('a value named as one of the module is refused: the step would read the module', () => {
    expect(() =>
      compile(["import { expected } from './rules'"], step('S', ['expected = 2'])),
    ).toThrow('`expected` names a value of the step and one of the module')
  })

  test("a mistake's condition reads a value computed from the answer, which the right answer has its own of", () => {
    const code = compile(
      [],
      step('S', [
        'twice = attempt.multiply(2)',
        'feedback',
        '  answer { attempt: 1 }',
        '  gap = attempt.subtract(1)',
        '  if [doubled] twice.isEqual(4) || gap.isEqual(4)',
        "    example { attempt: '2' }",
        '    mistake',
        "      description J'ai doublé",
        '  else',
        '    go back',
      ]),
    )
    expect(code).toContain('scope.twice.isEqual(4)')
    expect(code).toContain('scope.gap.isEqual(4)')
  })

  test("a mistake's condition reads a value computed before the answer", () => {
    expect(() =>
      compile(
        [],
        step('S', [
          'expected = x * 2',
          'feedback',
          '  answer { attempt: 1 }',
          '  if [negative] attempt.isEqual(expected.negate())',
          "    example { attempt: '-2' }",
          '    mistake',
          '      description Je me suis trompé·e de signe',
          '  else',
          '    go back',
        ]),
      ),
    ).not.toThrow()
  })

  test('steps may ask each other, and read the answer to one they ask: the type of their feedback is written, so that neither loses its own', () => {
    const code = compile(
      [],
      [
        ...step('A', ['feedback', '  ask B { x } as b', '  say #b.attempt', '  go back']),
        ...step('B', ['feedback', '  ask A { x }', '  go back']),
      ],
    )
    expect(code).toContain("steps: (f): $FeedbackEnd => f.ask(B, (scope) => ({ x: scope.x }), 'b')")
    expect(code).toContain('steps: (f): $FeedbackEnd => f.ask(A, ')
  })

  const withFeedback = (feedback: string[], outside: string[] = [], values: string[] = []) =>
    compile(
      [],
      [...step('S', [...values, 'feedback', ...feedback.map((line) => `  ${line}`)]), ...outside],
    )

  test("a fragment of the exercise reads the exercise's values, its chain named after it for its hover", () => {
    const code = withFeedback(
      ['use doubled', 'go back', 'fragment doubled', '  say Le double est $#twice$.'],
      [],
      ['twice = attempt.multiply(2)'],
    )
    expect(code).toContain('.use((doubled) => doubled.say(')
    expect(code).toContain('scope.twice')
    expect(code).not.toContain('export const doubled')
  })

  test('a fragment of the exercise also reads what `use` gives it between braces', () => {
    const code = withFeedback([
      ...["use compare { side: 'AB' }", 'go back'],
      ...['fragment compare { side }', '  say Compare $#side$ à $#x$.'],
    ])
    expect(code).toContain(
      ".useWith((scope) => ({ ...scope, ...{ side: 'AB' } }), (compare) => compare.say(",
    )
  })

  test('a fragment outside the exercises reads only what `use` gives it', () => {
    const code = withFeedback(
      ['use compare { side: x }', 'go back'],
      ['fragment compare { side }', '  say Compare $#side$.'],
    )
    expect(code).toContain('.useWith((scope) => ({ side: scope.x }), (compare) => compare.say(')
    expect(() =>
      withFeedback(['use compare', 'go back'], ['fragment compare', '  say Compare $#x$.']),
    ).toThrow('reads only what it lists: add `x`, `fragment compare { x }`')
  })

  test('a fragment with a type gives the names it lists, those it reads', () => {
    const code = withFeedback(
      ['use compare { side: x }', 'go back'],
      ['fragment compare { side }: Sides', '  say Compare $#side$.'],
    )
    expect(code).toContain(
      "export const compare: $Fragment<$Expanded<Pick<Sides, 'side'>>> = (compare) =>",
    )
    expect(code).toContain('.use(compare, (scope) => ({ side: scope.x }))')
  })

  test("a fragment of another file is given its values, a step's data whole if it takes them", () => {
    expect(withFeedback(['use sides { x }', 'go back'])).toContain('.use(sides, (scope) => (')
    expect(withFeedback(['use sides sameTriangle(x)', 'go back'])).toContain(
      '.use(sides, (scope) => (scope.sameTriangle(scope.x)))',
    )
    // Given nothing, one that reads something is TypeScript's error.
    expect(withFeedback(['use sides', 'go back'])).toContain('.use(sides, () => ({}))')
  })

  test('a name missing, unknown, unread or set by a branch is refused where the mistake is', () => {
    const compare = ['fragment compare { side }', '  say Compare $#side$.']
    const cases: [string[], string][] = [
      [
        ['use compare', 'go back', ...compare],
        '`compare` also reads `side`: `use compare { side }`',
      ],
      [['use compare x', 'go back', ...compare], 'Give what `compare` reads between braces'],
      [
        ['use compare { side: x, size: 2 }', 'go back', ...compare],
        "`compare` doesn't list `size`: `use compare { side }`",
      ],
      [
        ['use compare { side: x }', 'go back', 'fragment compare { side }', '  say Compare.'],
        "`compare` lists `side`, which it doesn't read",
      ],
      [
        [
          ...[
            'if [part] attempt == 2',
            '  part = x',
            '  use compare',
            '  go back',
            'else',
            '  go back',
          ],
          ...['fragment compare', '  say Compare $#part$.'],
        ],
        '`part` is the value of a branch: list it, `fragment compare { part }`, and give it, `use compare { part }`',
      ],
      [['use compare', 'go back', 'fragment compare: Side', '  say Non.'], 'needs no type'],
      [
        ['use compare', 'go back', 'fragment compare { a: b }', '  say Non.'],
        'a fragment lists names',
      ],
      [['fragment compare', '  say Non.', 'use compare', 'go back'], 'Write the fragments last'],
      [['go back', 'fragment compare', '  say Non.'], '`compare` is used by nothing'],
    ]
    for (const [lines, message] of cases) expect(() => withFeedback(lines)).toThrow(message)
    expect(() => compile([], ['fragment compare: Side', '  say Non.'])).toThrow(
      'List what the fragment reads before its type',
    )
  })

  test('a fragment that nothing uses, that uses itself, or that holds more than steps is refused', () => {
    const errors: string[] = []
    compileStep(
      [...step('S', []), 'fragment unused', '  say Non.', ''].join('\n'),
      'S.step',
      (error) => errors.push(error.message),
    )
    expect(errors).toEqual(['`unused` is used by nothing: remove it'])
    expect(() =>
      compile(
        [],
        [
          ...step('S', ['feedback', '  use a', '  go back']),
          'fragment a',
          '  use b',
          'fragment b',
          '  use a',
        ],
      ),
    ).toThrow('`a` uses itself, through a → b → a')
    expect(() =>
      compile([], [...step('S', []), 'fragment f { x }: { x: number }', '  when x']),
    ).toThrow('A fragment holds steps, not `when`')
  })
})

describe('a text that several cases say', () => {
  const compile = (lines: string[], report?: (error: StepError) => void) =>
    compileStep(
      [
        'step S',
        '  data D',
        "  inputs { attempt: 'exact' }",
        '  prompt',
        '    attempt [attempt]',
        '  grade attempt.isEqual(1)',
        '  feedback',
        ...lines,
        '',
      ].join('\n'),
      'S.step',
      report,
    ).code

  test('is written where it is said, its values those of its arguments', () => {
    const code = compile([
      '    say #squareOf(attempt)',
      '    go back',
      'text squareOf(side)',
      '  Ta réponse est-elle $#side^2$\u202f?',
    ])
    expect(code).toContain(
      'f.say((scope) => ((scope) => <>Ta réponse est-elle {$tex`${scope.side}^2`}',
    )
    expect(code).toContain(')($flatScope({ side: scope.attempt, }, scope))')
  })

  test('may hold several paragraphs, a formula on its own line, and lines that a condition chooses', () => {
    const code = compile([
      '    say #solution',
      '    go back',
      'text solution',
      '  On additionne\u00a0:',
      '',
      '  $$1 + 1 = 2$$',
      '',
      '  if a',
      '    Fini.',
      '  else',
      '    Recommence.',
    ])
    expect(code).toContain('<p>On additionne')
    expect(code).toContain('<p>{$tex.display`1 + 1 = 2`}</p>')
    expect(code).toContain('{(scope.a) ? <><p>Fini.</p>')
  })

  test('is refused with other arguments than it takes, inside a sentence, or said by nothing', () => {
    const say = (text: string) => [
      `    say ${text}`,
      '    go back',
      'text squareOf(side)',
      '  Le carré de $#side$.',
    ]
    expect(() => compile(say('#squareOf'))).toThrow(
      '`squareOf` takes side: write `#squareOf(side)`',
    )
    const errors: string[] = []
    compile(say('Non : #squareOf(attempt)'), (error) => errors.push(error.message))
    expect(errors[0]).toStartWith('Write `#squareOf` alone on the line of what the coach says')
    errors.length = 0
    compile(['    say Non.', '    go back', 'text unsaid', '  Rien.'], (error) =>
      errors.push(error.message),
    )
    expect(errors).toEqual(['`unsaid` is said by nothing: remove it'])
  })
})

const feedbackStep = (lines: string[]) =>
  [
    'step S',
    '  data D',
    "  inputs { y: 'exact' }",
    '  prompt',
    '    attempt [y]',
    '  grade y.isEqual(1)',
    '  feedback',
    ...lines.map((line) => `    ${line}`),
    '',
  ].join('\n')

test('refuses the keywords a feedback had before, saying what to write instead', () => {
  const refused = (line: string) => () =>
    compileStep(feedbackStep([line, '  say Non.', 'go back']), 'S.step')
  expect(refused('guide g')).toThrow('A guide is a branch now')
  expect(refused('explain e')).toThrow('An explanation is what the feedback says first')
  expect(refused('scaffold')).toThrow('The scaffold is the branch of a student stuck')
  expect(refused('tell Non.')).toThrow('What the coach says is `say …`')
  expect(refused('tell again Non.')).toThrow('below `if previous is name`')
  expect(refused('hint Non.')).toThrow('A hint is what the coach says')
  expect(refused('ask Pourquoi\u202f?')).toThrow('The final question is `question …`')
})

test('awaits the checks a test decides on, so that a teacher writes no await', () => {
  const source = feedbackStep([
    'answer { y: 1 }',
    'if [m] !y.isEqual(0) && y.isEqual(2) && y.isPositive()',
    "  example { y: '2' }",
    '  mistake',
    '    description Non',
    'else',
    '  go back',
  ])
  const compiled = compileStep(source, 'S.step')
  const code = compiled.code
  for (const name of ['isEqual(2)', 'isPositive'])
    expect(source.slice(compiled.toSource(code.indexOf(name)))).toStartWith(name)
  expect(code).toContain(
    'when: async (scope) => ((await Promise.resolve(!(await Promise.resolve(scope.y.isEqual(0))))) && (await Promise.resolve(scope.y.isEqual(2))) && (await Promise.resolve(scope.y.isPositive())))',
  )
})

test('refuses a right answer or a final question in a feedback without mistakes, which only they read', () => {
  const compile = (clause: string) =>
    compileStep(feedbackStep([clause, 'say Regarde.', 'go back']), 'S.step').code
  expect(() => compile('answer { y: 1 }')).toThrow('without mistakes, leave it out')
  expect(() => compile("question D'où venait ta réponse\u202f?")).toThrow(
    'without mistakes, leave it out',
  )
})

test('refuses a clause a branch or its mistake does not know, rather than leave it out', () => {
  const compile = (clause: string) =>
    compileStep(
      feedbackStep([
        'answer { y: 1 }',
        'if [m] y.isEqual(2)',
        "  example { y: '2' }",
        `  ${clause}`,
        '  mistake',
        '    description Non',
        'else',
        '  go back',
      ]),
      'S.step',
    ).code
  expect(() => compile('possible y === 2')).toThrow('Write `possible if …`')
  expect(() => compile('hnt Regarde le signe.')).toThrow("A chain of steps doesn't know `hnt`")
  expect(compile('possible if y === 2')).toContain('possible: (scope) => (scope.y === 2)')
})

describe('what a .step file no longer has to write', () => {
  const compile = (lines: string[]) => compileStep([...lines, ''].join('\n'), 'S.step').code
  const step = (lines: string[], attempt = 'attempt $AB =$ [attempt]') => [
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
      step(['feedback', "  example { attempt: '\\frac{1}{2}' }", '  say Non.', '  go back']),
    )
    expect(code).toContain("examples: [{ attempt: '\\\\frac{1}{2}' }, ]")
  })

  test("a mistake's texts read the values its branch computes, as its steps do", () => {
    const code = compile(
      step([
        'feedback',
        '  answer { attempt: 1 }',
        '  if [doubled] attempt.isEqual(2)',
        "    example { attempt: '2' }",
        '    target = attempt.add(1)',
        '    mistake',
        "      description J'ai trouvé $#target$",
        '  else',
        '    go back',
      ]),
    )
    expect(code).toContain(
      "description: (scope) => ((scope) => <>J'ai trouvé {$tex`${scope.target}`}</>)($flatScope({ target: scope.attempt.add(1) }, scope))",
    )
  })

  test('the final question repeats the first answer as the answer line writes it', () => {
    const mistake = [
      'feedback',
      '  answer { attempt: 1 }',
      '  if [doubled] attempt.isEqual(2)',
      "    example { attempt: '2' }",
      '    mistake',
      '      description J’ai doublé',
      '  else',
      '    go back',
    ]
    expect(compile(step(mistake))).toContain(
      "question: (scope) => <>Tu avais d'abord trouvé {$tex`AB = ${scope.attempt}`}. D'où venait cette réponse{'\\u202f'}?</>",
    )
    expect(compile(step(mistake, 'attempt <F /> [attempt]'))).toContain(
      "question: (scope) => <>Tu avais d'abord trouvé {$tex`${scope.attempt}`}.",
    )
    expect(
      compile(step(['feedback', '  question Pourquoi\u202f?', ...mistake.slice(1)])),
    ).not.toContain("Tu avais d'abord")
  })

  test('a migration that renames inputs is written as such', () => {
    expect(compile(step(['migration rename length to attempt, x to attemptX']))).toContain(
      'migrations: [({ data, state: { length, x, ...state } }) => ({ data, state: { ...state, attempt: length, attemptX: x } }), ]',
    )
  })

  test('shows `next` once the exercise is over, which reads its data, its answers and its values', () => {
    expect(compile(step(['next', '  Il vaut #length.']))).toContain(
      'children: (ctx) => {\nconst scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)\nreturn (<>\n<p>Il vaut {scope.length}.</p>',
    )
  })

  test('marks each answer on its own line when the grade gives each a verdict', () => {
    const code = compile([
      'step T',
      '  inputs',
      '    attemptX: expr',
      '    attemptY: expr',
      '  prompt',
      '    attempt $x=$ [attemptX]',
      '    attempt $y=$ [attemptY]',
      '  grade { attemptX: attemptX == 1, attemptY: attemptY == 2 }',
    ])
    expect(code).toContain('<ctx.Attempt field="attemptX">')
    expect(code).toContain('<ctx.Attempt field="attemptY">')
  })

  test("a derived step gives its base's data, prose below a clause, an expression beside it or below it in brackets", () => {
    const code = compile([
      'step T from MultipleChoice',
      '  data D',
      '  names = sides.join()',
      '  prompt',
      '    Quel côté\u202f?',
      '  choices',
      '    { a: names }',
      "  answer 'a'",
    ])
    expect(code).toContain('export const T = $createDerivedStep(MultipleChoice, {\nschema: D,')
    expect(code).toContain(
      "return ((scope) => ({\nprompt: <>\n<p>Quel côté{'\\u202f'}?</p>\n</>,\nchoices: \n    { a: scope.names },\nanswer: 'a' as const,\n}))($flatScope({ names: scope.sides.join() }, scope))",
    )
  })
})

describe("a derived step's feedback", () => {
  test('gives a text it says the values of the step that the text reads', () => {
    const code = compileStep(
      [
        'step T from MultipleChoice',
        '  data D',
        '  sides = listSides(triangle)',
        '  prompt',
        '    Quel côté\u202f?',
        "  choices ['a']",
        "  answer 'a'",
        '  feedback',
        '    say #listed',
        '    move on',
        '    correct',
        '      say #listed',
        'text listed',
        '  Les côtés sont #sides.',
        '',
      ].join('\n'),
      'S.step',
    ).code
    expect(code).toContain("compute: (v) => v.answered('sides',")
    const said = code.slice(code.indexOf('correct:'), code.indexOf('steps: (f): '))
    expect(said).toContain('sides: scope.listSides(scope.triangle)')
  })

  test('reads the values of the step as its prompt does, and those they read, computed again for it', () => {
    const code = compileStep(
      [
        'step T from MultipleChoice',
        '  data D',
        '  sides = listSides(triangle)',
        '  names = sides.join()',
        '  count = sides.length',
        '  prompt',
        '    Quel côté parmi les #count\u202f?',
        '  choices',
        '    { a: names }',
        "  answer 'a'",
        '  feedback',
        "    example { selection: ['b'] }",
        '    say C’est #names.',
        '    move on',
        '',
      ].join('\n'),
      'S.step',
    ).code
    expect(code).toContain(
      "compute: (v) => v.answered('sides', (scope) => {\nconst sides = scope.listSides(scope.triangle)\nreturn sides\n}).answered('names', (scope) => {\nconst names = scope.sides.join()\nreturn names\n}),",
    )
    expect(code).not.toContain("answered('count'")
  })
})

describe('what a .step file writes once', () => {
  const compile = (lines: string[]) => compileStep([...lines, ''].join('\n'), 'S.step').code
  const step = (feedback: string[], extra: string[] = []) => [
    'step S',
    '  data D',
    "  inputs { attempt: 'exact' }",
    ...extra,
    '  prompt',
    '    Que vaut $x$\u202f? [attempt]',
    '  grade attempt.isEqual(1)',
    '  feedback',
    ...feedback.map((line) => `    ${line}`),
    ...(feedback.some((line) => /^(else|go back|move on)\b/.test(line)) ? [] : ['    go back']),
  ]

  test('refuses a value put with # in a formula that is itself a value, which fails only once the exercise shows', () => {
    const refuse = (line: string) =>
      expect(() =>
        compile([
          'step S',
          '  data',
          '    a: exact',
          line,
          '  prompt',
          '    Calcule $#a$.',
          '  grade attempt == a',
        ]),
      )
    refuse('  f = $#a x$').toThrow('compute with it, as in `a * $x$`')
    refuse('  f = a * $x$').not.toThrow('compute with it')
  })

  test('refuses French prose that the site refuses: a space before ?, a masculine for people', () => {
    expect(() =>
      compile([
        'step S',
        '  data D',
        "  inputs { a: 'exact' }",
        '  prompt',
        '    Que vaut $x$ ? #fields.a',
        '  grade a.isEqual(1)',
      ]),
    ).toThrow('Put a narrow no-break space (U+202F) before “?”')
    expect(() =>
      compile([
        'step S',
        '  data D',
        "  inputs { a: 'exact' }",
        '  prompt',
        '    Chaque étudiant répond #fields.a',
        '  grade a.isEqual(1)',
      ]),
    ).toThrow('Write “étudiant·e”')
    expect(
      compile([
        'step S',
        '  data D',
        "  inputs { a: 'exact' }",
        '  prompt',
        '    Que vaut $x ? y$\u202f? <B title="a ?" /> #fields.a',
        '  grade a.isEqual(1)',
      ]),
    ).toContain('Que vaut')
  })

  test('finds a skill from the data when it is a value, `#`, and takes it as written otherwise', () => {
    expect(compile(step([], ['  skill #technique']))).toContain(
      'skill: (scope) => (scope.technique)',
    )
    expect(compile(step([], ['  skill geometry/distance']))).toContain('skill: "geometry/distance"')
    expect(() => compile(step([], ['  skill technique ? a : b']))).toThrow("Write a skill's id")
  })

  test('the branch of a student stuck comes first, and reads the mistake the answer comes from', () => {
    const code = compile(
      step([
        "answer { attempt: '1' }",
        'if [stuck] mistake again',
        "  example { attempt: '2', previous: 'twice' }",
        '  use check',
        '  go back',
        'else if [twice] attempt.isEqual(2)',
        "  example { attempt: '2' }",
        '  if previous is sign',
        '    say Le signe, puis le double.',
        '  mistake',
        '    description J’ai doublé',
        'else if [sign] mistake is twice || attempt.isEqual(-1)',
        "  example { attempt: '-1' }",
        '  mistake',
        '    description Je me suis trompé·e de signe',
        'else',
        '  go back',
      ]),
    )
    expect(code).toContain(
      "{ name: 'stuck', when: (scope) => ((scope.previous.mistake && !!scope.mistake)), steps: (b) => b.when('mistake', (scope) => (scope.mistake)).use(check, () => ({})).goBack(), ",
    )
    expect(code).toContain("scope.previous.is('sign')")
    expect(code).toContain("scope.mistake?.name === 'twice'")
    expect(code).toContain("examples: [{ attempt: '2', previous: 'twice' }, ]")
  })

  test('an example with only an answer takes the given data; one that writes data writes all of it', () => {
    const code = compile(
      step([
        "exampleData { a: '3', b: '4' }",
        "accept { attempt: '1.0' }",
        "accept { a: '1', attempt: '1' }",
      ]),
    )
    expect(code).toContain(
      "accept: [{ a: '3', b: '4', attempt: '1.0', }, { a: '1', attempt: '1' }, ]",
    )
  })
})

test('refuses a value that nothing reads, or has TypeScript check that the helper of a mistake does', () => {
  const compile = (lines: string[]) =>
    compileStep(
      [
        'step S',
        '  data D',
        "  inputs { y: 'exact' }",
        '  expected = 2',
        '  prompt',
        '    attempt [y]',
        '  grade y.isEqual(expected)',
        '  feedback',
        '    from = 1',
        ...lines,
        '    go back',
        '',
      ].join('\n'),
      'S.step',
    ).code
  expect(() => compile(['    say Non.'])).toThrow('`from` is read by nothing: remove it')
  expect(compile(['    say Non, pas #from.'])).not.toContain('$checkRead(')
  expect(() => compile(['    use explanation'])).toThrow('`from` is read by nothing: remove it')
  expect(compile(['    use explanation { from }'])).not.toContain('$checkRead(')
})

describe('Python exercises', () => {
  const compile = (lines: string[], lang?: string) =>
    compileStep([...lines, ''].join('\n'), 'S.step', undefined, lang).code
  const exercise = (lines: string[]) => [
    "import { PythonCode } from '@learning/exercises/python/Code'",
    'exercise Fib from PythonCode',
    '  id fib',
    '  skill algorithms/recursion',
    '  reference',
    '    def fib(n):',
    '        return 1 if n < 2 else fib(n - 1) + fib(n - 2)',
    ...lines,
  ]

  test('an exercise is the component a page shows, its id and skill as they were saved', () => {
    const code = compile(exercise(['  check Les petits cas', '    fib(0)']))
    expect(code).toContain(
      'export const Fib = () => {\nreturn (\n<PythonCode\nid={"fib"}\nskill={"algorithms/recursion"}',
    )
  })

  test("calls of the student's function are compared with the model's, written in Python or taken from the page", () => {
    const code = compile(
      exercise([
        '  check Les petits cas',
        '    fib(0)',
        '    fib(#{2 + 1})',
        '    fib with sizes[0]',
      ]),
    )
    expect(code).toContain(
      "expect.function('fib').toBehaveLike($model, [`fib(0)`, `fib(${2 + 1})`, [sizes[0]], ])",
    )
  })

  test('each check reads as what it asks, and a wrong answer it knows names its mistake', () => {
    const code = compile(
      exercise([
        '  check fib(2) vaut 2',
        '    fib(2) returns 2',
        '  check Affiche 21',
        '    shows 21',
        '    mistake Tu affiches fib(7) au lieu de fib(8).',
        '      13',
        '  check Sans `min`',
        "    code doesn't call min",
      ]),
    )
    expect(code).toContain('[`fib(2) vaut 2`]: expect.with(`fib(2)`).toReturn(2),')
    expect(code).toContain(
      '[`Affiche 21`]: expect.toShow(21, { mistakes: {\n[`Tu affiches fib(7) au lieu de fib(8).`]: 13,\n} }),',
    )
    expect(code).toContain('[`Sans \\`min\\``]: code.not.toCall(`min`),')
  })

  test('a mistake read in the code is said when its condition holds', () => {
    const code = compile(
      exercise([
        '  check C',
        '    fib(0)',
        '  mistake Tu utilises une boucle.',
        '    when code matches /for /',
      ]),
    )
    expect(code).toContain(
      'mistakes={(code) => ({\n[`Tu utilises une boucle.`]: code.toMatch(/for /),\n})}',
    )
  })

  test('Python keeps its own #, #{…} inserts a value, and \\#{ writes it as it is', () => {
    const code = compile(
      exercise([
        '  check C',
        '    fib(0)',
        '  solution',
        '    def fib(n):',
        '        # \\#{n} #{n}',
        '        return 1',
      ]),
    )
    expect(code).toContain('solution={{ code: `def fib(n):\n    # #{n} ${n}\n    return 1` }}')
  })

  test('a step leaves its model answer to the page, which gives its data', () => {
    expect(() =>
      compile([
        "import { PythonCode } from '@learning/exercises/python/Code'",
        'step S from PythonCode',
        '  data D',
        '  solution',
        '    pass',
      ]),
    ).toThrow(
      'A step is the same exercise on other data: write its model answer on the page, with its data',
    )
  })

  describe('that a step asks on data of its own', () => {
    const python = (lines: string[]) =>
      compile([
        "import { PythonCode } from '@learning/exercises/python/Code'",
        'step Power from PythonCode',
        '  data { base: number, n: number }',
        '  prompt',
        '    Calculez.',
        ...lines,
      ])

    test('gives the programs its tests try, each with the data it completes', () => {
      const code = python([
        '  exampleData { base: 4, n: 3 }',
        '  accept 4 ** 3',
        '  accept { n: 2 }',
        '    x = 4',
        '    x ** 2',
        '  refuse 4 * 3',
      ])
      expect(code).toContain(
        'accept: [{ base: 4, n: 3, code: `4 ** 3` }, { base: 4, n: 2, code: `x = 4\nx ** 2` }, ]',
      )
      expect(code).toContain('refuse: [{ base: 4, n: 3, code: `4 * 3` }, ]')
    })

    test('gives below a mistake a program that makes it, and what the coach says then, for each value it is repeated for', () => {
      const code = python([
        '  each k in [1, n]',
        '    mistake Pas #k.',
        '      when code matches /x/',
        '      example x',
        '  exampleData { base: 4, n: 3 }',
      ])
      expect(code).toContain(
        'mistakes: [{ example: { base: 4, n: 3, code: `x` }, names: (scope) =>',
      )
      expect(code).toContain('([1, scope.n]).flatMap((k) => ((scope) => [`Pas ${scope.k}.`])')
    })

    test('refuses data that no example takes, and examples beside a feedback, which has its own', () => {
      expect(() => python(['  exampleData { base: 4, n: 3 }'])).toThrow(
        'No example takes this data',
      )
      expect(() => python(['  accept 4', '  feedback', '    move on'])).toThrow(
        'Write `accept` under `feedback`',
      )
    })

    test('plots a function given as one value as it is, which the CAS may still be computing', () => {
      expect(python(['  check C', '    plots #{base} on [0, 1]'])).toContain(
        'expect.matplotlib.plot(scope.base, 0, 1',
      )
    })

    test('shows after the answer a text that reads what the step computes', () => {
      const code = python(['  power = base ** n', '  next', '    Il vaut #power.'])
      expect(code.slice(code.indexOf('children:'))).toContain('Il vaut {scope.power}.')
    })

    test('lists in its question what is asked, once for each value', () => {
      const code = compile([
        "import { PythonCode } from '@learning/exercises/python/Code'",
        'step Plot from PythonCode',
        '  data { orders: number[] }',
        '  prompt',
        '    Tracez',
        '    - la fonction',
        '    each m in orders',
        "      - le polynôme d'ordre #m",
      ])
      expect(code).toContain('<p>Tracez</p>')
      expect(code).toContain('<li>la fonction</li>')
      expect(code).toContain('{(scope.orders).map((m) =>')
      expect(code.match(/<ul/g)).toHaveLength(1)
    })
  })

  test('the lines of a paragraph join with a space, even next to code, and one may start with a tag', () => {
    const code = compile(
      exercise([
        '  check C',
        '    fib(0)',
        '  prompt',
        '    Écrivez `fib(n)`.',
        '    `fib(0)` vaut 1.',
        '',
        '    <em>Note</em>\u00a0: lisez le cours.',
      ]),
    )
    expect(code).toContain(
      "<p>Écrivez <code>fib(n)</code>. <code>fib(0)</code> vaut 1.</p>\n<p><em>Note</em>{'\\u00a0'}: lisez le cours.</p>",
    )
  })

  test('a course in English is spared the French typography', () => {
    const prompt = ['  check C', '    fib(0)', '  prompt', '    **Example**: `fib(3)` is 3.']
    expect(() => compile(exercise(prompt))).toThrow('Put a no-break space (U+00A0) before “:”')
    expect(compile(exercise(prompt), 'en')).toContain(
      '<p><strong>Example</strong>: <code>fib(3)</code> is 3.</p>',
    )
  })
})

describe('findLang', () => {
  const root = join(import.meta.dir, '../..')
  test("reads a course's language from its layout, French when it gives none", () => {
    expect(findLang(join(root, 'content/SA4T/exam/_greedy.step'))).toBe('en')
    expect(findLang(join(root, 'content/MN1M/01-python/_review.step'))).toBe('fr')
  })
})

describe('the name a step gives its data', () => {
  const compile = (lines: string[], data = 'data D as triangle') =>
    compileStep(
      [
        'step S',
        `  ${data}`,
        "  inputs { y: 'exact' }",
        '  prompt',
        '    attempt [y]',
        ...lines.map((line) => `  ${line}`),
        '',
      ].join('\n'),
      'S.step',
    ).code

  test('reads the whole scope, and is checked against its names', () => {
    const code = compile(['grade y.isEqual(area(triangle))'])
    expect(code).toContain('schema: { data: D, ')
    expect(code).toContain('return (scope.y.isEqual(scope.area(scope))')
    expect(code).toContain("$checkAlias<typeof scope>()('triangle')")
  })

  test('refuses a value of the step named so, which it would hide', () => {
    expect(() => compile(['triangle = 1', 'grade y.isEqual(triangle)'])).toThrow(
      'the name the step gives its data',
    )
  })
})

describe('the mistakes a diagnosis lists', () => {
  test('give what the diagnosis says of them to their texts and their steps', () => {
    const code = compileStep(
      [
        'step S',
        '  data D',
        "  inputs { y: 'exact' }",
        '  prompt',
        '    attempt [y]',
        '  grade y.isEqual(1)',
        '  feedback',
        '    answer { y: 1 }',
        '    with { part, factor: times } from diagnose(y)',
        '      case sign',
        "        example { y: '-1' }",
        '        say Regarde $#part$.',
        '        use explanation',
        '        mistake',
        '          description Le signe de $#part$',
        '    else',
        '      go back',
        '',
      ].join('\n'),
      'S.step',
    ).code
    expect(code).toContain(".answered('$diagnosis', (scope) => {\nconst $diagnosis = ")
    expect(code).toContain(
      "{ name: 'sign', possible: (scope) => !!$findMistake(scope.$diagnosis, 'sign'), when: (scope) => !!$findMistake(scope.$diagnosis, 'sign')?.made, ",
    )
    expect(code).toContain(
      "$flatScope($pickData(scope.$diagnosis, 'sign', { part: 'part', times: 'factor', }), scope)",
    )
    expect(code).toContain(
      "b.withValues((scope) => ($pickData(scope.$diagnosis, 'sign', { part: 'part', times: 'factor', }))).say(",
    )
  })

  test('names their data whole, without braces', () => {
    const code = feedback([
      'with total from diagnose(attempt)',
      '  case sign',
      '    mistake',
      '      description Vois $#total$',
      'else',
      '  go back',
    ])
    expect(code).toContain("{ total: $findMistake(scope.$diagnosis, 'sign')!.data }")
  })

  test('is diagnosed once for all the mistakes below a `with`, and apart for those of another', () => {
    const code = feedback([
      ...[
        'with diagnose(attempt)',
        '  case sign',
        '    mistake',
        '      description Un',
        '  case two',
        '    mistake',
        '      description Deux',
      ],
      ...[
        'with diagnoseOther(attempt)',
        '  case three',
        '    mistake',
        '      description Trois',
        'else',
        '  go back',
      ],
    ])
    expect(code.match(/diagnose\(scope\.attempt\)/g)).toHaveLength(1)
    expect(code).toContain("$findMistake(scope.$diagnosis, 'two')")
    expect(code).toContain("$findMistake(scope.$diagnosis1, 'three')")
  })

  const feedback = (lines: string[]) =>
    compileStep(
      [
        'step S',
        '  prompt',
        '    Combien\u202f?',
        '  grade attempt == 1',
        '  feedback',
        '    answer { attempt: 1 }',
        ...lines.map((line) => `    ${line}`),
        '',
      ].join('\n'),
      'S.step',
    ).code

  test('follows the branches above it when each closes, and starts others otherwise', () => {
    const below = [
      'with diagnose(attempt)',
      '  case sign',
      '    mistake',
      '      description Non',
      'else',
      '  go back',
    ]
    const closed = feedback(['if [zero] attempt == 0', '  go back', ...below])
    expect(closed).toContain(".cases([{ name: 'zero'")
    const open = feedback(['if [zero] attempt == 0', '  say Zéro.', ...below])
    expect(open).toContain('.choose([')
    expect(open.indexOf(".cases([{ name: 'sign'")).toBeGreaterThan(-1)
  })

  test('may only be commented on, without being one of those the final question offers', () => {
    const code = feedback([
      ...['if [zero] attempt == 0', '  mistake', '    description Zéro'],
      ...['with diagnose(attempt)', '  case near', '    say Presque.', '    go back'],
      ...['else', '  go back'],
    ])
    expect(code).toContain(
      "{ name: 'near', when: (scope) => !!$findMistake(scope.$diagnosis, 'near')?.made, ",
    )
    expect(code).not.toContain('possible:')
  })

  test.each([
    [['if [sign] from diagnosis gives part', '  mistake'], 'with { part } from diagnose(…)'],
    [['mistake sign if attempt == -1', '  say Non.'], 'write `if [name] condition`'],
    [
      ['if [zero] attempt == 0', '  go back', 'else mistake sign if attempt == -1', '  say Non.'],
      'write `if [name] condition`',
    ],
    [['with diagnose(attempt)', '  mistake sign', '    say Non.'], '`with` holds cases only'],
    [['with diagnose(attempt)', '  say Non.'], '`with` holds cases only'],
    [['with diagnose(attempt)'], 'Write each case below it'],
    [['case sign', '  say Non.', '  mistake'], 'A `case` goes below `with diagnose(…)`'],
    [['with part diagnosis', '  case sign', '    go back'], 'Write `with diagnose(…)`'],
    [['with part, factor from diagnose(attempt)', '  case sign'], 'Write `with diagnose(…)`'],
    [['with { a: { b } } from f(attempt)', '  case sign'], 'Write `with diagnose(…)`'],
    [['with { a.b } from f(attempt)', '  case sign'], 'write fields of the data'],
    [['with {} from f(attempt)', '  case sign'], 'Name a field'],
    [
      ['if [sign] attempt == -1', '  say Non.', '  description Le signe', '  mistake'],
      '`description` goes below `mistake`',
    ],
    [
      ['if [sign] attempt == -1', '  mistake', '    description Le signe', '    say Non.'],
      'Below `mistake` go its `description` and its `tip` only',
    ],
  ])('%j is told what to write instead', (lines, message) => {
    expect(() => feedback([...lines, 'else', '  go back'])).toThrow(message)
  })
})

describe('helpers', () => {
  const source = [
    'step S',
    '  data D',
    "  inputs { y: 'exact' }",
    '  prompt',
    '    attempt [y]',
    '  grade y.isEqual(half(2))',
    '',
    'helpers',
    '',
    '/** Half of a number. */',
    'export const half = (n: number) => n / 2',
    'const D = { x: "exact" } as const',
    '',
  ].join('\n')

  test('are copied as written, before the steps, which read their constants as the module loads', () => {
    const { code } = compileStep(source, 'S.step')
    const helpers = code.indexOf('export const half')
    expect(helpers).toBeGreaterThan(-1)
    expect(helpers).toBeLessThan(code.indexOf('export const S'))
    expect(code).not.toMatch(/^helpers$/m)
    // A helper is read from the module, not from the step's scope.
    expect(code).toContain('half(2)')
    expect(code).not.toContain('scope.half')
  })

  test('map each character back to the .step file, so that hover and errors land on the helper', () => {
    const out = compileStep(source, 'S.step')
    const mapped = out.createMappings(source).find((mapping) => {
      const at = source.indexOf('export const half')
      return mapping.sourceOffsets[0]! <= at && at < mapping.sourceOffsets[0]! + mapping.lengths[0]!
    })
    expect(mapped).toBeDefined()
    const generated =
      mapped!.generatedOffsets[0]! +
      (source.indexOf('export const half') - mapped!.sourceOffsets[0]!)
    expect(out.code.slice(generated).startsWith('export const half')).toBe(true)
  })
})

describe('correct', () => {
  const compile = (lines: string[]) =>
    compileStep(
      [
        'step S',
        '  data D',
        "  inputs { y: 'exact' }",
        '  doubled = y.multiply(2)',
        '  prompt',
        '    attempt [y]',
        '  grade y.isEqual(1)',
        '  feedback',
        '    wrong = y.subtract(1)',
        "    example { y: '2' }",
        ...lines.map((line) => `    ${line}`),
        '    say Regarde $#wrong$.',
        '    go back',
        '',
      ].join('\n'),
      'S.step',
    ).code

  test('says its text after a right answer, when its if holds', () => {
    const code = compile(['correct', '  if doubled.isEqual(2)', '    say Bravo, $#doubled$.'])
    expect(code).toContain('correct: {')
    expect(code).toContain('when: (scope) => (scope.doubled.isEqual(2))')
  })

  test('refuses a value of the feedback, computed after a wrong answer only', () => {
    expect(() => compile(['correct', '  say Bravo, $#wrong$.'])).toThrow(
      '`wrong` is computed after a wrong answer only',
    )
  })

  test('refuses a correct without say', () => {
    expect(() => compile(['correct', '  if doubled.isEqual(2)'])).toThrow('say')
  })

  test('says and shows several things, in the order they are written', () => {
    const code = compile([
      'correct',
      '  say Bravo\u202f!',
      '  show',
      '    Le double est $#doubled$.',
    ])
    const steps = code.slice(code.indexOf('correct: {'))
    expect(steps).toMatch(
      /^correct: \{ steps: \(f\) => f\.say\([\s\S]*?\)\.show\([\s\S]*scope\.doubled/,
    )
  })

  test('sends a question that follows a right answer to next', () => {
    expect(() => compile(['correct', '  say Bravo\u202f!', '  ask Root { expr: y }'])).toThrow(
      '`next`',
    )
  })
})

describe('the help of a step', () => {
  const compile = (help: string[], values: string[] = [], outside: string[] = []) =>
    compileStep(
      [
        'step S',
        '  data',
        '    f: expr',
        ...values.map((line) => `  ${line}`),
        '  prompt',
        '    Que vaut $#f$\u202f?',
        '  help',
        ...help.map((line) => `    ${line}`),
        '  grade attempt == f',
        ...outside,
        '',
      ].join('\n'),
      'S.step',
    ).code

  test('is steps as a feedback has, which read the data, and never close', () => {
    const code = compile([
      "ask ChooseU { f, technique: 'parts' } as chosen",
      'say Prends $#chosen.u$.',
    ])
    expect(code).toContain(
      "help: $help((h): $HelpSteps => h.ask(ChooseU, (scope) => ({ f: scope.f, technique: 'parts' as const }), 'chosen').say(",
    )
  })

  test('reads the values computed from the data', () => {
    expect(compile(['say Pense à $#half$.'], ['half = f.divide(2)'])).toContain('scope.half')
  })

  test('chooses what to show by the data, and uses the fragments outside the exercise', () => {
    const code = compile(
      ['if f.isPolynomial()', '  use recall { f }', 'else', '  say Lis la table.'],
      [],
      ['', 'fragment recall { f }', '  say Regarde le degré de $#f$.'],
    )
    expect(code).toContain('h.choose([{ when: (scope) => (scope.f.isPolynomial()), ')
  })

  for (const [refused, help, values, message] of [
    ['the answer', ['say Tu as écrit $#attempt$.'], [], "it can't read `attempt`"],
    [
      'a value of the answer',
      ['say Il reste $#rest$.'],
      ['rest = attempt - f'],
      "it can't read `rest`",
    ],
    [
      'the answer before',
      ['if previous is mistake', '  say Encore.'],
      [],
      "it can't read `previous`",
    ],
    ['a closing command', ['say Regarde.', 'go back'], [], 'A help never ends with `go back`'],
    [
      'a mistake in a branch',
      ['if f == 1', '  say Non.', '  mistake'],
      [],
      'never ends with `mistake`',
    ],
    [
      'an example',
      ['if f == 1', '  example { attempt: $1$ }', '  say Non.'],
      [],
      'is about an answer',
    ],
    ['a named branch', ['if [one] f == 1', '  say Non.'], [], "A help's branch has no name"],
    ['the exercise itself', ['ask S { f }'], [], 'asks another one, never itself'],
    ['a value of its own', ['half = f', 'say $#half$.'], [], 'above `prompt`'],
  ] as const)
    test(`refuses ${refused}`, () => {
      expect(() => compile([...help], [...values])).toThrow(message)
    })

  test('refuses a closing command in a fragment it uses', () => {
    expect(() =>
      compile(['use end'], [], ['', 'fragment end', '  if 1 < 2', '    go back']),
    ).toThrow('A help never ends with `go back`')
  })
})
