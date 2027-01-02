import { examples, type ExampleName } from './keywordExamples'
import { findHelpers, parseLines, type Line } from './parse'
import { findWords } from './words'

/** The blocks a chain of steps holds, after which `say`, `ask` and `if` are steps of it. */
const chains = ['feedback', 'help', 'each', 'fragment']

/** The clauses whose text, written alone on its line, `if` may choose below it. */
export const texts = ['description', 'tip', 'question', 'say', 'show', 'ask']

/** Where `if` and `else` choose lines: a prompt, a text written below its clause, or another branch; in a chain, steps. */
const choosing = ['prompt', ...texts, 'if', 'else', 'text']

/** Below the `mistake` that ends a feedback's branch, unlike a Python exercise's: what the final question reads. */
export const CLOSING_MISTAKE = 'closing mistake'

/**
 * A keyword of `.step` files, as an editor describes it on hover: the blocks it may be written in (`top` for the file itself),
 * and what it does, for a teacher who neither knows the platform nor programs.
 * The summary speaks of the keyword in general: a name of a particular exercise appears only as an example, `for example, …`.
 * `compiled` is one of those examples (`source`) and the TypeScript the compiler writes for it (`code`), `…` for what it leaves out.
 * `example` names a whole file of `keywordExamples.ts` that uses the keyword and holds `source`:
 * `keywords.test.ts` compiles it, and checks that it compiles to `code`.
 */
export type Keyword = {
  name: string
  in: string[]
  summary: string
  example: ExampleName
  /** The start of the line of the example that uses the keyword, when it isn't the first that does. */
  at?: string
  compiled?: { source: string; code: string }
}

