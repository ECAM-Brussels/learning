import { examples, type ExampleName } from './keywordExamples'
import { findHelpers, parseLines, type Line } from './parse'

/** The blocks a chain of steps holds, after which `say`, `ask` and `again` are steps of it. */
const chains = ['guide', 'each', 'fragment', 'mistake', 'scaffold']

/** The clauses whose text, written alone on its line, `if` may choose below it. */
export const texts = ['tell', 'tell again', 'hint', 'description', 'tip', 'say', 'show', 'ask']

/** Where `if` and `else` choose lines: a prompt, a text written below its clause, or another branch; in a chain, steps. */
const choosing = ['prompt', ...texts, 'if', 'else', 'text']

/**
 * A keyword of `.step` files, as an editor describes it on hover:
 * the blocks it may be written in (`top` for the file itself),
 * what it does, in Markdown, for a teacher who neither knows the platform nor programs,
 * a whole file that uses it (`examples`), of which the editor shows the lines around it,
 * and what the compiler writes for it there, `…` between two pieces.
 * `keywords.test.ts` compiles each example, and checks that it uses the keyword and compiles to these pieces.
 */
export type Keyword = {
  name: string
  in: string[]
  summary: string
  example: ExampleName
  /** The start of the line of the example that shows the keyword, when it isn't the first that does. */
  at?: string
  compiled: string
}

