import { Sequence } from '@learning/core'
import { Boats, JoinRopes, MinArrows, MinJumps, Satisfied } from './_greedy.step.tsx'

/** Five exercises like those of session 3: each takes the choice that looks best, and never goes back on it. */
export const GreedyPractice = () => (
  <Sequence id="sa4t-exam-greedy">
    <Satisfied />
    <MinArrows />
    <Boats />
    <JoinRopes />
    <MinJumps />
  </Sequence>
)
