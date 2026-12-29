import { describe, expect, test } from 'bun:test'
import { mdxToMdast } from 'satteri'
import config from './config'
import { readClasses } from './directives.ts'
import { findStepBlock, readFence, readStepBlock } from './fence.ts'
import { syntaxIssues } from './issues.ts'

/** The issues of a page, parsed by the site's own parser, with the line of each. */
const issues = (source: string) =>
  syntaxIssues(mdxToMdast(source, { features: config.features }) as never).map(
    ({ message, node }) => ({
      message,
      line: (node as { position?: { start: { line: number } } }).position?.start.line,
    }),
  )
const messages = (source: string) => issues(source).map((issue) => issue.message)

describe('readFence', () => {
  test('reads a Python block that runs', () => {
    const fence = readFence(
      'python',
      'run math highlight="1,3-4" manual side',
      'a\nb\nc\nd\n#| hidden\ne',
    )
    expect(fence).toEqual({
      runs: true,
      props: {
        lang: 'python',
        children: 'a\nb\nc\nd',
        hidden: 'e',
        run: true,
        math: true,
        highlight: [1, 3, 4],
        mode: 'manual',
        layout: 'side',
      },
      issues: [],
    })
  })

  test("reads a framework's component", () => {
    expect(readFence('tsx', 'framework="react" root="Compteur" side', 'x')).toEqual({
      runs: true,
      props: {
        lang: 'tsx',
        children: 'x',
        run: true,
        framework: 'react',
        root: 'Compteur',
        highlight: [],
        mode: 'automatic',
        layout: 'side',
      },
      issues: [],
    })
  })

  test('highlights code that does not run', () => {
    expect(readFence('python', null, 'x')).toEqual({ runs: false, props: {}, issues: [] })
    expect(readFence(undefined, undefined, 'x').issues).toEqual([])
  })

  test.each([
    ['python', 'rnu', '`rnu` is not an option of a code block in `python`'],
    ['python', 'run run', '`run` is given twice'],
    ['python', 'run math="yes"', '`math` is a word, without a value'],
    ['python', 'run highlight', '`highlight` takes a value'],
    ['python', 'run highlight="3"', '`highlight` lists lines between 1 and 2'],
    ['python', 'run highlight="2-1"', '`highlight` lists lines between 1 and 2'],
    ['python', 'run highlight="a"', '`highlight` lists lines between 1 and 2'],
    ['python', 'math', '`math` only applies to a block that runs, with `run`'],
    ['python', 'run highlight=1', "Can't read `=1`"],
    ['py', 'run', 'Write `python run`'],
    ['tsx', 'run', 'A JavaScript block runs with `framework="solid"`'],
    ['tsx', 'framework="vue"', '`framework` is "solid" or "react"'],
    ['tsx', 'side', '`side` only applies to a block that runs, with `framework="…"`'],
    ['bash', 'run', 'a code block in `bash`, which takes none'],
    ['mdx', 'run', '`run` is not an option of a code block in `mdx`: it takes `playground`'],
  ])('%s %s', (lang, meta, message) => {
    expect(readFence(lang, meta, 'a\nb').issues.join('\n')).toContain(message)
  })

  test('refuses `#| hidden` in a block that does not run', () => {
    expect(readFence('python', '', 'a\n#| hidden\nb').issues).toEqual([
      '`#| hidden` only hides lines of a block that runs, `python run`: here it is shown',
    ])
  })
})

