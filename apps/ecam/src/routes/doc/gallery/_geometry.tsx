import { Preview } from '@learning/core'
import { CoordinatePythagoras } from '@learning/exercises/math/geometry/CoordinatePythagoras'
import { Pythagoras } from '@learning/exercises/math/geometry/Pythagoras'
import { RightTriangleAngle } from '@learning/exercises/math/geometry/RightTriangleAngle'
import { VectorNorm } from '@learning/exercises/math/geometry/VectorNorm'

export const PythagorasOther = () => (
  <Preview answers={[{ length: '6' }]}>
    <Pythagoras id="gallery-pythagoras-other" a="3" b="4" />
  </Preview>
)

export const PythagorasLengths = () => (
  <Preview answers={[{ length: '7' }]}>
    <Pythagoras id="gallery-pythagoras-lengths" a="3" b="4" />
  </Preview>
)

export const PythagorasSquare = () => (
  <Preview answers={[{ length: '25' }]}>
    <Pythagoras id="gallery-pythagoras-square" a="3" b="4" />
  </Preview>
)

export const PythagorasLonger = () => (
  <Preview answers={[{ length: '\\sqrt{353}' }]}>
    <Pythagoras id="gallery-pythagoras-longer" a="8" c="17" vertices="PQR" rotation={135} />
  </Preview>
)

export const AngleComplement = () => (
  <Preview answers={[{ angle: '22.6' }]}>
    <RightTriangleAngle
      id="gallery-angle-complement"
      a="5"
      b="12"
      angle="L"
      vertices="KLM"
      rotation={200}
    />
  </Preview>
)

export const AngleUnit = () => (
  <Preview answers={[{ angle: '0.9' }]}>
    <RightTriangleAngle id="gallery-angle-unit" a="4" b="3" angle="A" />
  </Preview>
)

export const AngleRatio = () => (
  <Preview answers={[{ angle: '1.33' }]}>
    <RightTriangleAngle id="gallery-angle-ratio" a="4" b="3" angle="A" />
  </Preview>
)

export const AngleApproximate = () => (
  <Preview answers={[{ angle: '30.0' }]}>
    <RightTriangleAngle id="gallery-angle-approximate" a="1" c="2" angle="A" exact />
  </Preview>
)

export const AngleOther = () => (
  <Preview answers={[{ angle: '40' }]}>
    <RightTriangleAngle id="gallery-angle-other" a="4" b="3" angle="A" />
  </Preview>
)

export const CoordinatePythagorasFigure = () => (
  <Preview answers={[{ length: '\\sqrt{17}' }]}>
    <CoordinatePythagoras
      id="gallery-coordinate-figure"
      A={['-1', '2']}
      B={['2', '6']}
      figure={false}
    />
  </Preview>
)

export const CoordinatePythagorasLegs = () => (
  <Preview answers={[{ length: '7' }]}>
    <CoordinatePythagoras id="gallery-coordinate-legs" A={['-1', '2']} B={['2', '6']} triangle />
  </Preview>
)

export const CoordinatePythagorasPythagoras = () => (
  <Preview answers={[{ length: '\\sqrt{40}' }]}>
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
  <Preview answers={[{ norm: '\\sqrt{65}' }]}>
    <VectorNorm id="gallery-vector-norm-points" A={['-1', '2']} B={['2', '6']} />
  </Preview>
)

export const VectorNormFigure = () => (
  <Preview answers={[{ norm: '3' }]}>
    <VectorNorm id="gallery-vector-norm-figure" components={['-2', '5']} figure={false} />
  </Preview>
)

export const VectorNormPythagoras = () => (
  <Preview answers={[{ norm: '7' }]}>
    <VectorNorm id="gallery-vector-norm-pythagoras" components={['-2', '5']} triangle legs />
  </Preview>
)
