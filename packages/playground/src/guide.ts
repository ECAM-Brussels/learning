import { keywords } from '@learning/step/keywords'
import { dedent } from 'es-toolkit/string'
import { allowed } from './components'
import { starterStep } from './starter'
import type { StepFile } from './tree'

/** A page that an assistant learns the language from, with the `.step` files it imports. */
type GuideExample = { about: string; source: string; files?: StepFile[] }

/** Each compiles without a mistake (`guide.test.ts`), nor one that TypeScript sees (`examples.test.ts`). */
export const guideExamples: GuideExample[] = [
  {
    about:
      'A page: text, a formula, a box, an existing exercise, a series of them and a multiple choice.',
    source: dedent /* mdx */ `
      # Factoriser un trinôme

      Un trinôme dont on connaît les racines $x_1$ et $x_2$ se factorise${'\u00a0'}:

      $$
      ax^2 + bx + c = a(x - x_1)(x - x_2)
      $$

      :::example[Un trinôme]
      $x^2 - 5x + 6$ a pour racines $2$ et $3$, donc $x^2 - 5x + 6 = (x - 2)(x - 3)$.
      :::

      <Factor id="premier-trinome" expr="x^2 - 7x + 12" />

      <Sequence id="serie">
        <Factor expr="x^2 - 9" />
        <Factor expr="x^2 + 6x + 9" />
      </Sequence>

      ${'```'}exercise NumberOfRoots from MultipleChoice
      prompt
        Combien de racines réelles $x^2 + 1$ a-t-il${'\u202f'}?
      choices { none: 'Aucune', one: 'Une', two: 'Deux' }
      answer 'none'
      ${'```'}
    `,
  },
  {
    about:
      'An exercise written in its page, with data, its frequent mistakes, and another exercise asked as help.',
    source: dedent /* mdx */ `
      # La longueur d'un segment

      ${'```'}step Length
      data
        a: exact = 2
        b: exact = 5
      inputs
        attempt: exact

      expected = (b - a).abs()

      prompt
        Sur une droite graduée, $A$ est en $#a$ et $B$ en $#b$.
        Calcule la longueur $AB$.
        attempt $AB =$ [attempt]

      help
        say Compte les graduations de $A$ à $B$.

      grade attempt == expected

      feedback
        answer { attempt: expected }

        if [reversed] attempt == a - b
          example { attempt: $-3$ }
          say Une longueur peut-elle être négative${'\u202f'}?
          mistake
            description J'ai soustrait dans le mauvais ordre
            tip Soustrais la plus petite valeur de la plus grande.

        else if [added] attempt == a + b
          example { attempt: $7$ }
          say La somme mesure autre chose${'\u00a0'}: regarde d'abord un cas plus simple.
          ask Distance { a: 0, b } as distance
          say De $0$ à $B$, il y a $#distance.attempt$${'\u00a0'}: que faut-il retirer pour partir de $A$${'\u202f'}?
          go back

        else [other]
          example { attempt: $10$ }
          say Place $A$ et $B$ sur une droite, et compte les graduations entre les deux.
          go back

        correct
          say Bravo${'\u202f'}!
          show $$AB = \\left|#b - #a\\right| = #expected$$

      step Distance
        data
          a: exact
          b: exact
        inputs
          attempt: exact
        prompt
          Quelle est la distance entre $#a$ et $#b$${'\u202f'}?
          attempt [attempt]
        grade attempt == b - a or attempt == a - b
        feedback
          example { a: 0, b: 5, attempt: $4$ }
          say Compte les graduations entre les deux.
          go back
      ${'```'}
    `,
  },
  {
    about:
      'An exercise in a file of its own, `FactorQuadratic.step`, which the page imports and gives its data.',
    source: dedent /* mdx */ `
      import { FactorQuadratic } from './FactorQuadratic.step'

      # Factoriser

      <FactorQuadratic id="factorisation" expr="x^2 - 5x + 6" />
    `,
    files: [{ name: 'FactorQuadratic.step', source: starterStep }],
  },
]

/** The keywords the playground has a use for: neither Python's, which it only shows, nor what a course's files save. */
const listKeywords = () => {
  const courseOnly = new Set(['name', 'skill', 'migration', 'prop'])
  const seen = new Set<string>()
  return keywords.filter((keyword) => {
    if (courseOnly.has(keyword.name)) return false
    if (['python', 'pythonStep', 'sequence'].includes(keyword.example)) return false
    // A keyword whose meaning is the same in two places is told once.
    const key = `${keyword.name} ${['if', 'else', 'say', 'show'].includes(keyword.name) ? '' : keyword.in.join()}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

const fence = (language: string, code: string) => `\`\`\`\`${language}\n${code.trim()}\n\`\`\`\``

const writeExample = ({ about, source, files = [] }: GuideExample) =>
  [
    `### ${about}`,
    fence('mdx', source),
    ...files.map((file) => `\`${file.name}\`:\n\n${fence('step', file.source)}`),
  ].join('\n\n')

/** A snippet as it reads once inserted, its placeholders filled. */
const fill = (snippet: string) =>
  snippet
    .replace(/(?<!\\)\$\{\d+:([^}]*)\}/g, '$1')
    .replace(/(?<!\\)\$\d+/g, '')
    .replaceAll('\\$', '$')
    .replaceAll('\\\\', '\\')
    .trim()

/**
 * How to write a page and its exercises, for an assistant that has never seen the language:
 * the site serves it at `/llms.txt`, which `guide.test.ts` writes, and « Demander à une IA » copies it.
 * What follows from the code, the keywords and the components, is read from it.
 */
export const writeGuide = () =>
  `${dedent /* markdown */ `
    # How to write a page of the ECAM learning platform

    A page is written in MDX: Markdown, with components. Exercises are written in \`.step\`, a small language of this platform that you don't know: use only what this guide shows, and don't guess from other languages.

    ## Pages

    - Formulas are LaTeX between dollars, \`$x^2$\`, or alone between two lines of \`$$\`.
    - A box is \`:::definition[Title]\` … \`:::\`. Its kinds: definition, theorem, example, method, remark, warning, tip, question, info.
    - \`:::steps\` around a numbered list shows its items one at a time.
    - An exercise is a component, \`<Factor id="…" expr="x^2 - 1" />\`. Each has an \`id\` unique in its page, but inside \`<Sequence id="…">\` only the sequence has one.
    - Outside code, \`{\` and \`<\` start code: write \`\\{\` and \`\\<\` for the characters.
    - Values computed by the page: \`export const f = expr('x^3 - 3x')\` on a line of its own, then \`{tex\`f'(x) = \${f.diff()}\`}\`.
    - Nothing else can be imported than the page's own \`.step\` files: the components below need no import. Python code is shown but doesn't run.

    ## Exercises

    An exercise is written in its page, as a block \`\`\` \`\`\`step Name \`\`\`, its clauses starting at the first column, or in a file \`Name.step\`, where \`step Name\` is the first line and its clauses are indented by two spaces. Indentation matters, as in Python. A page shows a block where it is, and a file's exercise with \`<Name id="…" />\`.

    - **Data and answers** have a kind: \`expr\`, \`polynomial\`, \`exact\` (a number in exact form), \`number\`, \`vector\`, \`point\`, \`quantity\` (with its unit), \`formula\` and \`reaction\` (chemistry), \`string\`, \`boolean\`, \`jsx\`, or \`choice\` followed by the options, one per line below, \`coplanar: Les vecteurs sont coplanaires\`.
    - **Values** the exercise computes have a name, \`expected = f.diff()\`, in a paragraph of their own between the data and the question.
    - **In code**, a formula between dollars is a value: \`attempt == $3\\cos(3x)$\`. \`#\` puts a value in it: \`f = $\\sin(#a x)$\`, \`attempt == $\\frac{#c - #b}{#a}$\`. Without \`#\`, \`a\` is the letter. Not in an index, nor in an \`example\` or \`accept\`, which hold what a student types.
    - **In a text**, \`#name\` writes a value, inside a formula too, \`$f(x) = #f$\`, and \`#(a + b)\` a calculation. Put a space before a bracket that multiplies: \`#a (x + 1)\`, since \`#a(x + 1)\` is a call.
    - Data of kind \`expr\`, \`exact\`, \`polynomial\` compute exactly and have the operations below. Data of kind \`number\` are JavaScript numbers, approximate and without these operations: \`Math.abs(b - a)\`. Prefer \`exact\`.
    - **Compare** with \`==\`, \`!=\`, \`<\`, \`<=\`, \`>\`, \`>=\`. \`==\` is mathematical equality: \`2x + 2 == 2(x + 1)\` holds. To ask for a form as well, add it: \`attempt == f and attempt.isExpanded()\`. Never write \`===\`, \`.isEqual\`, \`&&\`, \`||\` or \`!\`.
    - **Tolerance**: \`attempt == expected ± 0.01\`, or \`± 1%\`. For a rounded answer, \`attempt.isRoundingOf(expected, 2)\`.
    - **Calculate** with \`+\`, \`-\`, \`*\`, \`/\`, \`**\`, and \`@\` for the dot product. Combine conditions with \`and\`, \`or\`, \`not\`.
    - **Choices and missing values** read \`attempt is coplanar\`, \`attempt is not coplanar\`, \`figure is missing\`. In one line: \`grade attempt is coplanar if det == 0 else notCoplanar\`.
    - **Quantities** are written with their unit, \`9.81 m/s^2\`, without quotes or dollars, in an \`example\` too: \`example { attempt: 22 m }\`.
    - **Decimal answers** need the kind \`expr\`: \`exact\` refuses \`44.3\`.
    - **Operations of an expression**: expand, factor, simplify, subs({ x: 2 }), solve, roots, degree, diff, integrate, limit, sqrt, abs, N (its decimal value), terms, factors, numerator, denominator, isExpanded, isFactored, isExact, isPolynomial, checkRoot(attempt, variable), steps (the lines of a calculation, to show in \`$$#(f.expand().steps())$$\`). Of a vector: norm, dot, cross.
    - **TypeScript** goes only below a last line \`helpers\`, in a \`.step\` file.

    ### Feedback

    After a wrong answer, the coach plays the steps of \`feedback\`, from the top, and the first branch whose condition holds.

    - Every path ends with one of \`go back\` (the question is asked again), \`move on\` (the page goes on), or \`mistake\`, for a frequent mistake, with its \`description\`, in the student's words, and its \`tip\`.
    - A branch has a name between brackets, \`if [reversed] …\`, and an \`example\` whose answer takes it: it is checked.
    - Every path must end, so finish a chain of branches with \`else [name]\`.
    - \`ask\` names an exercise and always its data between braces, \`ask Distance { a: 0, b }\`, or \`ask Name {}\` for one without data.
    - As soon as a branch ends with \`mistake\`, start \`feedback\` with the right answer, \`answer { attempt: expected }\`, in an exercise made \`from MultipleChoice\` too. Without any \`mistake\`, leave \`answer\` out.
    - \`correct\` holds \`say\` and \`show\` lines, or a single \`if condition\` with these lines below it: no second \`if\`, no \`else\`. To choose between two texts, put the \`if\` and \`else\` below \`say\`.
    - Good feedback starts from the mistake. It names what is right, asks a question or a simpler exercise (\`ask\`) about what went wrong, and doesn't give the answer.

    ## Keywords of an exercise
  `}

${listKeywords()
  .map((keyword) => `- \`${keyword.name}\` (in ${keyword.in.join(', ')}): ${keyword.summary}`)
  .join('\n')}

## Components of a page

These are the only ones. Each is shown as it is written.

${Object.entries(allowed)
  .filter(([, entry]) => entry.snippet)
  .map(([name, entry]) => `- ${name}: \`\`${fill(entry.snippet).replaceAll(/\s*\n\s*/g, ' ')}\`\``)
  .join('\n')}

## Examples

${guideExamples.map(writeExample).join('\n\n')}
`
