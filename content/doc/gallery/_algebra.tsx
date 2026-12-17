import { answers, Preview } from '@learning/core'
import { CommonFactor } from '@learning/exercises/math/algebra/CommonFactor'
import { CompleteSquare } from '@learning/exercises/math/algebra/CompleteSquare'
import { Expand } from '@learning/exercises/math/algebra/Expand'
import { Factor } from '@learning/exercises/math/algebra/Factor'
import { FactorFromRoot } from '@learning/exercises/math/algebra/FactorFromRoot'
import { MakeSquaredBinomial } from '@learning/exercises/math/algebra/MakeSquaredBinomial'
import { Quotient } from '@learning/exercises/math/algebra/Quotient'
import { RemarkableIdentity } from '@learning/exercises/math/algebra/RemarkableIdentity'
import { Root } from '@learning/exercises/math/algebra/Root'

export const ExpandWrong = () => (
  <Preview turns={[answers(Expand, 'x^2 + 4')]}>
    <Expand id="gallery-expand-wrong" expr="(x + 2)^2" />
  </Preview>
)

export const ExpandRight = () => (
  <Preview turns={[answers(Expand, '(x + 2)(x + 2)'), answers(Expand, 'x^2 + 4x + 4')]}>
    <Expand id="gallery-expand-right" expr="(x + 2)^2" />
  </Preview>
)

export const FactorRoots = () => (
  <Preview turns={[answers(Factor, '(x + 2)(x + 3)'), answers(Root, '1')]}>
    <Factor id="gallery-factor-roots" expr="x^2 - 5x + 6" />
  </Preview>
)

export const FactorRootsDone = () => (
  <Preview
    turns={[
      answers(Factor, '(x + 2)(x + 3)'),
      answers(Root, '2'),
      answers(FactorFromRoot, 'x - 2'),
      answers(Quotient, 'x - 3'),
      answers(Factor, '(x - 2)(x - 3)'),
    ]}
  >
    <Factor id="gallery-factor-roots-done" expr="x^2 - 5x + 6" />
  </Preview>
)

export const FactorCommon = () => (
  <Preview turns={[answers(Factor, '2x(3x + 4)')]}>
    <Factor id="gallery-factor-common" expr="6x^2 + 4x" />
  </Preview>
)

export const FactorSquares = () => (
  <Preview turns={[answers(Factor, '(x - 9)(x + 1)')]}>
    <Factor id="gallery-factor-squares" expr="x^2 - 9" />
  </Preview>
)

export const FactorReducible = () => (
  <Preview turns={[answers(Factor, 'x(x^2 - 1)')]}>
    <Factor id="gallery-factor-reducible" expr="x^3 - x" />
  </Preview>
)

export const CommonFactorTooSmall = () => (
  <Preview turns={[answers(CommonFactor, '2')]}>
    <CommonFactor id="gallery-common-factor-too-small" expr="6x^2 + 4x" />
  </Preview>
)

export const CommonFactorNotCommon = () => (
  <Preview turns={[answers(CommonFactor, '2x^2')]}>
    <CommonFactor id="gallery-common-factor-not-common" expr="6x^2 + 4x" />
  </Preview>
)

export const QuotientWrong = () => (
  <Preview turns={[answers(Quotient, 'x + 3')]}>
    <Quotient id="gallery-quotient-wrong" expr="x^2 - 5x + 6" factor="x - 2" />
  </Preview>
)

export const IdentityWrong = () => (
  <Preview turns={[answers(RemarkableIdentity, { a: 'x', b: '9' })]}>
    <RemarkableIdentity id="gallery-identity-wrong" expr="x^2 - 9" identity="a^2 - b^2" />
  </Preview>
)

export const IdentityRight = () => (
  <Preview turns={[answers(RemarkableIdentity, { a: 'x', b: '-3' })]}>
    <RemarkableIdentity
      id="gallery-identity-right"
      expr="x^2 - 6x + 9"
      identity="a^2 + 2ab + b^2"
    />
  </Preview>
)

export const RootDivisors = () => (
  <Preview turns={[answers(Root, '1')]}>
    <Root id="gallery-root-divisors" expr="x^2 - 5x + 6" />
  </Preview>
)

export const RootFractions = () => (
  <Preview turns={[answers(Root, '2')]}>
    <Root id="gallery-root-fractions" expr="2x^2 - 3x + 1" />
  </Preview>
)

export const RootZero = () => (
  <Preview turns={[answers(Root, '1')]}>
    <Root id="gallery-root-zero" expr="x^2 - 3x" />
  </Preview>
)

export const FactorFromRootNotZero = () => (
  <Preview turns={[answers(FactorFromRoot, '2x + 1')]}>
    <FactorFromRoot id="gallery-factor-from-root-not-zero" root="2" variable="x" />
  </Preview>
)

export const FactorFromRootDegree = () => (
  <Preview turns={[answers(FactorFromRoot, 'x^2 - 4')]}>
    <FactorFromRoot id="gallery-factor-from-root-degree" root="2" variable="x" />
  </Preview>
)

export const CompleteSquareWrong = () => (
  <Preview turns={[answers(CompleteSquare, '2x^2 - 4x + 5')]}>
    <CompleteSquare id="gallery-complete-square-wrong" expr="2(x - 1)^2 + 3" />
  </Preview>
)

export const CompleteSquareBinomial = () => (
  <Preview turns={[answers(CompleteSquare, '(x - 6)^2 - 34'), answers(MakeSquaredBinomial, '9')]}>
    <CompleteSquare id="gallery-complete-square-binomial" expr="x^2 - 6x + 2" />
  </Preview>
)

export const CompleteSquareConstant = () => (
  <Preview turns={[answers(CompleteSquare, '(x - 3)^2 + 2')]}>
    <CompleteSquare id="gallery-complete-square-constant" expr="x^2 - 6x + 2" />
  </Preview>
)

export const MakeSquaredBinomialWrong = () => (
  <Preview turns={[answers(MakeSquaredBinomial, '36')]}>
    <MakeSquaredBinomial id="gallery-make-squared-binomial-wrong" expr="x^2 - 6x" />
  </Preview>
)

export const CompleteSquareRight = () => (
  <Preview turns={[answers(CompleteSquare, '2(x - 1)^2 + 3')]}>
    <CompleteSquare id="gallery-complete-square-right" expr="2(x - 1)^2 + 3" />
  </Preview>
)
