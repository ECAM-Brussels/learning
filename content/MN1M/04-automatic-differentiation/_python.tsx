import { Boundary, Scope } from '@learning/components'
import { expr, Sequence, tex } from '@learning/core'
import { Simple } from '@learning/exercises/math/Simple'
import { DiffAtPoint } from '@learning/exercises/numerical/AutomaticDifferentiation'
import { PythonCode } from '@learning/exercises/python/Code'
import {
  dualMistakes,
  plotMistakes,
  printsInsteadOfReturning,
} from '@learning/exercises/python/mistakes'
import { dedent } from 'es-toolkit/string'
import { createMemo } from 'solid-js'
import * as v from 'valibot'

export const SinSquaredImage = () => (
  <Simple
    skill="numerical/automatic-differentiation/dual-numbers"
    id="sin-x2-image-at-1"
    label="f(1) ="
    tex
    prompt={
      <p>
        Que vaut {tex`f(1)`}
        {'\u202f'}?
      </p>
    }
    grade={(attempt) => attempt.isEqual(0.8414709848078965)}
  />
)

export const SinSquaredDerivative = () => (
  <Simple
    skill="numerical/automatic-differentiation/dual-numbers"
    id="sin-x2-derivative-at-1"
    label="f'(1) ="
    tex
    prompt={
      <p>
        Que vaut {tex`f'(1)`}
        {'\u202f'}?
      </p>
    }
    grade={(attempt) => attempt.isEqual(1.0806046117362795)}
  />
)

export function AutomaticDifferentiation() {
  return (
    <Sequence id="automatic-differentiation-with-python">
      <DiffAtPoint
        expr="\cos(x^3)"
        a={2}
        solution={{
          code: dedent /* python */ `
            import numpy as np

            def f(x):
                return np.cos(x**3)

            f(2 + epsilon).dual
          `,
        }}
      />
      <DiffAtPoint
        expr="e^{-x^2}"
        a={1}
        solution={{
          code: dedent /* python */ `
            import numpy as np

            def f(x):
                return np.exp(-x**2)

            f(1 + epsilon).dual
          `,
        }}
      />
      <DiffAtPoint
        expr="\frac{x^2 + 1}{x - 1}"
        a={3}
        solution={{
          code: dedent /* python */ `
            def f(x):
                return (x**2 + 1) / (x - 1)

            f(3 + epsilon).dual
          `,
        }}
      />
    </Sequence>
  )
}

export function DerivativeSequence() {
  const schema = v.object({
    latex: v.string(),
    python: v.optional(v.string()),
    name: v.optional(v.string(), 'diff'),
    a: v.number(),
    b: v.number(),
    /** f as a student writes it, for the model answers, apart from what grades them. */
    numpy: v.string(),
  })
  const exercises = v.parse(v.array(schema), [
    { latex: '\\sin(x^2 + 1)', a: 0, b: 2, numpy: 'np.sin(x**2 + 1)' },
    { latex: 'e^{-x^2}', python: 'np.exp(-x**2)', a: -1, b: 1, numpy: 'np.exp(-x**2)' },
    { latex: '\\frac{x^2 + 1}{x - 1}', a: 2, b: 4, numpy: '(x**2 + 1) / (x - 1)' },
  ] satisfies v.InferInput<typeof schema>[])
  return (
    <Sequence id="derivative-sequence">
      {exercises.map((ex) => (
        <PythonCode
          skill="numerical/automatic-differentiation/dual-numbers"
          math
          prompt={
            <p>
              Définir la fonction <code>{ex.name}</code> qui correspond à la dérivée de{' '}
              {tex`\displaystyle f(x) = ${ex.latex}`} en Python.
            </p>
          }
          tests={(expect) => ({
            ...Object.fromEntries(
              [ex.a, (ex.a + ex.b) / 2, ex.b].map((n) => [
                `${ex.name}(${n}) = f'(${n})`,
                expect
                  .with(`${ex.name}(${n})`)
                  .result()
                  .toEqualThatOf(
                    dedent /* python */ `
                    import numpy as np

                    def f(x):
                        return ${ex.python ?? expr(ex.latex).python()}

                    f(${n} + epsilon).dual
                  `,
                    {
                      mistakes: {
                        [`\`${ex.name}\` renvoie un nombre dual\u00a0: la dérivée est sa partie \`.dual\`.`]: dedent /* python */ `
                        import numpy as np

                        def f(x):
                            return ${ex.python ?? expr(ex.latex).python()}

                        f(${n} + epsilon)
                      `,
                      },
                    },
                  ),
              ]),
            ),
          })}
          mistakes={(code) => ({
            ...printsInsteadOfReturning(code),
            ...dualMistakes(code),
            [`\`${ex.name}\` renvoie f(x), sa partie réelle\u00a0: la dérivée est la partie \`.dual\`.`]:
              code.toMatch(/\.real\b/),
          })}
          solution={{
            code: dedent /* python */ `
              import numpy as np

              def f(x):
                  return ${ex.numpy}

              def ${ex.name}(x):
                  return f(x + epsilon).dual
            `,
          }}
        >
          {(ctx) => {
            const derivative = createMemo(() => expr(ex.latex).diff().python(true))
            return (
              <Boundary>
                <PythonCode
                  skill="python/plotting"
                  math
                  initialCode={ctx.inputs.code}
                  prompt={
                    <p>
                      Modifiez maintenant votre code pour afficher le graphe de{' '}
                      {tex`\displaystyle f(x) = ${ex.latex}`} et de sa dérivée sur l'intervalle{' '}
                      {tex`[${ex.a}, ${ex.b}]`}. Nommez les axes.
                    </p>
                  }
                  tests={(expect) => ({
                    'graphe de f': expect.matplotlib.plot(expr(ex.latex).python(), ex.a, ex.b),
                    'graphe de la dérivée': expect.matplotlib.plot(derivative(), ex.a, ex.b),
                    "l'axe x est nommé": expect.matplotlib.xLabel().toMatch(/x/i),
                    "l'axe y est nommé": expect.matplotlib.yLabel().toMatch(/y/i),
                  })}
                  mistakes={(code) => ({
                    [`\`${ex.name}\` prend un nombre, pas un vecteur\u00a0: calcule ses valeurs une à une, \`[${ex.name}(t) for t in x]\`.`]:
                      code.toMatch(new RegExp(`\\b${ex.name}\\(\\s*x\\s*\\)`)),
                    ...plotMistakes(code),
                  })}
                  solution={{
                    code: dedent /* python */ `
                      import numpy as np
                      import matplotlib.pyplot as plt

                      def f(x):
                          return ${ex.numpy}

                      def ${ex.name}(x):
                          return f(x + epsilon).dual

                      x = np.linspace(${ex.a}, ${ex.b}, 100)
                      plt.plot(x, f(x), label="f")
                      plt.plot(x, [${ex.name}(t) for t in x], label="f'")
                      plt.xlabel("x")
                      plt.ylabel("y")
                      plt.legend()
                    `,
                  }}
                />
              </Boundary>
            )
          }}
        </PythonCode>
      ))}
    </Sequence>
  )
}

