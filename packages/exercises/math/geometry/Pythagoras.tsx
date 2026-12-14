import { Attempt, Coach } from '@learning/components'
import { createStep, expr, schemas, tex, type Expression } from '@learning/core'
import { type JSX } from '@solidjs/web'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { MultipleChoice } from '../../MultipleChoice'
import {
  AfterHint,
  findMistakes,
  Reflect,
  Scaffold,
  useHinted,
  type Mistake,
} from '../../WhichMistake'
import { PythagorasWater } from './PythagorasWater'
import {
  completeTriangle,
  known,
  namedTriangleEntries,
  RightTriangleFigure,
  sameTriangle,
  triangleSchema,
  withNames,
  type Side,
  type SideNames,
  type Sides,
} from './RightTriangle'

/** The square of each side, from the other two. */
const squareOf = { a: 'c^2 - b^2', b: 'c^2 - a^2', c: 'a^2 + b^2' } as const

/** The theorem, and the relations that frequent mistakes write instead, in `a`, `b` and `c`. */
const relations = {
  right: 'c^2 = a^2 + b^2',
  hypotenuseA: 'a^2 = b^2 + c^2',
  hypotenuseB: 'b^2 = a^2 + c^2',
  lengths: 'c = a + b',
} as const

type Triangle = Sides & { missing: Side; sides: SideNames }

/** The known sides by their names, such as `{ p: 3, q: 4 }`, to substitute in what the student writes. */
const byName = (data: Triangle) => {
  const values: Record<string, Expression<'output'>> = {}
  for (const [side, value] of Object.entries(known(data))) values[data.sides[side as Side]] = value
  return values
}

/** A relation in `a`, `b` and `c`, written with the names of the sides, the known ones replaced by their lengths. */
const relation = (data: Triangle, latex: string) =>
  expr(withNames(latex, data.sides)).subs(byName(data))

/** The square of the missing side. */
const squareValue = (data: Triangle) => expr(squareOf[data.missing]).subs(known(data))

/** The length of the missing side, exact. */
const lengthOf = (data: Triangle) => squareValue(data).sqrt()

/** The square of each side with the other operation: the squares added for a leg, subtracted for the hypotenuse. */
const otherOperation = { a: 'c^2 + b^2', b: 'c^2 + a^2', c: '\\left|a^2 - b^2\\right|' } as const

/** Each side from the lengths themselves, rather than their squares. */
const lengthsOf = { a: 'c - b', b: 'c - a', c: 'a + b' } as const

/** The near misses, after which the student tries again at once, rather than going back to the theorem. */
const slips = ['root', 'negative']

/** The frequent mistakes of `Pythagoras`, from the most frequent, and the length each gives. */
function mistakesOf(data: Triangle): Record<string, Mistake> {
  const leg = data.missing !== 'c'
  return {
    lengths: {
      said: leg
        ? "J'ai soustrait les longueurs au lieu de leurs carrés"
        : "J'ai additionné les longueurs au lieu de leurs carrés",
      doing: leg ? 'en soustrayant les longueurs' : 'en additionnant les longueurs',
      gives: [expr(lengthsOf[data.missing]).subs(known(data))],
      tip: "Conseil\u00a0: le théorème de Pythagore parle des aires des carrés construits sur les côtés\u00a0: ce sont elles qui s'additionnent, pas les longueurs.",
    },
    operation: {
      said: leg
        ? "J'ai additionné les carrés au lieu de les soustraire"
        : "J'ai soustrait les carrés au lieu de les additionner",
      doing: leg ? 'en additionnant les carrés' : 'en soustrayant les carrés',
      gives: [expr(otherOperation[data.missing]).subs(known(data)).sqrt()],
      tip: "Conseil\u00a0: repère d'abord l'hypoténuse, le côté opposé à l'angle droit\u00a0: son carré est la somme des carrés des deux autres.",
    },
    root: {
      said: "J'ai oublié la racine carrée",
      doing: 'en oubliant la racine carrée',
      gives: [squareValue(data)],
      tip: "Conseil\u00a0: le théorème donne l'aire du carré construit sur le côté\u00a0: sa longueur en est la racine carrée.",
    },
    negative: {
      said: "J'ai gardé la racine carrée négative",
      doing: 'en gardant la racine carrée négative',
      gives: [lengthOf(data).negate()],
      tip: 'Conseil\u00a0: une longueur est toujours positive.',
    },
  }
}

