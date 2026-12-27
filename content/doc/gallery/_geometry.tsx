import { answers, Preview } from '@learning/core'
import { CoordinatePythagoras } from '@learning/exercises/math/geometry/CoordinatePythagoras'
import { RightAngleVertex } from '@learning/exercises/math/geometry/distance'
import {
  Pythagoras,
  PythagorasEquation,
  PythagorasSquare,
} from '@learning/exercises/math/geometry/Pythagoras'
import { RightTriangleAngle } from '@learning/exercises/math/geometry/RightTriangleAngle'
import { AngleRelation } from '@learning/exercises/math/geometry/TrigonometricRatios'
import { VectorArrow, VectorFromPoints } from '@learning/exercises/math/geometry/VectorComponents'
import { VectorNorm } from '@learning/exercises/math/geometry/VectorNorm'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'

export const PythagorasNear = () => (
  <Preview turns={[answers(Pythagoras, '-5')]}>
    <Pythagoras id="gallery-pythagoras-near" a="3" b="4" />
  </Preview>
)

export const PythagorasReflect = () => (
  <Preview
    turns={[
      answers(Pythagoras, '-5'),
      answers(Pythagoras, '-5'),
      answers(PythagorasEquation, 'c^2 = a^2 + b^2'),
      answers(PythagorasSquare, '25'),
      answers(Pythagoras, '5'),
      answers(MultipleChoice, "J'ai oublié la racine carrée"),
    ]}
  >
    <Pythagoras id="gallery-pythagoras-reflect" a="3" b="4" />
  </Preview>
)

export const PythagorasHypotenuse = () => (
  <Preview
    turns={[
      answers(Pythagoras, '\\sqrt{7}'),
      answers(PythagorasEquation, 'a^2 + c^2 = b^2'),
      answers(PythagorasEquation, 'a^2 + c^2 = b^2'),
    ]}
  >
    <Pythagoras id="gallery-pythagoras-hypotenuse" a="3" b="4" />
  </Preview>
)

export const PythagorasWater = () => (
  <Preview turns={[answers(Pythagoras, '7'), answers(PythagorasEquation, 'a + b = c')]}>
    <Pythagoras id="gallery-pythagoras-water" a="3" b="4" />
  </Preview>
)

export const PythagorasNamed = () => (
  <Preview turns={[answers(Pythagoras, '8'), answers(PythagorasEquation, 'q^2 = r^2 - p^2')]}>
    <Pythagoras id="gallery-pythagoras-named" a="5" c="13" names="pqr" />
  </Preview>
)

export const PythagorasVertices = () => (
  <Preview turns={[answers(Pythagoras, '\\sqrt{353}')]}>
    <Pythagoras id="gallery-pythagoras-vertices" a="8" c="17" vertices="PQR" rotation={135} />
  </Preview>
)

export const AngleSides = () => (
  <Preview turns={[answers(RightTriangleAngle, '22.6')]}>
    <RightTriangleAngle
      id="gallery-angle-sides"
      a="5"
      b="12"
      angle="L"
      vertices="KLM"
      rotation={200}
    />
  </Preview>
)

export const AngleUnit = () => (
  <Preview turns={[answers(RightTriangleAngle, '0.9'), answers(RightTriangleAngle, '0.9')]}>
    <RightTriangleAngle id="gallery-angle-unit" a="4" b="3" angle="A" />
  </Preview>
)

export const AngleApproximate = () => (
  <Preview turns={[answers(RightTriangleAngle, '30.0')]}>
    <RightTriangleAngle id="gallery-angle-approximate" a="1" c="2" angle="A" exact />
  </Preview>
)

export const AngleRatio = () => (
  <Preview turns={[answers(RightTriangleAngle, '1.33')]}>
    <RightTriangleAngle id="gallery-angle-ratio" a="4" b="3" angle="A" />
  </Preview>
)

export const AngleRounded = () => (
  <Preview turns={[answers(RightTriangleAngle, '53'), answers(RightTriangleAngle, '52.4')]}>
    <RightTriangleAngle id="gallery-angle-rounded" a="4" b="3" angle="A" />
  </Preview>
)

export const AngleRelationMistake = () => (
  <Preview turns={[answers(AngleRelation, 'swapped')]}>
    <AngleRelation id="gallery-angle-relation" a="4" b="3" angle="A" />
  </Preview>
)

export const CoordinatePythagorasReflect = () => (
  <Preview
    turns={[
      answers(CoordinatePythagoras, '7'),
      answers(Pythagoras, '5'),
      answers(CoordinatePythagoras, '5'),
    ]}
  >
    <CoordinatePythagoras
      id="gallery-coordinate-reflect"
      A={['-1', '2']}
      B={['2', '6']}
      triangle
      legs
    />
  </Preview>
)

export const CoordinatePythagorasDraw = () => (
  <Preview turns={[answers(CoordinatePythagoras, '6'), answers(RightAngleVertex, '2 ; 0')]}>
    <CoordinatePythagoras id="gallery-coordinate-draw" A={['-1', '2']} B={['2', '6']} />
  </Preview>
)

export const CoordinatePythagorasLegs = () => (
  <Preview turns={[answers(CoordinatePythagoras, '6')]}>
    <CoordinatePythagoras id="gallery-coordinate-legs" A={['-1', '2']} B={['2', '6']} triangle />
  </Preview>
)

export const CoordinatePythagorasPythagoras = () => (
  <Preview turns={[answers(CoordinatePythagoras, '6')]}>
    <CoordinatePythagoras
      id="gallery-coordinate-pythagoras"
      A={['-1', '2']}
      B={['2', '6']}
      triangle
      legs
    />
  </Preview>
)

export const VectorNormPoints = () => (
  <Preview turns={[answers(VectorNorm, '\\sqrt{65}')]}>
    <VectorNorm id="gallery-vector-norm-points" A={['-1', '2']} B={['2', '6']} />
  </Preview>
)

export const VectorNormArrow = () => (
  <Preview turns={[answers(VectorNorm, '6'), answers(VectorArrow, '5 ; -2')]}>
    <VectorNorm id="gallery-vector-norm-arrow" components={['-2', '5']} figure={false} />
  </Preview>
)

export const VectorNormPythagoras = () => (
  <Preview turns={[answers(VectorNorm, '6')]}>
    <VectorNorm id="gallery-vector-norm-pythagoras" components={['-2', '5']} />
  </Preview>
)

export const VectorFromPointsMistake = () => (
  <Preview
    turns={[
      answers(VectorFromPoints, { attemptX: '5', attemptY: '0' }),
      answers(VectorFromPoints, { attemptX: '3', attemptY: '4' }),
    ]}
  >
    <VectorFromPoints id="gallery-vector-from-points" A={['1', '-2']} B={['4', '2']} />
  </Preview>
)
