import { Attempt, Coach } from '@learning/components'
import { createStep, expr, tex, type Expression } from '@learning/core'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import {
  completeTriangle,
  known,
  RightTriangleFigure,
  triangleEntries,
  withNames,
  type Side,
  type Sides,
} from './RightTriangle'

/** After a negative length, `name` being what was asked, such as `AB`: its square is right, but a length is positive. */
export const NegativeLength = (props: { name: string; length?: string }) => (
  <>
    {tex`${props.name}^2`} vaut bien le carré de ta réponse, mais {props.length ?? 'une longueur'}{' '}
    est positive.
  </>
)

/** After the square of the length asked, `name`, given for the length. */
export const SquaredLength = (props: { name: string; answer: Expression<'output'> }) => (
  <>
    Tu as trouvé {tex`${props.name}^2 = ${props.answer}`}. Que vaut alors {tex`${props.name}`}
    {'\u202f'}?
  </>
)

/** The square of each side, from the other two. */
const squareOf = { a: 'c^2 - b^2', b: 'c^2 - a^2', c: 'a^2 + b^2' } as const

/** The square of each side, the squares added for a leg or subtracted for the hypotenuse. */
const otherOperation = { a: 'c^2 + b^2', b: 'c^2 + a^2', c: '\\left|a^2 - b^2\\right|' } as const

/** What adding or subtracting the lengths themselves, rather than their squares, gives. */
const lengthsOf = { a: 'c - b', b: 'c - a', c: 'a + b' } as const

/**
 * The data of `Pythagoras`: two of the three sides, the names of the vertices and how the figure is turned,
 * then, filled in once, the side left out, to find, and the names of the sides.
 */
export const PythagorasData = v.pipe(
  v.object(triangleEntries),
  v.rawTransform(({ dataset: { value }, addIssue, NEVER }) => {
    const triangle = completeTriangle(value)
    if (triangle === undefined) {
      addIssue({ message: 'Give exactly two of the sides a, b and c of Pythagoras' })
      return NEVER
    }
    return triangle
  }),
)

/** The length of the missing side, exact. */
const lengthOf = (data: Sides & { missing: Side }) =>
  expr(`\\sqrt{${squareOf[data.missing]}}`).subs(known(data))

/**
 * The lengths that frequent mistakes give, for `diagnose`:
 * the other operation on the squares, which makes the hypotenuse shorter than a leg or a leg longer than it,
 * and the lengths themselves added or subtracted rather than their squares.
 * A negative length and the square of the length are told by `diagnose` itself.
 */
const suspectsOf = (data: Sides & { missing: Side }) => ({
  operation: expr(`\\sqrt{${otherOperation[data.missing]}}`).subs(known(data)),
  lengths: expr(lengthsOf[data.missing]).subs(known(data)),
})

/**
 * Asks for the exact length of the missing side of a right triangle ABC, right-angled at C,
 * given the other two: `a = BC` and `b = AC`, the legs, and `c = AB`, the hypotenuse.
 * The figure is to scale; `vertices` names the vertices otherwise, the right angle at the third,
 * and `rotation` turns the figure, so that the hypotenuse is found wherever it lies.
 * The lengths may be numbers or expressions; a decimal answer is refused, as an exact value is asked.
 * After a wrong answer, the square of the student's length is calculated step by step,
 * beside the one the other sides give,
 * with what the answer comes from when it is a frequent mistake (`expr.diagnose` with `suspectsOf`):
 * a negative length, the square of the length, the other operation on the squares,
 * which makes the hypotenuse not the longest side,
 * or the lengths added or subtracted rather than their squares.
 * Then the question is asked again.
 *
 * @example
 * <Pythagoras id="hypotenuse" a="3" b="4" />
 * <Pythagoras id="cathete" a="5" c="13" />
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
        Le triangle {tex`${ctx.data.vertices}`} est rectangle en {tex`${ctx.data.vertices[2]}`}.
        Calcule la valeur exacte de {tex`${ctx.data.sides[ctx.data.missing]}`}.
      </p>
      <RightTriangleFigure
        a={ctx.data.a}
        b={ctx.data.b}
        c={ctx.data.c}
        ask={ctx.data.missing}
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
    const issue = createMemo(
      () =>
        ctx.correct
          ? undefined
          : ctx.inputs.length.diagnose(lengthOf(ctx.data), { suspects: suspectsOf(ctx.data) }),
      { name: 'pythagoras-diagnosis' },
    )
    const mistake = () => {
      const found = issue()
      if (found?.code === 'suspect') return found.name
      if (found?.code === 'power' && found.exponent === 2) return 'square'
      return found?.code
    }
    return (
      <Show when={!ctx.correct}>
        <Coach>
          <Switch
            fallback={
              <>
                <p>Avec ta réponse,</p>
                {tex.steps([`${name()}^2`, ...expr('x^2').subs({ x: ctx.inputs.length }).steps()])}
                <p>alors que les deux autres côtés donnent</p>
                {tex.steps([
                  withNames(squareOf[ctx.data.missing], ctx.data.sides),
                  ...expr(squareOf[ctx.data.missing]).subs(known(ctx.data)).steps(),
                ])}
              </>
            }
          >
            <Match when={mistake() === 'sign'}>
              <p>
                <NegativeLength name={name()} />
              </p>
            </Match>
            <Match when={mistake() === 'square'}>
              <p>
                <SquaredLength name={name()} answer={ctx.inputs.length} />
              </p>
            </Match>
            <Match when={mistake() === 'operation'}>
              <p>
                Avec ta réponse, l'hypoténuse {tex`${ctx.data.sides.c}`} ne serait pas le plus long
                côté du triangle. Quel est le plus long côté d'un triangle rectangle{'\u202f'}?
              </p>
            </Match>
            <Match when={mistake() === 'lengths'}>
              <p>
                Ta réponse vaut {tex`${withNames(lengthsOf[ctx.data.missing], ctx.data.sides)}`}
                {' '}: le théorème de Pythagore relie les carrés des côtés, et non leurs longueurs.
              </p>
            </Match>
          </Switch>
        </Coach>
        <ctx.Self />
      </Show>
    )
  },
})
