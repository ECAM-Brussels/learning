import { Preview, tex } from '@learning/core'
import { CommonFactor } from '@learning/exercises/math/algebra/CommonFactor'
import { CompleteSquare } from '@learning/exercises/math/algebra/CompleteSquare'
import { Expand } from '@learning/exercises/math/algebra/Expand'
import { Factor } from '@learning/exercises/math/algebra/Factor'
import { FactorFromRoot } from '@learning/exercises/math/algebra/FactorFromRoot'
import { Quotient } from '@learning/exercises/math/algebra/Quotient'
import { RemarkableIdentity } from '@learning/exercises/math/algebra/RemarkableIdentity'
import { Root } from '@learning/exercises/math/algebra/Root'
import { Derivative } from '@learning/exercises/math/calculus/Derivative'
import { DerivativeAtPoint } from '@learning/exercises/math/calculus/DerivativeAtPoint'
import { Antiderivative, Integrate } from '@learning/exercises/math/calculus/Integrate'
import { CoordinatePythagoras } from '@learning/exercises/math/geometry/CoordinatePythagoras'
import { Pythagoras } from '@learning/exercises/math/geometry/Pythagoras'
import { RightTriangleAngle } from '@learning/exercises/math/geometry/RightTriangleAngle'
import { VectorNorm } from '@learning/exercises/math/geometry/VectorNorm'
import { Simple } from '@learning/exercises/math/Simple'

export const ExpandWrong = () => (
  <Preview answers={[{ attempt: 'x^2 + 4' }]}>
    <Expand id="gallery-expand-wrong" expr="(x + 2)^2" />
  </Preview>
)

export const ExpandRight = () => (
  <Preview answers={[{ attempt: '(x + 2)(x + 2)' }, { attempt: 'x^2 + 4x + 4' }]}>
    <Expand id="gallery-expand-right" expr="(x + 2)^2" />
  </Preview>
)

export const FactorRoots = () => (
  <Preview answers={[{ attempt: '(x + 2)(x + 3)' }, { root: '1' }]}>
    <Factor id="gallery-factor-roots" expr="x^2 - 5x + 6" />
  </Preview>
)

export const FactorRootsDone = () => (
  <Preview
    answers={[
      { attempt: '(x + 2)(x + 3)' },
      { root: '2' },
      { factor: 'x - 2' },
      { quotient: 'x - 3' },
      { attempt: '(x - 2)(x - 3)' },
    ]}
  >
    <Factor id="gallery-factor-roots-done" expr="x^2 - 5x + 6" />
  </Preview>
)

export const FactorCommon = () => (
  <Preview answers={[{ attempt: '2x(3x + 4)' }]}>
    <Factor id="gallery-factor-common" expr="6x^2 + 4x" />
  </Preview>
)

export const FactorSquares = () => (
  <Preview answers={[{ attempt: '(x - 9)(x + 1)' }]}>
    <Factor id="gallery-factor-squares" expr="x^2 - 9" />
  </Preview>
)

export const FactorReducible = () => (
  <Preview answers={[{ attempt: 'x(x^2 - 1)' }]}>
    <Factor id="gallery-factor-reducible" expr="x^3 - x" />
  </Preview>
)

export const CommonFactorTooSmall = () => (
  <Preview answers={[{ factor: '2' }]}>
    <CommonFactor id="gallery-common-factor-too-small" expr="6x^2 + 4x" />
  </Preview>
)

export const CommonFactorNotCommon = () => (
  <Preview answers={[{ factor: '2x^2' }]}>
    <CommonFactor id="gallery-common-factor-not-common" expr="6x^2 + 4x" />
  </Preview>
)

export const QuotientWrong = () => (
  <Preview answers={[{ quotient: 'x + 3' }]}>
    <Quotient id="gallery-quotient-wrong" expr="x^2 - 5x + 6" factor="x - 2" />
  </Preview>
)

export const IdentityWrong = () => (
  <Preview answers={[{ a: 'x', b: '9' }]}>
    <RemarkableIdentity id="gallery-identity-wrong" expr="x^2 - 9" identity="a^2 - b^2" />
  </Preview>
)