export const keywords: Keyword[] = [
  {
    name: 'step',
    in: ['top'],
    example: 'length',
    summary: `\`step\` starts an exercise. It is followed by the exercise's name, which pages use to show it: for example, \`step Length\` defines an exercise that a page shows with \`<Length … />\`. The lines below it describe the exercise: what the page gives (\`data\`), what the student answers (\`inputs\`), the question (\`prompt\`), the help offered before any answer (\`help\`), how the answer is checked (\`grade\`) and what happens after a wrong answer (\`feedback\`).`,
    compiled: { source: `step Length`, code: `export const Length = $createStep({ … })` },
  },
  {
    name: 'helpers',
    in: ['top'],
    example: 'chains',
    summary: `\`helpers\`, alone on its line, ends the exercises of the file: what follows is TypeScript code that they use, such as a calculation or a figure, which the compiler copies as it is. Hover over one of these functions where an exercise uses it to read what it does.`,
  },
  {
    name: 'fragment',
    in: ['feedback'],
    example: 'chains',
    summary: `\`fragment\`, last in \`feedback\`, is followed by a name and, on the lines below, steps of help that several cases share. A case plays them by writing \`use\` and this name: for example, \`use drawArea\` plays the steps of \`fragment drawArea\`. They read the exercise's values. What changes from one case to another is listed between braces, \`fragment compareSides { side }\`, and given by each: \`use compareSides { side: opposite }\`.`,
    compiled: {
      source: `use drawArea`,
      code: `.use((drawArea) => drawArea.show(…))`,
    },
  },
  {
    name: 'fragment',
    in: ['top'],
    example: 'chains',
    summary: `\`fragment\`, outside the exercises, is followed by a name and, on the lines below, steps of help that several exercises share. Between braces, it lists everything it reads, which each \`use\` gives: for example, \`use checkByDifferentiating { attempt, variable }\` plays the steps of \`fragment checkByDifferentiating { attempt, variable }\`. One that another file uses also has a type: \`fragment eachTerm { terms, variable }: FunctionTerms\`.`,
    compiled: {
      source: `use checkByDifferentiating { attempt, variable }`,
      code: `.useWith((scope) => ({ attempt: scope.attempt, variable: scope.variable }), (checkByDifferentiating) => checkByDifferentiating.say(…).ask(…))`,
    },
  },
  {
    name: 'text',
    in: ['top'],
    example: 'chains',
    summary: `\`text\` is followed by a name and, on the lines below, something the coach says in several places. It is written as a question is: paragraphs apart by an empty line, \`$$…$$\`, \`if\`. Write \`#\` and this name where it is said: for example, the text of \`text checkTip\` is said by \`tip #checkTip\`.`,
    compiled: {
      source: `tip #checkTip`,
      code: `tip: (scope) => <>Dérive ta primitive …</>`,
    },
  },
  {
    name: 'name',
    in: ['step'],
    example: 'length',
    summary: `\`name\` is followed by the exercise's permanent name, saved with every answer, usually the path of its file: for example, \`name math/geometry/Length\`. Never change it: answers saved under the old name would no longer be found.`,
    compiled: { source: `name math/geometry/Length`, code: `name: "math/geometry/Length",` },
  },
  {
    name: 'skill',
    in: ['step'],
    example: 'length',
    summary: `\`skill\` is followed by the skill the exercise practises, from the platform's list of skills: for example, \`skill geometry/distance\`. Every answer counts towards the student's mastery of that skill.`,
    compiled: { source: `skill geometry/distance`, code: `skill: "geometry/distance",` },
  },
  {
    name: 'data',
    in: ['step', 'top'],
    example: 'length',
    summary: `\`data\` lists, one per line below, what a page gives the exercise: a name, then a kind of value. For example, with \`a: number\`, a page writes \`<Length a={1} … />\`, and the exercise reads this number as \`a\`. \`?\` after the name makes the value optional, and \`= …\` after the kind gives the value used when the page leaves it out. An exercise that asks the same question every time leaves \`data\` out. Written outside an exercise, \`data\` is followed by a name, and exercises take back its lines by writing \`...\` and this name.`,
    compiled: { source: `a: number`, code: `a: 'number',` },
  },
  {
    name: 'require',
    in: ['data', 'inputs'],
    example: 'length',
    summary: `\`require\` is followed by a condition, and on the line below by the message shown when it is false. Under \`data\`, it refuses data that makes no sense, and the teacher reads the message; under \`inputs\`, it refuses an answer that can't be graded, and the student reads the message before answering again. For example, \`require a != b\` refuses two equal values.`,
    compiled: {
      source: `require a != b`,
      code: `.require((scope) => ($operators.differs(scope.a, scope.b)), "The two points must be different")`,
    },
  },
  {
    name: 'complete',
    in: ['data'],
    example: 'chains',
    summary: `\`complete\` is followed by the name of a function, written below \`helpers\`, that completes the data a page gives: for example, \`complete simplifyFunction\`.`,
    compiled: { source: `complete simplifyFunction`, code: `.complete(simplifyFunction)` },
  },
  {
    name: 'default',
    in: ['data'],
    example: 'chains',
    summary: `\`default\` gives a value to a line of shared data, taken back with \`...\`, when the page leaves it out: for example, \`default figure = f.isPolynomial()\`.`,
    compiled: {
      source: `default figure = f.isPolynomial()`,
      code: `.default('figure', (scope) => (scope.f.isPolynomial()))`,
    },
  },
  {
    name: 'inputs',
    in: ['step'],
    example: 'length',
    summary: `\`inputs\` lists, one per line below, what the student answers: a name, then the kind of answer. For example, \`attempt: exact\` asks for an exact value, which the exercise reads as \`attempt\`. Name an answer as what the student gave, which may be wrong: \`attempt\` rather than \`length\`. An exercise without \`inputs\` asks for one expression, \`attempt: expr\`, its box below the question unless the prompt places it.`,
    compiled: { source: `attempt: exact`, code: `attempt: $field('exact')` },
  },
  {
    name: 'prompt',
    in: ['step'],
    example: 'length',
    summary: `\`prompt\` is followed, on the lines below, by the question, written as text. \`$…$\` writes a formula, and \`#\` followed by a name writes a value: for example, \`$#a$\`. A line starting with \`attempt\` places the answer boxes.`,
    compiled: { source: `$#a$`, code: `{$tex\`\${scope.a}\`}` },
  },
  {
    name: 'attempt',
    in: ['prompt'],
    example: 'length',
    summary: `\`attempt\`, in a question, starts the line where the student answers: each answer's name, between square brackets, places its box. For example, \`attempt $AB =$ [attempt]\`.`,
    compiled: {
      source: `attempt $AB =$ [attempt]`,
      code: `<$Attempt>{$tex\`AB =\`} {scope.fields.attempt}</$Attempt>`,
    },
  },
  {
    name: 'help',
    in: ['step'],
    example: 'length',
    summary: `\`help\` describes, on the lines below, what the student gets by pressing « Aide » before answering: what the coach says (\`say\`), shows (\`show\`) and asks (\`ask\`), chosen by \`if\`. It reads the data, never the answer, and no command ends it: the question still waits above it. Asking for it counts as a mistake for the mastery of the skill, as it gives part of the answer.`,
    compiled: {
      source: `help`,
      code: `help: $help((h): $HelpSteps => h.say(…`,
    },
  },
  {
    name: 'grade',
    in: ['step'],
    example: 'length',
    summary: `\`grade\` is followed by the condition under which the answer is right. For example, \`grade attempt == expected\` accepts an answer equal to the expected value, however it is written.`,
    compiled: {
      source: `grade attempt == expected`,
      code: `grade: (ctx) => {
  …
  return ($operators.equals(scope.attempt, scope.expected))
},`,
    },
  },
  {
    name: 'options',
    in: ['step'],
    example: 'rounding',
    summary: `\`options\` is followed by settings that a page may change, such as a video shown below the question: for example, \`options { video: '…' }\`.`,
  },
  {
    name: 'migration',
    in: ['step'],
    example: 'length',
    summary: `\`migration\` says how to read the answers saved by an earlier version of the exercise, when an answer was renamed: for example, \`migration rename length to attempt\`.`,
    compiled: {
      source: `migration rename length to attempt`,
      code: `migrations: [({ data, state: { length, ...state } }) => ({ data, state: { ...state, attempt: length } }), ],`,
    },
  },
  {
    name: 'next',
    in: ['step'],
    example: 'derived',
    summary: `\`next\` is followed, on the lines below, by what comes after the exercise, such as another one that goes further. It shows once the student has given the right answer, or after a wrong one that the feedback ends with \`move on\`. What the coach says of the answer, a worked solution included, goes in \`feedback\` instead.`,
  },
  {
    name: 'feedback',
    in: ['step'],
    example: 'length',
    summary: `\`feedback\` describes, on the lines below, what the coach does after a wrong answer: what it says (\`say\`), shows (\`show\`) and asks (\`ask\`), chosen by \`if\`, until a closing command says where the student goes next: back to the question (\`go back\`), the rest of the page (\`move on\`), or the question again after a frequent mistake (\`mistake\`). Every path through the feedback ends with one of them. Above them, clauses about the feedback as a whole: the right answer (\`answer\`), other ways of writing it (\`accept\`), examples (\`example\`, \`exampleData\`), the final question (\`question\`) and what a right answer gets (\`correct\`).`,
  },
  {
    name: 'answer',
    in: ['feedback'],
    example: 'length',
    summary: `\`answer\` gives the right answer, written as the student's: for example, \`answer { attempt: expected }\`. The coach then ignores a branch ending with \`mistake\` that the right answer would also take.`,
    compiled: {
      source: `answer { attempt: expected }`,
      code: `answer: (scope) => ({ attempt: scope.expected }),`,
    },
  },
  {
    name: 'accept',
    in: ['feedback'],
    example: 'length',
    summary: `\`accept\` gives another right way of writing the answer, with its data, and the tests check that it is accepted: for example, \`accept { a: 1, b: 4, attempt: $\\sqrt{9}$ }\` for an expected 3.`,
    compiled: {
      source: `accept { a: 1, b: 4, attempt: $\\sqrt{9}$ }`,
      code: `accept: [{ a: 1, b: 4, attempt: $tex.raw\`\\sqrt{9}\` }, ],`,
    },
  },
  {
    name: 'accept',
    in: ['step'],
    example: 'pythonStep',
    summary: `\`accept\` gives a right answer, and the tests check that the exercise accepts it: for a Python exercise, a program as a student writes it, on the lines below, for the data of \`exampleData\`; for another exercise, its fields, such as \`accept { attempt: $2$ }\`. Between braces before a program, it gives data of its own. Students never see it.`,
    compiled: {
      source: `accept`,
      code: `accept: [{ large: false, average: false, code: \`def total(n):`,
    },
  },
  {
    name: 'refuse',
    in: ['step'],
    example: 'pythonStep',
    summary: `\`refuse\` gives a wrong answer, written as \`accept\` gives a right one, and the tests check that the exercise refuses it. A wrong answer whose mistake the coach names is an \`example\` below this mistake instead.`,
    compiled: { source: `refuse { average: true }`, code: `{ large: false, average: true, code: ` },
  },
  {
    name: 'question',
    in: ['feedback'],
    example: 'length',
    summary: `\`question\` writes the final question: once the student finds the right answer after a branch that ends with \`mistake\`, the coach asks what led to their first answer, and offers the \`description\` of each mistake. Without it, the coach writes this question from the \`attempt\` line of the question.`,
  },
  {
    name: 'ask',
    in: chains,
    example: 'length',
    summary: `\`ask\` asks the student another exercise before going on: for example, \`ask Difference { from: a, to: b }\` asks the exercise \`Difference\` with this data. \`as\` followed by a name lets the next steps read the student's answer to it: after \`ask Difference { from: a, to: b } as difference\`, \`#difference.attempt\` is that answer. An exercise may ask itself about other data, such as a part of the expression.`,
    compiled: {
      source: `ask Difference { from: a, to: b } as difference`,
      code: `.ask(Difference, (scope) => ({ from: scope.a, to: scope.b }), 'difference')`,
    },
  },
  {
    name: 'exampleData',
    in: ['feedback'],
    example: 'length',
    summary: `\`exampleData\` gives the data of the examples of this feedback, so that each one writes only an answer: for example, with \`exampleData { a: 1, b: 4 }\`, \`example { attempt: $-3$ }\` is the answer -3 to the data 1 and 4.`,
    compiled: {
      source: `exampleData { a: 1, b: 4 }`,
      code: `examples: [{ a: 1, b: 4, attempt: $tex.raw\`-3\`, }, ]`,
    },
  },
  {
    name: 'exampleData',
    in: ['step'],
    example: 'pythonStep',
    summary: `\`exampleData\` gives the data of the answers that the tests try, those of \`accept\`, \`refuse\` and \`example\`, so that each writes only an answer: for example, \`exampleData { large: false, average: false }\`.`,
  },
  {
    name: 'correct',
    in: ['feedback'],
    example: 'length',
    summary: `\`correct\` is followed, on the line below, by what a right answer gets: what the coach says (\`say\`), then what is shown below its bubble (\`show\`), such as the worked solution. \`if\` and a condition, with these lines below it, keep them for when it holds. Another exercise goes in the step's \`next\`.`,
  },
  {
    name: 'if',
    in: ['grade'],
    example: 'rounding',
    summary: `\`if\`, under \`grade\`, is followed by a condition, and on the line below by when the answer is right if it is true; \`else\` gives when it is right otherwise. For example, \`if exact\` grades an exact value one way and a rounded value another.`,
  },
  {
    name: 'else',
    in: ['grade'],
    example: 'rounding',
    summary: `\`else\`, under \`grade\`, is followed by when the answer is right if the condition of the \`if\` above is false.`,
  },
  {
    name: 'if',
    in: choosing,
    example: 'rounding',
    summary: `\`if\`, in a text, is followed by a condition: the lines below are written only when it is true, and those below \`else\` otherwise. For example, \`if exact\` writes one sentence when an exact value is asked.`,
  },
  {
    name: 'else',
    in: choosing,
    example: 'rounding',
    summary: `\`else\`, in a text, is followed by the lines written when the condition of the \`if\` above is false.`,
  },
  {
    name: 'if',
    in: chains,
    example: 'chains',
    summary: `\`if\` is followed by a condition, and by the steps played below it when it holds; \`else if\` and \`else\` follow with the others, and the first that holds is played. A name between brackets, which students never see, names the branch: \`if [first-term] terms.length > 1\`. Its examples are checked to take it, and the next answer's feedback reads it: \`previous is first-term\` holds when the answer before took it. A mistake that a helper finds is written \`if [name] from helper\`.`,
    compiled: {
      source: `if [stuck] mistake again`,
      code: `{ name: 'stuck', when: (scope) => ((scope.previous.mistake && !!scope.mistake)), …`,
    },
  },
  {
    name: 'else',
    in: chains,
    example: 'length',
    summary: `\`else\` is followed by the steps played when no condition of the \`if\` above holds, and \`else if\` by another condition. A branch may be named as \`if\`'s are: \`else [on-the-line]\`.`,
  },
  {
    name: 'possible if',
    in: ['feedback'],
    example: 'rounding',
    summary: `\`possible if\`, first under a branch that ends with \`mistake\`, is followed by a condition on the data: the coach looks for the mistake only when it is true. For example, \`possible if not exact\` looks for a mistake of rounding only when a rounded value is asked.`,
    compiled: { source: `possible if not exact`, code: `possible: (scope) => (!scope.exact),` },
  },
  {
    name: 'example',
    in: ['feedback'],
    example: 'length',
    summary: `\`example\` gives an answer as a student would type it, and the tests check that the feedback handles it: under a branch, an answer that must take this branch, for example \`example { attempt: $-3$ }\`. \`previous\` gives the branch the answer before it took: \`example { attempt: $-3$, previous: 'reversed' }\`.`,
    compiled: {
      source: `example { attempt: $-3$ }`,
      code: `examples: [{ a: 1, b: 4, attempt: $tex.raw\`-3\`, }, ]`,
    },
  },
  {
    name: 'go',
    in: ['feedback'],
    example: 'chains',
    summary: `\`go back\` ends a path through the feedback: the student goes back to the question, which is asked again, with what the steps above gave them. \`move on\` goes on with the page instead.`,
    compiled: { source: `go back`, code: `.goBack()` },
  },
  {
    name: 'move',
    in: ['feedback'],
    example: 'chains',
    summary: `\`move on\` ends a path through the feedback and goes on with the page, without asking the question again.`,
    compiled: { source: `move on`, code: `.moveOn()` },
  },
  {
    name: 'mistake',
    in: ['feedback'],
    example: 'length',
    summary: `\`mistake\` ends a path through the feedback, as \`go back\` does, in the branch of a frequent mistake: the question is asked again, and once the student finds the right answer, the final question offers the \`description\` below it among those of the other mistakes; then the coach gives its \`tip\`. Such a branch has a name and a condition, \`if [reversed] attempt == a - b\`, or is a \`case\` of a diagnosis. Write the most frequent mistakes first: the first branch that holds is played.`,
    compiled: { source: `mistake`, code: `.mistake()` },
  },
  {
    name: 'with',
    in: ['feedback'],
    example: 'diagnosis',
    summary: `\`with\` is followed by a diagnosis of the answer, such as \`diagnoseDerivative(f, attempt, variable)\`, which lists frequent mistakes and says which the answer comes from, and on the lines below by the ones to look for, each \`case\` and its name. Before \`from\`, it names the data of a mistake, which the coach's words then read: \`with { part } from\` takes its field \`part\`, where the mistake was made, \`{ part: place }\` names it otherwise, and \`with total from\` names the data whole. After other branches, its cases are tried when none of those holds.`,
    compiled: {
      source: `with { part } from diagnoseDerivative($\\sin(3x)$, attempt, 'x')`,
      code: `answered('$diagnosis', (scope) => {
const $diagnosis = diagnoseDerivative(…`,
    },
  },
  {
    name: 'case',
    in: ['with'],
    example: 'diagnosis',
    summary: `\`case\`, below \`with\`, is followed by the name of a mistake that the diagnosis may find, and by the steps played below it when this answer comes from it: for example, \`case trig-sign\`. Like any branch, it ends by saying where the student goes next, most often with \`mistake\`.`,
    compiled: {
      source: `case trig-sign`,
      code: `{ name: 'trig-sign', possible: (scope) => !!$findMistake(scope.$diagnosis, 'trig-sign'), when: (scope) => !!$findMistake(scope.$diagnosis, 'trig-sign')?.made, …`,
    },
  },

  {
    name: 'description',
    in: [CLOSING_MISTAKE],
    example: 'length',
    summary: `\`description\` is followed by the mistake as the student would describe it, in the first person: for example, \`description J'ai soustrait dans le mauvais ordre\`. The final question offers it among the descriptions of the other mistakes.`,
  },
  {
    name: 'tip',
    in: [CLOSING_MISTAKE],
    example: 'length',
    summary: `\`tip\` is followed by advice that the coach gives when the student recognises this mistake in the final question.`,
  },
  {
    name: 'if',
    in: ['correct'],
    example: 'rounding',
    summary: `\`if\`, below \`correct\`, is followed by a condition: what is written below it is said and shown only when it holds. For example, \`if not exact\`.`,
  },
  {
    name: 'say',
    in: ['correct'],
    example: 'length',
    summary: `\`say\` is followed by what the coach says.`,
  },
  {
    name: 'show',
    in: ['correct'],
    example: 'derived',
    summary: `\`show\` is followed by what is shown below the coach's bubble, at full width, such as the worked solution.`,
  },
  {
    name: 'say',
    in: chains,
    example: 'length',
    summary: `\`say\` is followed by what the coach says at this step.`,
  },
  {
    name: 'show',
    in: chains,
    example: 'chains',
    summary: `\`show\` shows something below the coach's bubble, at full width, such as a worked solution or a figure: for example, \`show <AreaFigure f={f} />\`.`,
    compiled: {
      source: `show <AreaFigure f={f} />`,
      code: `.show((scope) => <><AreaFigure f={scope.f} /></>)`,
    },
  },
  {
    name: 'use',
    in: chains,
    example: 'chains',
    summary: `\`use\` is followed by the name of a \`fragment\`: it plays the steps of that fragment, then goes on. Between braces, it gives what the fragment lists, as \`ask\` gives a step its data: for example, \`use checkByDifferentiating { attempt, variable }\`.`,
    compiled: {
      source: `use checkByDifferentiating { attempt, variable }`,
      code: `.useWith((scope) => ({ attempt: scope.attempt, variable: scope.variable }), (checkByDifferentiating) => checkByDifferentiating.say(…).ask(…))`,
    },
  },
  {
    name: 'each',
    in: chains,
    example: 'chains',
    summary: `\`each\` plays the steps below once for each item of a list, under the name given: for example, \`each term in terms\` plays them for each item of \`terms\`, which they read as \`term\`.`,
    compiled: {
      source: `each term in terms`,
      code: `.each('term', (scope) => (scope.terms), (b) => b.ask(…))`,
    },
  },
  {
    name: 'each',
    in: ['prompt'],
    example: 'pythonStep',
    summary: `\`each\`, in a question, writes the lines below once for each item of a list, under the name given: for example, \`each n in [3, 10]\` above \`- total(#n)\` writes a list of two items.`,
    compiled: { source: `each n in [3, 10]`, code: `{([3, 10]).map((n) =>` },
  },
  {
    name: 'exercise',
    in: ['top'],
    example: 'python',
    summary: `\`exercise\` starts an exercise that appears only once, with everything written in it, such as a Python exercise. It is followed by its name and by the exercise it is built on: for example, \`exercise Fibonacci from PythonCode\` defines what a page shows with \`<Fibonacci />\`.`,
    compiled: {
      source: `exercise Fibonacci from PythonCode`,
      code: `export const Fibonacci = () => { return ( <PythonCode … /> ) }`,
    },
  },
  {
    name: 'options',
    in: ['sequence'],
    example: 'sequence',
    summary: `\`options\`, above the first exercise of a page's sequence, sets how all its exercises behave: for example, \`options { allowResubmissions: false }\` lets the student answer each only once.`,
    compiled: {
      source: `options { allowResubmissions: false }`,
      code: `<$Sequence id="python-as-calculator" options={{ allowResubmissions: false }}>`,
    },
  },
  {
    name: 'prop',
    in: ['exercise'],
    example: 'sequence',
    summary: `\`prop\` is followed by the name of a value the exercise takes that is also the name of a clause of Python exercises, such as \`check\`, then its value: for example, \`prop check\` gives the value \`check\`, where \`check\` alone would start a check of the code.`,
    compiled: { source: `prop check`, code: `check={true}` },
  },
  {
    name: 'id',
    in: ['exercise'],
    example: 'python',
    summary: `\`id\` is followed by the exercise's name on its page, saved with every answer: for example, \`id fibonacci\`. Never change it once students have answered.`,
    compiled: { source: `id fibonacci`, code: `id={"fibonacci"}` },
  },
  {
    name: 'skill',
    in: ['exercise'],
    example: 'python',
    summary: `\`skill\` is followed by the skill the exercise practises, from the platform's list of skills: for example, \`skill algorithms/recursion\`.`,
    compiled: { source: `skill algorithms/recursion`, code: `skill={"algorithms/recursion"}` },
  },
  {
    name: 'prompt',
    in: ['exercise'],
    example: 'python',
    summary: `\`prompt\` is followed, on the lines below, by the question, written as text, with \`\` \`…\` \`\` around code: for example, \`\` \`fib(n)\` \`\`.`,
    compiled: { source: `\`fib(n)\``, code: `<code>fib(n)</code>` },
  },
  {
    name: 'math',
    in: ['exercise'],
    example: 'python',
    summary: `\`math\` adds NumPy and dual numbers to the exercise's Python, and shows its plots.`,
    compiled: { source: `math`, code: `math={true}` },
  },
  {
    name: 'mode',
    in: ['exercise', 'step'],
    example: 'python',
    summary: `\`mode 'manual'\` runs the student's code only when they click Run, rather than at every change.`,
    compiled: { source: `mode 'manual'`, code: `mode={'manual' as const}` },
  },
  {
    name: 'layout',
    in: ['exercise'],
    example: 'python',
    summary: `\`layout 'side'\` places the plot and the console beside the editor.`,
    compiled: { source: `layout 'side'`, code: `layout={'side' as const}` },
  },
  {
    name: 'explainErrors',
    in: ['exercise'],
    example: 'python',
    summary: `\`explainErrors false\` shows only Python's error message, without the coach's explanation.`,
    compiled: { source: `explainErrors false`, code: `explainErrors={false}` },
  },
  {
    name: 'initialCode',
    in: ['exercise', 'step'],
    example: 'python',
    summary: `\`initialCode\` is followed, on the lines below, by the Python code the editor starts with. It runs at once: write \`pass\` in a function that is still empty.`,
  },
  {
    name: 'reference',
    in: ['exercise', 'step', 'check'],
    example: 'python',
    summary: `\`reference\` is followed, on the lines below, by a right solution in Python, which students never see: each \`check\` compares the results of the student's code with its results.`,
  },
  {
    name: 'checker',
    in: ['exercise', 'step', 'check'],
    example: 'pythonStep',
    summary: `\`checker\` is followed, on the lines below, by a Python function that judges a result when several are right: it returns a message when the result is wrong.`,
  },
  {
    name: 'given',
    in: ['exercise', 'step', 'check'],
    example: 'python',
    summary: `\`given\` is followed, on the lines below, by Python code run before the student's code and the reference, such as imports: for example, \`import numpy as np\`.`,
    compiled: { source: `import numpy as np`, code: `const $given = \`import numpy as np\`` },
  },
  {
    name: 'check',
    in: ['exercise', 'step', 'each', 'if', 'else'],
    example: 'python',
    summary: `\`check\` is followed by the text of a check, which the student sees ticked or not, and on the lines below by what it checks: for example, a call of the student's function, \`fib(5)\`, whose result must equal the \`reference\`'s.`,
    compiled: { source: `fib(5)`, code: `[\`fib(0)\`, \`fib(5)\`, ]` },
  },
  {
    name: 'within',
    in: ['check'],
    example: 'python',
    summary: `\`within\`, in a check, is followed by the error accepted on a number: for example, \`within 1e-9\`.`,
    compiled: { source: `within 1e-9`, code: `error: 1e-9` },
  },
  {
    name: 'points',
    in: ['check'],
    example: 'python',
    summary: `\`points\`, in a check of a plot, is followed by the number of points at which the curve is compared: for example, \`points 50\`.`,
    compiled: { source: `points 50`, code: `{ points: 50 }` },
  },
  {
    name: 'mistake',
    in: ['check'],
    example: 'python',
    summary: `\`mistake\`, in a check, is followed by what the coach says when the program gives the wrong value written on the line below.`,
  },
  {
    name: 'mistake',
    in: ['exercise', 'step', 'each', 'if', 'else'],
    example: 'python',
    summary: `\`mistake\` is followed by what the coach says about a mistake seen in the student's code, and on the line below by \`when\`, which says how to see it: for example, \`when code doesn't use for\`.`,
    compiled: { source: `when code doesn't use for`, code: `code.not.toUse(\`for\`)` },
  },
  {
    name: 'when',
    in: ['mistake'],
    example: 'python',
    summary: `\`when\`, below a \`mistake\` of a Python exercise, says how to see the mistake in the student's code: for example, \`when code doesn't use for\`.`,
  },
  {
    name: 'example',
    in: ['mistake'],
    example: 'pythonStep',
    summary: `\`example\`, below a \`mistake\` of a Python exercise, is followed, on the lines below, by a program that makes this mistake, for the data of \`exampleData\`, or for its own, between braces: the tests check that the exercise refuses it and that the coach names this mistake.`,
    compiled: {
      source: `example`,
      code: `mistakes: [{ example: { large: false, average: false, code: `,
    },
  },
  {
    name: 'solution',
    in: ['exercise'],
    example: 'python',
    summary: `\`solution\` is followed, on the lines below, by a right answer in Python, written as a student would, and the tests check that the exercise accepts it. Students never see it.`,
  },
  {
    name: 'if',
    in: ['exercise', 'step', 'check'],
    example: 'pythonStep',
    at: 'if large',
    summary: `\`if\` is followed by a condition on the data: the checks or mistakes below apply only when it is true, and those below \`else\` otherwise. For example, \`if large\`.`,
  },
  {
    name: 'else',
    in: ['exercise', 'step', 'check'],
    example: 'pythonStep',
    summary: `\`else\` is followed by the checks or mistakes that apply when the condition of the \`if\` above is false.`,
  },
  {
    name: 'each',
    in: ['exercise', 'step', 'check'],
    example: 'pythonStep',
    summary: `\`each\` repeats the checks or mistakes below for each item of a list, under the name given: for example, \`each n in [3, 10]\` repeats them for 3 and for 10, which they read as \`n\`.`,
    compiled: {
      source: `each n in [3, 10]`,
      code: `...Object.fromEntries(([3, 10]).flatMap((n) => …`,
    },
  },
]

