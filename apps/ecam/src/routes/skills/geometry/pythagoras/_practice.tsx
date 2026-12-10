import { Sequence } from '@learning/core'
import { Pythagoras } from '@learning/exercises/math/geometry/Pythagoras'

/** The hypotenuse, then a leg, with whole lengths first, then with square roots. */
export const Practice = () => (
  <Sequence id="pythagoras-practice">
    <Pythagoras a="3" b="4" />
    <Pythagoras a="5" c="13" />
    <Pythagoras a="1" b="2" />
    <Pythagoras b="6" c="10" />
    <Pythagoras a="1" b="\sqrt{3}" />
    <Pythagoras a="2" c="2\sqrt{2}" />
  </Sequence>
)
