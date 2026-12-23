import { type JSX } from '@solidjs/web'
import * as v from 'valibot'
import {
  isFormula,
  isReaction,
  parseFormula,
  parseReaction,
  type Formula,
  type Reaction,
} from '../chem'
import {
  expr,
  Expression,
  quantity,
  vector,
  vectorFromField,
  type QuantityLike,
  type Vector,
} from '../expr'
import { omitFromJSON } from '../validation'

/**
 * A mathematical expression, given as LaTeX:
 * in `grade` and `feedback`, it is an expression of `expr`, with `isEqual`, `diff`…
 */
const exprSchema = v.union(
  [
    v.pipe(
      v.string(),
      v.rawTransform(({ dataset, addIssue, NEVER }) => {
        try {
          return expr(dataset.value)
        } catch {
          addIssue()
          return NEVER
        }
      }),
    ),
    Expression,
  ],
  'Cette expression est incomplète ou mal écrite.',
)

/** A vector given as the list of its components, or already read. */
const vectorValueOptions = [
  v.pipe(
    v.array(exprSchema),
    v.minLength(1, 'Give at least one component'),
    v.transform((components) => vector(components)),
  ),
  // A vector already read, as a step's data passed on to another step.
  v.custom<Vector>(
    (value) =>
      typeof value === 'object' && value !== null && 'components' in value && 'norm' in value,
  ),
] as const

const vectorSchema = v.union(
  [
    ...vectorValueOptions,
    // As a teacher writes it in a page, `x="(1, -2)"`.
    v.pipe(
      v.string(),
      v.rawTransform(({ dataset, addIssue, NEVER }) => {
        try {
          return vector.fromLatex(dataset.value)
        } catch {
          addIssue()
          return NEVER
        }
      }),
    ),
  ],
  'Ce vecteur est incomplet ou mal écrit.',
)

/**
 * A vector of `dimension` components, which a student enters in one field, a box for each,
 * or given as the list of its components.
 */
const vectorInput = (dimension: number) =>
  v.union(
    [
      v.pipe(
        v.string(),
        v.check((latex) => {
          try {
            return vectorFromField(latex).dimension === dimension
          } catch {
            return false
          }
        }, 'Remplis chaque composante du vecteur.'),
        v.transform(vectorFromField),
      ),
      // Not written whole: a field's LaTeX with a box left empty would read as a vector of it.
      v.pipe(
        v.union(vectorValueOptions),
        v.check((x) => x.dimension === dimension, `Il faut ${dimension} composantes.`),
      ),
    ],
    'Remplis chaque composante du vecteur.',
  )

