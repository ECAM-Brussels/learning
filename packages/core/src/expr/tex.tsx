import { Latex, useLang, useMathNotation } from '@learning/components'
import { isDisplayedTex } from '@learning/mdx/katex'
import { mapAsync } from 'es-toolkit'
import { createMemo, Errored, Loading } from 'solid-js'
import { withDecimalComma } from './form'
import { writeLatex, type Substitution } from './substitution'

/** A value of a displayed formula: a list of lines is a calculation (`tex.display`). */
type DisplayedSubstitution = Substitution | readonly Substitution[]

function Tex(props: {
  strings: TemplateStringsArray
  values: DisplayedSubstitution[]
  displayMode?: boolean
}) {
  const lang = useLang()
  const notation = useMathNotation()
  // The values follow the page's notation: a French page writes decimals with a comma.
  const parsed = createMemo(async () => {
    // Read before the await, after which nothing is tracked.
    const french = lang() === 'fr'
    const { matrixDelimiters } = notation()
    const write = async (value: Substitution) => {
      const latex = await writeLatex(value, { lang: french ? 'fr' : 'en', matrixDelimiters })
      return french ? withDecimalComma(String(latex)) : latex
    }
    return mapAsync(
      props.values,
      (value): Promise<Awaited<ReturnType<typeof write>> | Awaited<ReturnType<typeof write>>[]> =>
        isLines(value) ? mapAsync(value, write) : write(value),
    )
  })
  const latex = createMemo(() => {
    const values = parsed()
    const calculations = values.filter((value) => Array.isArray(value))
    if (calculations.length === 0) return String.raw(props.strings, ...values)
    if (calculations.length > 1 || !props.displayMode)
      throw new Error(
        'A formula shows one list of lines, as a calculation, and only on its own line: `$$#(lines)$$`',
      )
    // Aligned on their equals signs, the first line after what the formula writes before the list, the last before what follows.
    const aligned = values.map((value) =>
      Array.isArray(value)
        ? value.map((line, i) => (['', ' &= '][i] ?? ' \\\\ &= ') + String(line)).join('')
        : value,
    )
    return `\\begin{aligned} ${String.raw(props.strings, ...aligned)} \\end{aligned}`
  })
  const displayMode = createMemo(() => isDisplayedTex(latex(), props.displayMode))
  return (
    // Inline, as the formula is, in its sentence: what went wrong shows on hover, and in the console.
    <Errored
      fallback={(error) => {
        const thrown = error()
        console.error(thrown)
        return (
          <span
            role="alert"
            title={thrown instanceof Error ? thrown.message : String(thrown)}
            class="rounded-sm border border-red-300 bg-red-50 px-1 text-red-900"
          >
            Erreur lors de l'affichage de la formule
          </span>
        )
      }}
    >
      <Loading>
        <Latex value={latex()} displayMode={displayMode()} />
      </Loading>
    </Errored>
  )
}

/**
 * Displays LaTeX, written as a template: `` {tex`\frac{a}{b}`} ``.
 * Between `${` and `}`, a value is inserted:
 * a number or text as it is, but for the name of a Greek letter, a variable's (`theta`), written as the letter,
 * and an expression of `expr` as its LaTeX, computed if needed,
 * so that a solution is written nowhere but computed.
 * Their decimals are written as the page's language does (`Meta`'s `lang`): with a comma in French,
 * as are coordinates (`vector.coordinates()`): `(1 ; 2)` in French,
 * and vectors and matrices are delimited as `MathNotation` asks.
 * The formula is inline, or displayed on its own line when the template has several lines;
 * `tex.display` and `tex.inline` choose explicitly.
 * In MDX, write LaTeX that contains braces with `tex` rather than `$…$`,
 * which the MDX language server reads as expressions.
 *
 * @example
 * {tex`x^2 + y^2 = z^2`}
 * {tex`f'(x) = ${expr('x^3').diff()}`} // f'(x) = 3x^2
 * {tex.display`\int_0^1 x^2 \, \mathrm{d}x = ${expr('x^2').integrate('x', 0, 1)}`}
 * // In a prompt, with the step's data:
 * <p>Calculez la dérivée de {tex`f(x) = ${ctx.data.f}`}.</p>
 */
const isLines = (value: DisplayedSubstitution): value is readonly Substitution[] =>
  Array.isArray(value)

export const tex = Object.assign(
  (strings: TemplateStringsArray, ...values: Substitution[]) => {
    return <Tex strings={strings} values={values} />
  },
  {
    /**
     * The formula on its own line, centred: `` {tex.display`\sum_{k=1}^n k`} ``.
     * A list of lines, such as an expression's `steps()`, is a calculation, its lines aligned on their equals signs:
     * `` tex.display`${f.subs({ x: 2 }).steps()} \neq 0` `` displays `2 \cdot 2 + 1`, `= 4 + 1`, `= 5 \neq 0`,
     * as `$$#(f.subs({ x: 2 }).steps()) \neq 0$$` does in a `.step` file.
     */
    display: (strings: TemplateStringsArray, ...values: DisplayedSubstitution[]) => {
      return <Tex strings={strings} values={values} displayMode />
    },
    /** The formula within the text, even written on several lines. */
    inline: (strings: TemplateStringsArray, ...values: Substitution[]) => {
      return <Tex strings={strings} values={values} displayMode={false} />
    },
    /**
     * The lines of a calculation on their own lines, aligned on their equals signs,
     * with `after` written after the last one:
     * `` {tex.steps(factor.subs({ x: 2 }).steps(), '\\neq 0')} `` displays
     * `2 \cdot 2 + 1`, `= 4 + 1`, `= 5 \neq 0`.
     */
    steps: (lines: Substitution[], after = '') => {
      const strings = ['', ` ${after}`]
      return <Tex strings={Object.assign(strings, { raw: strings })} values={[lines]} displayMode />
    },
    /** The LaTeX as text, backslashes kept, to build it before displaying it. */
    raw: String.raw,
  },
)
