import { createDerivedStep, expr, tex } from '@learning/core'
import { Simple } from '../math/Simple'

export const DualMultiplication = createDerivedStep(Simple, {
  schema: { z1: 'expr', z2: 'expr' },
  data: (props) => ({
    prompt: () => <p>Calculez le produit {tex`(${props.z1}) (${props.z2})`}</p>,
    label: () => tex`(${props.z1})(${props.z2}) =`,
    grade: (attempt) => props.z1.multiply(props.z2).taylor('\\epsilon', 0, 1).isEqual(attempt),
  }),
  skill: 'numerical/automatic-differentiation/dual-numbers',
  name: 'numerical/DualNumbers/DualMultiplication',
})

const display = (a: number, b: number) =>
  `${a !== 0 ? a : ''} ${b > 0 ? (a !== 0 ? '+' : '') : '-'} ${Math.abs(b) === 1 ? '' : Math.abs(b)} \\epsilon`

export const FunctionExtension = createDerivedStep(Simple, {
  schema: { expr: 'expr', a: 'number', b: 'number' },
  data: (props) => ({
    prompt: () => (
      <p>
        Calculez {tex`f(x) = ${props.expr}`} en {tex`x = ${display(props.a, props.b)}`}, en laissant
        vos réponses sous <strong>forme exacte</strong>.
      </p>
    ),
    label: () => tex`f(${display(props.a, props.b)}) =`,
    grade: (attempt) => {
      const answer = expr('y + m b \\epsilon').subs({
        y: props.expr.subs({ x: props.a }),
        m: props.expr.diff('x', props.a),
        b: props.b,
      })
      return attempt.isEqual(answer)
    },
  }),
  skill: 'numerical/automatic-differentiation/dual-numbers',
  name: 'numerical/DualNumbers/FunctionExtension',
})
