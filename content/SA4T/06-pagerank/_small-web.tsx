import { GraphDiagram } from '@learning/components'
import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { FiftyClicks, Pagerank, ThreeClicks, TransitionMatrix } from './_small-web.step.tsx'

/** A pentagon with two chords: no link goes both ways, and its PageRank is (4, 4, 2, 1, 4) / 15. */
const SMALL_WEB = {
  1: ['2'],
  2: ['3', '5'],
  3: ['4', '5'],
  4: ['5'],
  5: ['1'],
}

const positions: Record<string, [number, number]> = {
  1: [250, 30],
  2: [440, 160],
  3: [370, 360],
  4: [130, 360],
  5: [60, 160],
}

export const SmallWeb = () => <GraphDiagram graph={SMALL_WEB} positions={positions} directed />

export const SMALL_T = [
  [0, 0, 0, 0, 1],
  [1, 0, 0, 0, 0],
  [0, 1 / 2, 0, 0, 0],
  [0, 0, 1 / 2, 0, 0],
  [0, 1 / 2, 1 / 2, 1, 0],
]

/** The slides' web, to test pagerank on a second matrix. */
export const SLIDES_T = [
  [0, 0, 1 / 2, 1 / 3],
  [1 / 2, 0, 0, 1 / 3],
  [1 / 2, 1, 0, 1 / 3],
  [0, 0, 1 / 2, 0],
]

/** The transition matrix of a small web, three clicks by hand in Python, then NumPy, and the PageRank itself. */
export const SmallWebPractice = () => (
  <Sequence id="pagerank-small-web">
    <TransitionMatrix />
    <ThreeClicks />
    <FiftyClicks />
    <Pagerank />
    <MultipleChoice
      skill="algorithms/graphs/pagerank"
      prompt={<p>Which page of the small web has the lowest PageRank?</p>}
      choices={{ 1: '1', 2: '2', 3: '3', 4: '4', 5: '5' }}
      answer={'4'}
    />
    <MultipleChoice
      skill="algorithms/complexity/iterative"
      prompt={
        <p>
          With {tex`n`} pages, how many operations does one product <code>T @ p</code> take?
        </p>
      }
      choices={{ A: tex`O(n)`, B: tex`O(n \log n)`, C: tex`O(n^2)`, D: tex`O(n^3)` }}
      answer={'C'}
    />
  </Sequence>
)