/**
 * The hint after a near miss on a length named `name`, without naming the slip:
 * its square given (`root`), or a negative length, as « Une longueur » or « Une norme » (`quantity`).
 */
export function LengthHint(props: { slip: string | undefined; name: string; quantity?: string }) {
  return (
    <Coach>
      Presque{'\u202f'}!{' '}
      <Show
        when={props.slip === 'root'}
        fallback={
          <>
            {props.quantity ?? 'Une longueur'} peut-elle être négative{'\u202f'}?
          </>
        }
      >
        Ta réponse est-elle {tex`${props.name}`}, ou {tex`${props.name}^2`}
        {'\u202f'}?
      </Show>
    </Coach>
  )
}

/**
 * The data of `Pythagoras`: two of the three sides, their names or those of the vertices, and how the figure is turned,
 * then, filled in once, the side left out, to find, and the names of the sides.
 */
export const PythagorasData = v.pipe(
  triangleSchema,
  v.rawTransform(({ dataset: { value }, addIssue, NEVER }) => {
    const triangle = completeTriangle(value)
    if (triangle === undefined) {
      addIssue({ message: 'Give exactly two of the sides a, b and c of Pythagoras' })
      return NEVER
    }
    return triangle
  }),
)

/**
 * Asks for the square of the missing side of a right triangle, given as for `Pythagoras`,
 * once the student has written the theorem: `c^2 = a^2 + b^2` with the lengths.
 * After a wrong answer, it shows the calculation, then what follows the step:
 * the remediation goes on with the side itself.
 * A step of `Pythagoras`'s remediation.
 *
 * @example
 * <PythagorasSquare a="3" b="4" names="pqr" />
 */