/**
 * The block whose keywords a line may start with, from the blocks it is written in:
 * in a chain's `if` or `else`, the steps of the chain, as in `correct`'s, and elsewhere, the lines that `if` chooses.
 */
function resolveParent(parents: string[]) {
  // A `case` of a `with` is a branch of the chain, as an `if` is.
  const block = parents.findLast(
    (parent, i) => !branching.has(parent) && !(parent === 'with' && i < parents.length - 1),
  )!
  if (block === 'mistake' && parents.includes('feedback')) return CLOSING_MISTAKE
  // The lines an `if` of a prompt chooses are a prompt's, its answer's included.
  return chains.includes(block) || block === 'correct' || block === 'prompt'
    ? block
    : parents.at(-1)!
}

/** Whether a line of the block `parent` may start with `keyword`. */
const isIn = (keyword: Keyword, parent: string) => keyword.in.includes(parent)

const branching = new Set(['if', 'else', 'case'])

/** The block a line opens: an exercise of a page's sequence, `Calculator`, is an `exercise`. */
const findBlock = (parents: string[], line: Line) =>
  parents.at(-1) === 'sequence' && /^[A-Z]/.test(line.keyword) ? 'exercise' : line.keyword

/** The block a line is written in: its parent's keyword, or `top`. */
function findParents(
  lines: Line[],
  offset: number,
  parents: string[] = ['top'],
): [Line, string] | undefined {
  for (const line of lines) {
    const end = line.children.length > 0 ? findLastEnd(line) : line.end
    if (offset < line.start || offset > end) continue
    if (offset <= line.end) return [line, resolveParent(parents)]
    return findParents(line.children, offset, [...parents, findBlock(parents, line)])
  }
  return undefined
}

