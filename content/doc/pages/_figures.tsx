import { Board, GraphDiagram, PointInput, TreeDiagram } from '@learning/components'
import { createMemo, createSignal } from 'solid-js'

export const Sine = () => (
  <Board axis boundingBox={[-7, 2, 7, -2]} class="h-100 w-150">
    <Board.Plot fn={Math.sin} />
    <Board.Point position={[Math.PI / 2, 1]} name="A" />
  </Board>
)

export const SineTangent = () => (
  <Board axis boundingBox={[-7, 2, 7, -2]} class="h-100 w-150">
    <Board.Plot fn={Math.sin}>
      {(curve) => (
        <Board.Glider on={curve} position={[1, Math.sin(1)]} name="P">
          {(P) => <Board.Tangent at={P} strokeColor="orange" />}
        </Board.Glider>
      )}
    </Board.Plot>
  </Board>
)

export function Parabola() {
  const [a, setA] = createSignal(1, { name: 'parabola-a' })
  // The curve is built anew when `a` changes: it reads `a` before it makes the function.
  const f = createMemo(
    () => {
      const k = a()
      return (x: number) => k * x * x
    },
    { name: 'parabola-f' },
  )
  return (
    <Board axis boundingBox={[-5, 5, 5, -5]} class="size-125">
      <Board.Slider
        from={[-4, 4]}
        to={[0, 4]}
        min={-2}
        max={2}
        value={a()}
        onChange={setA}
        name="a"
      />
      <Board.Plot fn={f()} />
    </Board>
  )
}

export function Triangle() {
  const [C, setC] = createSignal<[number, number] | undefined>(undefined, { name: 'triangle-c' })
  return (
    <PointInput name="C" boundingBox={[-2, 7, 6, -2]} start={[1, 1]} value={C()} onChange={setC}>
      {(C) => <Board.Polygon points={[[0, 0], [4, 5], C]} />}
    </PointInput>
  )
}

export const Network = () => (
  <GraphDiagram
    graph={{ A: ['B', 'C'], B: ['A', 'D'], C: ['A', 'D'], D: ['B', 'C'] }}
    positions={{ A: [60, 100], B: [200, 30], C: [200, 170], D: [340, 100] }}
    colors={{ A: 'orange', B: 'blue', C: 'blue' }}
    highlighted={[
      ['A', 'B'],
      ['A', 'C'],
    ]}
    labels={{ A: 0, B: 1, C: 1 }}
    list={{ label: 'File', items: ['B', 'C'] }}
  />
)

export const Expression = () => (
  <TreeDiagram
    tree={{
      label: '+',
      children: [
        { label: '×', children: [{ label: 2 }, { label: 'x' }] },
        { label: 1, color: 'orange' },
      ],
    }}
  />
)
