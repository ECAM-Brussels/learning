import { Sequence } from '@learning/core'
import { Delay, IsBipartite, Islands, LongestPath, Maze } from './_graphs.step.tsx'

/** Five exercises like those of sessions 4 and 5, each a graph search or a shortest path. */
export const GraphPractice = () => (
  <Sequence id="sa4t-exam-graphs">
    <IsBipartite />
    <Maze />
    <Delay />
    <Islands />
    <LongestPath />
  </Sequence>
)
