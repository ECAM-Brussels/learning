import { Board, Figure, GraphDiagram, PointInput, TreeDiagram } from '@learning/components'
import { createMemo, createSignal } from 'solid-js'

export const Sine = () => (
  <Board axis boundingBox={[-7, 2, 7, -2]} class="h-100 w-150">
    <Board.Plot fn={Math.sin} />
    <Board.Point position={[Math.PI / 2, 1]} name="A" />
  </Board>
)

export function Parabola() {
  const [a, setA] = createSignal(1)
  const f = createMemo(() => {
    const k = a()
    return (x: number) => k * x * x
  })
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
  const [C, setC] = createSignal<[number, number]>()
  return (
    <PointInput name="C" boundingBox={[-2, 7, 6, -2]} start={[1, 1]} value={C()} onChange={setC}>
      {(C) => <Board.Polygon points={[[0, 0], [4, 5], C]} />}
    </PointInput>
  )
}

export function Breathing() {
  const [t, setT] = createSignal(0)
  const [playing, setPlaying] = createSignal(true)
  const f = createMemo(() => {
    const a = Math.sin(t())
    return (x: number) => a * x * x
  })
  return (
    <>
      <Board
        axis
        boundingBox={[-5, 5, 5, -5]}
        class="size-125"
        onFrame={playing() ? (dt) => setT(t() + dt) : undefined}
      >
        <Board.Plot fn={f()} />
      </Board>
      <button
        class="rounded-sm bg-blue-600 px-3 py-1 text-white hover:bg-blue-700"
        onClick={() => setPlaying(!playing())}
      >
        {playing() ? 'Pause' : 'Animer'}
      </button>
    </>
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

export const Weighted = () => (
  <GraphDiagram
    graph={{ A: { B: 4, C: 2 }, B: { C: -1 }, C: {} }}
    positions={{ A: [60, 100], B: [200, 30], C: [200, 170] }}
    directed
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

export const VectorOnAxes = () => (
  <Figure
    fit={[
      [0, 0],
      [4, 3],
    ]}
    margin={1}
    wholeUnits
    unit={32}
    label="Un vecteur dans un repère"
  >
    <Figure.Grid />
    <Figure.Axes />
    <Figure.Polygon
      points={[
        [0, 0],
        [4, 0],
        [4, 3],
      ]}
      open
      dashed
      sides={['4', '3']}
    />
    <Figure.RightAngle
      at={[4, 0]}
      towards={[
        [0, 0],
        [4, 3],
      ]}
      size={8}
    />
    <Figure.Arrow from={[0, 0]} to={[4, 3]} label="\vec v" labelAwayFrom={[4, 0]} />
  </Figure>
)