function findLastEnd(line: Line): number {
  const last = line.children.at(-1)
  return last ? findLastEnd(last) : line.end
}

/** The keyword at `offset` of a `.step` file, where it is written, with its line, or `undefined` elsewhere. */
export function findKeyword(source: string, offset: number) {
  const helpers = findHelpers(source)
  if (helpers && offset >= helpers.start) return undefined
  const found = findParents(parseLines(source.slice(0, helpers?.start)), offset)
  if (!found) return undefined
  const [line, parent] = found
  if (offset > line.start + line.keyword.length) return undefined
  const keyword = keywords.find((k) => k.name === line.keyword && isIn(k, parent))
  return keyword && { keyword, line }
}

/** The lines from the top of a file to the first that shows `keyword` in its example, or `undefined`. */
export function findExamplePath(keyword: Keyword): Line[] | undefined {
  const source = examples[keyword.example]
  const search = (lines: Line[], path: Line[]): Line[] | undefined => {
    for (const line of lines) {
      const shown =
        findKeyword(source, line.start)?.keyword === keyword &&
        (!keyword.at || source.startsWith(keyword.at, line.start))
      if (shown) return [...path, line]
      const below = search(line.children, [...path, line])
      if (below) return below
    }
    return undefined
  }
  const helpers = findHelpers(source)
  return search(parseLines(source.slice(0, helpers?.start)), [])
}

