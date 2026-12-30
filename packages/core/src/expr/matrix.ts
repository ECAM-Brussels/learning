import { type MathJsonExpression } from '@cortex-js/compute-engine'
import { mapAsync, range } from 'es-toolkit'
import stringify from 'safe-stable-stringify'
import * as v from 'valibot'
import { build, node } from './expression'
import { ce } from './input'
import { isMathJsonFunction } from './mathjson'
import {
  type Notation,
  type VectorLike,
  canonical,
  delimitMatrix,
  vector,
  VectorValue,
} from './vector'
import { writtenLatex } from './written'

/** The determinant of a square matrix, by expansion along its first row. */
function determinant(rows: MathJsonExpression[][]): MathJsonExpression {
  if (rows.length === 1) return rows[0]![0]!
  const terms = rows[0]!.map((entry, j): MathJsonExpression => {
    const minor = rows.slice(1).map((row) => row.filter((_, k) => k !== j))
    const term: MathJsonExpression = ['Multiply', entry, determinant(minor)]
    return j % 2 === 0 ? term : ['Negate', term]
  })
  return ['Add', ...terms]
}

/** Arithmetic on integers and fractions only, which Compute Engine carries out exactly. */
function isRationalArithmetic(json: MathJsonExpression): boolean {
  if (typeof json === 'number') return Number.isInteger(json)
  const arithmetic = ['Add', 'Subtract', 'Multiply', 'Divide', 'Negate', 'Rational']
  return (
    isMathJsonFunction(json) &&
    arithmetic.includes(json[0]) &&
    json.slice(1).every(isRationalArithmetic)
  )
}

/** Whether a number is zero: rational arithmetic decided by Compute Engine, anything else by SymAPI. */
export async function isZero(json: MathJsonExpression): Promise<boolean> {
  if (isRationalArithmetic(json)) return ce.expr(json).evaluate().is(0)
  return node(json).isEqual(0)
}

/**
 * The coefficients of `target` as a combination of `columns`, which must be independent,
 * or `undefined` when there are none: Gauss–Jordan elimination, each entry kept exact.
 */
export async function solveCombination(
  columns: MathJsonExpression[][],
  target: MathJsonExpression[],
) {
  const rows = target.map((entry, i) => [...columns.map((column) => column[i]!), entry])
  const unknowns = columns.length
  const unknownSymbols = ce.expr(['List', ...rows.flat()], { form: 'raw' }).unknowns
  if (unknownSymbols.length > 0)
    throw new Error(`Coefficients are only computed for numbers, not ${unknownSymbols.join(', ')}`)
  const simplify = (json: MathJsonExpression) => ce.expr(json).simplify().json
  for (let column = 0; column < unknowns; column++) {
    const zeros = await Promise.all(rows.slice(column).map((row) => isZero(row[column]!)))
    const found = zeros.indexOf(false)
    if (found === -1)
      throw new Error('The vectors to combine are dependent: the coefficients are not unique')
    const pivotRow = rows.splice(column + found, 1)[0]!
    const pivot = pivotRow[column]!
    const normalized = pivotRow.map((entry) => simplify(['Divide', entry, pivot]))
    rows.splice(column, 0, normalized)
    for (let i = 0; i < rows.length; i++) {
      if (i === column) continue
      const factor = rows[i]![column]!
      rows[i] = rows[i]!.map((entry, j) =>
        simplify(['Subtract', entry, ['Multiply', factor, normalized[j]!]]),
      )
    }
  }
  const rest = await Promise.all(rows.slice(unknowns).map((row) => isZero(row[unknowns]!)))
  return rest.every(Boolean) ? rows.slice(0, unknowns).map((row) => row[unknowns]!) : undefined
}

/**
 * A matrix, from the list of its rows, as LaTeX and NumPy write it:
 * `matrix([['1', '2'], ['3', '4']])`.
 * `matrix.fromColumns(u, v, w)` builds one whose columns are the vectors given.
 *
 * @example
 * const A = matrix([['1', '2'], ['3', '4']])
 * A.det() // written as a vmatrix; its value with N() or simplify(): -2
 * await A.rank() // 2
 * await matrix.fromColumns(['1', '2'], ['2', '4']).isInvertible() // false
 */
export function matrix(rawRows: VectorLike[]): Matrix {
  return buildMatrix(rawRows)
}

