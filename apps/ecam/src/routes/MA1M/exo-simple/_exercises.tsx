import { Attempt, Board, Coach } from '@learning/components'
import { createQuestionBank, createStep, defineSkill, expr, tex } from '@learning/core'
import { createMemo, createSignal, Show } from 'solid-js'

export const Cosine = createStep({
  name: 'MA1M/cosine-angle',
  schema: { data: { result: 'expr' }, inputs: { attempt: 'expr' } },
  prompt: (ctx) => (
    <>
      <p>Donne un angle dont le cosinus vaut {tex`${ctx.data.result} :`} </p>
      <Attempt>angle = {ctx.inputs.attempt}</Attempt>
    </>
  ),
  grade: (ctx) => expr('\\cos(a) = b').subs({ a: ctx.inputs.attempt, b: ctx.data.result }).isTrue(),
  feedback: (ctx) => {
    const test = () => expr('\\cos(a)').subs({ a: ctx.inputs.attempt }).simplify()
    return (
      <Coach>
        Output{'\u00a0'}: {tex`${test()}`}
      </Coach>
    )
  },
})

export const Product = createStep({
  name: 'MA1M/product-two-numbers',
  schema: { data: { sum: 'expr' }, inputs: { nr1: 'expr', nr2: 'expr' } },
  prompt: (ctx) => (
    <>
      <p>Donne deux nombres dont le produit vaut {tex`${ctx.data.sum} :`} </p>
      <Attempt>
        nombre 1 = {ctx.inputs.nr1} et nombre 2 = {ctx.inputs.nr2}
      </Attempt>
    </>
  ),
  grade: (ctx) =>
    expr(`a b = c`).subs({ a: ctx.inputs.nr1, b: ctx.inputs.nr2, c: ctx.data.sum }).isTrue(),
})

export const Projectile = createStep({
  name: 'MA1M/projectile-range',
  schema: { data: { maxrange: 'expr' }, inputs: { angle: 'expr', speed: 'expr' } },
  prompt: (ctx) => (
    <>
      <p>
        Si on suppose {tex`g=10`} m/s{tex`^2`}, donne un angle et une norme de la vitesse tel que la
        portée du projectile est de {tex`${ctx.data.maxrange} :`}{' '}
      </p>
      <Attempt>
        norme de la vitesse = {ctx.inputs.speed} et angle= {ctx.inputs.angle}
      </Attempt>
    </>
  ),
  grade: (ctx) =>
    expr(`(v^2 \\sin(2 a) )/ 10  = r`)
      .subs({ v: ctx.inputs.speed, a: ctx.inputs.angle, r: ctx.data.maxrange })
      .isTrue(),
})