export const keywords: Keyword[] = [
  {
    name: 'step',
    in: ['top'],
    example: 'length',
    summary: `Starts an exercise. The word after \`step\` is its name, which a page writes to show it, \`<SegmentLength names="AB" a={1} b={4} />\`, and which other exercises write to ask it while they guide a student: so it starts with a capital letter, as every component of a page does.

Below it, indented, come its parts, in this order: \`name\`, \`skill\`, \`data\` (what the page gives), \`inputs\` (what the student answers), values computed from them (\`expected = …\`), \`prompt\` (the question), \`grade\` (whether an answer is right), \`feedback\` (what the coach does after a wrong answer) and \`migration\`.

\`step OppositeSide from MultipleChoice\` asks an existing exercise about data of its own: its parts are then those of that exercise, such as its \`choices\` and its \`answer\`.

**Why**: an exercise written once is used on many pages, with different data, and inside the guidance of other exercises. Every answer is saved with its data, so a teacher can see the exact question a student answered.`,
    compiled: `export const SegmentLength = $createStep({
  …
  name: "math/geometry/SegmentLength",
  …
})`,
  },
  {
    name: 'helpers',
    in: ['top'],
    example: 'chains',
    summary: `Ends what the exercise says and starts code that it uses, written in TypeScript: a calculation too long to write on one line, or a figure. Everything below \`helpers\` is that code.

Hover over the name of one of these functions where the exercise uses it: its comment says what it does.

**Why**: the exercise reads without this code, which stays in the same file.`,
    compiled: `/** The area under \`f\`, drawn. */
export const AreaFigure = (props: { f: unknown }) => null`,
  },
  {
    name: 'fragment',
    in: ['top'],
    example: 'chains',
    summary: `Steps of guidance that several cases share, written once, below the exercises of the file. A case plays them with \`use\` followed by the fragment's name, which is why it has one: \`use checkByDifferentiating\`.

The steps read the names of the exercise that plays them, such as \`attempt\` and \`variable\`. A fragment used by another file says the type of what it reads, \`fragment sidesOfAngle: AngleTriangleData\`, so that the editor checks that every exercise that uses it has those names.

**Why**: the same reasoning (going back to a theorem, checking an antiderivative by differentiating it) is guided the same way everywhere, and its wording stays consistent from one exercise to the next.`,
    compiled: `steps: (g) => g.use((checkByDifferentiating) => checkByDifferentiating
  .say((scope) => <>Vérifions ta réponse en la dérivant.</>)
  .ask(Derivative, (scope) => ({ f: scope.attempt, variable: scope.variable })))`,
  },
  {
    name: 'text',
    in: ['top'],
    example: 'chains',
    summary: `What the coach says in several cases, written once, below the exercises of the file. A case says it by its name after \`#\`, alone on the line: \`tip #checkTip\`. That is why it has a name.

It may take values, \`text squareHint(side)\`, which each case gives, \`hint #squareHint(missingSide)\`, and it reads the names of the exercise that says it.

**Why**: the same advice, given after several mistakes, stays the same everywhere.`,
    compiled: `tip: (scope) => ((scope) => <>Dérive ta primitive{'\\u00a0'}: tu dois retrouver la fonction de départ.</>)(scope)`,
  },
  {
    name: 'name',
    in: ['step'],
    example: 'length',
    summary: `The exercise's permanent name, saved with every answer to it. Write the path of its file and its name, \`math/geometry/SegmentLength\`.

**Never change it**, even when the file moves: an answer saved under another name belongs to another exercise, so students would find the question blank and their answers set aside.`,
    compiled: `name: "math/geometry/SegmentLength",`,
  },
  {
    name: 'skill',
    in: ['step'],
    example: 'length',
    summary: `The skill the exercise practises, one of the platform's list of skills, such as \`geometry/distance\`. Every answer counts towards the student's mastery of that skill, which students and teachers follow.

When the skill depends on the data, a value finds it, written after \`#\`: \`skill #(vertices ? 'geometry/trigonometry/ratios' : 'geometry/pythagoras')\`.

**Why**: a skill is a notion, not a question: several exercises share it.`,
    compiled: `skill: "geometry/distance",`,
  },
  {
    name: 'data',
    in: ['step', 'top'],
    example: 'length',
    summary: `What a page gives the exercise, one value per line below: its name, then its kind, \`a: number\`, \`f: expr\` (a formula), \`names: string\` (text), \`P: point\`. A page writes these names to give the values, \`<SegmentLength names="AB" a={1} b={4} />\`, and the prompt, the grading and the coach read them by the same names, \`$#names$\`.

\`?\` makes a value optional, \`figure?: boolean\`; \`= …\` gives the value used when the page leaves it out, \`decimals: number = 1\`. A \`/** … */\` comment above a value says what it is when one hovers over it.

Written outside an exercise, \`data FunctionData\` names data that several exercises share: \`...FunctionData\` takes it back in an exercise's data.

**Why**: the data is saved with every answer, to show the question exactly as it was asked.`,
    compiled: `export const SegmentLengthData = $data({
  /** The names of the two points, such as \`AB\`. */
  names: 'string',
  a: 'number',
  b: 'number',
})`,
  },
  {
    name: 'require',
    in: ['data', 'inputs'],
    example: 'length',
    summary: `A condition the data, or an answer, must meet, with below it, indented, the message read when it doesn't.

Under \`data\`, the teacher reads the message: the page refuses data that makes no sense, such as two points at the same place. Under \`inputs\`, the student reads it as long as their answer doesn't meet the condition: the answer can't be sent yet, and doesn't count as a mistake. Use it for an answer that can't be graded, such as a fraction where a polynomial is asked.

**Why**: a question that makes no sense is caught while the page is written, not by the students.`,
    compiled: `.require((scope) => (scope.a !== scope.b), "The two points must be different")`,
  },
  {
    name: 'complete',
    in: ['data'],
    example: 'chains',
    summary: `A function, written under \`helpers\`, that completes the data from what follows from it, such as the names of a triangle's sides from its vertices: it returns the completed data, or a message that refuses it. \`complete nameSides\` gives it all the data; \`complete nameSides(vertices)\` only what it reads.

What the exercise computes for its question, such as the expected answer, is a value of the exercise instead: \`expected = …\`.`,
    compiled: `.complete(simplifyFunction)`,
  },
  {
    name: 'default',
    in: ['data'],
    example: 'chains',
    summary: `The value of a field of shared data (\`...FunctionData\`) when the page leaves it out, computed from the other fields. A field of the exercise's own data gives it on its line instead: \`figure: boolean = false\`.`,
    compiled: `.default('figure', (scope) => (scope.f.isPolynomial()))`,
  },
  {
    name: 'inputs',
    in: ['step'],
    example: 'length',
    summary: `What the student answers, one answer per line below: its name, then its form, \`attempt: exact\` (an exact value: a rounded decimal is refused), \`expr\` (a formula), \`number\`, \`polynomial\`, \`[number, number]\` (a point to place)… Each form comes with its own box, which \`[attempt]\` places in the question.

The name is how the grading and the coach read the answer, and it is saved with it. Name it as what the student gave, which may be wrong: \`attempt\`, or \`attemptX\` and \`attemptY\` for several, never \`length\`, which would read as the right length.

\`require\`, below an answer, refuses an answer that hasn't the form asked for, with the message the student reads.`,
    compiled: `inputs: {
  attempt: $field('exact')
    .require(…, "Écris un nombre."),
}`,
  },
  {
    name: 'prompt',
    in: ['step'],
    example: 'length',
    summary: `The question, written as text: a new line at the end of each clause, a blank line between two paragraphs, \`$…$\` for a formula, \`$$…$$\` for a formula on its own line, \`#name\` for a value (\`#names\`, \`#P.coordinates()\`), \`\` \`…\` \`\` for code, \`**…**\` for bold, and a tag for a component of the platform (\`<AxesFigure … />\`).

\`attempt\` writes the line with the answer boxes, and \`if\` / \`else\` a part that depends on the data. The compiler checks French typography (no-break spaces before \`?\` and \`:\`) and inclusive writing, as everywhere on the site.`,
    compiled: `prompt: (ctx) => {
  …
  <p>Sur une droite graduée, {$tex\`\${scope.names[0]}\`} est en {$tex\`\${scope.a}\`} …`,
  },
  {
    name: 'attempt',
    in: ['prompt'],
    example: 'length',
    summary: `The line of the question where the student answers: text and formulas around the boxes, each the name of an answer between square brackets, \`[attempt]\`.

The coach also reuses it in the final question, « Tu avais d'abord trouvé $AB = 5$. D'où venait cette réponse ? », unless \`ask\` writes another.`,
    compiled: `<$Attempt>{$tex\`\${scope.names} =\`} {scope.fields.attempt}</$Attempt>`,
  },
  {
    name: 'grade',
    in: ['step'],
    example: 'length',
    summary: `Whether an answer is right: a condition on the data, the answers and the values, true or false.

Compare with the computer algebra system, \`attempt.isEqual(expected)\`, which accepts every equal way of writing the answer ($\\sqrt{9}$ for $3$), rather than the text the student typed. What the exercise really evaluates, such as a factored form, goes here; a form without which the answer can't be read at all is refused in \`inputs\`.

\`if\` / \`else\` below \`grade\` decide in several cases, one condition per line.`,
    compiled: `grade: (ctx) => {
  …
  return (scope.attempt.isEqual(scope.expected))
},`,
  },
  {
    name: 'options',
    in: ['step'],
    example: 'rounding',
    summary: `Settings of the exercise that a page may change for one of its exercises, such as a video offered below the question (\`video\`).`,
    compiled: `options: { video: 'https://www.youtube.com/embed/32u4Pr0-XDk' },`,
  },
  {
    name: 'migration',
    in: ['step'],
    example: 'length',
    summary: `How the answers saved by the previous version of the exercise read in this one, when an answer or a piece of data is renamed or changes meaning. Every saved answer keeps the version it was written with, and is translated whenever it is read.

\`migration rename length to attempt\` renames answers. A migration that changes which answers are right asks the course's teachers to grade the saved answers again.

**Why**: students' answers stay readable, and graded the same way, as the exercise evolves.`,
    compiled: `migrations: [({ data, state: { length, ...state } }) => ({ data, state: { ...state, attempt: length } }), ],`,
  },
  {
    name: 'then',
    in: ['step'],
    example: 'derived',
    summary: `What an exercise built on another one (\`step OppositeSide from MultipleChoice\`) shows once answered, written as text: an explanation, or a completed figure.`,
    compiled: `children: (ctx) => {
  …
  <p>Le côté opposé à {$tex\`\${scope.vertex}\`} est {$tex\`\${scope.side}\`} …`,
  },
  {
    name: 'feedback',
    in: ['step'],
    example: 'length',
    summary: `What the coach does after a wrong answer, written as its cases. In this order:

1. each explanation (\`explain\`) whose \`when\` holds is said;
2. the first frequent mistake (\`mistake\`) the answer comes from decides what follows: the coach names it (\`tell\`), hints at it (\`hint\`), or guides the student;
3. otherwise, the first guidance (\`guide\`) that applies is played, then the question is asked again;
4. once the answer is right after guidance, the final question (\`ask\`) asks which mistake the first answer came from, then gives that mistake's advice (\`tip\`).

Each case gives example answers that lead to it (\`example\`): the tests check that they do, so no case is written for nothing.`,
    compiled: `feedback: $feedback({
  answer: …,
  mistakes: [ … ],
  guides: [ … ],
  correct: …,
}),`,
  },
  {
    name: 'answer',
    in: ['feedback'],
    example: 'length',
    summary: `The right answer, written as the answers are (\`{ attempt: … }\`), for the frequent mistakes (\`mistake\`): without them, leave it out.

**Why**: a "mistake" that the right answer would also match, with this data, isn't one here: the coach doesn't look for it, and the final question doesn't offer it.`,
    compiled: `answer: (scope) => ({ attempt: scope.expected }),`,
  },
  {
    name: 'accept',
    in: ['feedback'],
    example: 'length',
    summary: `Another right answer, written differently from the expected one ($\\sqrt{9}$ for $3$, a constant $K$ rather than $C$), with its data: the tests check that the exercise accepts it.

**Why**: refusing a right answer discourages a student more than anything; every right way of writing it that students may use deserves its \`accept\`.`,
    compiled: `accept: [{ names: 'AB', a: 1, b: 4, attempt: '\\\\sqrt{9}' }, ],`,
  },
  {
    name: 'ask',
    in: ['feedback'],
    example: 'length',
    summary: `The final question: once the student finds the right answer after guidance, the coach asks where the first answer came from, offering the descriptions (\`description\`) of the frequent mistakes, then gives the advice (\`tip\`) of the one the student recognises.

Without \`ask\`, the compiler writes it from the answer line: « Tu avais d'abord trouvé $AB = …$. D'où venait cette réponse ? ».

**Why**: recognising one's own mistake, once it is corrected, helps not to make it again. It is asked once per exercise, not in the exercises asked during guidance.`,
    compiled: `ask: (scope) => <>Tu avais d'abord trouvé {$tex\`\${scope.attempt}\`}. D'où venait cette réponse{'\\u202f'}?</>,`,
  },
  {
    name: 'ask',
    in: chains,
    example: 'length',
    summary: `A step of guidance: asks another exercise, on the data between braces, which the student must solve to go on. That exercise has its own coach: a mistake there is guided in turn.

\`as difference\` names what the student answered there, so that the next steps can read it: after \`ask Difference { from: a, to: b } as difference\`, \`#difference.attempt\` is that answer.

**Why**: the question is broken into simpler steps, which the student solves rather than reads.`,
    compiled: `.ask(Difference, (scope) => ({ from: scope.a, to: scope.b }), 'difference')`,
  },
  {
    name: 'exampleData',
    in: ['feedback'],
    example: 'length',
    summary: `The data of the examples (\`example\`, \`accept\`) of this \`feedback\` that write only an answer: each then writes only what sets it apart, \`example { attempt: '-3' }\`.

An example that writes some data writes it all, and takes nothing from \`exampleData\`: every example reads as it is.`,
    compiled: `examples: [{ names: 'AB', a: 1, b: 4, attempt: '-3', }, ]`,
  },
  {
    name: 'scaffold',
    in: ['feedback'],
    example: 'chains',
    summary: `The guidance of the frequent mistakes that have no steps of their own, when most lead to the same one, such as checking an antiderivative by differentiating it. Each of them plays it, unless the coach names the mistake (\`tell\`).

A wrong answer that no mistake explains still goes to the first \`guide\` that applies.`,
    compiled: `{ name: 'derivative-instead', …, steps: (g) => g.use(…) … }`,
  },
  {
    name: 'explain',
    in: ['feedback'],
    example: 'rounding',
    summary: `An explanation, said after every wrong answer for which its \`when\` holds (after every wrong answer, without \`when\`), before the mistake or guidance that follows.

Its name, \`explain too-large\`, is how the tests and the conversations they replay refer to it, and how the page marks the cases it shows.

For instance, when a factorisation isn't equal to the expression, show its expansion, then guide towards the right technique: the explanation says what is wrong, the guidance how to go about it.`,
    compiled: `explain: [
  { name: 'too-large', when: async (scope) => …, say: (scope) => <>Un angle aigu d'un triangle rectangle est plus petit que 90°.</>, … },
],`,
  },
  {
    name: 'correct',
    in: ['feedback'],
    example: 'length',
    summary: `What the coach says after a right answer, when its \`when\` holds (always, without \`when\`): for instance, a figure drawn with the student's values, which only a right answer can draw.`,
    compiled: `correct: { say: (scope) => <>Bravo{'\\u00a0'}: {$tex\`\${scope.names} = \${scope.expected}\`}.</>, },`,
  },
  {
    name: 'mistake',
    in: ['feedback'],
    example: 'length',
    summary: `A frequent mistake, and what the coach does when the answer comes from it. Write them from the most frequent to the least: the first one the answer comes from decides.

Its name, \`mistake reversed\`, is how the tests and the conversations they replay refer to it, and how the coach knows the same mistake came back (\`tell again\`). It is never shown to students.

What it gives decides what follows:
- \`tell\`: the coach names it at once, then asks the question again. For a mistake of form the student wouldn't see alone (a rounding, a calculator in radians).
- \`hint\`: a hint that shows it without naming it, then the question again. For a near miss; a second one leads to guidance.
- neither: guidance, its own steps or the first \`guide\` that applies, then the question again.

A guided mistake gives its \`description\` to the final question, and its advice (\`tip\`).`,
    compiled: `mistakes: [
  { name: 'reversed', when: (scope) => (scope.attempt.isEqual(scope.a - scope.b)), description: …, hint: …, tip: …, examples: … },
],`,
  },
  {
    name: 'guide',
    in: ['feedback'],
    example: 'length',
    summary: `Guidance: steps (\`say\`, \`ask\`, \`use\`…) after a wrong answer that no frequent mistake explains, then the question asked again.

The first one whose \`when\` holds applies; put last a guidance without \`when\`, which always applies. Its name, \`guide on-the-line\`, is how the tests and the conversations they replay refer to it.

**Why**: help goes where the mistake is, and asks what the student missed, not what comes before it; it goes down to a part only after a mistake on that part.`,
    compiled: `guides: [
  { name: 'on-the-line', steps: (g) => g.say(…).ask(…), examples: … },
],`,
  },
  {
    name: 'if',
    in: ['grade'],
    example: 'rounding',
    summary: `Grading that depends on the data or the answer: below \`if condition\`, the verdict when it holds; \`else if\` and \`else\` give the others, and \`else\` ends, since grading decides about every answer.

**Why**: a list of cases reads line by line.`,
    compiled: `return ((await Promise.resolve(scope.exact)) ? … : (scope.attempt.isRoundingOf(scope.expected, scope.decimals)))`,
  },
  {
    name: 'else',
    in: ['grade'],
    example: 'rounding',
    summary: `The verdict when the conditions of the \`if\` above don't hold: \`else if condition\` adds another case, \`else\` alone ends the grading.`,
    compiled: `: (scope.attempt.isRoundingOf(scope.expected, scope.decimals))`,
  },
  {
    name: 'if',
    in: choosing,
    example: 'rounding',
    summary: `The lines written below, only when the condition holds; \`else if\` and \`else\` give the others. For a question or a text that depends on the data: named vertices or not, an exact value or a rounded one.

In each branch, the editor knows what the condition checked: below \`if vertices\`, \`#vertices\` exists.`,
    compiled: `{(scope.exact) ? <><p>Donne la valeur exacte de l'angle.</p></> : <><p>Donne l'angle arrondi à {scope.decimals} décimale.</p></>}`,
  },
  {
    name: 'else',
    in: choosing,
    example: 'rounding',
    summary: `After the lines of an \`if\`: \`else if condition\` chooses others when its condition holds, \`else\` those that remain.`,
    compiled: `: <><p>Donne l'angle arrondi à {scope.decimals} décimale.</p></>`,
  },
  {
    name: 'possible if',
    in: ['mistake'],
    example: 'rounding',
    summary: `Whether the mistake can happen with this data, which it alone reads: otherwise the coach doesn't look for it, and the final question doesn't offer it.

For instance, a calculator in radians only matters when a rounded angle is asked.`,
    compiled: `possible: (scope) => (!scope.exact),`,
  },
  {
    name: 'when',
    in: ['mistake', 'explain', 'guide', 'correct'],
    example: 'length',
    summary: `When the case applies: a condition on the data, the answers and the values, true or false; several \`when\` must all hold. A comparison that takes time, \`attempt.isEqual(expected)\`, is waited for without anything more to write.

A mistake's \`when\` is also tried on the right answer (\`answer\`), to set aside a mistake that would give it.

In guidance, \`when name = …\` computes a value, and the case applies only when it exists; its steps read it by that name.

In a Python exercise, a mistake's \`when\` reads the student's code: \`when code calls np.arange\`, \`when code doesn't use for\`.`,
    compiled: `when: (scope) => (scope.attempt.isEqual(scope.a - scope.b)),`,
  },
  {
    name: 'example',
    in: ['mistake', 'explain', 'guide'],
    example: 'length',
    summary: `An answer, with its data, that must lead to this case, as the student would type it. The tests check that it does, then replay the conversation on the page.

LaTeX is written as on a page, one backslash per command: \`'\\frac{1}{2}'\`. With \`exampleData\`, an example writes only the answer.

**Why**: every case has at least one real answer that leads to it; a case that another one hides is reported.`,
    compiled: `examples: [{ names: 'AB', a: 1, b: 4, attempt: '-3', }, ]`,
  },
  {
    name: 'tell',
    in: ['mistake'],
    example: 'rounding',
    at: 'tell Ta',
    summary: `What the coach says: it names the mistake at once, then asks the question again, without guidance or final question.

For a mistake the student wouldn't see alone, often of form: rounding too early, a decimal instead of the exact value, a calculator in the other unit.`,
    compiled: `tell: (scope) => <>Ta réponse est en radians{'\\u00a0'}: passe ta calculatrice en degrés.</>,`,
  },
  {
    name: 'tell again',
    in: ['mistake'],
    example: 'rounding',
    summary: `What the coach says when the same mistake comes back right after \`tell\`: more concrete, since \`tell\` wasn't enough, such as the key to press.`,
    compiled: `tellAgain: (scope) => <>Arrondis à {scope.decimals} décimale{'\\u00a0'}: 53,13 devient 53,1.</>,`,
  },
  {
    name: 'again',
    in: ['guide', 'each', 'fragment'],
    example: 'chains',
    summary: `A step of guidance: asks the exercise's own question again, about other data, before going on; for instance, finding an antiderivative of each term of a sum.

It is not the question asked again at the end of the guidance, which the compiler writes by itself.`,
    compiled: `.again((scope) => ({ f: scope.term, variable: scope.variable }))`,
  },
  {
    name: 'hint',
    in: ['mistake'],
    example: 'length',
    summary: `A hint that shows the mistake without naming it, then the question again: « Une longueur peut-elle être négative ? ».

For a near miss. When a similar mistake follows at once, the hint wasn't enough: guidance takes over.

**Why**: a student who finds their mistake remembers it better than one who is told.`,
    compiled: `hint: (scope) => <>Une longueur peut-elle être négative{'\\u202f'}?</>,`,
  },
  {
    name: 'description',
    in: ['mistake'],
    example: 'length',
    summary: `The mistake as the student would describe it, in the first person: « J'ai soustrait dans le mauvais ordre ». The final question offers it among the descriptions of the other mistakes.

A mistake with a description and no \`hint\` leads straight to guidance.`,
    compiled: `description: (scope) => <>J'ai soustrait dans le mauvais ordre</>,`,
  },
  {
    name: 'tip',
    in: ['mistake'],
    example: 'length',
    summary: `The advice the coach gives when the student recognises this mistake in the final question: a way of working that avoids it next time, rather than the correction once more.

For instance, looking at the triangle rather than the formula, or counting the squares on the figure.`,
    compiled: `tip: (scope) => <>Soustrais toujours la plus petite valeur de la plus grande.</>,`,
  },
  {
    name: 'say',
    in: ['explain', 'correct'],
    example: 'length',
    summary: `What the coach says, written as text: formulas \`$…$\`, values \`#name\`, components.`,
    compiled: `say: (scope) => <>Bravo{'\\u00a0'}: {$tex\`\${scope.names} = \${scope.expected}\`}.</>,`,
  },
  {
    name: 'say',
    in: chains,
    example: 'length',
    summary: `A step of guidance: the coach says this text. Keep it short, and let the student work: a question (\`ask\`) is worth more than an explanation.`,
    compiled: `.say((scope) => <>{$tex\`\${scope.names[0]}\`} est en {$tex\`\${scope.a}\`} …</>)`,
  },
  {
    name: 'show',
    in: chains,
    example: 'chains',
    summary: `A step of guidance: shows what is neither the coach nor an exercise, such as a figure to move.`,
    compiled: `.show((scope) => <><AreaFigure f={scope.f} /></>)`,
  },
  {
    name: 'use',
    in: chains,
    example: 'chains',
    summary: `A step of guidance: plays steps that several exercises share (a \`fragment\`, named after \`use\`), then goes on.`,
    compiled: `.use((checkByDifferentiating) => checkByDifferentiating.say(…).ask(…))`,
  },
  {
    name: 'each',
    in: chains,
    example: 'chains',
    summary: `A step of guidance: plays the steps written below once for each item of a list, then goes on; for instance, an antiderivative for each term of a sum.

\`each term in terms\` names the current item \`term\`, so that the steps below can read it: \`again { f: term, variable }\`.`,
    compiled: `.each('term', (scope) => (scope.terms), (b) => b.again(…))`,
  },
  {
    name: 'if',
    in: chains,
    example: 'chains',
    summary: `A step of guidance: the steps written below, only when the condition holds, then the guidance goes on; \`else if\` and \`else\` give the others.

\`if name = …\` computes a value, and applies only when it exists; the steps below read it by that name. \`if name\` checks that a piece of data was given.`,
    compiled: `.choose([{ steps: (b) => b.when('figure').show(…) }, { steps: (b) => b.say(…) }, ])`,
  },
  {
    name: 'else',
    in: chains,
    example: 'chains',
    summary: `After the steps of an \`if\`: \`else if condition\` gives others when its condition holds, \`else\` those that remain; then the guidance goes on.`,
    compiled: `{ steps: (b) => b.say((scope) => <>Additionne ces primitives.</>) }`,
  },
  {
    name: 'move',
    in: chains,
    example: 'chains',
    summary: `\`move on\` ends the guidance with the rest of the page, rather than with the question asked again, and without final question.

For a correction the student only needs to read, such as a corrected choice: asking it again would teach nothing.`,
    compiled: `.moveOn()`,
  },
  {
    name: 'exercise',
    in: ['top'],
    example: 'python',
    summary: `An exercise that appears once, with its data written in it, such as a Python exercise (\`exercise Fibonacci from PythonCode\`): its question, its checks and a model solution. A page shows it by its name, \`<Fibonacci />\`, which is why it has one.

Its parts are those of the exercise it is built on: \`id\`, \`skill\`, \`prompt\`, \`initialCode\`, then \`reference\`, the \`check\`, the \`mistake\` read in the code and \`solution\`.

**Why**: the question, what is checked and the mistakes recognised stay side by side, in a form a teacher can read.`,
    compiled: `export const Fibonacci = () => {
  return (
    <PythonCode
      id={"fibonacci"}
      …
    />
  )
}`,
  },
  {
    name: 'id',
    in: ['exercise'],
    example: 'python',
    summary: `The exercise's name on its page, saved with every answer: it finds the student's answer again when the page reloads, and is the address of the exercise on the page (\`#fibonacci\`).

**Never change it** once the exercise is published: the answers already given would be lost to the students.`,
    compiled: `id={"fibonacci"}`,
  },
  {
    name: 'skill',
    in: ['exercise'],
    example: 'python',
    summary: `The skill the exercise practises, one of the platform's list of skills: every answer counts towards the student's mastery of it.

**Why**: a skill is a notion, not a question: several exercises share it.`,
    compiled: `skill={"algorithms/recursion"}`,
  },
  {
    name: 'prompt',
    in: ['exercise'],
    example: 'python',
    summary: `The question, written as text: a new line at the end of each clause, a blank line between two paragraphs, \`\` \`…\` \`\` for code, \`**…**\` for bold, \`$…$\` for a formula, \`#name\` for a value, a tag for a component of the platform.

The compiler checks French typography (no-break spaces before \`?\` and \`:\`) and inclusive writing, except in a course written in English.`,
    compiled: `prompt={<>
  <p>Écris <code>fib(n)</code>, le n-ième nombre de Fibonacci …</p>
</>}`,
  },
  {
    name: 'math',
    in: ['exercise'],
    example: 'python',
    summary: `Adds NumPy and dual numbers to the exercise's Python, and shows Matplotlib's plots.`,
    compiled: `math={true}`,
  },
  {
    name: 'mode',
    in: ['exercise', 'step'],
    example: 'python',
    summary: `When the student's code runs: at every change by default, or \`'manual'\`, only when they click Run, for a program that takes long to run.`,
    compiled: `mode={'manual' as const}`,
  },
  {
    name: 'layout',
    in: ['exercise'],
    example: 'python',
    summary: `\`'side'\` places the plot and the console to the right of the editor, as in a sandbox.`,
    compiled: `layout={'side' as const}`,
  },
  {
    name: 'explainErrors',
    in: ['exercise'],
    example: 'python',
    summary: `\`false\` shows only Python's error message, without the coach's explanation: when the exercise is about reading an error.`,
    compiled: `explainErrors={false}`,
  },
  {
    name: 'initialCode',
    in: ['exercise', 'step'],
    example: 'python',
    summary: `The code the editor shows at first, in Python, below. It runs as soon as it appears: put \`pass\` in a function still empty.

\`#{expression}\` inserts a value of the page into it, \`#{n}\`.`,
    compiled: `initialCode={\`def fib(n):
    pass\`}`,
  },
  {
    name: 'reference',
    in: ['exercise', 'step', 'check'],
    example: 'python',
    summary: `A right solution, in Python, below, to which the checks (\`check\`) compare the student's program: each call written in a check is made to both, and the results must be equal.

Written at the level of the exercise, it serves all its checks; written in a check, that check alone. Students never see it.

**Why**: comparing with a solution spares writing the expected value of every call, and for a call that fails, the student sees what their program gives and what was expected.`,
    compiled: `const $model = \`def fib(n):
    return 1 if n < 2 else fib(n - 1) + fib(n - 2)\``,
  },
  {
    name: 'checker',
    in: ['exercise', 'step', 'check'],
    example: 'pythonStep',
    summary: `A Python function, \`check(f, *arguments)\`, that judges a call when several answers are right (an order among others, one path among several): it calls the student's function and returns a message that explains what is wrong, or nothing when it is right.

Like \`reference\`, it serves every check of the exercise, or the one check where it is written.`,
    compiled: `expect.function('total').toPass(\`def check(total, n):
    …`,
  },
  {
    name: 'given',
    in: ['exercise', 'step', 'check'],
    example: 'python',
    summary: `Python code, below, run before the reference, as the student's program runs it before their answer: the imports and the variables the question gives (\`import numpy as np\`, \`x = 1\`).`,
    compiled: `const $given = \`import numpy as np\``,
  },
  {
    name: 'check',
    in: ['exercise', 'step', 'each', 'if', 'else'],
    example: 'python',
    summary: `A check, which the student sees in a list, with its text, ticked or not. Below it, what it checks:

- calls of the function, one per line, in Python, \`fib(5)\`, compared with the \`reference\` (or judged by the \`checker\`);
- \`f(2) returns 4\`, \`f(0) raises ValueError\`, \`x equals np.pi\`;
- \`shows 21\` or \`prints 21\`, what the program prints;
- \`output equals …\`: the last value computed, compared with that of the Python written after it;
- \`plots np.sin(x) on [0, 10]\`, \`axes named\`;
- \`f exists\`;
- \`code calls np.arange\`, \`code doesn't use for\`: what the code contains, its comments and strings left out.

\`within 1e-9\` accepts a rounding error, and \`mistake …\` recognises a frequent wrong answer.

**Why**: one check per idea (the simple case, the edge cases, speed) tells the student what already works and what is left to fix.`,
    compiled: `[\`Les premiers nombres\`]: expect.function('fib').toBehaveLike($model, [\`fib(0)\`, \`fib(5)\`, ], …)`,
  },
  {
    name: 'within',
    in: ['check'],
    example: 'python',
    summary: `The error accepted on a number: \`within 1e-9\` accepts a result up to $10^{-9}$ away.

**Why**: a right computation with decimals doesn't always give exactly the expected value: \`0.1 + 0.2\` gives \`0.30000000000000004\`.`,
    compiled: `{ given: $given, error: 1e-9 }`,
  },
  {
    name: 'points',
    in: ['check'],
    example: 'python',
    summary: `The number of points at which a plotted curve (\`plots …\`) is compared with the expected one.`,
    compiled: `{ points: 50 }`,
  },
  {
    name: 'mistake',
    in: ['check'],
    example: 'python',
    summary: `A frequent wrong answer, and what the coach says when the program gives it: the text on the line, the wrong value below, written as the right one is (in Python for \`equals\` and the calls compared with the reference, in TypeScript for \`returns\` and \`shows\`).

\`mistake from orderMistake(100)\` takes those a function gives. The most frequent first: the first one recognised is the one the student reads.

**Why**: "the result is wrong" doesn't help; naming the mistake (an open interval, the number of intervals instead of the number of points) says where to look.`,
    compiled: `mistakes: {
  [\`Tu commences à 0 : \\\`fib(0)\\\` vaut 1.\`]: \`8\`,
}`,
  },
  {
    name: 'mistake',
    in: ['exercise', 'step', 'each', 'if', 'else'],
    example: 'python',
    summary: `A mistake read in the student's code, and what the coach says about it: the text on the line, and below it \`when\` followed by what the code contains, \`when code calls np.arange\`, \`when code doesn't use for\`.

\`mistake from dualMistakes\` takes those a shared function gives.

**Why**: some mistakes show before the program even runs (a forbidden function, a missing loop); saying so early spares searching the results.`,
    compiled: `mistakes={(code) => ({
  [\`Une boucle suffit ici, sans récursion.\`]: code.not.toUse(\`for\`),
})}`,
  },
  {
    name: 'solution',
    in: ['exercise'],
    example: 'python',
    summary: `A right answer, in Python, below, written as a student would write it: the tests give it to the exercise, and fail if a check refuses it. It is neither saved nor sent to students' browsers.

**Why**: it proves that the exercise can be done as asked, and that its checks accept a right answer that isn't the reference.`,
    compiled: `solution={{ code: \`def fib(n):
    a, b = 1, 1
    …`,
  },
  {
    name: 'if',
    in: ['exercise', 'step', 'check'],
    example: 'pythonStep',
    at: 'if large',
    summary: `The checks, mistakes or lines written below, only when the condition holds; \`else if\` and \`else\` give the others. For an exercise whose checks depend on its data: one method or another, an average asked or not.`,
    compiled: `...((scope.large) ? {
  [\`Pour un grand n, la formule va plus vite qu'une boucle.\`]: code.toUse(\`for\`),
} : { … })`,
  },
  {
    name: 'else',
    in: ['exercise', 'step', 'check'],
    example: 'pythonStep',
    summary: `The lines written below, when the condition of the \`if\` before is false; \`else if\` adds another condition.`,
    compiled: `: {
  [\`Une boucle \\\`for\\\` suffit.\`]: code.not.toUse(\`for\`),
}`,
  },
  {
    name: 'each',
    in: ['exercise', 'step', 'check'],
    example: 'pythonStep',
    summary: `The checks or mistakes written below, once for each item of a list, under the name given: \`each n in [3, 10]\` names the current item \`n\`, which the lines below read, \`#n\`, \`#{n}\`. \`each [variable, value] in Object.entries(vars)\` takes pairs.`,
    compiled: `...Object.fromEntries(([3, 10]).flatMap((n) => …
  [\`Le programme affiche total(\${scope.n})\`, expect.output() …`,
  },
]

