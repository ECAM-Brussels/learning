import { Board } from '@learning/components'
import { tex, type Expression, type Vector } from '@learning/core'
import { dynamic } from '@solidjs/web'
import { Show } from 'solid-js'
import {
  LABEL_FONT_SIZE,
  squareRange,
  View3D,
  X1_COLOR,
  X2_COLOR,
  X3_COLOR,
} from '../vectors.figures'

/**
 * x, y and z on a grid. Given α and β, also the parallelogram that gives them:
 * αx and βy, and the sides through the tip of z parallel to y and to x.
 */
export function ThreeVectors2D(props: {
  x: Vector
  y: Vector
  z: Vector
  alpha?: Expression
  beta?: Expression
}) {
  const x = () => props.x.N() as [number, number]
  const y = () => props.y.N() as [number, number]
  const z = () => props.z.N() as [number, number]
  const alphaX = () => props.x.scale(props.alpha ?? 0).N() as [number, number]
  const betaY = () => props.y.scale(props.beta ?? 0).N() as [number, number]
  const range = () =>
    squareRange(
      props.x,
      props.y,
      props.z,
      props.x.scale(props.alpha ?? 0),
      props.y.scale(props.beta ?? 0),
    )
  const name = (position: [number, number], tex: string, color: string) => (
    <Board.Point
      position={position}
      name={tex}
      size={0}
      fixed
      label={{ strokeColor: color, fontSize: LABEL_FONT_SIZE }}
    />
  )
  return (
    <Board axis grid boundingBox={[-range(), range(), range(), -range()]} class="size-96">
      <Show when={props.alpha !== undefined && props.beta !== undefined}>
        <Board.Arrow from={[0, 0]} to={alphaX()} color={X1_COLOR} dash={2} fixed />
        <Board.Arrow from={[0, 0]} to={betaY()} color={X2_COLOR} dash={2} fixed />
        <Board.Segment from={alphaX()} to={z()} color={X2_COLOR} dash={2} fixed />
        <Board.Segment from={betaY()} to={z()} color={X1_COLOR} dash={2} fixed />
        {name(alphaX(), '\\alpha\\mathbf{x}', X1_COLOR)}
        {name(betaY(), '\\beta\\mathbf{y}', X2_COLOR)}
      </Show>
      <Board.Arrow from={[0, 0]} to={x()} color={X1_COLOR} strokeWidth={3} fixed />
      <Board.Arrow from={[0, 0]} to={y()} color={X2_COLOR} strokeWidth={3} fixed />
      <Board.Arrow from={[0, 0]} to={z()} color={X3_COLOR} strokeWidth={3} fixed />
      {name(x(), '\\mathbf{x}', X1_COLOR)}
      {name(y(), '\\mathbf{y}', X2_COLOR)}
      {name(z(), '\\mathbf{z}', X3_COLOR)}
    </Board>
  )
}

type Name = 'x' | 'y'

type Placing = {
  target: Record<Name, Vector>
  drawn: Record<Name, number[]>
  locked: boolean
  onChange: (name: Name, value: number[]) => void
}

const COLORS = { x: X1_COLOR, y: X2_COLOR }

/** An arrow's head as the student places it: what a step's `bind` gives. */
type Placed = {
  value: number[] | undefined
  onChange: (value: number[]) => void
  readOnly: boolean
}

/** Two arrows from the origin, whose heads the student places: dragged in ℝ², with sliders in ℝ³. */
export function PlaceTwoVectors(props: { x: Vector; y: Vector; drawnX: Placed; drawnY: Placed }) {
  const Drawing = dynamic(() => (props.x.dimension === 2 ? Draw2D : Draw3D))
  return (
    <Drawing
      target={{ x: props.x, y: props.y }}
      drawn={{ x: props.drawnX.value ?? [], y: props.drawnY.value ?? [] }}
      locked={props.drawnX.readOnly}
      onChange={(name, value) => (name === 'x' ? props.drawnX : props.drawnY).onChange(value)}
    />
  )
}

function Draw2D(props: Placing) {
  const size = () => squareRange(props.target.x, props.target.y) + 0.5
  const arrow = (name: Name) => {
    const head = () => props.drawn[name] as [number, number]
    return (
      <>
        <Board.Arrow from={[0, 0]} to={head()} color={COLORS[name]} strokeWidth={3} fixed />
        <Board.Point
          position={head()}
          name={`\\mathbf{${name}}`}
          color={COLORS[name]}
          snapToGrid
          fixed={props.locked}
          onDrag={(point) => props.onChange(name, [point.X(), point.Y()])}
        />
      </>
    )
  }
  return (
    <Board axis grid boundingBox={[-size(), size(), size(), -size()]} class="size-96">
      {arrow('x')}
      {arrow('y')}
    </Board>
  )
}

function Draw3D(props: Placing) {
  const size = () => squareRange(props.target.x, props.target.y)
  const arrow = (name: Name) => {
    const head = () => props.drawn[name] as [number, number, number]
    return (
      <>
        <Board.Vector3D from={[0, 0, 0]} to={head()} strokeColor={COLORS[name]} strokeWidth={3} />
        <Board.Point3D
          position={head()}
          name={`\\mathbf{${name}}`}
          size={0}
          fixed
          label={{ strokeColor: COLORS[name] }}
        />
      </>
    )
  }
  const sliders = (name: Name) => (
    <fieldset class="flex flex-col gap-1">
      <legend style={{ color: COLORS[name] }}>{tex`\mathbf{${name}}`}</legend>
      {[1, 2, 3].map((component, i) => (
        <label class="flex items-center gap-2">
          <span class="w-6">{tex`${name}_${component}`}</span>
          <input
            type="range"
            min={-size()}
            max={size()}
            step={1}
            value={props.drawn[name][i]}
            disabled={props.locked}
            onInput={(event) =>
              props.onChange(
                name,
                props.drawn[name].map((c, j) => (i === j ? event.currentTarget.valueAsNumber : c)),
              )
            }
          />
          <output class="w-6 text-right" textContent={String(props.drawn[name][i])} />
        </label>
      ))}
    </fieldset>
  )
  return (
    <div class="flex flex-wrap items-center justify-center gap-8">
      <Board boundingBox={[-8, 8, 8, -8]} class="size-96">
        <View3D range={size()}>
          {arrow('x')}
          {arrow('y')}
        </View3D>
      </Board>
      <div class="flex gap-6">
        {sliders('x')}
        {sliders('y')}
      </div>
    </div>
  )
}
