import { CheckMark } from '@learning/components'
import { createDerivedStep, isMathJsonFunction, tex } from '@learning/core'
import { Show } from 'solid-js'
import { MultipleChoice } from '../MultipleChoice'

export const Representable = createDerivedStep(
  MultipleChoice,
  { x: 'expr' },
  (props) => ({
    prompt: (
      <p>Le nombre {tex`${props.x}`} est représentable en binaire avec un nombre fini de bits</p>
    ),
    choices: new Map([
      ['true', 'Vrai'],
      ['false', 'Faux'],
    ]),
    grade: (sel) => {
      const expr = props.x.simplify().evaluate().json
      if (!isMathJsonFunction(expr, 2, ['Rational', 'Divide']) || typeof expr[2] !== 'number')
        throw new Error('Expected a rational number')
      const n = expr[2]
      const answer = n > 0 && (n & (n - 1)) === 0
      return sel.equals([answer ? 'true' : 'false'])
    },
  }),
  {
    skill: 'python/floating-point',
    feedback: (ctx) => {
      const frac = () => ctx.data.x.simplify().evaluate().json as [string, number, number]
      const powerOfTwo = (n: number) => n > 0 && (n & (n - 1)) === 0
      const representable = () => powerOfTwo(frac()[2])
      const binary = () => (frac()[1] / frac()[2]).toString(2)
      return (
        <>
          <Show when={ctx.correct}>
            <p>
              Correct{'\u202f'}! <CheckMark value={true} />
            </p>
          </Show>
          <p>
            Après simplification, on obtient {tex`\frac{${frac()[1]}}{${frac()[2]}}`}, et le
            dénominateur {tex`${frac()[2]}`} {representable() ? 'est' : "n'est pas"} une puissance
            de {tex`2`}. Dès lors, le nombre {tex`${ctx.data.x}`}{' '}
            {representable() ? 'est' : "n'est pas"} représentable avec un nombre fini de bits.
          </p>
          <p>En fait,</p>
          {tex`
            ${ctx.data.x} = (${binary()}${representable() ? '' : '\\dots'})_{2}
          `}
        </>
      )
    },
  },
)
