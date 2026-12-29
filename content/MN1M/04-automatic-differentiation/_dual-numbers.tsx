import { tex } from '@learning/core'
import { Expand } from '@learning/exercises/math/algebra/Expand'
import { Simple } from '@learning/exercises/math/Simple'

export function FirstExample() {
  return (
    <Expand id="first-example" expr="(x + \epsilon)^2" options={{ allowResubmissions: false }}>
      {(ctx) => (
        <Simple
          skill="numerical/automatic-differentiation/dual-numbers"
          prompt={
            <p>
              Excellent{'\u202f'}! Maintenant, imaginons que l'on soit dans un monde où{' '}
              {tex`\epsilon \neq 0`}, mais {tex`\epsilon^2 = 0`}. Pouvez-vous encore simplifier
              l'expression{'\u202f'}?
            </p>
          }
          label="(x + \epsilon)^2 ="
          grade={(attempt) => ctx.data.expr.taylor('\\epsilon', 0, 1).isEqual(attempt)}
        >
          <p>
            Remarquez que le coefficient de {tex`\epsilon`} est précisément la{' '}
            <strong>dérivée</strong> de l'autre terme,
          </p>
          {tex`
            \underbrace{${ctx.data.expr.subs({ epsilon: 0 }).simplify()}}_{f(x)}
            + \underbrace{${ctx.data.expr.diff('epsilon', 0).simplify()}}_{f'(x)} \epsilon
          `}
          <p>
            Le calcul de la dérivée a été une conséquence <strong>automatique</strong> du fait que{' '}
            {tex`\epsilon^2 = 0`}.
          </p>
        </Simple>
      )}
    </Expand>
  )
}
