import { answers, asksHelp, Preview } from '@learning/core'
import { Derivative } from '@learning/exercises/math/calculus/Derivative'
import { DerivativeAtPoint } from '@learning/exercises/math/calculus/DerivativeAtPoint'
import { ChainRule } from '@learning/exercises/math/calculus/DerivativeRules'
import {
  Antiderivative,
  Integrate,
  LinearInside,
} from '@learning/exercises/math/calculus/Integrate'
import {
  ChooseU,
  CyclicParts,
  DefiniteSubstitution,
  IntegrationByParts,
  IntegrationTechnique,
  Substitution,
  TrigonometricRewrite,
  TrigonometricSubstitution,
} from '@learning/exercises/math/calculus/IntegrationTechniques'

export const DerivativeWrong = () => (
  <Preview turns={[answers(Derivative, '3x^2')]}>
    <Derivative id="gallery-derivative-wrong" f="x^3 - 2x" />
  </Preview>
)

export const DerivativeHint = () => (
  <Preview turns={[answers(Derivative, '2x\\sin(3x) + x^2\\cos(3x)')]}>
    <Derivative id="gallery-derivative-hint" f="x^2\sin(3x)" />
  </Preview>
)

export const DerivativeBrokenDown = () => (
  <Preview
    turns={[
      answers(Derivative, '2x\\sin(3x) + x^2\\cos(3x)'),
      answers(Derivative, '2x\\sin(3x) + x^2\\cos(3x)'),
    ]}
  >
    <Derivative id="gallery-derivative-broken-down" f="x^2\sin(3x)" />
  </Preview>
)

export const DerivativeRight = () => (
  <Preview turns={[answers(Derivative, '3x^2 - 2')]}>
    <Derivative id="gallery-derivative-right" f="x^3 - 2x" />
  </Preview>
)

export const ChainRuleOuterAtX = () => (
  <Preview turns={[answers(ChainRule, { outer: '\\cos(x)', inner: '3' })]}>
    <ChainRule id="gallery-chain-rule-outer-at-x" f="\sin(3x)" />
  </Preview>
)

export const DerivativeAtPointGuided = () => (
  <Preview turns={[answers(DerivativeAtPoint, '8'), answers(Derivative, '3x^2')]}>
    <DerivativeAtPoint id="gallery-derivative-at-point-guided" f="x^3" x="2" />
  </Preview>
)

export const AntiderivativeConstant = () => (
  <Preview turns={[answers(Antiderivative, 'x^3 + x^2')]}>
    <Antiderivative id="gallery-antiderivative-constant" expr="3x^2 + 2x" />
  </Preview>
)

export const AntiderivativeWrong = () => (
  <Preview turns={[answers(Antiderivative, 'x^3')]}>
    <Antiderivative id="gallery-antiderivative-wrong" expr="3x^2 + 2x" />
  </Preview>
)

export const IntegrateGuided = () => (
  <Preview turns={[answers(Integrate, '10')]}>
    <Integrate id="gallery-integrate-guided" expr="3x^2 + 2x" low="0" high="2" />
  </Preview>
)

export const AntiderivativeTable = () => (
  <Preview turns={[answers(Antiderivative, 'x^4 + C')]}>
    <Antiderivative id="gallery-antiderivative-table" expr="x^3" />
  </Preview>
)

export const AntiderivativeLinearInside = () => (
  <Preview turns={[answers(Antiderivative, '\\sin(3x) + C')]}>
    <Antiderivative id="gallery-antiderivative-linear-inside" expr="\cos(3x)" />
  </Preview>
)

export const AntiderivativeSubstitution = () => (
  <Preview turns={[answers(Antiderivative, '\\sin(x^2) + C')]}>
    <Antiderivative id="gallery-antiderivative-substitution" expr="x\cos(x^2)" />
  </Preview>
)

export const AntiderivativeParts = () => (
  <Preview turns={[answers(Antiderivative, '\\frac{x^2}{2} e^x + C')]}>
    <Antiderivative id="gallery-antiderivative-parts" expr="x e^x" />
  </Preview>
)

export const AntiderivativeCyclicParts = () => (
  <Preview turns={[answers(Antiderivative, '-e^x \\cos x + C')]}>
    <Antiderivative id="gallery-antiderivative-cyclic-parts" expr="e^x \sin x" />
  </Preview>
)

