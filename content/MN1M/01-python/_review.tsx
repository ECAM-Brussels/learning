import { Sequence } from '@learning/core'
import {
  AngleInDegrees,
  NormWithoutLinalg,
  ParallelepipedVolume,
  PointDistance,
  VectorProjection,
} from './_review.step.tsx'

export function Review() {
  return (
    <Sequence id="final-exercises">
      <ParallelepipedVolume />
      <PointDistance />
      <AngleInDegrees />
      <NormWithoutLinalg />
      <VectorProjection />
    </Sequence>
  )
}