/**
 * The block whose keywords a line may start with, from the blocks it is written in:
 * in a chain's `if` or `else`, the steps of the chain, and elsewhere, the lines that `if` chooses.
 */
function resolveParent(parents: string[]) {
  const block = parents.findLast((parent) => parent !== 'if' && parent !== 'else')!
  return chains.includes(block) ? block : parents.at(-1)!
}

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
    return findParents(line.children, offset, [...parents, line.keyword])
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
  const keyword = keywords.find((k) => k.name === line.keyword && k.in.includes(parent))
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

/**
 * The part of `keyword`'s example around it: the lines that lead to it open, every other line folded to its first,
 * with `…` for what it holds, and the line of the keyword whole. Below `helpers`, only its first line.
 */
function showExample(keyword: Keyword) {
  const source = examples[keyword.example]
  const path = findExamplePath(keyword)!
  const text = (line: Line) => ' '.repeat(line.indent) + source.slice(line.start, line.end)
  const whole = (line: Line): string[] => [text(line), ...line.children.flatMap(whole)]
  const show = (lines: Line[], depth: number): string[] =>
    lines.flatMap((line) => {
      if (line.start === path.at(-1)!.start) return whole(line)
      if (line.start === path[depth]?.start) return [text(line), ...show(line.children, depth + 1)]
      const folded = line.children[0] && ' '.repeat(line.children[0].indent) + '…'
      return folded ? [text(line), folded] : [text(line)]
    })
  const helpers = findHelpers(source)
  const blocks = parseLines(source.slice(0, helpers?.marker)).map((line) =>
    show([line], 0).join('\n'),
  )
  if (helpers)
    blocks.push(keyword.name === 'helpers' ? `helpers\n\n${helpers.code.trim()}` : 'helpers\n…')
  return blocks.join('\n\n')
}

/** What the keyword at `offset` of a `.step` file does, where it is written, or `undefined` elsewhere. */
export function describeKeyword(source: string, offset: number) {
  const found = findKeyword(source, offset)
  if (!found) return undefined
  const { keyword, line } = found
  return {
    start: line.start,
    end: line.start + line.keyword.length,
    text: [
      keyword.summary,
      `**Example**\n\n\`\`\`step\n${showExample(keyword)}\n\`\`\``,
      `**What the platform runs**: the compiler turns this into TypeScript, the language the site is written in.\n\n\`\`\`tsx\n${keyword.compiled}\n\`\`\``,
    ].join('\n\n'),
  }
}

/** The keywords a line may start with, in the block that its indentation, at `offset`, puts it in. */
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
    parents = [...parents, last.keyword]
    level = last.children
  }
  const parent = resolveParent(parents)
  const seen = new Set<string>()
  return keywords.filter((k) => k.in.includes(parent) && !seen.has(k.name) && seen.add(k.name))
}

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
        doc: comment?.replace(/^\s*\* ?/gm, '').trim(),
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
