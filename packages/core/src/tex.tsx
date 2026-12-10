import { Latex } from '@learning/components'
import { createMemo, Errored, Loading, untrack } from 'solid-js'
import { latexOf, type Substitution } from './substitution'

/**
 * What a value writes, as a key that a new but equal object keeps:
 * a store refreshing an expression replaces its `json` with an equal one, which would ask for its LaTeX again.
 */
function keyOf(value: Substitution) {
  if (typeof value !== 'object' || !value || value instanceof Promise || !('json' in value))
    return value
  return JSON.stringify(['rawInput' in value ? value.rawInput : null, value.json])
}

function Tex(props: {
  strings: TemplateStringsArray
  values: Substitution[]
  displayMode?: boolean
}) {
  const keys = createMemo(() => props.values.map(keyOf), {
    name: 'tex-keys',
    equals: (a, b) => a.length === b.length && a.every((key, i) => Object.is(key, b[i])),
  })
  // Follows the keys, not the fields `latexOf` reads, which a refresh writes again unchanged.
  const parsed = createMemo(
    () => {
      void keys()
      const latex = untrack(() => props.values.map(latexOf))
      // Written at once when nothing has to be computed: a formula without values doesn't wait.
      return latex.some((part) => part instanceof Promise)
        ? Promise.all(latex.map((part) => Promise.resolve(part)))
        : latex
    },
    { name: 'parsed' },
  )
  const latex = createMemo(() => {
    return String.raw(props.strings, ...parsed())
  })
  const displayMode = createMemo(() => latex().split('\n').length > 1)
  return (
    <Errored
      fallback={
        <span class="border border-red-900 px-1 text-red-900">
          Erreur lors de l'affichage de la formule
        </span>
      }
    >
      <Loading>
        <Latex value={latex()} displayMode={displayMode() || props.displayMode} />
      </Loading>
    </Errored>
  )
}

/**
 * Displays LaTeX, written as a template: `` {tex`\frac{a}{b}`} ``.
 * Between `${` and `}`, a value is inserted:
 * a number or text as it is,
 * and an expression of `expr` as its LaTeX, computed if needed,
 * so that a solution is written nowhere but computed.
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
export const tex = Object.assign(
  (strings: TemplateStringsArray, ...values: Substitution[]) => {
    return <Tex strings={strings} values={values} />
  },
  {
    /** The formula on its own line, centred: `` {tex.display`\sum_{k=1}^n k`} ``. */
    display: (strings: TemplateStringsArray, ...values: Substitution[]) => {
      return <Tex strings={strings} values={values} displayMode />
    },
    /** The formula within the text, even written on several lines. */
    inline: (strings: TemplateStringsArray, ...values: Substitution[]) => {
      return <Tex strings={strings} values={values} displayMode={false} />
    },
    /** The LaTeX as text, backslashes kept, to build it before displaying it. */
    raw: String.raw,
  },
)
