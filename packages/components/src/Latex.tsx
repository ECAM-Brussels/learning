import { dynamic, type JSX } from '@solidjs/web'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { createContext, createMemo, Loading, useContext } from 'solid-js'

type LatexOptions = {
  /** Square brackets, `bmatrix`, drawn as parentheses, `pmatrix`, as a course's notation may want. */
  parentheses?: boolean
  /**
   * Commands of the course's notation, as KaTeX macros, `#1` standing for the first argument:
   * `{ '\\vec': '\\mathbf{#1}' }` draws `\\vec{x}` in bold, and changing it changes every formula.
   */
  macros?: Record<string, string>
}

const LatexDefaultsContext = createContext<() => LatexOptions>(() => ({}))

/** The defaults of the `LatexDefaults` around, for what draws LaTeX without `Latex`, such as boards. */
export const useLatexDefaults = () => useContext(LatexDefaultsContext)

// Compute Engine writes these in the LaTeX of expressions.
const builtInMacros = {
  '\\placeholder': '',
  '\\exponentialE': 'e',
  '\\imaginaryI': 'i',
}

/**
 * Defaults for every formula inside, such as a course's notation:
 * in a folder's `_layout.tsx`, they reach every page of the folder,
 * including the formulas that `tex` and `expr` write, such as vectors.
 *
 * An inner `LatexDefaults` keeps what it doesn't set, and adds its macros to those of an outer one.
 *
 * @example
 * <LatexDefaults parentheses macros={{ '\\vec': '\\mathbf{#1}' }}>{props.children}</LatexDefaults>
 */
export function LatexDefaults(props: LatexOptions & { children: JSX.Element }) {
  const outer = useContext(LatexDefaultsContext)
  return (
    <LatexDefaultsContext
      value={() => ({
        parentheses: props.parentheses ?? outer().parentheses,
        macros: { ...outer().macros, ...props.macros },
      })}
    >
      {props.children}
    </LatexDefaultsContext>
  )
}

/**
 * LaTeX given as text, displayed with KaTeX.
 * In pages and prompts, `tex` is simpler, and inserts expressions of `expr`.
 *
 * @example
 * <Latex value="\\frac{a}{b}" displayMode />
 */
export function Latex(props: {
  class?: JSX.ClassValue | string
  value?: string
  displayMode?: boolean
}): JSX.Element {
  const defaults = useContext(LatexDefaultsContext)
  const html = createMemo(() => {
    if (!props.value) return ''
    const value = defaults().parentheses
      ? props.value.replace(/\\(begin|end)\{bmatrix\}/g, '\\$1{pmatrix}')
      : props.value
    return katex.renderToString(value, {
      displayMode: props.displayMode,
      strict: false,
      throwOnError: false,
      output: 'html',
      // A copy: KaTeX adds to it the macros that a formula defines with \def.
      macros: { ...builtInMacros, ...defaults().macros },
    })
  })
  const Tag = dynamic(() => (props.displayMode ? 'div' : 'span'))
  return (
    <Loading>
      {/* eslint-disable-next-line solid/no-innerhtml -- the HTML is KaTeX's rendering of the page's own LaTeX. */}
      <Tag class={props.class} innerHTML={html()} />
    </Loading>
  )
}
