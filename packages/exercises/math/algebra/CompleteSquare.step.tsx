// Generated from CompleteSquare.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/**
 * What a page gives this exercise: a polynomial of the second degree, `<CompleteSquare expr="x^2 + 6x + 1" />`,
 * and its variable when it has several letters, `variable="t"`. Without `variable`, it is the polynomial's only letter.
 */
export const CompleteSquareData = withVariable(
  {
    /** The polynomial of the second degree, in any form, such as `2(x - 1)^2 + 3`: the question shows it expanded. */
    expr: 'expr',
  },
  'expr',
)

/** The skill practised: completing the square when the coefficient of `x^2` is 1, as in `x^2 + 6x + 1`, or in general, as in `2x^2 + 4x + 5`. */
export async function findSquareSkill(
  polynomial: Expression<'output'>,
  variable: string,
): Promise<SkillId> {
  const leading = (await polynomial.coefficients(variable)).at(-1)
  return (await leading?.isEqual(1))
    ? 'algebra/completing-the-square/monic'
    : 'algebra/completing-the-square/general'
}

type Canonical = Record<'a' | 'b' | 'c' | 'h' | 'k', Expression<'output'>>

/**
 * The numbers of the polynomial `ax^2 + bx + c` and of its completed square `a(x - h)^2 + k`:
 * `a`, `b`, `c`, then `h = -\frac{b}{2a}` and `k = c - ah^2`, the constant term less what the square adds.
 * For `x^2 + 6x + 1`: `a = 1`, `b = 6`, `c = 1`, `h = -3`, `k = -8`, so `(x + 3)^2 - 8`.
 */
export async function findCanonicalForm(
  polynomial: Expression<'output'>,
  variable: string,
): Promise<Canonical> {
  const [c, b, a] = await polynomial.coefficients(variable)
  const h = b!.divide(a!.multiply(2)).negate().simplify()
  return { a: a!, b: b!, c: c!, h, k: c!.subtract(a!.multiply(h).multiply(h)).simplify() }
}

/** The square `(x - h)^2`, written simply: `(x + 3)^2` for `h = -3`, rather than `(x - (-3))^2`. */
export const writeSquare = (h: Expression<'output'>, variable: string) =>
  parse('Y^2').subs({ Y: parse(variable).subtract(h).simplify() })

/** The completed square `a(x - h)^2 + k`: `2(x + 1)^2 + 3` for `a = 2`, `h = -1`, `k = 3`. */
export const writeSquareForm = (
  a: Expression<'output'>,
  h: Expression<'output'>,
  k: Expression<'output'>,
  variable: string,
) => parse('A Y + K').subs({ A: a, Y: writeSquare(h, variable), K: k })

/**
 * What a student who makes a frequent mistake writes instead of the completed square, for `x^2 + 6x + 1` (`(x + 3)^2 - 8`):
 * `innerSign`, the sign in the bracket wrong, `(x - 3)^2 - 8`;
 * `constantKept`, the constant term kept without taking away what the square adds, `(x + 3)^2 + 1`;
 * `notHalved`, the coefficient of `x` put in the bracket without halving it, `(x + 6)^2 - 35`;
 * `leadingIgnored`, the coefficient of `x^2` forgotten: `(x + 2)^2 + 1` for `2x^2 + 4x + 5`.
 */
export function writeWrongForms({ a, b, c, h, k }: Canonical, variable: string) {
  const square = (e: Expression<'output'>) => e.multiply(e)
  const doubled = h.multiply(2)
  const monicH = b.divide(-2)
  return {
    innerSign: writeSquareForm(a, h.negate(), k, variable),
    constantKept: writeSquareForm(a, h, c, variable),
    notHalved: writeSquareForm(a, doubled, c.subtract(a.multiply(square(doubled))), variable),
    leadingIgnored: writeSquareForm(parse('1'), monicH, c.subtract(square(monicH)), variable),
  }
}

/** Whether a number is written without a minus sign, as `3`, and isn't 0: the figure draws it as a length. */
export async function isWrittenPositive(value: Expression<'output'>) {
  const written = (await value.simplify().latex()).trimStart()
  return !written.startsWith('-') && written !== '0'
}

/** The polynomial with its leading coefficient taken out and the square completed inside: `2\left((x + 1)^2 - 1\right) + 5` for `2x^2 + 4x + 5`. */
export const writeFactoredOut = ({ a, h, c }: Canonical, variable: string) =>
  parse('A \\cdot (Y - D) + C').subs({ A: a, Y: writeSquare(h, variable), D: h.multiply(h).simplify(), C: c })

