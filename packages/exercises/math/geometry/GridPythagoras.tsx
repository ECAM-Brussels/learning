import { Attempt } from '@learning/components'
import { createDerivedStep, schemas, tex } from '@learning/core'
import * as v from 'valibot'
import { GridFigure } from './GridFigure'
import { Pythagoras } from './Pythagoras'

/** A coordinate of a figure on a grid: a whole number of squares. */
const whole = v.pipe(
  schemas.expr,
  v.check((value) => Number.isInteger(value.N()), 'A grid needs whole coordinates'),
)

/**
 * `Pythagoras` on a grid: the length of an arrow from `A` to `B`, `B` being `x` squares right and `y` squares up of `A`,
 * the hypotenuse of the right triangle drawn along the grid, its right angle at `C`.
 * The sides of the right angle are labelled with `legs`; without, the student counts the squares.
 * It asks and corrects in the words of `Pythagoras`, whose feedback it keeps:
 * a step on the way to the norm of a vector (`VectorNorm`), before the word is introduced.
 *
 * @example
 * <GridPythagoras id="longueur" x="3" y="4" legs />
 * <GridPythagoras id="longueur-quadrillage" x="-2" y="5" />
 */
export const GridPythagoras = createDerivedStep(
  Pythagoras,
  {
    /** How many squares `B` is right of `A`, left when negative. */
    x: whole,
    /** How many squares `B` is above `A`, below when negative. */
    y: whole,
    /** Whether the sides of the right angle are labelled with their lengths. */
    legs: v.optional(v.boolean()),
  },
  // AC runs along the rows and CB along the columns: BC is the side `a` of Pythagoras, AC the side `b`.
  (data) => ({ a: data.y.abs(), b: data.x.abs() }),
  {
    prompt: (ctx) => (
      <>
        <p>
          Sur le quadrillage, le triangle {tex`ABC`} est rectangle en {tex`C`}. Calcule la valeur
          exacte de la longueur {tex`AB`}.
        </p>
        <GridFigure x={ctx.data.x} y={ctx.data.y} triangle legs={ctx.data.legs} points />
        <Attempt>
          {tex`AB =`} {ctx.inputs.length}
        </Attempt>
      </>
    ),
  },
)