/** What a branch's condition reads of the conversation: the answer before this one, the mistake this one comes from, and how a step asked went. */
const history = {
  previous: `\`previous\` is the branch that the previous answer to this question took: \`previous is reversed\` holds when it took the branch \`reversed\`, and \`previous is mistake\` when it was a frequent mistake, whichever it was. On the first answer, it is none. The coach can so say something else when the same mistake comes back.`,
  mistake: `\`mistake\` is the frequent mistake this answer comes from: the first branch ending with \`mistake\` whose condition holds, even when a branch above it is played, with the values that branch computed, \`mistake.part\`. \`mistake is reversed\` tests which, and \`mistake\` alone holds when there is one.`,
  previousMistake: `\`previous is mistake\` holds when the previous answer was a frequent mistake, whichever it was.`,
  mistakeAgain: `\`mistake again\` holds when this answer comes from a frequent mistake and the previous one did too, the same or another. The coach can so build the solution with a student who makes a second one.`,
  neededHelp: `\`needed help\`, after the name of an exercise asked above, \`ask ChainRule { f } as rule\`, holds when the student gave a wrong answer to it before the right one: \`if rule needed help\`. The flow can so adapt before it goes back to the question.`,
}

/** What the words of a condition say, each in place of a sign that few teachers know. */
const wordSummaries = {
  and: `\`and\` holds when what is before it and what is after it both hold: \`attempt.isFactored() and attempt == f\`.`,
  or: `\`or\` holds when what is before it or what is after it holds, or both. Write brackets to join it with \`and\`: \`(a or b) and c\`.`,
  not: `\`not\` holds when what follows it, up to the next \`and\` or \`or\`, doesn't: \`not attempt.isFactored()\`.`,
  is: `\`is\` compares with a name written as it is, such as the key of a choice or the kind of a mistake: \`technique is parts\`; \`is not\` holds when they differ. To compare what two expressions are worth, write \`==\`.`,
  missing: `\`is missing\` holds when there is no value, such as an answer not given or a field that the page leaves out, and \`is not missing\` when there is one.`,
  if: `\`if\`, after an option, says when it is the right one, and \`else\` gives the option that is right otherwise: \`attempt is dependent if ratio > 0 else independent\`. Several follow each other: \`positive if x > 0 else negative if x < 0 else zero\`.`,
  else: `\`else\` is followed by the option that is right when the condition of the \`if\` before it is false: \`attempt is dependent if ratio > 0 else independent\`.`,
}