/** The terms in `x` of a polynomial, `ax^2 + bx`: `2x^2 + 4x` for `2x^2 + 4x + 5`. */
export const writeXTerms = (a: Expression<'output'>, b: Expression<'output'>, variable: string) =>
  a.multiply(parse(variable).multiply(parse(variable))).add(b.multiply(parse(variable))).expand()
// end of helpers
import { expr as parse, withVariable, type Expression } from '@learning/core'
import { IdentityFigure } from './IdentityFigure'
import { Quotient } from './Quotient.step.tsx'
import { type SkillId } from '@learning/skills'
/**
 * Asks to complete the square of a polynomial of the second degree, shown expanded:
 * the answer must equal it and contain its variable only once, as in `2(x - 1)^2 + 3`.
 * Its skill is the monic case when the leading coefficient is 1, the general case otherwise.
 * An answer equal to the polynomial but not completed is named at once.
 * After a frequent mistake (the sign in the bracket, the constant term kept, the coefficient not halved,
 * the leading coefficient forgotten), a hint to expand the answer, and the question again;
 * if it comes back, or after any other answer, the student builds the square, on its figure when the coefficient of `x` is positive:
 * the leading coefficient taken out of the terms in `x` (`Quotient`), the square they begin (`CompletedSquare`),
 * then what to add to it (`SquareRemainder`), and the question again.
 * Once right, the student says which mistake the first answer came from.
 *
 * @example
 * <CompleteSquare id="carre" expr="2(x - 1)^2 + 3" />
 * <CompleteSquare id="carre-t" expr="t^2 + 4t" variable="t" />
 */