export const Efficiency = createStep({
  name: 'MA1M/efficiency-falling-mass',
  schema: {
    data: {
      /** The height of the fall, in metres. */
      height: 'expr',
      /** The speed reached, as a percentage of the speed without friction. */
      ratio: 'expr',
    },
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>
        Une masse tombe d’une hauteur de {tex`${ctx.data.height}`} m. À cause du frottement, elle
        atteint le sol avec seulement {tex`${ctx.data.ratio}`}
        {'\u00a0'}% de la vitesse qu’elle aurait sans frottement.
      </p>
      <p>Calcule le rendement.</p>
      <Attempt>
        rendement = {ctx.inputs.attempt}
        {'\u00a0'}%
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.attempt.isEqual(expr('r^2 / 100').subs({ r: ctx.data.ratio })),
  feedback: (ctx) => {
    const speedRatio = createMemo(() => ctx.inputs.attempt.isEqual(ctx.data.ratio))
    return (
      <Show
        when={!ctx.correct}
        fallback={
          <>
            <p>
              Correct. Le rendement est le rapport entre l’énergie cinétique atteinte par la masse
              et l’énergie potentielle qu’elle perd, et la vitesse sans frottement {tex`v_0`}{' '}
              découle de {tex`\frac{1}{2} m v_0^2 = m g h`}. Donc{' '}
              {tex`
              \eta = \frac{\frac{1}{2} m v^2}{\frac{1}{2} m v_0^2}
              = \left(\frac{v}{v_0}\right)^2 = \left(\frac{${ctx.data.ratio}}{100}\right)^2
              = ${ctx.inputs.attempt}\,\%.`}{' '}
              La hauteur ne joue aucun rôle.
            </p>
            <FallFigure height={ctx.data.height.N()} ratio={ctx.data.ratio.N()} />
          </>
        }
      >
        <Show when={speedRatio()}>
          <p>
            Le rendement est le rapport des énergies, pas des vitesses. L’énergie cinétique est
            proportionnelle à {tex`v^2`}.
          </p>
        </Show>
        <ctx.Self />
      </Show>
    )
  },
})

const efficiency = defineSkill('MA1M/efficiency-falling-mass', {
  step: Efficiency,
  generate: (random) => ({ height: random.int(5, 51), ratio: 5 * random.int(10, 20) }),
  render: (data) => {
    const { height, ratio } = data
    return { height, ratio }
  },
})

export const efficiencyBank = createQuestionBank(efficiency)

const g = 9.81
const colors = { potential: '#2563eb', kinetic: '#dc2626', heat: '#f59e0b' }

/**
 * Distance a mass falls before reaching speed `v`, under air resistance proportional to its speed,
 * with time constant `tau` (m / k): its terminal speed is g tau.
 */
const distanceToSpeed = (v: number, tau: number) =>
  tau * (-v - g * tau * Math.log(1 - v / (g * tau)))

/**
 * Two masses falling from `height`, in vacuum and with air resistance proportional to the speed,
 * which leaves `ratio` % of the speed at the ground:
 * their energies, as stacked bars, and their speeds against time.
 */
export function FallFigure(props: { height: number; ratio: number }) {
  // Read once here: a step's data computes its value when read, which Board's onSettled must not do.
  const height = createMemo(() => props.height, { name: 'height' })
  const r = createMemo(() => props.ratio / 100, { name: 'r' })
  const v0 = () => Math.sqrt(2 * g * height())
  const fallTime = () => Math.sqrt((2 * height()) / g)
  // The time constant that brings the mass to r v₀ at the ground has no closed form:
  // the distance needed to reach r v₀ decreases with tau, towards r² h, so bisect.
  const tau = createMemo(
    () => {
      const v = r() * v0()
      let low = v / g
      let high = 2 * low
      while (distanceToSpeed(v, high) > height()) high *= 2
      for (let i = 0; i < 60; i++) {
        const mid = (low + high) / 2
        if (distanceToSpeed(v, mid) > height()) low = mid
        else high = mid
      }
      return (low + high) / 2
    },
    { name: 'tau' },
  )
  const frictionTime = createMemo(() => -tau() * Math.log(1 - (r() * v0()) / (g * tau())), {
    name: 'frictionTime',
  })
  const [t, setT] = createSignal(0, { name: 't' })
  const [playing, setPlaying] = createSignal(false, { name: 'playing' })
  const ended = () => t() >= frictionTime()

  const vacuumSpeed = createMemo(
    () => {
      const end = fallTime()
      return (time: number) => g * Math.min(time, end)
    },
    { name: 'vacuumSpeed' },
  )
  const frictionSpeed = createMemo(
    () => {
      const [end, k] = [frictionTime(), tau()]
      return (time: number) => g * k * (1 - Math.exp(-Math.min(time, end) / k))
    },
    { name: 'frictionSpeed' },
  )

  // Fractions of the height fallen, from 0 to 1.
  const vacuum = createMemo(() => Math.min((g * t() * t()) / 2 / height(), 1), {
    name: 'vacuum',
  })
  const friction = createMemo(
    () => {
      const k = tau()
      const fallen = g * k * (t() - k * (1 - Math.exp(-t() / k)))
      return Math.min(fallen / height(), 1)
    },
    { name: 'friction' },
  )
  const frictionKinetic = () => (frictionSpeed()(t()) / v0()) ** 2

  const bar = (x: number, from: number, to: number): [number, number][] => [
    [x, from],
    [x + 1, from],
    [x + 1, to],
    [x, to],
  ]
  const Bars = (bars: { x: number; kinetic: number; heat: number }) => (
    <>
      <Board.Polygon
        points={bar(bars.x, 0, 1 - bars.kinetic - bars.heat)}
        fillColor={colors.potential}
        fillOpacity={0.7}
        borders={{ visible: false }}
        fixed
      />
      <Board.Polygon
        points={bar(bars.x, 1 - bars.kinetic - bars.heat, 1 - bars.heat)}
        fillColor={colors.kinetic}
        fillOpacity={0.7}
        borders={{ visible: false }}
        fixed
      />
      <Board.Polygon
        points={bar(bars.x, 1 - bars.heat, 1)}
        fillColor={colors.heat}
        fillOpacity={0.7}
        borders={{ visible: false }}
        fixed
      />
    </>
  )

  const step = (dt: number) => {
    // Slowed down or sped up so that the animation lasts about 4 seconds.
    const next = t() + (dt * frictionTime()) / 4
    setT(Math.min(next, frictionTime()))
    if (next >= frictionTime()) setPlaying(false)
  }

  return (
    <div class="flex flex-col items-center">
      <div class="flex flex-wrap justify-center gap-4">
        <Board
          boundingBox={[-0.5, 1.3, 10, -0.3]}
          class="h-100 w-100"
          onFrame={playing() ? step : undefined}
        >
          <Board.Segment from={[0, 0]} to={[3.5, 0]} strokeColor="black" fixed />
          <Board.Point
            position={[1, 1 - vacuum()]}
            size={8}
            fillColor="gray"
            strokeColor="black"
            withLabel={false}
            fixed
          />
          <Board.Point
            position={[2.5, 1 - friction()]}
            size={8}
            fillColor="gray"
            strokeColor="black"
            withLabel={false}
            fixed
          />
          <Board.Text position={[0.7, -0.15]} content="vide" />
          <Board.Text position={[1.8, -0.15]} content="frottement" />
          <Bars x={4.5} kinetic={vacuum()} heat={0} />
          <Bars x={7} kinetic={frictionKinetic()} heat={friction() - frictionKinetic()} />
          <Board.Text position={[4.6, -0.15]} content="vide" />
          <Board.Text position={[6.7, -0.15]} content="frottement" />
          <Board.Text position={[4.5, 1.2]} content="Ep" color={colors.potential} />
          <Board.Text position={[5.8, 1.2]} content="Ec" color={colors.kinetic} />
          <Board.Text position={[7.1, 1.2]} content="chaleur" color={colors.heat} />
        </Board>
        <Board
          axis
          boundingBox={[-0.15 * frictionTime(), 1.2 * v0(), 1.15 * frictionTime(), -0.15 * v0()]}
          class="h-100 w-100"
        >
          <Board.Plot fn={vacuumSpeed()} domain={[0, frictionTime()]} strokeColor="gray" />
          <Board.Plot fn={frictionSpeed()} domain={[0, frictionTime()]} strokeColor="black" />
          <Board.Point position={[t(), vacuumSpeed()(t())]} color="gray" withLabel={false} fixed />
          <Board.Point
            position={[t(), frictionSpeed()(t())]}
            color="black"
            withLabel={false}
            fixed
          />
          <Board.Text position={[0.05 * frictionTime(), 1.12 * v0()]} content="v (m/s)" />
          <Board.Text position={[1.02 * frictionTime(), -0.08 * v0()]} content="t (s)" />
        </Board>
      </div>
      <button
        class="rounded bg-blue-600 px-3 py-1 text-white hover:bg-blue-700"
        onClick={() => {
          if (ended()) setT(0)
          setPlaying(!playing())
        }}
      >
        {playing() ? 'Pause' : ended() ? 'Recommencer' : 'Démarrer'}
      </button>
    </div>
  )
}