export function TangentSequence() {
  // `python` is f as a student writes it, apart from the CAS that grades the answer.
  const exercises: { f: string; python: string; a: number; I: [number, number] }[] = [
    { f: 'e^{-x^2}', python: 'np.exp(-x**2)', a: 1, I: [0, 2] },
    { f: '\\sin(e^{-x})', python: 'np.sin(np.exp(-x))', a: 2, I: [0, 4] },
    { f: '\\ln x', python: 'np.log(x)', a: 1, I: [0.5, 1.5] },
  ]
  return (
    <Sequence id="tangent-sequence">
      {exercises.map(({ f, python, a, I }) => (
        <Scope>
          {() => {
            const tangent = createMemo(() =>
              expr('m (x - x_0) + y_0')
                .subs({
                  m: expr(f).diff('x', a),
                  x_0: a,
                  y_0: expr(f).subs({ x: a }),
                })
                .python(true),
            )
            return (
              <PythonCode
                skill="numerical/automatic-differentiation/tangent"
                math
                prompt={
                  <p>
                    En utilisant la <strong>dérivation automatique</strong>, tracez le graphe de la
                    fonction {tex`\displaystyle f(x) = ${f}`} et de sa tangente en {tex`x = ${a}`}{' '}
                    sur l'intervalle {tex`[${I[0]}, ${I[1]}]`}. Nommez correctement les axes.
                  </p>
                }
                tests={(expect) => ({
                  'Le graphe de f est tracé': expect.matplotlib.plot(expr(f).python(), ...I),
                  'La tangente est tracée': expect.matplotlib.plot(tangent(), ...I, {
                    mistakes: {
                      'Une tangente passe par le point `(a, f(a))`\u00a0: sa droite est `pente * (x - a) + f(a)`.':
                        expr('m x + y_0').subs({
                          m: expr(f).diff('x', a),
                          y_0: expr(f).subs({ x: a }),
                        }),
                      'Ta droite a la bonne pente, mais passe par `(a, 0)`\u00a0: ajoute `f(a)`, `pente * (x - a) + f(a)`.':
                        expr('m (x - x_0)').subs({ m: expr(f).diff('x', a), x_0: a }),
                    },
                  }),
                  "L'axe x est nommé": expect.matplotlib.xLabel().toMatch(/x/i),
                  "L'axe y est nommé": expect.matplotlib.yLabel().toMatch(/y/i),
                })}
                mistakes={(code) => ({ ...dualMistakes(code), ...plotMistakes(code) })}
                solution={{
                  code: dedent /* python */ `
                    import numpy as np
                    from matplotlib import pyplot as plt

                    def f(x):
                        return ${python}

                    def tangent(f, a):
                        slope = f(a + epsilon).dual
                        return lambda x: slope * (x - a) + f(a)

                    x = np.linspace(${I[0]}, ${I[1]}, 100)
                    plt.plot(x, f(x))
                    plt.plot(x, tangent(f, ${a})(x))
                    plt.xlabel("x")
                    plt.ylabel("y")
                  `,
                }}
              />
            )
          }}
        </Scope>
      ))}
    </Sequence>
  )
}