export const AntiderivativePartialFractions = () => (
  <Preview turns={[answers(Antiderivative, '\\ln(x(x+1)) + C')]}>
    <Antiderivative id="gallery-antiderivative-partial-fractions" expr="\frac{1}{x(x+1)}" />
  </Preview>
)

export const AntiderivativeTrigIdentity = () => (
  <Preview turns={[answers(Antiderivative, '\\frac{\\sin^3 x}{3} + C')]}>
    <Antiderivative id="gallery-antiderivative-trig-identity" expr="\sin^2 x" />
  </Preview>
)

export const AntiderivativeTrigSubstitution = () => (
  <Preview
    turns={[
      answers(Antiderivative, '\\frac{2}{3}(1-x^2)^{3/2} + C'),
      answers(IntegrationTechnique, 'trigonometric-substitution'),
      answers(TrigonometricSubstitution, {
        substitution: '\\sin\\theta',
        integral: '\\cos^2\\theta',
      }),
    ]}
  >
    <Antiderivative id="gallery-antiderivative-trig-substitution" expr="\sqrt{1-x^2}" />
  </Preview>
)

export const LinearInsideWrongFactor = () => (
  <Preview turns={[answers(LinearInside, { factor: '3', primitive: '\\sin(3x)' })]}>
    <LinearInside id="gallery-linear-inside-wrong-factor" f="\cos(3x)" />
  </Preview>
)

export const IntegrateBoundsSwapped = () => (
  <Preview turns={[answers(Integrate, '-12')]}>
    <Integrate id="gallery-integrate-bounds-swapped" expr="3x^2 + 2x" low="0" high="2" />
  </Preview>
)

export const TechniqueWrong = () => (
  <Preview turns={[answers(IntegrationTechnique, 'parts')]}>
    <IntegrationTechnique id="gallery-technique-wrong" expr="x\cos(x^2)" />
  </Preview>
)

export const SubstitutionNoSimpler = () => (
  <Preview turns={[answers(Substitution, { u: '\\cos(x^2)', integral: 'u' })]}>
    <Substitution id="gallery-substitution-no-simpler" expr="x\cos(x^2)" />
  </Preview>
)

export const SubstitutionHelp = () => (
  <Preview turns={[asksHelp(Substitution), answers(ChooseU, 'u = x^2')]}>
    <Substitution id="gallery-substitution-help" expr="x\cos(x^2)" />
  </Preview>
)

export const PartsWrongV = () => (
  <Preview turns={[answers(IntegrationByParts, { u: 'x', v: 'e^{x+1}' })]}>
    <IntegrationByParts id="gallery-parts-wrong-v" expr="x e^x" />
  </Preview>
)

export const TrigonometricRewritePower = () => (
  <Preview turns={[answers(TrigonometricRewrite, '1 - \\cos^2 x')]}>
    <TrigonometricRewrite id="gallery-trigonometric-rewrite-power" expr="\sin^2 x" />
  </Preview>
)

export const CyclicPartsNotDivided = () => (
  <Preview turns={[answers(CyclicParts, 'e^x(\\sin x - \\cos x)')]}>
    <CyclicParts id="gallery-cyclic-parts-not-divided" expr="e^x \sin x" />
  </Preview>
)

export const TrigonometricSubstitutionWrong = () => (
  <Preview
    turns={[
      answers(TrigonometricSubstitution, {
        substitution: '2\\sin\\theta',
        integral: '2\\cos\\theta',
      }),
    ]}
  >
    <TrigonometricSubstitution
      id="gallery-trigonometric-substitution-wrong"
      expr="\sqrt{4 - x^2}"
    />
  </Preview>
)

export const IntegrateSubstitutionBounds = () => (
  <Preview turns={[answers(Integrate, '\\ln 2')]}>
    <Integrate
      id="gallery-integrate-substitution-bounds"
      expr="\frac{2x}{x^2+1}"
      low="1"
      high="2"
    />
  </Preview>
)

export const IntegrateSubstitutionGuided = () => (
  <Preview
    turns={[
      answers(Integrate, '1'),
      answers(DefiniteSubstitution, {
        u: 'x^2+1',
        integral: '\\frac{1}{u}',
        low: '1',
        high: '2',
      }),
    ]}
  >
    <Integrate
      id="gallery-integrate-substitution-guided"
      expr="\frac{2x}{x^2+1}"
      low="1"
      high="2"
    />
  </Preview>
)
