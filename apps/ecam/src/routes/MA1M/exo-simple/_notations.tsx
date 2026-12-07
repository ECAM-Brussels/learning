import { Board } from '@learning/components'
import { createDerivedStep, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'

/**
 * What a notation stands for, drawn as itself: a segment as a segment, a demi-droite from its origin,
 * a line through both points, a plane as a parallelogram, a point alone.
 */
function NotationFigure(props: { kind: string; points: string; line: string; plane: string }) {
  const A: [number, number] = [-1.5, -0.375]
  const B: [number, number] = [1.5, 0.375]
  const isLine = () => props.kind === 'droite' || props.kind === 'droiteParPoints'
  // JSXGraph writes text as it is: the plane's letter, given in LaTeX, as its character.
  const planeLetter = () =>
    ({ '\\alpha': 'α', '\\beta': 'β', '\\pi': 'π' })[props.plane] ?? props.plane
  return (
    <Board boundingBox={[-5, 2, 5, -2]} class="h-40 w-full">
      <Switch>
        <Match when={props.kind === 'segment'}>
          <Board.Segment from={A} to={B} strokeColor="#334155" />
        </Match>
        <Match when={props.kind === 'longueur'}>
          <Board.Segment from={A} to={B} strokeColor="#334155" />
          <Board.Segment
            from={[A[0], A[1] - 0.5]}
            to={[B[0], B[1] - 0.5]}
            firstArrow
            lastArrow
            dash={2}
            strokeColor="#64748b"
          />
        </Match>
        <Match when={props.kind === 'demiDroite'}>
          <Board.Line points={[A, B]} straightFirst={false} strokeColor="#334155" />
        </Match>
        <Match when={isLine()}>
          <Board.Line points={[A, B]} name={props.line} withLabel strokeColor="#334155" />
        </Match>
        <Match when={props.kind === 'plan'}>
          <Board.Polygon
            points={[
              [-3, -1.5],
              [2, -1.5],
              [3.5, 1.5],
              [-1.5, 1.5],
            ]}
            fillColor="#e2e8f0"
            fillOpacity={0.6}
          />
          <Board.Text position={[2.3, 1]} content={planeLetter()} fontSize={18} />
        </Match>
      </Switch>
      <Show when={props.kind !== 'plan'}>
        <Board.Point position={A} name={props.points.charAt(0)} fixed />
      </Show>
      <Show when={props.kind !== 'plan' && props.kind !== 'point'}>
        <Board.Point position={B} name={props.points.charAt(1)} fixed />
      </Show>
    </Board>
  )
}

/** What a notation of plane geometry stands for, as a multiple choice. */
export const Notation = createDerivedStep(
  MultipleChoice,
  {
    kind: v.picklist([
      'segment',
      'demiDroite',
      'longueur',
      'droiteParPoints',
      'droite',
      'plan',
      'point',
    ]),
    /** The names of the two points, such as `'AB'`. */
    points: v.string(),
    line: v.string(),
    plane: v.string(),
  },
  (data) => {
    const [P, Q] = [data.points.charAt(0), data.points.charAt(1)]
    const notation = {
      segment: `[${P}${Q}]`,
      demiDroite: `[${P}${Q}`,
      longueur: `|${P}${Q}|`,
      droiteParPoints: `${P}${Q}`,
      droite: data.line,
      plan: data.plane,
      point: P,
    }[data.kind]
    return {
      prompt: (
        <p>
          Que représente la notation {tex`${notation}`}
          {' '}?
        </p>
      ),
      choices: {
        droite: 'une droite',
        segment: 'un segment',
        demiDroite: 'une demi-droite',
        point: 'un point',
        plan: 'un plan',
        longueur: 'la longueur d’un segment',
      },
      answer: data.kind === 'droiteParPoints' ? 'droite' : data.kind,
      shuffle: true,
    }
  },
  {
    name: 'MA1M/geometry/notation',
    feedback: (ctx) => {
      const [P, Q] = [ctx.data.points.charAt(0), ctx.data.points.charAt(1)]
      return (
        <p>
          {ctx.correct ? 'Correct !' : 'Pas tout à fait.'}{' '}
          <Switch>
            <Match when={ctx.data.kind === 'segment'}>
              {tex`[${P}${Q}]`} est le segment d’extrémités {tex`${P}`} et {tex`${Q}`}
              {' '}: les crochets le ferment des deux côtés.
            </Match>
            <Match when={ctx.data.kind === 'demiDroite'}>
              {tex`[${P}${Q}`} est la demi-droite d’origine {tex`${P}`} passant par {tex`${Q}`}
              {' '}: fermée en {tex`${P}`}, elle se prolonge au-delà de {tex`${Q}`}.
            </Match>
            <Match when={ctx.data.kind === 'longueur'}>
              {tex`|${P}${Q}|`} est la longueur du segment {tex`[${P}${Q}]`}, c’est-à-dire la
              distance entre {tex`${P}`} et {tex`${Q}`}
              {' '}: un nombre.
            </Match>
            <Match when={ctx.data.kind === 'droiteParPoints'}>
              Sans crochets, {tex`${P}${Q}`} est la droite passant par {tex`${P}`} et {tex`${Q}`}.
            </Match>
            <Match when={ctx.data.kind === 'droite'}>
              Une lettre minuscule, comme {tex`${ctx.data.line}`}, représente une droite.
            </Match>
            <Match when={ctx.data.kind === 'plan'}>
              Une lettre grecque, comme {tex`${ctx.data.plane}`}, représente un plan.
            </Match>
            <Match when={ctx.data.kind === 'point'}>
              Une lettre majuscule, comme {tex`${P}`}, représente un point.
            </Match>
          </Switch>
        </p>
      )
    },
  },
)

/**
 * The reverse of `Notation`: an object is named, and the student chooses its notation.
 * [QP is always among the choices, so that the origin of a demi-droite must be read,
 * and the line's own letter is not, so that only PQ names the line through P and Q.
 */
export const NotationFromName = createDerivedStep(
  MultipleChoice,
  {
    kind: v.picklist(['segment', 'demiDroite', 'longueur', 'droite', 'point', 'plan']),
    /** The names of the two points, such as `'AB'`. */
    points: v.string(),
    line: v.string(),
    plane: v.string(),
  },
  (data) => {
    const [P, Q] = [data.points.charAt(0), data.points.charAt(1)]
    const name = {
      segment: (
        <>
          le segment d’extrémités {tex`${P}`} et {tex`${Q}`}
        </>
      ),
      demiDroite: (
        <>
          la demi-droite d’origine {tex`${P}`} passant par {tex`${Q}`}
        </>
      ),
      longueur: (
        <>
          la distance entre {tex`${P}`} et {tex`${Q}`}
        </>
      ),
      droite: (
        <>
          la droite passant par {tex`${P}`} et {tex`${Q}`}
        </>
      ),
      point: <>le point {tex`${P}`}</>,
      plan: <>un plan</>,
    }[data.kind]
    return {
      prompt: (
        <>
          <p>
            Quelle notation représente {name}
            {' '}?
          </p>
          <NotationFigure {...data} />
        </>
      ),
      choices: {
        segment: tex`[${P}${Q}]`,
        demiDroite: tex`[${P}${Q}`,
        demiDroiteOpposee: tex`[${Q}${P}`,
        longueur: tex`|${P}${Q}|`,
        droite: tex`${P}${Q}`,
        point: tex`${P}`,
        autrePoint: tex`${Q}`,
        plan: tex`${data.plane}`,
      },
      answer: data.kind,
      shuffle: true,
    }
  },
  {
    name: 'MA1M/geometry/notation-from-name',
    feedback: (ctx) => {
      const [P, Q] = [ctx.data.points.charAt(0), ctx.data.points.charAt(1)]
      return (
        <p>
          {ctx.correct ? 'Correct !' : 'Pas tout à fait.'}{' '}
          <Switch>
            <Match when={ctx.data.kind === 'segment'}>
              Le segment est {tex`[${P}${Q}]`}
              {' '}: les crochets le ferment des deux côtés.
            </Match>
            <Match when={ctx.data.kind === 'demiDroite'}>
              La demi-droite est {tex`[${P}${Q}`}
              {' '}: le crochet est du côté de l’origine {tex`${P}`}, et elle se prolonge au-delà de{' '}
              {tex`${Q}`}. {tex`[${Q}${P}`} commence en {tex`${Q}`}.
            </Match>
            <Match when={ctx.data.kind === 'longueur'}>
              La distance entre {tex`${P}`} et {tex`${Q}`} est la longueur du segment{' '}
              {tex`[${P}${Q}]`}, notée {tex`|${P}${Q}|`}.
            </Match>
            <Match when={ctx.data.kind === 'droite'}>
              La droite passant par {tex`${P}`} et {tex`${Q}`} est {tex`${P}${Q}`}, sans crochets.
            </Match>
            <Match when={ctx.data.kind === 'point'}>
              Un point se note avec une lettre majuscule{' '}: {tex`${P}`}.
            </Match>
            <Match when={ctx.data.kind === 'plan'}>
              Un plan se note avec une lettre grecque, comme {tex`${ctx.data.plane}`}.
            </Match>
          </Switch>
        </p>
      )
    },
  },
)