export const CompleteSquare = $createStep({
schema: { data: CompleteSquareData, inputs: { attempt: 'expr' } },
name: "math/algebra/CompleteSquare",
skill: (scope) => (findSquareSkill(scope.expr, scope.variable)),
compute: (v) => v.asked('expanded', (scope) => {
const expanded = scope.expr.expand()
return expanded
}).asked('canonical', (scope) => {
const canonical = findCanonicalForm(scope.expr, scope.variable)
return canonical
}).asked('monic', (scope) => {
const monic = scope.canonical.a.isEqual(1)
return monic
}).asked('expected', (scope) => {
const expected = writeSquareForm(scope.canonical.a, scope.canonical.h, scope.canonical.k, scope.variable)
return expected
}).asked('wrongForms', (scope) => {
const wrongForms = writeWrongForms(scope.canonical, scope.variable)
return wrongForms
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Complète le carré{'\u00a0'}: écris {$tex`${scope.expanded}`} avec un seul {$tex`${scope.variable}`}, sous la forme {$tex`a(${scope.variable} - h)^2 + k`}.</p>
<$Attempt>{$tex`${scope.expanded} =`} {scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
compute: (v) => v.answered('xTerms', (scope) => {
const xTerms = writeXTerms(scope.canonical.a, scope.canonical.b, scope.variable)
return xTerms
}).answered('monicTerms', (scope) => {
const monicTerms = writeXTerms(parse('1'), scope.canonical.b.divide(scope.canonical.a).simplify(), scope.variable)
return monicTerms
}),
answer: (scope) => ({ attempt: scope.expected }),
ask: (scope) => <>Tu avais d'abord trouvé {$tex`${scope.expanded} = ${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ name: 'not-completed', when: async (scope) => ((await Promise.resolve(scope.attempt.isEqual(scope.expr))) && (await Promise.resolve(scope.attempt.count(scope.variable))) !== 1), tell: (scope) => <>Ta réponse est bien égale à {$tex`${scope.expanded}`}, mais {$tex`${scope.variable}`} y apparaît plusieurs fois{'\u00a0'}: il ne doit apparaître qu'une fois, dans le carré.</>, examples: [{ expr: 'x^2 + 6x + 1', attempt: 'x(x + 6) + 1', }, ] }, 
{ name: 'inner-sign', when: (scope) => (scope.attempt.isEqual(scope.wrongForms.innerSign)), description: (scope) => <>Je me suis trompé·e de signe dans la parenthèse</>, hint: (scope) => <>Développe ta réponse{'\u00a0'}: retrouves-tu le terme en {$tex`${scope.variable}`} de {$tex`${scope.expanded}`}{'\u202f'}?</>, tip: (scope) => <>Comme {$tex`(${scope.variable} - h)^2 = ${scope.variable}^2 - 2h${scope.variable} + h^2`}, le nombre dans la parenthèse est l'opposé de la moitié du coefficient de {$tex`${scope.variable}`}.</>, examples: [{ expr: 'x^2 + 6x + 1', attempt: '(x - 3)^2 - 8', }, ] }, 
{ name: 'not-halved', when: (scope) => (scope.attempt.isEqual(scope.wrongForms.notHalved)), description: (scope) => <>J'ai mis le coefficient de {$tex`${scope.variable}`} dans la parenthèse sans le diviser par 2</>, hint: (scope) => <>Développe ta réponse{'\u00a0'}: retrouves-tu le terme en {$tex`${scope.variable}`} de {$tex`${scope.expanded}`}{'\u202f'}?</>, tip: (scope) => <>Le terme en {$tex`${scope.variable}`} de {$tex`(${scope.variable} - h)^2`} est {$tex`-2h${scope.variable}`}{'\u00a0'}: {$tex`h`} est la moitié du coefficient de {$tex`${scope.variable}`}, au signe près.</>, examples: [{ expr: 'x^2 + 6x + 1', attempt: '(x + 6)^2 - 35', }, ] }, 
{ name: 'constant-kept', when: (scope) => (scope.attempt.isEqual(scope.wrongForms.constantKept)), description: (scope) => <>J'ai gardé le terme constant sans retirer ce que le carré ajoute</>, hint: (scope) => <>Développe ta réponse{'\u00a0'}: retrouves-tu le terme constant de {$tex`${scope.expanded}`}{'\u202f'}?</>, tip: (scope) => <>Le carré {$tex`(${scope.variable} - h)^2`} ajoute {$tex`h^2`}{'\u00a0'}: retire-le pour garder l'égalité.</>, examples: [{ expr: 'x^2 + 6x + 1', attempt: '(x + 3)^2 + 1', }, ] }, 
{ name: 'leading-ignored', possible: (scope) => (!scope.monic), when: (scope) => (scope.attempt.isEqual(scope.wrongForms.leadingIgnored)), description: (scope) => <>J'ai oublié de mettre en évidence le coefficient de {$tex`${scope.variable}^2`}</>, hint: (scope) => <>Le coefficient de {$tex`${scope.variable}^2`} est {$tex`${scope.canonical.a}`}{'\u00a0'}: où est-il dans ta réponse{'\u202f'}?</>, tip: (scope) => <>Mets d'abord le coefficient de {$tex`${scope.variable}^2`} en évidence, puis complète le carré dans la parenthèse.</>, examples: [{ expr: '2x^2 + 4x + 5', attempt: '(x + 2)^2 + 1' }, ] }, 
],
guides: [
{ name: 'build-the-square', steps: (g) => g.choose([{ when: (scope) => (!scope.monic), steps: (b) => b.say((scope) => <>Mettons d'abord {$tex`${scope.canonical.a}`} en évidence dans les termes en {$tex`${scope.variable}`}.</>).ask(Quotient, (scope) => ({ expr: scope.xTerms, factor: scope.canonical.a })).ask(CompletedSquare, (scope) => ({ expr: scope.monicTerms, variable: scope.variable })).ask(SquareRemainder, (scope) => ({ expr: scope.monicTerms, variable: scope.variable })).say((scope) => <>
          D'où {$tex`${scope.expanded} = ${writeFactoredOut(scope.canonical, scope.variable)}`}{'\u00a0'}: il reste à distribuer {$tex`${scope.canonical.a}`} et à regrouper les termes constants.</>) }, { steps: (b) => b.ask(CompletedSquare, (scope) => ({ expr: scope.xTerms, variable: scope.variable })).ask(SquareRemainder, (scope) => ({ expr: scope.expanded, variable: scope.variable })) }, ]), examples: [{ expr: 'x^2 + 6x + 1', attempt: '(x + 1)^2', }, { expr: '2x^2 + 4x + 5', attempt: '2(x + 2)^2' }, ] }, 
],
}),
grade: async (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('findSquareSkill')
$checkModuleName<typeof scope>()('findCanonicalForm')
$checkModuleName<typeof scope>()('writeSquareForm')
$checkModuleName<typeof scope>()('writeWrongForms')
$checkModuleName<typeof scope>()('writeXTerms')
$checkModuleName<typeof scope>()('parse')
$checkModuleName<typeof scope>()('writeFactoredOut')
return ((await Promise.resolve(scope.attempt.count(scope.variable))) === 1 && (await Promise.resolve(scope.attempt.isEqual(scope.expr)))
)
},
})
/**
 * Asks which square `(x + p)^2` begins with the terms `x^2 + bx`, the first step in completing a square: `(x + 3)^2` for `x^2 + 6x`.
 * When `b` is positive, a figure shows `x^2 + 6x` as a square of side `x` and two rectangles `x` by `3`, its corner missing.
 * After `(x + 6)^2`, the coefficient not halved, or `(x - 3)^2`, the sign wrong, a hint, and the question again;
 * after another answer, how `(x + p)^2` expands.
 * `CompleteSquare` asks it in its guide.
 *
 * @example
 * <CompletedSquare id="carre-complete" expr="x^2 + 6x" />
 */
export const CompletedSquare = $createStep({
schema: { data: CompleteSquareData, inputs: { attempt: 'expr' } },
name: "math/algebra/CompleteSquare/CompletedSquare",
skill: "algebra/completing-the-square/monic",
compute: (v) => v.asked('canonical', (scope) => {
const canonical = findCanonicalForm(scope.expr, scope.variable)
return canonical
}).asked('half', (scope) => {
const half = scope.canonical.h.negate()
return half
}).asked('figure', (scope) => {
const figure = isWrittenPositive(scope.half)
return figure
}).asked('expected', (scope) => {
const expected = writeSquare(scope.canonical.h, scope.variable)
return expected
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Quel carré {$tex`(${scope.variable} + p)^2`} commence par {$tex`${scope.expr}`}{'\u202f'}?</p>
{(scope.figure) ? <><IdentityFigure kind="square-to-complete" a={parse(scope.variable)} b={scope.half} />
</> : null}
<$Attempt>{$tex`${scope.expr} + \ldots =`} {scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
answer: (scope) => ({ attempt: scope.expected }),
ask: (scope) => <>Tu avais d'abord trouvé {$tex`${scope.expr} + \ldots = ${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ name: 'not-halved', when: (scope) => (scope.attempt.isEqual(writeSquare(scope.canonical.h.multiply(2), scope.variable))), description: (scope) => <>J'ai mis le coefficient de {$tex`${scope.variable}`} dans la parenthèse sans le diviser par 2</>, hint: (scope) => <>Développe ta réponse{'\u00a0'}: retrouves-tu {$tex`${scope.expr}`}{'\u202f'}?</>, tip: (scope) => <>Sur la figure, les deux rectangles se partagent le terme en {$tex`${scope.variable}`}{'\u00a0'}: chacun n'en a que la moitié.</>, examples: [{ expr: 'x^2 + 6x', attempt: '(x + 6)^2', }, ] }, 
{ name: 'inner-sign', when: (scope) => (scope.attempt.isEqual(writeSquare(scope.half, scope.variable))), description: (scope) => <>Je me suis trompé·e de signe dans la parenthèse</>, hint: (scope) => <>Développe ta réponse{'\u00a0'}: retrouves-tu le signe du terme en {$tex`${scope.variable}`} de {$tex`${scope.expr}`}{'\u202f'}?</>, tip: (scope) => <>Le terme en {$tex`${scope.variable}`} de {$tex`(${scope.variable} + p)^2`} est {$tex`2p${scope.variable}`}{'\u00a0'}: {$tex`p`} a le signe du coefficient de {$tex`${scope.variable}`}.</>, examples: [{ expr: 'x^2 + 6x', attempt: '(x - 3)^2', }, ] }, 
],
guides: [
{ name: 'expand', steps: (g) => g.say((scope) => <>Comme {$tex`(${scope.variable} + p)^2 = ${scope.variable}^2 + 2p${scope.variable} + p^2`}, le terme en {$tex`${scope.variable}`} donne {$tex`2p`}{'\u00a0'}: pour {$tex`${scope.expr}`}, que vaut {$tex`p`}{'\u202f'}?</>), examples: [{ expr: 'x^2 + 6x', attempt: '(x + 1)^2', }, ] }, 
],
}),
grade: async (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('findCanonicalForm')
$checkModuleName<typeof scope>()('isWrittenPositive')
$checkModuleName<typeof scope>()('writeSquare')
$checkModuleName<typeof scope>()('parse')
return ((await Promise.resolve(scope.attempt.count(scope.variable))) === 1 && (await Promise.resolve(scope.attempt.isEqual(scope.expected)))
)
},
})
/**
 * Asks what to add to the square `(x + p)^2` to get the polynomial back, the second step in completing a square:
 * `-8` for `x^2 + 6x + 1 = (x + 3)^2 - 8`.
 * When `p` is positive, a figure shows the square, its corner `p^2` included, which the polynomial doesn't have.
 * After the constant term kept, or the corner added rather than taken away, a hint, and the question again;
 * after another answer, the square expanded.
 * `CompleteSquare` asks it in its guide.
 *
 * @example
 * <SquareRemainder id="reste" expr="x^2 + 6x + 1" />
 */
export const SquareRemainder = $createStep({
schema: { data: CompleteSquareData, inputs: { attempt: 'expr' } },
name: "math/algebra/CompleteSquare/SquareRemainder",
skill: "algebra/completing-the-square/monic",
compute: (v) => v.asked('canonical', (scope) => {
const canonical = findCanonicalForm(scope.expr, scope.variable)
return canonical
}).asked('half', (scope) => {
const half = scope.canonical.h.negate()
return half
}).asked('figure', (scope) => {
const figure = isWrittenPositive(scope.half)
return figure
}).asked('square', (scope) => {
const square = writeSquare(scope.canonical.h, scope.variable)
return square
}).asked('corner', (scope) => {
const corner = scope.half.multiply(scope.half).simplify()
return corner
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Le carré {$tex`${scope.square}`} a les mêmes termes en {$tex`${scope.variable}^2`} et en {$tex`${scope.variable}`} que {$tex`${scope.expr}`}. Que faut-il lui ajouter pour retrouver {$tex`${scope.expr}`}{'\u202f'}?</p>
{(scope.figure) ? <><IdentityFigure kind="sum-square" a={parse(scope.variable)} b={scope.half} />
</> : null}
<$Attempt>{$tex`${scope.expr} = ${scope.square} +`} {scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
answer: (scope) => ({ attempt: scope.canonical.k }),
ask: (scope) => <>Tu avais d'abord trouvé {$tex`${scope.expr} = ${scope.square} + ${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ name: 'constant-kept', when: (scope) => (scope.attempt.isEqual(scope.canonical.c)), description: (scope) => <>J'ai gardé le terme constant sans retirer ce que le carré ajoute</>, hint: (scope) => <>Développe {$tex`${scope.square}`}{'\u00a0'}: a-t-il le même terme constant que {$tex`${scope.expr}`}{'\u202f'}?</>, tip: (scope) => <>Le carré compte déjà le coin de la figure, d'aire {$tex`${scope.corner}`}{'\u00a0'}: retire-le avant d'ajouter le terme constant.</>, examples: [{ expr: 'x^2 + 6x + 1', attempt: '1', }, ] }, 
{ name: 'corner-added', when: (scope) => (scope.attempt.isEqual(scope.canonical.c.add(scope.corner))), description: (scope) => <>J'ai ajouté le coin au lieu de le retirer</>, hint: (scope) => <>Le carré {$tex`${scope.square}`} a déjà le coin {$tex`${scope.corner}`}{'\u00a0'}: faut-il l'ajouter encore, ou le retirer{'\u202f'}?</>, tip: (scope) => <>Le carré a {$tex`${scope.corner}`} de trop par rapport aux termes en {$tex`${scope.variable}`}{'\u00a0'}: on le retire, puis on ajoute le terme constant.</>, examples: [{ expr: 'x^2 + 6x + 1', attempt: '10', }, ] }, 
],
guides: [
{ name: 'expand', steps: (g) => g.say((scope) => <>{$tex`${scope.square} = ${scope.square.expand()}`}{'\u00a0'}: que faut-il lui ajouter pour obtenir le terme constant de {$tex`${scope.expr}`}{'\u202f'}?</>), examples: [{ expr: 'x^2 + 6x + 1', attempt: '2', }, ] }, 
],
}),
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('findCanonicalForm')
$checkModuleName<typeof scope>()('isWrittenPositive')
$checkModuleName<typeof scope>()('writeSquare')
$checkModuleName<typeof scope>()('parse')
return (scope.attempt.isEqual(scope.canonical.k)
)
},
})
