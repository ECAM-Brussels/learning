import { Attempt, Coach } from '@learning/components'
import { createStep, tex } from '@learning/core'
import { Show } from 'solid-js'
import * as v from 'valibot'
import { HookeLines } from './_lines'
import { HookeMean } from './_mean'
import { HookePoints, Measures } from './_points'
import { HookeSlopes } from './_slopes'
import { HookeStiffness } from './_stiffness'

/**
 * The slopes a and Δa, in cm/g, of every pair of lines that encloses the boxes, as `HookeLines` asks:
 * an upper line through two upper-left corners, a lower one through two lower-right corners,
 * every box between them.
 * Several pairs may do, and each gives an answer: both `HookeDirect` and `HookeSlope` accept any.
 */
function enclosingSlopes(measures: { m: number; dm: number; x: number }[], dx: number) {
  const corners = measures.flatMap(({ m, dm, x }) => [
    [m - dm, x - dx],
    [m + dm, x - dx],
    [m + dm, x + dx],
    [m - dm, x + dx],
  ])
  const upperLeft = measures.map(({ m, dm, x }) => [m - dm, x + dx])
  const lowerRight = measures.map(({ m, dm, x }) => [m + dm, x - dx])
  // The slopes of the lines through two of `points` that leave every box on one side:
  // under the line for the upper one (side 1), above it for the lower one (side −1).
  const slopes = (points: number[][], side: 1 | -1) =>
    points.flatMap(([m1 = 0, x1 = 0], i) =>
      points.slice(i + 1).flatMap(([m2 = 0, x2 = 0]) => {
        if (m1 === m2) return []
        const slope = (x2 - x1) / (m2 - m1)
        const encloses = corners.every(
          ([m = 0, x = 0]) => side * (x - (x1 + slope * (m - m1))) <= 0.05,
        )
        return encloses ? [slope] : []
      }),
    )
  return slopes(upperLeft, 1).flatMap((upper) =>
    slopes(lowerRight, -1).map((lower) => ({
      a: (upper + lower) / 2,
      delta: Math.abs(upper - lower) / 2,
    })),
  )
}

/**
 * Hooke's law in one question: k and Δk from the table, with g = 9,81 m/s².
 * k and Δk are accepted within 5 % of k of one pair of enclosing lines, what reading a graph allows.
 * After a wrong answer, `HookeSlope` asks the student's a and Δa, to find where the error is:
 * right, the last step of `index.mdx` checks the way from a to k;
 * wrong, all its steps lead the student through the graph, on the same table.
 */
export const HookeDirect = createStep({
  name: 'MA1M/methodology/hooke-direct',
  schema: {
    data: {
      measures: v.array(v.object({ m: v.number(), dm: v.number(), x: v.number() })),
      dx: v.number(),
    },
    inputs: { k: 'expr', delta: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <Measures measures={ctx.data.measures} dx={ctx.data.dx} />
      <p>
        Sachant que {tex`g = 9{,}81`} m/s², estime la constante de raideur {tex`k`} du ressort et
        son incertitude {tex`\Delta k`}.
      </p>
      <Attempt>
        {tex`k =`} {ctx.inputs.k} N/m
      </Attempt>
      <Attempt>
        {tex`\Delta k =`} {ctx.inputs.delta} N/m
      </Attempt>
    </>
  ),
  grade: (ctx) => {
    const k = ctx.inputs.k.N()
    const delta = ctx.inputs.delta.N()
    // k = g/a, with a converted from cm/g to m/kg, and Δk/k = Δa/a.
    return enclosingSlopes(ctx.data.measures, ctx.data.dx).some((slope) => {
      const expected = 9.81 / (10 * slope.a)
      return (
        Math.abs(k - expected) <= 0.05 * expected &&
        Math.abs(delta - (expected * slope.delta) / slope.a) <= 0.05 * expected
      )
    })
  },
  feedback: (ctx) => (
    <Show
      when={!ctx.correct}
      fallback={
        <Coach>
          Correct{' '}! Tu as estimé la constante de raideur du ressort et son incertitude.
        </Coach>
      }
    >
      <Coach>
        Pas tout à fait. Pour savoir où se trouve l’erreur, donne d’abord la pente que tu as trouvée
        {' '}:
      </Coach>
      <HookeSlope
        measures={ctx.data.measures}
        dx={ctx.data.dx}
        feedback={(slope) => (
          <Show
            when={slope.correct}
            fallback={
              <>
                <Coach>
                  Ta pente n’est pas correcte. Reprenons pas à pas, en commençant par placer les
                  mesures sur un graphique{' '}:
                </Coach>
                <HookePoints measures={ctx.data.measures} dx={ctx.data.dx}>
                  {(points) => (
                    <HookeLines measures={points.data.measures} dx={points.data.dx}>
                      {(lines) => (
                        <HookeSlopes
                          measures={lines.data.measures}
                          dx={lines.data.dx}
                          upper={lines.inputs.upper ?? []}
                          lower={lines.inputs.lower ?? []}
                        >
                          {(slopes) => (
                            <HookeMean upper={slopes.inputs.upper} lower={slopes.inputs.lower}>
                              {(mean) => (
                                <HookeStiffness a={mean.inputs.a} delta={mean.inputs.delta}>
                                  <Coach>
                                    Maintenant que tu connais la méthode, reprends la question de
                                    départ{' '}:
                                  </Coach>
                                  <ctx.Self />
                                </HookeStiffness>
                              )}
                            </HookeMean>
                          )}
                        </HookeSlopes>
                      )}
                    </HookeLines>
                  )}
                </HookePoints>
              </>
            }
          >
            <Coach>
              Ta pente et son incertitude sont correctes{' '}: l’erreur se trouve dans le calcul de{' '}
              {tex`k`} et de {tex`\Delta k`}.
            </Coach>
            <HookeStiffness a={slope.inputs.a} delta={slope.inputs.delta}>
              <Coach>Reprends maintenant la question de départ{' '}:</Coach>
              <ctx.Self />
            </HookeStiffness>
          </Show>
        )}
      />
    </Show>
  ),
})

/**
 * Asked after a wrong `HookeDirect`, to find where the error is:
 * the slope a and its uncertainty Δa the student found, accepted within 5 % of a of one pair of enclosing lines.
 * Its feedback, which leads on from there, is given where it is used.
 */
export const HookeSlope = createStep({
  name: 'MA1M/methodology/hooke-slope',
  schema: {
    data: {
      measures: v.array(v.object({ m: v.number(), dm: v.number(), x: v.number() })),
      dx: v.number(),
    },
    inputs: { a: 'expr', delta: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>
        Quelle pente {tex`a`} as-tu trouvée pour la droite qui passe au mieux par les mesures, et
        quelle incertitude {tex`\Delta a`}
        {' '}?
      </p>
      <Attempt>
        {tex`a =`} {ctx.inputs.a} cm/g
      </Attempt>
      <Attempt>
        {tex`\Delta a =`} {ctx.inputs.delta} cm/g
      </Attempt>
    </>
  ),
  grade: (ctx) => {
    const a = ctx.inputs.a.N()
    const delta = ctx.inputs.delta.N()
    return enclosingSlopes(ctx.data.measures, ctx.data.dx).some(
      (slope) =>
        Math.abs(a - slope.a) <= 0.05 * slope.a && Math.abs(delta - slope.delta) <= 0.05 * slope.a,
    )
  },
})