/** The clauses whose text is a condition, in which words stand for signs. */
const conditions = new Set(['grade', 'if', 'else', 'possible', 'require'])

/** The word of a condition at `offset`, with what it says, or `undefined`. */
function describeWord(source: string, offset: number) {
  const helpers = findHelpers(source)
  if (helpers && offset >= helpers.start) return undefined
  const found = findParents(parseLines(source.slice(0, helpers?.start)), offset)
  if (!found) return undefined
  const [line, parent] = found
  const text = source.slice(line.start, line.end)
  const inChain = chains.includes(parent)
  const at = (index: number, length: number, summary: string) => {
    const start = line.start + index
    return offset >= start && offset <= start + length
      ? { start, end: start + length, text: summary }
      : undefined
  }
  if (inChain && ['if', 'else'].includes(line.keyword))
    // Not a property, `x.mistake`, nor a name, `[mistake-free]`.
    for (const word of text.matchAll(
      /(?<![.\w[-])(?:mistake\s+again|needed\s+help|previous|mistake)\b(?![\]-])/g,
    )) {
      const afterPrevious = /\bprevious\s+is\s+(?:not\s+)?$/.test(text.slice(0, word.index))
      const key = word[0].endsWith('again')
        ? 'mistakeAgain'
        : word[0].endsWith('help')
          ? 'neededHelp'
          : word[0] === 'mistake' && afterPrevious
            ? 'previousMistake'
            : (word[0] as 'previous' | 'mistake')
      const described = at(word.index, word[0].length, history[key])
      if (described) return described
    }
  const value = /^\w+\s*=(?!=)/.test(text)
  if (!value && !conditions.has(line.keyword) && parent !== 'grade') return undefined
  for (const word of findWords(text)) {
    const key = /^is\b/.test(word.text)
      ? /\bmissing$/.test(word.text)
        ? 'missing'
        : 'is'
      : (word.text as Exclude<keyof typeof wordSummaries, 'is' | 'missing'>)
    // `is not`, but not the name it compares with.
    const length = key === 'is' ? /^is(?:\s+not)?/.exec(word.text)![0].length : word.text.length
    const described = Object.hasOwn(wordSummaries, key)
      ? at(word.start, length, wordSummaries[key])
      : undefined
    if (described) return described
  }
  return undefined
}