describe('syntaxIssues', () => {
  test('accepts what the site knows', () => {
    const page = [
      ':::example[Un titre]',
      '```python run highlight="1"',
      'print(1)',
      '```',
      ':::',
      '',
      ':::steps',
      '',
      '1. a',
      '2. b',
      '',
      ':::',
      '',
      ':::::deck[title="Cours" id="a"]',
      '',
      '## Slide',
      '',
      '::::columns',
      ':::column',
      'A',
      ':::',
      ':::column',
      'B',
      ':::',
      '::::',
      '',
      ':::notes',
      'Notes',
      ':::',
      '',
      ':::::',
      '',
      ':::::deck[id="b"]',
      '',
      ':::::',
      '',
      'Un lien vers http://localhost\\:3000 et a\\:b.',
    ].join('\n')
    expect(issues(page)).toEqual([])
  })

  test('reports a code block where it is', () => {
    const [issue, ...others] = issues('Texte\n\n```python rnu\nx\n```')
    expect(others).toEqual([])
    expect(issue?.message).toContain('`rnu` is not an option')
    expect(issue?.line).toBe(3)
  })

  test('reports a box the site does not know', () => {
    expect(messages(':::exercice\nA\n:::')).toEqual([
      expect.stringContaining('`:::exercice` is not a box the site knows') as unknown as string,
    ])
  })

  test('reports a colon read as a directive', () => {
    expect(messages('Le ratio a:b.')).toEqual([
      expect.stringContaining('`:b` is read as a directive') as unknown as string,
    ])
    expect(messages('::leaf')).toEqual([
      expect.stringContaining('`::leaf` is read as a directive') as unknown as string,
    ])
  })

  test('reports steps without a numbered list', () => {
    expect(messages(':::steps\n- a\n- b\n:::')).toEqual([
      '`:::steps` starts with a numbered list, `1. …`, whose items it shows one by one',
    ])
  })

  test('reports titles and attributes that show nothing', () => {
    expect(messages(':::steps[Titre]\n\n1. a\n\n:::')).toEqual([
      '`:::steps` shows no title: remove its brackets',
    ])
    expect(messages(':::example{.wide}\nA\n:::')).toEqual([
      '`:::example` takes no attributes in braces',
    ])
  })

  test("reads a div's brackets as classes, not as a title or directives", () => {
    expect(messages(':::div[mx-auto lg:grid md:w-1/2]\nA\n:::')).toEqual([])
    expect(messages(':::div\nA\n:::')).toEqual([
      '`:::div` takes Tailwind classes in brackets, as `:::div[mx-auto]`',
    ])
    expect(messages(':::div{.mx-auto}\nA\n:::')).toEqual([
      "Write a `:::div`'s classes in brackets, as `:::div[mx-auto]`, not in braces",
    ])
  })

  test("reports stars in a div's brackets, which Prettier escapes out of Tailwind's sight", () => {
    for (const written of ['*:p-2', '\\*:p-2', 'grid **:mt-2']) {
      expect(messages(`:::div[${written}]\nA\n:::`)).toEqual([
        expect.stringContaining('as `[&>*]:` and `[&_*]:`') as unknown as string,
      ])
    }
    expect(messages(':::div[[&>*]:p-2 [&_*]:mt-2]\nA\n:::')).toEqual([])
  })

  test('reads the classes of a div without Markdown escapes', () => {
    expect(readClasses(' [&\\_p]:mt-2\n  lg:grid ')).toBe('[&_p]:mt-2 lg:grid')
  })

  test("reports a deck's directives out of a deck", () => {
    expect(messages(':::notes\nA\n:::')).toEqual([
      expect.stringContaining(
        "`:::notes` only means something in a deck's slide",
      ) as unknown as string,
    ])
    expect(messages(':::::deck\n\n:::column\nA\n:::\n\n:::::')).toEqual([
      '`:::column` only means something directly in a `::::columns`',
    ])
    expect(messages(':::::deck\n\n:::example\n:::notes\nA\n:::\n:::\n\n:::::')).toEqual([
      expect.stringContaining(
        "`:::notes` only means something in a deck's slide",
      ) as unknown as string,
    ])
  })

  test("reports what the pipeline refuses in a deck's brackets", () => {
    expect(messages(':::::deck[titel="A"]\n\n:::::')).toEqual([
      expect.stringContaining('Unexpected `titel="A"`') as unknown as string,
    ])
    expect(messages(':::::deck{title="A"}\n\n:::::')).toEqual([
      'Write a deck\'s title slide in brackets, as `:::::deck[title="…"]`, not in braces',
    ])
  })

  test('reports a stack inside a section, which is one already', () => {
    expect(messages(':::::deck\n\n# Un\n\n<Deck.Stack></Deck.Stack>\n\n:::::')).toEqual([
      'A section is already a stack: `<Deck.Stack>` can only come before the first `#`',
    ])
    expect(messages(':::::deck\n\n<Deck.Stack></Deck.Stack>\n\n# Un\n\n:::::')).toEqual([])
  })

  test('reports decks that share an id', () => {
    expect(messages(':::::deck\n\n:::::\n\n:::::deck\n\n:::::')).toEqual([
      expect.stringContaining('its own `id="…"`') as unknown as string,
    ])
    expect(messages(':::::deck[id="a"]\n\n:::::\n\n:::::deck[id="a"]\n\n:::::')).toEqual([
      'Another deck of this page has the id "a"',
    ])
  })
})

