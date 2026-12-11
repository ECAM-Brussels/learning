import { Sequence } from '@learning/core'
import { SecondDerivative } from '@learning/exercises/numerical/AutomaticDifferentiation'

export function SecondDerivativeSequence() {
  return (
    <Sequence id="second-derivative-sequence">
      <SecondDerivative f="x^2 - 6x + 13" />
      <SecondDerivative f="x^2 + 2^{-x}" />
      <SecondDerivative f="x^2 + \sqrt{1 + x^2} + 0.8x" />
    </Sequence>
  )
}