/**
 * What the keyword at `offset` of a `.step` file does, where it is written,
 * or a word of a condition, that reads the conversation (`previous`, `mistake`, `needed help`) or stands for a sign (`and`, `is`), or `undefined` elsewhere.
 */
export function describeKeyword(source: string, offset: number) {
  const found = findKeyword(source, offset)
  if (!found) return describeWord(source, offset)
  const { keyword, line } = found
  return {
    start: line.start,
    end: line.start + line.keyword.length,
    text: keyword.compiled
      ? `${keyword.summary}\n\n${describeCompiled(keyword.compiled)}`
      : keyword.summary,
  }
}

function describeCompiled({ source, code }: { source: string; code: string }) {
  const block = code.includes('\n') || code.includes('`')
  const into = block ? `\n\n\`\`\`tsx\n${code}\n\`\`\`` : ` ${quote(code)}.`
  return `The compiler turns ${quote(source)} into${into}`
}

/** Code in Markdown, between as many backticks as it needs to hold its own. */
const quote = (code: string) => (code.includes('`') ? `\`\` ${code} \`\`` : `\`${code}\``)

/** The keywords a line may start with, in the block that its indentation, at `offset`, puts it in, or go on with after `else`. */
export function listKeywords(source: string, offset: number) {
  const lineStart = source.lastIndexOf('\n', offset - 1) + 1
  const helpers = findHelpers(source)
  // Below `helpers`, TypeScript completes the code.
  if (helpers && lineStart >= helpers.start) return []
  const indent = /^[ \t]*/.exec(source.slice(lineStart))![0].length
  // The block is the last line before this one indented less.
  const before = parseLines(source.slice(0, lineStart))
  let parents = ['top']
  let level = before
  for (;;) {
    const last = level.at(-1)
    if (!last || last.indent >= indent) break
    parents = [...parents, findBlock(parents, last)]
    level = last.children
  }
  const parent = resolveParent(parents)
  // After `else`, another condition.
  if (/^\s*else\s+[a-z]*$/.test(source.slice(lineStart, offset)))
    return keywords.filter((k) => isIn(k, parent) && k.name === 'if')
  const seen = new Set<string>()
  const offered = keywords.filter((k) => isIn(k, parent) && !seen.has(k.name) && seen.add(k.name))
  // In a page's block, a line from the first column is a clause of its step, or declares what the step uses.
  // A sequence's lines from the first column are its options and its exercises.
  if (indent > 0 || parent === 'sequence' || !before.some((line) => line.indent === -1))
    return offered
  const declarations = keywords.filter(
    (k, i) =>
      k.in.includes('top') &&
      pageDeclarations.has(k.name) &&
      keywords.findIndex((other) => other.name === k.name && other.in.includes('top')) === i,
  )
  return parent === 'top' ? declarations : [...offered, ...declarations]
}