function buildMatrix(rawRows: VectorLike[]) {
  const rows = rawRows.map((row) => v.parse(VectorValue, row).map(({ json }) => json))
  const columnCount = rows[0]?.length ?? 0
  if (columnCount === 0) throw new Error('A matrix needs at least one row and one column')
  if (rows.some((row) => row.length !== columnCount))
    throw new Error(`The rows of a matrix must all have ${columnCount} entries`)
  const json: MathJsonExpression = [
    'List',
    ...rows.map((row): MathJsonExpression => ['List', ...row]),
  ]
  const describe = () => `the ${rows.length}×${columnCount} matrix ${stringify(json)}`

  /** Rank and invertibility read numbers: with symbols, the answer can change with their values. */
  const numbersOnly = (question: string) => {
    const unknowns = ce.expr(json, { form: 'raw' }).unknowns
    if (unknowns.length > 0)
      throw new Error(
        `The ${question} of a matrix is only computed for numbers, but ${describe()} has the unknowns ${unknowns.join(', ')}`,
      )
  }

  const rank = async () => {
    numbersOnly('rank')
    // Gaussian elimination without division, each entry kept exact: a pivot only has to be non-zero.
    const reduced = rows.map((row) => [...row])
    let rank = 0
    for (let column = 0; column < columnCount && rank < reduced.length; column++) {
      const zeros = await Promise.all(reduced.slice(rank).map((row) => isZero(row[column]!)))
      const found = zeros.indexOf(false)
      if (found === -1) continue
      const pivotRow = reduced.splice(rank + found, 1)[0]!
      reduced.splice(rank, 0, pivotRow)
      const pivot = pivotRow[column]!
      for (let i = rank + 1; i < reduced.length; i++) {
        const row = reduced[i]!
        const factor = row[column]!
        reduced[i] = row.map(
          (entry, j) =>
            ce
              .expr(['Subtract', ['Multiply', pivot, entry], ['Multiply', factor, pivotRow[j]!]])
              .simplify().json,
        )
      }
      rank++
    }
    return rank
  }

  return {
    json,
    /** The rows, as vectors. */
    rows: rows.map((row) => vector(row.map((entry) => ({ json: entry })))),
    /** The columns, as vectors. */
    columns: range(columnCount).map((j) => vector(rows.map((row) => ({ json: row[j]! })))),
    /**
     * The determinant of a square matrix, written out as a vmatrix:
     * `N()`, `simplify()` and `isEqual` give its value, exactly, symbols included.
     *
     * @example
     * matrix([['1', '2'], ['3', '4']]).det() // \begin{vmatrix}1 & 2\\ 3 & 4\end{vmatrix}
     * await matrix([['a', 'b'], ['c', 'd']]).det().isEqual('ad - bc') // true
     */
    det: () => {
      if (rows.length !== columnCount)
        throw new Error(`Only a square matrix has a determinant, not ${describe()}`)
      const expansion = canonical(determinant(rows))
      return build({ rawInput: expansion, json: expansion }, () =>
        writtenLatex(['Determinant', ['Matrix', json]], ce),
      )
    },
    /**
     * The rank: the number of linearly independent rows, or columns.
     * Only for numbers, fractions and roots included: a matrix with symbols throws,
     * since its rank can depend on their values.
     *
     * @example
     * await matrix([['1', '2'], ['2', '4']]).rank() // 1
     */
    rank,
    /**
     * Whether a square matrix is invertible, its rank being its size.
     * Only for numbers, as `rank`.
     *
     * @example
     * await matrix([['1', '2'], ['3', '4']]).isInvertible() // true
     */
    isInvertible: async () => {
      if (rows.length !== columnCount)
        throw new Error(`Only a square matrix can be invertible, not ${describe()}`)
      return (await rank()) === columnCount
    },
    /** The matrix between the delimiters the notation asks for. */
    latex: async (notation?: Notation) => {
      const lines = await mapAsync(rows, async (row) =>
        (await mapAsync(row, (entry) => Promise.resolve(node(entry).latex()))).join(' & '),
      )
      return delimitMatrix(lines.join('\\\\'), notation)
    },
  }
}

/** A matrix, as `matrix` makes it, named so that an editor shows its name rather than its operations. */
// An interface, which TypeScript names where a type alias of it is written out.
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type
export interface Matrix extends ReturnType<typeof buildMatrix> {}

/**
 * The matrix whose rows are the vectors given, as `matrix` reads them.
 *
 * @example
 * matrix.fromRows(['1', '2'], ['3', '4']) // the same as matrix([['1', '2'], ['3', '4']])
 */
matrix.fromRows = (...rows: VectorLike[]) => matrix(rows)

/**
 * The matrix whose columns are the vectors given:
 * their determinant, or whether they are linearly independent, is a question about it.
 *
 * @example
 * matrix.fromColumns(['1', '0'], ['2', '1']) // [[1, 2], [0, 1]]
 * await matrix.fromColumns(u, v, w).rank() // 3 when u, v and w are independent
 */
matrix.fromColumns = (...columns: VectorLike[]) => {
  const entries = columns.map((column) => v.parse(VectorValue, column))
  const rowCount = entries[0]?.length ?? 0
  if (entries.some((column) => column.length !== rowCount))
    throw new Error(`The columns of a matrix must all have ${rowCount} entries`)
  return matrix(range(rowCount).map((i) => entries.map((column) => column[i]!)))
}
