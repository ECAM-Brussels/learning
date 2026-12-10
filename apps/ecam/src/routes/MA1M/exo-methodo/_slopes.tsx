import { Attempt, Board, Coach } from '@learning/components'
import { createStep, expr, tex } from '@learning/core'
import { Show } from 'solid-js'
import * as v from 'valibot'
import { BoxesFigure } from './_lines'

/**
 * Hooke's law, third step: read the slopes of the two lines drawn in the second, in cm/g.
 * A slope is accepted within what reading two points of the figure allows without zooming:
 * each coordinate to a fiftieth of the figure, two points as far apart as the masses.
 */
export const HookeSlopes = createStep({
  name: 'MA1M/methodology/hooke-slopes',
  schema: {
    data: {
      measures: v.array(v.object({ m: v.number(), dm: v.number(), x: v.number() })),
      dx: v.number(),
      upper: v.array(v.tuple([v.number(), v.number()])),
      lower: v.array(v.tuple([v.number(), v.number()])),
    },
    inputs: { upper: 'expr', lower: 'expr' },
  },
  prompt: (ctx) => {
    const slope = (line: 'upper' | 'lower') => {
      const [[m1, x1] = [0, 0], [m2, x2] = [1, 0]] = ctx.data[line]
      return (x2 - x1) / (m2 - m1)
    }
    const tolerance = (line: 'upper' | 'lower') => {
      const masses = Math.max(...ctx.data.measures.map((measure) => measure.m))
      const right = masses * 1.15 + 20
      const top = Math.max(...ctx.data.measures.map((measure) => measure.x)) * 1.2 + 2
      return (2 * (top / 50 + Math.abs(slope(line)) * (right / 50))) / masses
    }
    // Each answer gets its own mark once submitted.
    const isRight = (line: 'upper' | 'lower') => {
      const saved = ctx.state.saved?.[line]
      if (saved === undefined) return undefined
      return Math.abs(expr(saved).N() - slope(line)) <= tolerance(line)
    }
    return (
      <>
        <p>
          Lis sur le graphique la pente de chacune des deux droites, en cm/g{' '}: choisis deux
          points de la droite dont tu peux lire les coordonnées.
        </p>
        <BoxesFigure measures={ctx.data.measures} dx={ctx.data.dx}>
          <Board.Line
            points={[ctx.data.upper[0] ?? [0, 0], ctx.data.upper[1] ?? [1, 0]]}
            strokeColor="#dc2626"
            strokeWidth={2}
            fixed
            highlight={false}
          />
          <Board.Line
            points={[ctx.data.lower[0] ?? [0, 0], ctx.data.lower[1] ?? [1, 0]]}
            strokeColor="#16a34a"
            strokeWidth={2}
            fixed
            highlight={false}
          />
        </BoxesFigure>
        <Attempt correct={isRight('upper')}>
          Pente de la droite rouge{' '}: {ctx.inputs.upper} cm/g
        </Attempt>
        <Attempt correct={isRight('lower')}>
          Pente de la droite verte{' '}: {ctx.inputs.lower} cm/g
        </Attempt>
      </>
    )
  },
  grade: (ctx) => {
    const slope = (line: 'upper' | 'lower') => {
      const [[m1, x1] = [0, 0], [m2, x2] = [1, 0]] = ctx.data[line]
      return (x2 - x1) / (m2 - m1)
    }
    const tolerance = (line: 'upper' | 'lower') => {
      const masses = Math.max(...ctx.data.measures.map((measure) => measure.m))
      const right = masses * 1.15 + 20
      const top = Math.max(...ctx.data.measures.map((measure) => measure.x)) * 1.2 + 2
      return (2 * (top / 50 + Math.abs(slope(line)) * (right / 50))) / masses
    }
    return [
      Math.abs(ctx.inputs.upper.N() - slope('upper')) <= tolerance('upper'),
      Math.abs(ctx.inputs.lower.N() - slope('lower')) <= tolerance('lower'),
    ]
  },
  feedback: (ctx) => {
    // A number in LaTeX, with a decimal comma.
    const latex = (value: number) =>
      value
        .toLocaleString('fr-BE', { maximumSignificantDigits: 3, useGrouping: false })
        .replace(',', '{,}')
    // The slope through the line's two handles, which the student placed on corners of boxes.
    const worked = (line: 'upper' | 'lower') => {
      const [[m1, x1] = [0, 0], [m2, x2] = [1, 0]] = ctx.data[line]
      return tex`
      \frac{${latex(x2)} - ${latex(x1)}}{${latex(m2)} - ${latex(m1)}}
      \approx ${latex((x2 - x1) / (m2 - m1))}\ \text{cm/g}`
    }
    return (
      <>
        <Coach>
          <p>
            {ctx.correct ? 'Correct !' : 'Pas tout à fait.'} La pente d’une droite est le rapport de
            la variation de {tex`x`} à celle de {tex`m`} entre deux de ses points. Avec les deux
            points par lesquels tu as tracé la droite rouge{' '}:
          </p>
          {worked('upper')}
          <p>et avec ceux de la droite verte{' '}:</p>
          {worked('lower')}
        </Coach>
        <Show when={!ctx.correct}>
          <ctx.Self />
        </Show>
      </>
    )
  },
})