/** What a page's `step` block declares below its step's clauses, as a `.step` file does (`parseLines`). */
const pageDeclarations = new Set(['step', 'fragment', 'text'])

/** The texts a `.step` file shares, `text squareHint(side)`, with what they say and the doc comment above them. */
export function listTexts(source: string) {
  const helpers = findHelpers(source)
  const body = source.slice(0, helpers?.start)
  return parseLines(body)
    .filter((line) => line.keyword === 'text')
    .map((line) => {
      const [, name = '', params] = /^(\w+)(?:\(([^)]*)\))?/.exec(line.rest) ?? []
      const comment = /\/\*\*([\s\S]*?)\*\/\s*$/.exec(body.slice(0, line.start))?.[1]
      const last = line.children.at(-1)
      return {
        name,
        signature: params === undefined ? name : `${name}(${params})`,
        doc: comment?.replace(/^[ \t]*\* ?/gm, '').trim(),
        said: last
          ? source.slice(line.children[0]!.start, findLastEnd(last)).replace(/^[ \t]+/gm, '')
          : '',
      }
    })
}

/** What the shared text named at `offset`, `#markHypotenuse`, says, or `undefined` elsewhere. */
export function describeText(source: string, offset: number) {
  const at = source.lastIndexOf('#', offset)
  const name = /^#(\w+)/.exec(source.slice(at))?.[1]
  if (at < 0 || !name || offset > at + name.length) return undefined
  const text = listTexts(source).find((t) => t.name === name)
  if (!text) return undefined
  return {
    start: at,
    end: at + 1 + name.length,
    text: `${text.doc ? `${text.doc}\n\n` : ''}\`\`\`step\ntext ${text.signature}\n${text.said.replace(/^/gm, '  ')}\n\`\`\``,
  }
}

/**
 * What a step's clauses are when it leaves them out, `data {}` and `inputs attempt: expr`,
 * each at the end of its step's line, for an editor to show there (an inlay hint): a step says them without writing them.
 * A derived step, whose data and inputs are its base's, has none.
 */
export function listDefaultClauses(source: string) {
  const helpers = findHelpers(source)
  return parseLines(source.slice(0, helpers?.marker))
    .filter((line) => line.keyword === 'step' && !/\sfrom\s/.test(` ${line.rest} `))
    .flatMap((line) => {
      const left = [
        ...(line.children.some((child) => child.keyword === 'data') ? [] : ['data {}']),
        ...(line.children.some((child) => child.keyword === 'inputs')
          ? []
          : ['inputs attempt: expr']),
      ]
      if (left.length === 0) return []
      const lineEnd = source.indexOf('\n', line.start)
      return [{ offset: lineEnd === -1 ? source.length : lineEnd, text: left.join(' · ') }]
    })
}
