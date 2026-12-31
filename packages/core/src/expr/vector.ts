import { type MathJsonExpression } from '@cortex-js/compute-engine'
import { isEqual, mapAsync, range } from 'es-toolkit'
import * as v from 'valibot'
import { type Expr, expression, node, writtenNode } from './expression'
import { ce, extractPrompts, MathInput, readJson } from './input'
import { isZero, matrix, solveCombination } from './matrix'

const isVector = (value: unknown): value is { components: ReturnType<typeof expression>[] } =>
  typeof value === 'object' && value !== null && 'components' in value && 'cross' in value

/** How the page writes mathematics, which `tex` passes to a value's `latex`. */
export type Notation = { lang?: string; matrixDelimiters?: 'brackets' | 'parentheses' }

/** A vector's or a matrix's lines between the delimiters the notation asks for. */
export const delimitMatrix = (body: string, notation?: Notation) => {
  const environment = notation?.matrixDelimiters === 'parentheses' ? 'pmatrix' : 'bmatrix'
  return `\\begin{${environment}}${body}\\end{${environment}}`
}

/** A vector, or the list of its components. */
export const VectorValue = v.union([
  v.pipe(
    v.custom<{ components: ReturnType<typeof expression>[] }>(isVector),
    v.transform(({ components }) => components.map(({ rawInput, json }) => ({ rawInput, json }))),
  ),
  v.array(MathInput),
])
export type VectorLike = v.InferInput<typeof VectorValue>

// Results are kept in canonical form, which folds numbers (0 × 1 - 1 × 0 = 0)
// but leaves symbolic terms as written.
export const canonical = (json: MathJsonExpression) => ce.expr(json).json

/**
 * A vector, from the list of its components, as `vector([…])` makes.
 * Components are LaTeX, numbers or expressions;
 * results are vectors or expressions in turn.
 *
 * @example
 * const u = vector(['1', '2', '0'])
 * const v = vector(['0', '1', 'a'])
 * u.add(v) // (1, 3, a)
 * await u.dot(v).isEqual(2) // true, displayed as written: 1 \cdot 0 + 2 \cdot 1 + 0a
 * u.cross(v) // (2a, -a, 1)
 * u.norm() // \sqrt{1^2 + 2^2 + 0^2}, whose value N() or simplify() gives
 * await u.scale(2).isEqual(['2', '4', '0']) // true
 */
export function vector(rawInput: VectorLike): Vector {
  return buildVector(rawInput)
}

