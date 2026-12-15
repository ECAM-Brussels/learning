import { Preview } from '@learning/core'
import { Derivative } from '@learning/exercises/math/calculus/Derivative'
import { DerivativeAtPoint } from '@learning/exercises/math/calculus/DerivativeAtPoint'
import { ChainRule } from '@learning/exercises/math/calculus/DerivativeRules'
import {
  Antiderivative,
  Integrate,
  LinearInside,
} from '@learning/exercises/math/calculus/Integrate'
import {
  IntegrationByParts,
  IntegrationTechnique,
  Substitution,
  TrigonometricRewrite,
} from '@learning/exercises/math/calculus/IntegrationTechniques'

export const DerivativeWrong = () => (
  <Preview answers={[{ attempt: '3x^2' }]}>
    <Derivative id="gallery-derivative-wrong" f="x^3 - 2x" />
  </Preview>
)

export const DerivativeHint = () => (
  <Preview answers={[{ attempt: '2x\\sin(3x) + x^2\\cos(3x)' }]}>
    <Derivative id="gallery-derivative-hint" f="x^2\sin(3x)" />
  </Preview>
)

export const DerivativeBrokenDown = () => (
  <Preview
    answers={[{ attempt: '2x\\sin(3x) + x^2\\cos(3x)' }, { attempt: '2x\\sin(3x) + x^2\\cos(3x)' }]}
  >
    <Derivative id="gallery-derivative-broken-down" f="x^2\sin(3x)" />
  </Preview>
)

export const DerivativeRight = () => (
  <Preview answers={[{ attempt: '3x^2 - 2' }]}>
    <Derivative id="gallery-derivative-right" f="x^3 - 2x" />
  </Preview>
)

export const ChainRuleOuterAtX = () => (
  <Preview answers={[{ outer: '\\cos(x)', inner: '3' }]}>
    <ChainRule id="gallery-chain-rule-outer-at-x" f="\sin(3x)" />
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

export const AntiderivativeTable = () => (
  <Preview answers={[{ attempt: 'x^4 + C' }]}>
    <Antiderivative id="gallery-antiderivative-table" expr="x^3" />
  </Preview>
)

export const AntiderivativeLinearInside = () => (
  <Preview answers={[{ attempt: '\\sin(3x) + C' }]}>
    <Antiderivative id="gallery-antiderivative-linear-inside" expr="\cos(3x)" />
  </Preview>
)

export const AntiderivativeSubstitution = () => (
  <Preview answers={[{ attempt: '\\sin(x^2) + C' }]}>
    <Antiderivative id="gallery-antiderivative-substitution" expr="x\cos(x^2)" />
  </Preview>
)

export const AntiderivativeParts = () => (
  <Preview answers={[{ attempt: '\\frac{x^2}{2} e^x + C' }]}>
    <Antiderivative id="gallery-antiderivative-parts" expr="x e^x" />
  </Preview>
)

export const AntiderivativeCyclicParts = () => (
  <Preview answers={[{ attempt: '-e^x \\cos x + C' }]}>
    <Antiderivative id="gallery-antiderivative-cyclic-parts" expr="e^x \sin x" />
  </Preview>
)

export const AntiderivativePartialFractions = () => (
  <Preview answers={[{ attempt: '\\ln(x(x+1)) + C' }]}>
    <Antiderivative id="gallery-antiderivative-partial-fractions" expr="\frac{1}{x(x+1)}" />
  </Preview>
)

export const AntiderivativeTrigIdentity = () => (
  <Preview answers={[{ attempt: '\\frac{\\sin^3 x}{3} + C' }]}>
    <Antiderivative id="gallery-antiderivative-trig-identity" expr="\sin^2 x" />
  </Preview>
)

export const AntiderivativeTrigSubstitution = () => (
  <Preview answers={[{ attempt: '\\frac{2}{3}(1-x^2)^{3/2} + C' }]}>
    <Antiderivative id="gallery-antiderivative-trig-substitution" expr="\sqrt{1-x^2}" />
  </Preview>
)

export const LinearInsideWrongFactor = () => (
  <Preview answers={[{ factor: '3', primitive: '\\sin(3x)' }]}>
    <LinearInside id="gallery-linear-inside-wrong-factor" f="\cos(3x)" />
  </Preview>
)

export const IntegrateBoundsSwapped = () => (
  <Preview answers={[{ attempt: '-12' }]}>
    <Integrate id="gallery-integrate-bounds-swapped" expr="3x^2 + 2x" low="0" high="2" />
  </Preview>
)

export const TechniqueWrong = () => (
  <Preview answers={[{ technique: 'parts' }]}>
    <IntegrationTechnique id="gallery-technique-wrong" expr="x\cos(x^2)" />
  </Preview>
)

export const SubstitutionNoSimpler = () => (
  <Preview answers={[{ u: '\\cos(x^2)', integral: 'u' }]}>
    <Substitution id="gallery-substitution-no-simpler" expr="x\cos(x^2)" />
  </Preview>
)

export const PartsWrongV = () => (
  <Preview answers={[{ u: 'x', v: 'e^{x+1}' }]}>
    <IntegrationByParts id="gallery-parts-wrong-v" expr="x e^x" />
  </Preview>
)

export const TrigonometricRewritePower = () => (
  <Preview answers={[{ rewritten: '1 - \\cos^2 x' }]}>
    <TrigonometricRewrite id="gallery-trigonometric-rewrite-power" expr="\sin^2 x" />
  </Preview>
)
