import { Sequence } from '@learning/core'
import { RightTriangleAngle } from '@learning/exercises/math/geometry/RightTriangleAngle'

/** The tangent, the sine, then the cosine, each angle in turn; then exact values and radians. */
export const Practice = () => (
  <Sequence id="trigonometry-angle-practice">
    <RightTriangleAngle a="4" b="3" angle="A" />
    <RightTriangleAngle a="5" c="13" angle="A" />
    <RightTriangleAngle b="7" c="10" angle="A" />
    <RightTriangleAngle a="8" b="6" angle="B" />
    <RightTriangleAngle a="1" c="2" angle="A" exact />
    <RightTriangleAngle a="1" b="1" angle="B" unit="radians" exact />
    <RightTriangleAngle b="5" c="13" angle="B" unit="radians" decimals={2} />
  </Sequence>
)