function buildVector(rawInput: VectorLike) {
  const components = v.parse(VectorValue, rawInput)
  const self = () => vector(rawInput)
  const fromJson = (jsons: MathJsonExpression[]) =>
    vector(jsons.map((json) => ({ json: canonical(json) })))
  const sameDimension = (rawOther: VectorLike, operation: string) => {
    const other = v.parse(VectorValue, rawOther)
    if (components.length !== other.length)
      throw new Error(`Cannot compute the ${operation} of vectors of different dimensions`)
    return other
  }
  const componentwise = (rawOther: VectorLike, operation: 'Add' | 'Subtract') => {
    const other = sameDimension(rawOther, operation === 'Add' ? 'sum' : 'difference')
    return fromJson(components.map((c, i) => [operation, c.json, other[i]!.json]))
  }

  return {
    /**
     * The components, as expressions.
     */
    components: components.map((c) => expression(c)),
    json: ['List', ...components.map((c) => c.json)] as MathJsonExpression,
    rawInput,
    toJSON: () => rawInput,
    /**
     * The number of components.
     */
    dimension: components.length,
    /**
     * The sum with another vector of the same dimension.
     */
    add: (other: VectorLike) => componentwise(other, 'Add'),
    /**
     * The difference with another vector of the same dimension.
     */
    subtract: (other: VectorLike) => componentwise(other, 'Subtract'),
    /**
     * The vector multiplied by a number or an expression.
     */
    scale: (factor: MathInput) => {
      const k = readJson(factor)
      return fromJson(components.map((c) => ['Multiply', k, c.json]))
    },
    /**
     * The cross product with another vector, both of dimension 3.
     */
    cross: (rawOther: VectorLike) => {
      const other = v.parse(VectorValue, rawOther)
      if (components.length !== 3 || other.length !== 3)
        throw new Error(`Cross product is only defined for 3-dimensional vectors`)
      const [a, b] = [components.map((c) => c.json), other.map((c) => c.json)]
      const minor = (i: number, j: number): MathJsonExpression => [
        'Subtract',
        ['Multiply', a[i]!, b[j]!],
        ['Multiply', a[j]!, b[i]!],
      ]
      return fromJson([minor(1, 2), minor(2, 0), minor(0, 1)])
    },
    /**
     * The dot product with another vector of the same dimension, written out as products,
     * with the parentheses negative numbers need, for a worked solution:
     * `steps()` computes it, `N()` and `simplify()` give its value, and `isEqual` compares it.
     * With the same vector, it is a sum of squares, the squared norm.
     *
     * @example
     * const x = vector([5, -1, 3])
     * x.dot([2, 4, -1]) // 5 \cdot 2 + (-1) \cdot 4 + 3 \cdot (-1)
     * x.dot([2, 4, -1]).N() // 3
     * x.dot(x) // 5^2 + (-1)^2 + 3^2
     */
    dot: (rawOther: VectorLike) => {
      const other = sameDimension(rawOther, 'dot product')
      const withItself = components.every((c, i) => isEqual(c.json, other[i]!.json))
      return writtenNode([
        'Add',
        ...components.map((c, i): MathJsonExpression =>
          withItself ? ['Power', c.json, 2] : ['Multiply', c.json, other[i]!.json],
        ),
      ])
    },
    /**
     * Whether each component equals the other vector's, as `isEqual` of expressions,
     * at most `tolerance` from it if given.
     */
    isEqual: async (rawOther: VectorLike, options: { tolerance?: number | Expr } = {}) => {
      const other = v.parse(VectorValue, rawOther)
      if (components.length !== other.length) return false
      const results = await mapAsync(range(components.length), async (i) =>
        expression(components[i]!).isEqual(other[i]!, options),
      )
      return results.every(Boolean)
    },
    /**
     * Whether the vector is parallel to another, its multiple: colinéaires.
     * The zero vector is parallel to every vector.
     *
     * @example
     * await vector(['1', '2']).isParallel(['-2', '-4']) // true
     */
    isParallel: async (rawOther: VectorLike) => {
      const other = sameDimension(rawOther, 'parallelism')
      const minors = range(components.length).flatMap((i) =>
        range(i + 1, components.length).map((j) =>
          node([
            'Subtract',
            ['Multiply', components[i]!.json, other[j]!.json],
            ['Multiply', components[j]!.json, other[i]!.json],
          ]),
        ),
      )
      return (await Promise.all(minors.map((minor) => minor.isEqual(0)))).every(Boolean)
    },
    /**
     * The λ for which other = λ · this, or `undefined` when there is none,
     * as for the zero vector, of which only the zero vector is a multiple, by every λ.
     * It pairs with `scale`: `u.scale(k)` gives v exactly when `u.scaleFactorTo(v)` gives k.
     * Symbols are compared as `isEqual` does: (t, 2t) is 2 times (1, 2), whatever t.
     *
     * @example
     * await vector([1, 2]).scaleFactorTo([3, 6]) // 3
     * await vector([1, 2]).scaleFactorTo([3, 5]) // undefined
     */
    scaleFactorTo: async (rawOther: VectorLike) => {
      const other = sameDimension(rawOther, 'scale factor')
      const zeros = await mapAsync(components, (c) => isZero(c.json))
      const pivot = zeros.indexOf(false)
      if (pivot === -1) return undefined
      const lambda = canonical(['Divide', other[pivot]!.json, components[pivot]!.json])
      const differences = await mapAsync(range(components.length), (i) =>
        isZero(['Subtract', other[i]!.json, ['Multiply', lambda, components[i]!.json]]),
      )
      return differences.every(Boolean) ? node(lambda) : undefined
    },
    /**
     * Whether the vector is a linear combination of the others given: in their span.
     * It is not dependence: with v = (1, 0, 0) and w = (2, 0, 0), the family u, v, w is dependent
     * for every u, but only the multiples of v are in their span.
     * Only for numbers, as a matrix's `rank`, on which it rests.
     *
     * @example
     * await vector([2, 3, 0]).isInSpan([1, 0, 0], [0, 1, 0]) // true
     */
    isInSpan: async (...rawOthers: VectorLike[]) => {
      if (rawOthers.length === 0) throw new Error('isInSpan needs at least one vector to span')
      const columns = rawOthers.map((other) =>
        sameDimension(other, 'span').map(({ json }) => ({ json })),
      )
      const [spanned, withThis] = await Promise.all([
        matrix.fromColumns(...columns).rank(),
        matrix
          .fromColumns(
            ...columns,
            components.map(({ json }) => ({ json })),
          )
          .rank(),
      ])
      return spanned === withThis
    },
    /**
     * The coefficients that write the vector as a linear combination of the others given,
     * exactly, `[α, β]` for αu + βv, or `undefined` when it is not in their span.
     * The others must be linearly independent, so that the coefficients are unique.
     * Only for numbers, as a matrix's `rank`.
     *
     * @example
     * await vector([5, 1]).coefficientsIn([2, 1], [-1, 1]) // [2, -1]: (5, 1) = 2(2, 1) - (-1, 1)
     * await vector([1, 1, 1]).coefficientsIn([1, 0, 0], [0, 1, 0]) // undefined
     */
    coefficientsIn: async (...rawOthers: VectorLike[]) => {
      if (rawOthers.length === 0)
        throw new Error('coefficientsIn needs at least one vector to combine')
      const columns = rawOthers.map((other) =>
        sameDimension(other, 'coefficients').map(({ json }) => json),
      )
      const solution = await solveCombination(
        columns,
        components.map(({ json }) => json),
      )
      return solution?.map((json) => node(json))
    },
    /**
     * Whether the vector is orthogonal to another: their dot product is 0.
     *
     * @example
     * await vector(['1', '2']).isOrthogonal(['-2', '1']) // true
     */
    isOrthogonal: (rawOther: VectorLike) => self().dot(rawOther).isEqual(0),
    /**
     * Whether the vector has norm 1.
     */
    isUnit: () => self().norm().isEqual(1),
    /**
     * The angle with another vector, in radians, between 0 and π, as an expression.
     * It is displayed as written: compare it, or get its value with `N`.
     *
     * @example
     * await vector(['1', '0']).angle(['1', '1']).isEqual('\\frac{\\pi}{4}') // true
     */
    angle: (rawOther: VectorLike) => {
      const other = vector(rawOther)
      // The dot product and the norms are written out: their values make the cosine.
      const cos = canonical([
        'Divide',
        canonical(self().dot(other).json),
        ['Multiply', canonical(self().norm().json), canonical(other.norm().json)],
      ])
      return node(['Arccos', cos])
    },
    /**
     * The vector written as the coordinates of a point, for `tex`, as the page writes them:
     * `(1 ; -2)` in French, `(1, -2)` in English.
     *
     * @example
     * tex`A${vector(['1', '-2']).coordinates()}` // A(1 ; -2) on a French page
     */
    coordinates: () => ({
      latex: async (notation?: Notation) => {
        const c = await mapAsync(components, (component) =>
          Promise.resolve(expression(component).latex()),
        )
        const separator = notation?.lang === 'en' ? ',\\,' : '\\,;\\,'
        return `\\left(${c.join(separator)}\\right)`
      },
    }),
    /**
     * The unit vector in the same direction.
     */
    normalize: () => {
      const norm = self().norm().json
      return fromJson(components.map((c) => ['Divide', c.json, norm]))
    },
    /**
     * The orthogonal projection onto another vector.
     *
     * @example
     * vector(['2', '3']).projection(['1', '0']) // (2, 0)
     */
    projection: (rawOnto: VectorLike) => {
      const onto = vector(rawOnto)
      const k = ['Divide', self().dot(onto).json, onto.dot(onto).json] as MathJsonExpression
      return onto.scale({ json: k })
    },
    /**
     * The components as JavaScript numbers, rounded to `precision` decimals if given.
     */
    N: (precision?: number) => components.map((c) => expression(c).N(precision)),
    /** The vector as a column, between the delimiters the notation asks for. */
    latex: async (notation?: Notation) => {
      const c = await mapAsync(components, (component) =>
        Promise.resolve(expression(component).latex()),
      )
      return delimitMatrix(c.join('\\\\'), notation)
    },
    /**
     * The transpose, a row: a matrix of one row, between the delimiters the notation asks for.
     *
     * @example
     * tex`\\mathbf{x}^T=${vector([1, -2]).transpose()}` // \begin{pmatrix}1 & -2\end{pmatrix} in IA1M
     */
    transpose: () => matrix([components]),
    /**
     * The norm, written out as the root of a sum of squares, for a worked solution:
     * `N()` and `simplify()` give its value.
     *
     * @example
     * vector([3, -4]).norm() // \sqrt{3^2 + (-4)^2}
     * vector([3, -4]).norm().N() // 5
     */
    norm: () => writtenNode(['Sqrt', self().dot(rawInput).json]),
    /**
     * The vector of the absolute values of its components:
     * the lengths of its projections on the axes, those of the sides of its right triangle in the plane.
     *
     * @example
     * vector(['-3', '4']).abs() // (3, 4)
     */
    // Simplified by Compute Engine, which knows the sign of numbers and radicals: |-3| is 3.
    abs: () => vector(components.map((c) => ({ json: ce.expr(['Abs', c.json]).simplify().json }))),
    /**
     * Each component made positive where its sign is known, and left as it is otherwise:
     * for lengths that are only squared, as the sides of a right angle in Pythagoras,
     * where `c - a` reads more simply than `|c - a|` and has the same square.
     *
     * @example
     * vector(['-3', 'c - a']).absWhereKnown() // (3, c - a)
     */
    absWhereKnown: () =>
      vector(
        components.map((c) => {
          const abs = ce.expr(['Abs', c.json]).simplify()
          if (abs.operator !== 'Abs') return { json: abs.json }
          // Compute Engine can't tell that √2 - 2 is negative, but without a letter its value can.
          const value = ce.expr(c.json)
          if (value.unknowns.length === 0 && value.N().re < 0) return { json: value.neg().json }
          return c
        }),
      ),
    /**
     * The vector with each component simplified.
     */
    simplify: () => vector(components.map((c) => ({ json: ['Simplify', c.json] }))),
  }
}