export const PythagorasSquare = createStep({
  skill: 'geometry/pythagoras',
  schema: {
    data: PythagorasData,
    inputs: { square: 'exact' },
  },
  prompt: (ctx) => (
    <>
      <p>
        Que vaut {tex`${ctx.data.sides[ctx.data.missing]}^2`}
        {'\u202f'}?
      </p>
      <Attempt>
        {tex`${ctx.data.sides[ctx.data.missing]}^2 =`} {ctx.inputs.square}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.square.isEqual(squareValue(ctx.data)),
  feedback: (ctx) => (
    <Show when={!ctx.correct}>
      <Coach>
        <p>Pas tout à fait{'\u00a0'}:</p>
        {tex.steps([
          `${ctx.data.sides[ctx.data.missing]}^2`,
          withNames(squareOf[ctx.data.missing], ctx.data.sides),
          ...squareValue(ctx.data).steps(),
        ])}
      </Coach>
      {ctx.next}
    </Show>
  ),
})

/**
 * The data of `PythagorasEquation`: a right triangle whose sides are named by letters,
 * since a student can't type a side named by two vertices, `AB`, as one symbol.
 */
export const PythagorasEquationData = v.pipe(
  v.object(namedTriangleEntries),
  v.rawTransform(({ dataset: { value }, addIssue, NEVER }) => {
    const triangle = completeTriangle(value)
    if (triangle === undefined) {
      addIssue({ message: 'Give exactly two of the sides a, b and c of PythagorasEquation' })
      return NEVER
    }
    return triangle
  }),
)

/**
 * Asks for the theorem of Pythagoras in a right triangle whose sides are named by letters (`names`),
 * as an equation in their names: `c^2 = a^2 + b^2`, rearranged or with the known lengths, `3^2 + 4^2 = c^2`.
 * After a wrong equation: the hypotenuse is not alone, then it asks which side is opposite the right angle;
 * otherwise, it shows the demonstration with water (`PythagorasWater`), the meaning of the theorem.
 * Then the equation is asked again.
 * A step of `Pythagoras`'s remediation.
 *
 * @example
 * <PythagorasEquation a="3" b="4" names="pqr" />
 */
export const PythagorasEquation = createStep({
  skill: 'geometry/pythagoras',
  schema: {
    data: PythagorasEquationData,
    inputs: {
      equation: v.pipe(
        schemas.expr,
        v.check((equation) => equation.isEquation(), 'Écris une égalité, avec le signe =.'),
      ),
    },
  },
  prompt: (ctx) => (
    <>
      <p>Écris le théorème de Pythagore dans ce triangle.</p>
      <Attempt>{ctx.inputs.equation}</Attempt>
    </>
  ),
  grade: (ctx) => [
    ctx.inputs.equation.unknowns().includes(ctx.data.sides[ctx.data.missing]),
    ctx.inputs.equation.subs(byName(ctx.data)).isEquivalent(relation(ctx.data, relations.right)),
  ],
  feedback: (ctx) => {
    const mistake = createMemo(
      async () => {
        if (ctx.correct) return undefined
        const data = ctx.data
        const equation = ctx.inputs.equation.subs(byName(data))
        const is = (latex: string) => equation.isEquivalent(relation(data, latex))
        return (await is(relations.hypotenuseA)) || (await is(relations.hypotenuseB))
          ? 'hypotenuse'
          : 'other'
      },
      { name: 'pythagoras-equation-diagnosis' },
    )
    const sides = () => ctx.data.sides
    return (
      <Show when={!ctx.correct}>
        <Switch>
          <Match when={mistake() === 'hypotenuse'}>
            <Coach>Presque{'\u202f'}! Regarde bien la figure.</Coach>
            <MultipleChoice
              prompt={<p>Quel côté est opposé à l'angle droit{'\u202f'}?</p>}
              choices={{ a: tex`${sides().a}`, b: tex`${sides().b}`, c: tex`${sides().c}` }}
              answer="c"
              feedback={(choice) => (
                <Show when={!choice.correct}>
                  <Coach>
                    Non{'\u00a0'}: {tex`${sides()[choice.inputs.selection[0] as Side]}`} est un côté
                    de l'angle droit.
                  </Coach>
                  {choice.next}
                </Show>
              )}
            >
              <Coach>
                {tex`${sides().c}`} est l'hypoténuse{'\u00a0'}: écris à nouveau le théorème.
              </Coach>
              <ctx.Self />
            </MultipleChoice>
          </Match>
          <Match when={mistake() === 'other'}>
            <Coach>
              Pas tout à fait. Clique sur «{'\u00a0'}Verser{'\u00a0'}» et regarde où va l'eau.
            </Coach>
            <PythagorasWater a={ctx.data.a} b={ctx.data.b} c={ctx.data.c} sides={ctx.data.sides} />
            <Coach>Écris maintenant le théorème à nouveau.</Coach>
            <ctx.Self />
          </Match>
        </Switch>
      </Show>
    )
  },
})

/**
 * Back to the theorem, in `Pythagoras`'s remediation: the student writes it (`PythagorasEquation`),
 * or chooses it when the vertices are named, since `AB` can't be typed as one symbol,
 * then the square of the side (`PythagorasSquare`), then what follows, its children.
 * Each branch reads them where it shows them: resolved earlier, as `children()` does,
 * their steps would be numbered before the theorem's, and take their answers.
 */
function BackToTheorem(props: {
  triangle: v.InferOutput<typeof PythagorasData>
  children: JSX.Element
}) {
  const relation = (latex: string) => withNames(latex, props.triangle.sides)
  return (
    <Show
      when={props.triangle.vertices === undefined && props.triangle.names}
      fallback={
        <MultipleChoice
          prompt={
            <p>Quelle égalité le théorème de Pythagore donne-t-il dans ce triangle{'\u202f'}?</p>
          }
          choices={{
            right: tex`${relation(relations.right)}`,
            hypotenuseA: tex`${relation(relations.hypotenuseA)}`,
            hypotenuseB: tex`${relation(relations.hypotenuseB)}`,
            lengths: tex`${relation(relations.lengths)}`,
          }}
          answer="right"
          shuffle
          feedback={(choice) => (
            <Show when={!choice.correct}>
              <Coach>
                C'est {tex`${relation(relations.right)}`}
                {'\u00a0'}: le carré de l'hypoténuse {tex`${props.triangle.sides.c}`}, opposée à
                l'angle droit, est la somme des carrés des deux autres côtés.
              </Coach>
              {choice.next}
            </Show>
          )}
        >
          <Coach>Remplace les côtés connus par leurs longueurs.</Coach>
          <PythagorasSquare {...sameTriangle(props.triangle)}>{props.children}</PythagorasSquare>
        </MultipleChoice>
      }
    >
      {(names) => (
        <PythagorasEquation
          a={props.triangle.a}
          b={props.triangle.b}
          c={props.triangle.c}
          names={names()}
        >
          <Coach>C'est bien ça{'\u00a0'}: remplace les côtés connus par leurs longueurs.</Coach>
          <PythagorasSquare {...sameTriangle(props.triangle)}>{props.children}</PythagorasSquare>
        </PythagorasEquation>
      )}
    </Show>
  )
}

/**
 * Asks for the exact length of the missing side of a right triangle, given the other two:
 * `a` and `b`, the sides of the right angle, and `c`, the hypotenuse.
 * The sides are named `a`, `b` and `c`, or by the letters of `names` in this order, the hypotenuse third,
 * or, with `vertices` instead, by the vertices they join, the right angle at the third: `BC`, `AC` and `AB` for `ABC`.
 * The figure is to scale, and `rotation` turns it, so that the hypotenuse is found wherever it lies.
 * The lengths may be numbers or expressions; a decimal answer is refused, as an exact value is asked.
 * After a near miss, the square root forgotten or negative, « Presque ! » with a hint, and the question again;
 * a second near miss goes to the theorem.
 * After any other answer, back to the theorem: the student writes it (`PythagorasEquation`),
 * or chooses it when the vertices are named, then the square of the side (`PythagorasSquare`),
 * then the question again.
 * Once right, the student says which mistake the first answer came from (`Reflect`), when one gives it,
 * then reads a tip that has them see the triangle rather than the formula.
 *
 * @example
 * <Pythagoras id="hypotenuse" a="3" b="4" />
 * <Pythagoras id="cathete" a="5" c="13" names="xyz" />
 * <Pythagoras id="tourne" a="8" c="17" vertices="PQR" rotation={135} />
 */
export const Pythagoras = createStep({
  skill: 'geometry/pythagoras',
  schema: {
    data: PythagorasData,
    inputs: {
      length: 'exact',
    },
  },
  prompt: (ctx) => (
    <>
      <p>
        <Show when={ctx.data.vertices} fallback="Le triangle est rectangle.">
          {(vertices) => (
            <>
              Le triangle {tex`${vertices()}`} est rectangle en {tex`${vertices()[2]}`}.
            </>
          )}
        </Show>{' '}
        Calcule la valeur exacte de {tex`${ctx.data.sides[ctx.data.missing]}`}.
      </p>
      <RightTriangleFigure
        a={ctx.data.a}
        b={ctx.data.b}
        c={ctx.data.c}
        ask={ctx.data.missing}
        sides={ctx.data.sides}
        vertices={ctx.data.vertices}
        rotation={ctx.data.rotation}
      />
      <Attempt>
        {tex`${ctx.data.sides[ctx.data.missing]} =`} {ctx.inputs.length}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.length.isEqual(lengthOf(ctx.data)),
  feedback: (ctx) => {
    const name = () => ctx.data.sides[ctx.data.missing]
    const mistakes = createMemo(
      () =>
        ctx.correct
          ? { found: [], offered: {} }
          : findMistakes(ctx.inputs.length, lengthOf(ctx.data), mistakesOf(ctx.data)),
      { name: 'pythagoras-mistakes' },
    )
    const hinted = useHinted('Pythagoras')
    const near = () =>
      !hinted && mistakes().found.length > 0 && mistakes().found.every((key) => slips.includes(key))
    return (
      <Show when={!ctx.correct}>
        <Show
          when={near()}
          fallback={
            <Scaffold>
              <Coach>Pas tout à fait. Repartons du théorème de Pythagore.</Coach>
              <BackToTheorem triangle={ctx.data}>
                <Coach>Il ne reste plus qu'à trouver {tex`${name()}`}.</Coach>
                <ctx.Self>
                  <Reflect name={name()} answer={ctx.inputs.length} mistakes={mistakes()}>
                    {ctx.next}
                  </Reflect>
                </ctx.Self>
              </BackToTheorem>
            </Scaffold>
          }
        >
          <LengthHint slip={mistakes().found[0]} name={name()} />
          <AfterHint step="Pythagoras">
            <ctx.Self />
          </AfterHint>
        </Show>
      </Show>
    )
  },
})
