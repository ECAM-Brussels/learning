import * as v from 'valibot'

// Apart from `DerivativeRules.step`, which imports `Derivative.step`: the step reads this schema as it loads,
// so that a page importing the rules first doesn't find it uninitialised.

/** How a derivative is written: `'prime'`, `(x^3 - 2x)'`, by default, or `'leibniz'`, `\frac{d}{dx}(x^3 - 2x)`. */
export const notation = v.optional(v.picklist(['prime', 'leibniz']), 'prime')

/** @public Read by `DerivativeRules.step`. */
export type Notation = v.InferOutput<typeof notation>
