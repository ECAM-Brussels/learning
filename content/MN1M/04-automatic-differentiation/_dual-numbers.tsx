import { Sequence, tex } from '@learning/core'
import { Expand } from '@learning/exercises/math/algebra/Expand'
import { Simple } from '@learning/exercises/math/Simple'
import { DiffAtPoint } from '@learning/exercises/numerical/AutomaticDifferentiation'
import { DualMultiplication, FunctionExtension } from '@learning/exercises/numerical/DualNumbers'
import { dedent } from 'es-toolkit/string'

export function FirstExample() {
  return (
    <Expand id="first-example" expr="(x + \epsilon)^2" options={{ allowResubmissions: false }}>
      {(ctx) => (
        <Simple
          skill="numerical/automatic-differentiation/dual-numbers"
          prompt={() => (
            <p>
              Excellent{'\u202f'}! Maintenant, imaginons que l'on soit dans un monde où{' '}
              {tex`\epsilon \neq 0`}, mais {tex`\epsilon^2 = 0`}. Pouvez-vous encore simplifier
              l'expression{'\u202f'}?
            </p>
          )}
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

export const MultiplicationSequence = () => (
  <Sequence id="dual-multiplication" options={{ allowResubmissions: false }}>
    <DualMultiplication z1="1 + 3 \epsilon" z2="2 - 4 \epsilon" />
    <DualMultiplication z1="-1 - 3 \epsilon" z2="4 - \epsilon" />
    <DualMultiplication z1="3 - \epsilon" z2="1 + \epsilon" />
  </Sequence>
)

export function PolynomialSequence() {
  return (
    <Sequence id="polynomial-sequence">
      <DiffAtPoint
        expr="x^3"
        a={2}
        check
        solution={{
          code: dedent /* python */ `
            def f(x):
                return x**3

            f(2 + epsilon).dual
          `,
        }}
      />
      <DiffAtPoint
        expr="x^2 + 2x + 1"
        a={1}
        check
        solution={{
          code: dedent /* python */ `
            def f(x):
                return x**2 + 2*x + 1

            f(1 + epsilon).dual
          `,
        }}
      />
      <DiffAtPoint
        expr="(x^3 + 3x^2 + 1) (x^2 + 1)"
        a={3}
        solution={{
          code: dedent /* python */ `
            def f(x):
                return (x**3 + 3*x**2 + 1) * (x**2 + 1)

            f(3 + epsilon).dual
          `,
        }}
      />
    </Sequence>
  )
}

export function FunctionExtensionSequence() {
  return (
    <Sequence id="function-extension" options={{ allowResubmissions: false }}>
      <FunctionExtension expr="\sin(x)" a={2} b={1} />
      <FunctionExtension expr="e^x" a={1} b={1} />
      <FunctionExtension expr="x^2" a={2} b={3} />
      <FunctionExtension expr="e^x" a={1} b={-1} />
      <FunctionExtension expr="\sin(x)" a={0} b={1} />
    </Sequence>
  )
}