/** A vector, as `vector` makes it, named so that an editor shows its name rather than its operations. */
// An interface, which TypeScript names where a type alias of it is written out.
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type
export interface Vector extends ReturnType<typeof buildVector> {}

/**
 * The vector from point `a` to point `b`, each given by its coordinates.
 *
 * @example
 * vector.fromPoints(['1', '2'], ['4', '6']) // (3, 4)
 */
vector.fromPoints = (a: VectorLike, b: VectorLike) => vector(b).subtract(a)

/**
 * Whether the vectors given are linearly dependent, a property of the family:
 * their matrix has a rank below their number, in any dimension,
 * so that more vectors than the dimension are always dependent.
 * Only for numbers, as a matrix's `rank`, on which it rests: symbols throw.
 *
 * @example
 * await vector.areDependent([1, 2], [3, 6]) // true
 * await vector.areDependent([1, 0, 2], [2, 1, 0], [0, 1, -4]) // true
 */
vector.areDependent = async (...vectors: VectorLike[]) => {
  if (vectors.length === 0) throw new Error('areDependent needs at least one vector')
  return (await matrix.fromColumns(...vectors).rank()) < vectors.length
}

/**
 * Splits LaTeX at each `separator` outside braces, brackets and parentheses:
 * `f(1, 2), 3` at `,` gives `f(1, 2)` and `3`.
 */