export const IdentityRight = () => (
  <Preview answers={[{ a: 'x', b: '-3' }]}>
    <RemarkableIdentity
      id="gallery-identity-right"
      expr="x^2 - 6x + 9"
      identity="a^2 + 2ab + b^2"
    />
  </Preview>
)

export const RootDivisors = () => (
  <Preview answers={[{ root: '1' }]}>
    <Root id="gallery-root-divisors" expr="x^2 - 5x + 6" />
  </Preview>
)

export const RootFractions = () => (
  <Preview answers={[{ root: '2' }]}>
    <Root id="gallery-root-fractions" expr="2x^2 - 3x + 1" />
  </Preview>
)

export const RootZero = () => (
  <Preview answers={[{ root: '1' }]}>
    <Root id="gallery-root-zero" expr="x^2 - 3x" />
  </Preview>
)

export const FactorFromRootNotZero = () => (
  <Preview answers={[{ factor: '2x + 1' }]}>
    <FactorFromRoot id="gallery-factor-from-root-not-zero" root="2" variable="x" />
  </Preview>
)

export const FactorFromRootDegree = () => (
  <Preview answers={[{ factor: 'x^2 - 4' }]}>
    <FactorFromRoot id="gallery-factor-from-root-degree" root="2" variable="x" />
  </Preview>
)

export const CompleteSquareWrong = () => (
  <Preview answers={[{ attempt: '2x^2 - 4x + 5' }]}>
    <CompleteSquare id="gallery-complete-square-wrong" expr="2(x - 1)^2 + 3" />
  </Preview>
)

export const CompleteSquareRight = () => (
  <Preview answers={[{ attempt: '2(x - 1)^2 + 3' }]}>
    <CompleteSquare id="gallery-complete-square-right" expr="2(x - 1)^2 + 3" />
  </Preview>
)

const integralPrompt = () => (
  <p>
    Que vaut {tex`\displaystyle \int_0^1 x^2 \, \mathrm{d}x`}
    {'\u202f'}?
  </p>
)

export const SimpleEmpty = () => (
  <Preview>
    <Simple
      id="gallery-simple-empty"
      prompt={integralPrompt()}
      label="\int_0^1 x^2 \, \mathrm{d}x ="
      grade={(attempt) => attempt.isEqual('\\frac{1}{3}')}
    />
  </Preview>
)

export const SimpleWrong = () => (
  <Preview answers={[{ attempt: '\\frac{1}{2}' }]}>
    <Simple
      id="gallery-simple-wrong"
      prompt={integralPrompt()}
      label="\int_0^1 x^2 \, \mathrm{d}x ="
      grade={(attempt) => attempt.isEqual('\\frac{1}{3}')}
    />
  </Preview>
)

export const DerivativeWrong = () => (
  <Preview answers={[{ attempt: '3x^2' }]}>
    <Derivative id="gallery-derivative-wrong" f="x^3 - 2x" />
  </Preview>
)

export const DerivativeRight = () => (
  <Preview answers={[{ attempt: '3x^2 - 2' }]}>
    <Derivative id="gallery-derivative-right" f="x^3 - 2x" />
  </Preview>
)

export const DerivativeAtPointGuided = () => (
  <Preview answers={[{ attempt: '8' }, { attempt: '3x^2' }]}>
    <DerivativeAtPoint id="gallery-derivative-at-point-guided" f="x^3" x="2" />
  </Preview>
)

export const AntiderivativeConstant = () => (
  <Preview answers={[{ attempt: 'x^3 + x^2' }]}>
    <Antiderivative id="gallery-antiderivative-constant" expr="3x^2 + 2x" />
  </Preview>
)

export const AntiderivativeWrong = () => (
  <Preview answers={[{ attempt: 'x^3' }]}>
    <Antiderivative id="gallery-antiderivative-wrong" expr="3x^2 + 2x" />
  </Preview>
)

export const IntegrateGuided = () => (
  <Preview answers={[{ attempt: '10' }]}>
    <Integrate id="gallery-integrate-guided" expr="3x^2 + 2x" low="0" high="2" />
  </Preview>
)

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