export const CustomSchemas = {
  /**
   * `true` or `false`.
   */
  boolean: v.boolean(),
  /**
   * A mathematical expression, given as LaTeX:
   * in `grade` and `feedback`, it is an expression of `expr`, with `isEqual`, `diff`…
   */
  expr: exprSchema,
  /**
   * A polynomial in its symbols, given as LaTeX, read as an `expr`:
   * an answer that isn't one, such as a fraction left to simplify, can't be submitted,
   * and the student is told why as they type (the CAS checks it).
   * In `data`, where nothing asks the CAS, it is read as an `expr`.
   */
  polynomial: v.pipeAsync(
    exprSchema,
    v.checkAsync(
      (polynomial) => polynomial.isPolynomial(),
      'Il faut un polynôme, écrit sans fraction à simplifier.',
    ),
  ),
  /**
   * An exact value, read as an `expr`: a decimal such as `3.61` can't be submitted,
   * and the student is told to give the exact value, as for « donnez la valeur exacte ».
   */
  exact: v.pipe(
    exprSchema,
    v.check((value) => value.isExact(), "Donne la valeur exacte, sans l'arrondir."),
  ),
  /**
   * A vector, or the coordinates of a point, given as the list of its components in LaTeX, `['1', '-2']`,
   * or written whole, `'(1, -2)'` or `'\\begin{pmatrix}1\\\\-2\\end{pmatrix}'`:
   * a vector of `expr`, with `components`, `norm`, `coordinates`…
   */
  vector: vectorSchema,
  /**
   * A vector of ℝ², as an input: one field, a column with a box for each component,
   * between the delimiters of the course (`MathNotation`). Read as `'vector'` is, with `isEqual`…
   * A step that asks for a vector of ℝ² or of ℝ³ has both inputs, and shows the one its data needs.
   */
  vector2: vectorInput(2),
  /** A vector of ℝ³, as an input: see `'vector2'`. */
  vector3: vectorInput(3),
  /**
   * The coordinates of a point of the plane, `['1', '-2']`, read as a vector of `expr`, as `'vector'` is:
   * two coordinates, or it is refused.
   */
  point: v.pipe(
    vectorSchema,
    v.check((p) => p.dimension === 2, 'A point of the plane has two coordinates'),
  ),
  /**
   * A physical quantity, a magnitude with a unit,
   * given as LaTeX such as `'9.81\,\mathrm{m/s^2}'` or as `['9.81', 'm/s^2']`:
   * in `grade` and `feedback`, it is a quantity of `expr`, with `isEqual`, `convert`, `isInUnit`…
   * As an input, it is a field with two boxes, one for the magnitude and one for the unit.
   */
  quantity: v.pipe(
    v.custom<string | QuantityLike>((value) => {
      try {
        quantity(value as string | QuantityLike)
        return true
      } catch {
        return false
      }
    }, 'Donne une valeur suivie de son unité.'),
    v.transform((value) => quantity(value)),
  ),
  /**
   * A chemical formula, given as text such as `'Fe2(SO4)3'` or `'SO4^2-'`:
   * in `grade` and `feedback`, it is a formula of `formula`, with `isEqual`, `diagnose`…
   */
  formula: v.union(
    [
      v.pipe(
        v.string(),
        v.rawTransform(({ dataset, addIssue, NEVER }) => {
          const parsed = parseFormula(dataset.value)
          if (parsed.success) return parsed.formula
          addIssue()
          return NEVER
        }),
      ),
      v.custom<Formula>(isFormula),
    ],
    'Cette formule chimique est mal écrite.',
  ),
  /**
   * A chemical reaction, given as text such as `'2H2 + O2 -> 2H2O'`:
   * in `grade` and `feedback`, it is a reaction of `reaction`, with `isBalanced`, `diagnose`…
   */
  reaction: v.union(
    [
      v.pipe(
        v.string(),
        v.rawTransform(({ dataset, addIssue, NEVER }) => {
          const parsed = parseReaction(dataset.value)
          if (parsed.success) return parsed.reaction
          addIssue()
          return NEVER
        }),
      ),
      v.custom<Reaction>(isReaction),
    ],
    'Cette équation chimique est mal écrite.',
  ),
  /**
   * Text, or JSX written as a component (`() => <p>…</p>`), such as a statement, which the step shows with `Content`:
   * a component is not saved with the answers, text is.
   */
  jsx: v.union([
    v.string(),
    omitFromJSON(
      v.custom<() => JSX.Element>(
        (value) => typeof value === 'function',
        'Écrivez le JSX comme un composant : () => <p>…</p>',
      ),
    ),
  ]),
  /**
   * Text, such as the code a student writes.
   */
  string: v.string(),
  /**
   * A JavaScript number.
   */
  number: v.number('Donne un nombre.'),
} as const
export type CustomSchemas = typeof CustomSchemas

/**
 * The schemas a step's `schema` can name with a word: `'expr'`, `'polynomial'`, `'exact'`, `'vector'`, `'point'`, `'quantity'`, `'formula'`, `'reaction'`, `'number'`, `'string'`, `'boolean'` and `'jsx'`.
 * They can be combined with valibot's, as in `v.optional(schemas.jsx)`.
 *
 * @example
 * schema: {
 *   data: { expr: 'expr', prompt: v.optional(schemas.jsx) },
 *   inputs: { attempt: 'expr' },
 * }
 */
export const schemas = CustomSchemas
