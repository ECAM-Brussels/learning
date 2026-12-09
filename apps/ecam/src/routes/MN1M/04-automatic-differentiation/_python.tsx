import { Boundary, Scope } from '@learning/components'
import { expr, Sequence, tex } from '@learning/core'
import { Simple } from '@learning/exercises/math/Simple'
import { DiffAtPoint } from '@learning/exercises/numerical/AutomaticDifferentiation'
import { PythonCode } from '@learning/exercises/python/Code'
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
      <DiffAtPoint expr="\cos(x^3)" a={2} />
      <DiffAtPoint expr="e^{-x^2}" a={1} />
      <DiffAtPoint expr="\frac{x^2 + 1}{x - 1}" a={3} />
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
  })
  const exercises = v.parse(v.array(schema), [
    { latex: '\\sin(x^2 + 1)', a: 0, b: 2 },
    { latex: 'e^{-x^2}', python: 'np.exp(-x**2)', a: -1, b: 1 },
    { latex: '\\frac{x^2 + 1}{x - 1}', a: 2, b: 4 },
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
                expect.with(`${ex.name}(${n})`).result().toEqualThatOf(dedent /*python */ `
                  import numpy as np

                  def f(x):
                      return ${ex.python ?? expr(ex.latex).python()}
                  
                  f(${n} + epsilon).dual
                `),
              ]),
            ),
          })}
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
  const exercises: { f: string; a: number; I: [number, number] }[] = [
    { f: 'e^{-x^2}', a: 1, I: [0, 2] },
    { f: '\\sin(e^{-x})', a: 2, I: [0, 4] },
    { f: '\\ln x', a: 1, I: [0.5, 1.5] },
  ]
  return (
    <Sequence id="tangent-sequence">
      {exercises.map(({ f, a, I }) => (
        <Scope>
          {() => {
            const tangent = createMemo(() =>
              expr('m (x - x_0) + y_0')
                .subs({
                  m: expr(f.replace('\\ln', '\\log')).diff('x', a),
                  x_0: a,
                  y_0: expr(f.replace('\\ln', '\\log')).subs({ x: a }),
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
                  'La tangente est tracée': expect.matplotlib.plot(tangent(), ...I),
                  "L'axe x est nommé": expect.matplotlib.xLabel().toMatch(/x/i),
                  "L'axe y est nommé": expect.matplotlib.yLabel().toMatch(/y/i),
                })}
              />
            )
          }}
        </Scope>
      ))}
    </Sequence>
  )
}
