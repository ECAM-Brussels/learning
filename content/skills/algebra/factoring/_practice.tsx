import { Sequence } from '@learning/core'
import { Factor } from '@learning/exercises/math/algebra/Factor'

/** One polynomial for each technique, in the order the page gives them, then two that combine them. */
export const Practice = () => (
  <Sequence id="factoring-practice">
    <Factor expr="6x^2 + 4x" />
    <Factor expr="x^2 - 9" />
    <Factor expr="x^2 - 6x + 9" />
    <Factor expr="x^2 - 5x + 6" />
    <Factor expr="2x^2 - 8" />
    <Factor expr="x^3 - 6x^2 + 11x - 6" />
  </Sequence>
)
