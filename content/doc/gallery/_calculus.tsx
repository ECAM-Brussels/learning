import { Preview } from '@learning/core'
import { Derivative } from '@learning/exercises/math/calculus/Derivative'
import { DerivativeAtPoint } from '@learning/exercises/math/calculus/DerivativeAtPoint'
import { ChainRule } from '@learning/exercises/math/calculus/DerivativeRules'
import { Antiderivative, Integrate } from '@learning/exercises/math/calculus/Integrate'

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
