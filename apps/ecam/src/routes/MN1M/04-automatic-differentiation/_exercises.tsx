import { Board, Boundary, Scope } from '@learning/components'
import { expr, Sequence, tex } from '@learning/core'
import { Expand } from '@learning/exercises/math/algebra/Expand'
import { Simple } from '@learning/exercises/math/Simple'
import { DiffAtPoint } from '@learning/exercises/numerical/AutomaticDifferentiation'
import { DualMultiplication, FunctionExtension } from '@learning/exercises/numerical/DualNumbers'
import { NewtonRaphson } from '@learning/exercises/numerical/NewtonRaphson'
import { PythonCode } from '@learning/exercises/python/Code'
import dedent from 'dedent'
import { createMemo, createSignal, Show } from 'solid-js'
import * as v from 'valibot'

export { NewtonRaphson }

export function FirstExample() {
  return (
    <Expand id="first-example" expr="(x + \epsilon)^2" options={{ allowResubmissions: false }}>
      {(ctx) => (
        <Simple
          prompt={
            <p>
              Excellent ! Maintenant, imaginons que l'on soit dans un monde où{' '}
              {tex`\epsilon \neq 0`}, mais {tex`\epsilon^2 = 0`}. Pouvez-vous encore simplifier
              l'expression ?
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
      <DiffAtPoint expr="x^3" a={2} check />
      <DiffAtPoint expr="x^2 + 2x + 1" a={1} check />
      <DiffAtPoint expr="(x^3 + 3x^2 + 1) (x^2 + 1)" a={3} />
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
          math
          prompt={
            <p>
              Définir la fonction <code>{ex.name}</code> qui correspond à la dérivée de{' '}
              {tex`\displaystyle f(x) = ${ex.latex}`} en Python.
            </p>
          }
          tests={(expect) => ({
            ...Object.fromEntries(
              [1, 2, 3].map((n) => [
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

export function NewtonRaphsonAnimation(props: { twoIterations?: boolean }) {
  const [a, setA] = createSignal(1.5)
  const f = (x: number) => 0.5 * (x ** 2 - 9)
  const df = (x: number) => x
  const t = createMemo(() => (x: number) => f(a()) + df(a()) * (x - a()))
  const t2 = createMemo(() => (x: number) => f(root()) + df(root()) * (x - root()))
  const root = () => a() - f(a()) / df(a())
  const root2 = () => root() - f(root()) / df(root())
  return (
    <>
      <h4 class="text-center">
        <Show when={props.twoIterations} fallback="Première itération">
          Deux itérations
        </Show>{' '}
        de la méthode de Newton-Raphson
      </h4>
      <Board axis>
        <Board.Plot fn={t()} color="green" />
        <Board.Point position={[a(), 0]} fixed name="x_0" color="gray" />
        <Board.Segment from={[a(), 0]} to={[a(), f(a())]} color="gray" dash={1} fixed />
        <Board.Plot fn={(x) => 0.5 * (x ** 2 - 9)}>
          {(curve) => (
            <Board.Glider
              position={[a(), f(a())]}
              on={curve}
              onDrag={(P) => setA(P.X())}
              name="\text{(bougez-moi)}"
            />
          )}
        </Board.Plot>
        <Board.Point
          position={[root(), 0]}
          fixed
          name="x_1"
          color={props.twoIterations ? 'gray' : 'red'}
          withLabel={props.twoIterations}
        />
        <Show when={props.twoIterations}>
          <Board.Point position={[root(), f(root())]} fixed withLabel={false} color="gray" />
          <Board.Plot fn={t2()} color="green" />
          <Board.Segment from={[root(), 0]} to={[root(), f(root())]} color="gray" dash={1} fixed />
          <Board.Point position={[root2(), 0]} fixed name="x_2" color="red" />
        </Show>
      </Board>
      <p class="text-center">
        Utilisation de la tangente en {tex`x = ${a()}`} pour trouver l'approximation de la racine{' '}
        {tex`x = ${props.twoIterations ? root2() : root()}`}
      </p>
    </>
  )
}

export function NewtonRaphsonSequence() {
  return (
    <Sequence id="newton-raphson-sequence">
      <NewtonRaphson expr="\ln{x}" x0={2} n={5} />
      <NewtonRaphson expr="\sin{x}" x0={3} n={5} />
      <NewtonRaphson expr="x^3 - 5x - 2" x0={2} n={10} />
    </Sequence>
  )
}
