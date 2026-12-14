import { Preview } from '@learning/core'
import { CoordinatePythagoras } from '@learning/exercises/math/geometry/CoordinatePythagoras'
import { Pythagoras } from '@learning/exercises/math/geometry/Pythagoras'
import { RightTriangleAngle } from '@learning/exercises/math/geometry/RightTriangleAngle'
import { AngleRelation } from '@learning/exercises/math/geometry/TrigonometricRatios'
import { VectorFromPoints } from '@learning/exercises/math/geometry/VectorComponents'
import { VectorNorm } from '@learning/exercises/math/geometry/VectorNorm'

export const PythagorasMistake = () => (
  <Preview answers={[{ length: '25' }]}>
    <Pythagoras id="gallery-pythagoras-mistake" a="3" b="4" />
  </Preview>
)

export const PythagorasWrongPick = () => (
  <Preview answers={[{ length: '-5' }, { selection: ['root'] }]}>
    <Pythagoras id="gallery-pythagoras-wrong-pick" a="3" b="4" />
  </Preview>
)

export const PythagorasHypotenuse = () => (
  <Preview
    answers={[
      { length: '\\sqrt{7}' },
      { selection: ['operation'] },
      { equation: 'a^2 + c^2 = b^2' },
    ]}
  >
    <Pythagoras id="gallery-pythagoras-hypotenuse" a="3" b="4" />
  </Preview>
)

export const PythagorasWater = () => (
  <Preview answers={[{ length: '7' }, { selection: ['lengths'] }, { equation: 'a + b = c' }]}>
    <Pythagoras id="gallery-pythagoras-water" a="3" b="4" />
  </Preview>
)

export const PythagorasNamed = () => (
  <Preview answers={[{ length: '8' }, { selection: ['lengths'] }, { equation: 'q^2 = r^2 - p^2' }]}>
    <Pythagoras id="gallery-pythagoras-named" a="5" c="13" names="pqr" />
  </Preview>
)

export const PythagorasVertices = () => (
  <Preview answers={[{ length: '\\sqrt{353}' }, { selection: ['operation'] }]}>
    <Pythagoras id="gallery-pythagoras-vertices" a="8" c="17" vertices="PQR" rotation={135} />
  </Preview>
)

export const AngleSides = () => (
  <Preview answers={[{ angle: '22.6' }, { selection: ['sides'] }]}>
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
  <Preview answers={[{ angle: '0.9' }, { selection: ['unit'] }]}>
    <RightTriangleAngle id="gallery-angle-unit" a="4" b="3" angle="A" />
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

export const AngleRelationMistake = () => (
  <Preview answers={[{ selection: ['swapped'] }]}>
    <AngleRelation id="gallery-angle-relation" a="4" b="3" angle="A" />
  </Preview>
)

export const CoordinatePythagorasMistake = () => (
  <Preview answers={[{ length: '\\sqrt{65}' }]}>
    <CoordinatePythagoras id="gallery-coordinate-mistake" A={['-1', '2']} B={['2', '6']} />
  </Preview>
)

export const CoordinatePythagorasDraw = () => (
  <Preview answers={[{ length: '6' }, { C: [2, 0] }]}>
    <CoordinatePythagoras id="gallery-coordinate-draw" A={['-1', '2']} B={['2', '6']} />
  </Preview>
)

export const CoordinatePythagorasLegs = () => (
  <Preview answers={[{ length: '6' }]}>
    <CoordinatePythagoras id="gallery-coordinate-legs" A={['-1', '2']} B={['2', '6']} triangle />
  </Preview>
)

export const CoordinatePythagorasPythagoras = () => (
  <Preview answers={[{ length: '6' }]}>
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
  <Preview answers={[{ norm: '\\sqrt{65}' }, { selection: ['side'] }]}>
    <VectorNorm id="gallery-vector-norm-points" A={['-1', '2']} B={['2', '6']} />
  </Preview>
)

export const VectorNormArrow = () => (
  <Preview answers={[{ norm: '6' }, { tip: [5, -2] }]}>
    <VectorNorm id="gallery-vector-norm-arrow" components={['-2', '5']} figure={false} />
  </Preview>
)

export const VectorNormPythagoras = () => (
  <Preview answers={[{ norm: '6' }]}>
    <VectorNorm id="gallery-vector-norm-pythagoras" components={['-2', '5']} />
  </Preview>
)

export const VectorFromPointsMistake = () => (
  <Preview answers={[{ x: '5', y: '0' }, { selection: ['reversed'] }]}>
    <VectorFromPoints id="gallery-vector-from-points" A={['1', '-2']} B={['4', '2']} />
  </Preview>
)