function splitAtTopLevel(latex: string, separator: string) {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < latex.length; i++) {
    const char = latex[i]!
    if (latex.startsWith(separator, i) && depth === 0) {
      parts.push(latex.slice(start, i))
      i += separator.length - 1
      start = i + 1
    } else if (char === '\\') {
      // An escaped delimiter, `\{`, opens nothing; `\\` is skipped whole.
      i++
    } else if ('{(['.includes(char)) depth++
    else if ('})]'.includes(char)) depth--
  }
  return [...parts, latex.slice(start)].map((part) => part.trim())
}

/**
 * A vector written as one piece of LaTeX, as a teacher gives it:
 * its components between parentheses or brackets, `(1, -2)`,
 * or a column or a row of a matrix environment, `\begin{pmatrix}1\\-2\end{pmatrix}`.
 * It is saved as written.
 *
 * @example
 * vector.fromLatex('(1, -2)').components // [1, -2]
 */
vector.fromLatex = (latex: string) => {
  const text = latex.trim()
  const environment = /^\\begin\{([pbv]?matrix)\}([\s\S]*)\\end\{\1\}$/.exec(text)
  const delimited = /^(?:\\left)?([([])([\s\S]*?)(?:\\right)?[)\]]$/.exec(text)
  let components: string[]
  if (environment) {
    const body = environment[2]!
    const rows = splitAtTopLevel(body, '\\\\').filter((row, i, all) => row || i < all.length - 1)
    const columns = splitAtTopLevel(body, '&')
    if (rows.length > 1 && columns.length > 1) throw new Error(`A matrix, not a vector: ${latex}`)
    components = rows.length > 1 ? rows : columns
  } else if (delimited) {
    components = splitAtTopLevel(delimited[2]!, ',')
  } else {
    throw new Error(`Not a vector: ${latex}`)
  }
  if (components.some((component) => !component)) throw new Error(`Incomplete vector: ${latex}`)
  return Object.assign(vector(components), { toJSON: () => latex })
}

/**
 * The vector a vector field gives: its LaTeX, a column with a box for each component,
 * `\\placeholder[x1]{…}`, as `VectorField` writes it. It is saved as that LaTeX, which the field shows again.
 * Throws when a box is empty.
 */
export function vectorFromField(latex: string) {
  const prompts = extractPrompts(latex)
  const components = Object.keys(prompts)
    .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))
    .map((id) => prompts[id]!)
  if (components.length === 0 || components.some((c) => !c.trim()))
    throw new Error(`Incomplete vector: ${latex}`)
  return Object.assign(vector(components), { toJSON: () => latex })
}
