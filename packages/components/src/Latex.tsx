import { dynamic, type JSX } from '@solidjs/web'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { createContext, createMemo, Loading, useContext } from 'solid-js'

type LatexOptions = {
  /** Square brackets, `bmatrix`, drawn as parentheses, `pmatrix`, as a course's notation may want. */
  parentheses?: boolean
}

const LatexDefaultsContext = createContext<() => LatexOptions>(() => ({}))

/**
 * Defaults for every formula inside, such as a course's notation:
 * in a folder's `_layout.tsx`, they reach every page of the folder,
 * including the formulas that `tex` and `expr` write, such as vectors.
 *
 * @example
 * <LatexDefaults parentheses>{props.children}</LatexDefaults>
 */
export function LatexDefaults(props: LatexOptions & { children: JSX.Element }) {
  const outer = useContext(LatexDefaultsContext)
  return (
    <LatexDefaultsContext value={() => ({ ...outer(), parentheses: props.parentheses })}>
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
      macros: {
        '\\placeholder': '',
        '\\exponentialE': 'e',
        '\\imaginaryI': 'i',
      },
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