describe('a step block', () => {
  test('shows the step its fence names, saved under its id, or its name in kebab case', () => {
    expect(readFence('step', 'SineDerivative', 'prompt\n  Dérive.').step).toEqual({
      name: 'SineDerivative',
      id: 'sine-derivative',
    })
    expect(readFence('step', 'Sine id="derivee"', 'prompt').step).toEqual({
      name: 'Sine',
      id: 'derivee',
    })
    expect(readFence('step', 'Quadruple from Double', 'data\n  n: number').step).toEqual({
      name: 'Quadruple',
      id: 'quadruple',
    })
    expect(readFence('step', 'example', 'step Shown').step).toBeUndefined()
  })

  test('is refused without a name on its fence, with a step line of its own, or indented in a list', () => {
    expect(messages('```step\nprompt\n```\n')).toEqual([
      'A `step` block names the step the page shows there, ```` ```step SineDerivative ````, its clauses below from the first column: write `step example` to show code instead',
    ])
    expect(messages('```step A\nstep A\n  prompt\n```\n')).toEqual([
      'The fence names the step: write its clauses from the first column, without a `step A` line',
    ])
    expect(issues('- Item\n\n  ```step A\n  prompt\n  ```\n')).toEqual([
      {
        message:
          "Write a `step` block from the first column, outside lists: indented, its lines no longer read as a step's",
        line: 3,
      },
    ])
  })

  test('declares below its clauses the steps its step asks, as a .step file does', () => {
    expect(
      messages(
        '```step A\nprompt\n  Combien\u202f?\n\nstep Inner\n  prompt\n    Et ici\u202f?\n```\n',
      ),
    ).toEqual([])
  })

  test('is an exercise of a sequence, or of a box, written from the first column', () => {
    expect(messages('<Sequence id="d">\n\n```step A\nprompt\n```\n\n</Sequence>\n')).toEqual([])
    expect(messages(':::exercise\n```step A\nprompt\n```\n:::\n')).toEqual([])
  })

  test("is told that a sequence saves its answers under the sequence's id, not the block's", () => {
    expect(issues('<Sequence id="d">\n\n```step A id="a"\nprompt\n```\n\n</Sequence>\n')).toEqual([
      {
        message:
          "A sequence saves the answers of its exercises under its own `id`, by position: remove the block's",
        line: 3,
      },
    ])
  })
})

describe('an exercise block', () => {
  test('shows the exercise its fence names, written once with its props, saved under its id', () => {
    expect(readFence('exercise', 'ZeroToTen from PythonCode', 'prompt\n  Créez.').step).toEqual({
      name: 'ZeroToTen',
      id: 'zero-to-ten',
    })
    expect(readFence('exercise', 'Zero from PythonCode id="zero"', 'prompt').step).toEqual({
      name: 'Zero',
      id: 'zero',
    })
    expect(
      messages(
        '<Sequence id="d">\n\n```exercise A from PythonCode\nprompt\n  Ici.\n```\n\n</Sequence>\n',
      ),
    ).toEqual([])
  })

  test('is refused without the step it is, or with an exercise line of its own', () => {
    expect(messages('```exercise A\nprompt\n```\n')).toEqual([
      'An `exercise` block names its exercise and the step it is, ```` ```exercise ZeroToTen from PythonCode ````, its props below from the first column',
    ])
    expect(
      messages('```exercise A from PythonCode\nexercise A from PythonCode\n  prompt\n```\n'),
    ).toEqual([
      'The fence names the exercise: write its props from the first column, without an `exercise A` line',
    ])
  })
})

describe('a sequence block', () => {
  test('shows the sequence its id names, as its component', () => {
    expect(readFence('sequence', 'python-as-calculator', 'Square').step).toEqual({
      name: 'PythonAsCalculatorSequence',
      id: 'python-as-calculator',
      sequence: true,
    })
    expect(readFence('sequence', 'IA1M-session-1', 'Square').step?.name).toBe(
      'IA1MSession1Sequence',
    )
  })

  test('is refused without its id, or inside a sequence', () => {
    expect(messages('```sequence\nSquare\n```\n')).toEqual([
      'A `sequence` block gives its id after the language, ```` ```sequence python-as-calculator ````, its exercises below from the first column',
    ])
    expect(messages('<Sequence id="d">\n\n```sequence e\nSquare\n```\n\n</Sequence>\n')).toEqual([
      'A `sequence` block is a sequence of its own: write it outside the `<Sequence>`, or its exercises inside it',
    ])
  })
})

test("finds the step block, example or not, around a place of the page, for an editor's help there", () => {
  const page = '# A\n\n```step A\nprompt\n  Combien ?\n```\n\nText\n'
  const block = findStepBlock(page, page.indexOf('prompt'))!
  expect(page.slice(block.codeStart, block.codeEnd)).toBe('prompt\n  Combien ?')
  expect(findStepBlock(page, page.indexOf('Text'))).toBeUndefined()
  const read = readStepBlock(page, page.indexOf('prompt'))!
  expect(read).toHaveLength(page.length)
  expect(read.trim()).toBe('```step A\nprompt\n  Combien ?\n```')
})
