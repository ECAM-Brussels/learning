import { CheckMark } from '@learning/components'
import {
  createDerivedStep,
  isMathJsonFunction,
  schemas,
  tex,
  type Expression,
} from '@learning/core'
import { Show } from 'solid-js'
import * as v from 'valibot'
import { MultipleChoice } from '../MultipleChoice'

/** The numerator and denominator of a rational number in lowest terms, or `null` for another number. */
function fraction(x: Expression<'output'>): [number, number] | null {
  const json = x.simplify().evaluate().json
  if (!isMathJsonFunction(json, 2, ['Rational', 'Divide'])) return null
  const [, p, q] = json
  return typeof p === 'number' && typeof q === 'number' ? [p, q] : null
}

const powerOfTwo = (n: number) => n > 0 && (n & (n - 1)) === 0

export const Representable = createDerivedStep(MultipleChoice, {
  schema: {
    x: v.pipe(
      schemas.expr,
      v.check((x) => fraction(x) !== null, 'Representable expects a rational number'),
    ),
  },
  data: (props) => ({
    prompt: () => (
      <p>Le nombre {tex`${props.x}`} est représentable en binaire avec un nombre fini de bits</p>
    ),
    choices: new Map([
      ['true', 'Vrai'],
      ['false', 'Faux'],
    ]),
    grade: (sel) => sel.equals([powerOfTwo(fraction(props.x)![1]) ? 'true' : 'false']),
  }),
  skill: 'python/floating-point',
  feedback: (ctx) => {
    const frac = () => fraction(ctx.data.x)!
    const representable = () => powerOfTwo(frac()[1])
    const binary = () => (frac()[0] / frac()[1]).toString(2)
    return (
      <>
        <Show when={ctx.correct}>
          <p>
            Correct{' '}! <CheckMark value={true} />
          </p>
        </Show>
        <p>
          Après simplification, on obtient {tex`\frac{${frac()[0]}}{${frac()[1]}}`}, et le
          dénominateur {tex`${frac()[1]}`} {representable() ? 'est' : "n'est pas"} une puissance de{' '}
          {tex`2`}. Dès lors, le nombre {tex`${ctx.data.x}`} {representable() ? 'est' : "n'est pas"}{' '}
          représentable avec un nombre fini de bits.
        </p>
        <p>En fait,</p>
        {tex`
            ${ctx.data.x} = (${binary()}${representable() ? '' : '\\dots'})_{2}
          `}
      </>
    )
  },
  name: 'numerical/Representable',
})
